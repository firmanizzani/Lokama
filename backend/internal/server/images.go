package server

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"image"
	_ "image/jpeg"
	_ "image/png"
	"log"
	"net/http"
	"regexp"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/jackc/pgx/v5"
	_ "golang.org/x/image/webp"
)

const imageBucket = "lokama-images"
const maxImageSize = 2 << 20

var imageIDPattern = regexp.MustCompile("^[0-9a-f]{32}$")

const ownProfileImage = `
 SELECT id::text, COALESCE(image_id,'') FROM lokama.businesses WHERE id=$1::uuid`
const ownProductImage = `
 SELECT id::text, COALESCE(image_id,'') FROM lokama.products
 WHERE business_id=$1::uuid AND id=$2::uuid AND NOT archived`
const setProfileImage = `
 UPDATE lokama.businesses SET image_id=NULLIF($3,'')
 WHERE id=$1::uuid AND COALESCE(image_id,'')=$2`
const setProductImage = `
 UPDATE lokama.products SET image_id=NULLIF($3,'')
 WHERE id=$1::uuid AND COALESCE(image_id,'')=$2 AND NOT archived`

func (a api) registerImages(v1 fiber.Router) {
	v1.Put("/businesses/me/image", a.authorize, a.changeImage("profile"))
	v1.Delete("/businesses/me/image", a.authorize, a.changeImage("profile"))
	v1.Put("/products/:id/image", a.authorize, a.changeImage("product"))
	v1.Delete("/products/:id/image", a.authorize, a.changeImage("product"))
	v1.Get("/media/:kind/:image", a.publicImage)
	v1.Get("/media/:kind/:image/link", a.authorize, a.privateImage)
	v1.Post("/media/links", a.authorize, a.batchPrivateImages)
	v1.Post("/media/public-links", a.batchPublicImages)
}

func (a api) changeImage(kind string) fiber.Handler {
	return func(c fiber.Ctx) error {
		actor, err := a.businessActor(c)
		if err != nil {
			return tradeError(c, err)
		}
		ctx := c.Context()
		var target, previous string
		update := setProfileImage
		if kind == "profile" {
			err = a.store.pool.QueryRow(ctx, ownProfileImage, actor.BusinessID).Scan(&target, &previous)
		} else {
			id := c.Params("id")
			if !uuidPattern.MatchString(id) {
				return imageNotFound(c)
			}
			update = setProductImage
			err = a.store.pool.QueryRow(ctx, ownProductImage, actor.BusinessID, id).Scan(&target, &previous)
		}
		if errors.Is(err, pgx.ErrNoRows) {
			return imageNotFound(c)
		}
		if err != nil {
			return err
		}

		deleteImage := c.Method() == fiber.MethodDelete
		if deleteImage && previous == "" {
			return respond(c, 200, fiber.Map{"image_id": nil}, "")
		}
		if a.storage == nil {
			return imageUnavailable(c)
		}

		next := ""
		if !deleteImage {
			content := c.BodyRaw()
			media := validatedImageType(content)
			if media == "" {
				return fail(c, 422, "VALIDATION_FAILED", "Gunakan foto JPG, PNG, atau WebP yang valid, maksimal 2 MB.")
			}
			var random [16]byte
			if _, err := rand.Read(random[:]); err != nil {
				return err
			}
			next = hex.EncodeToString(random[:])
			if _, err := a.storage.request(ctx, http.MethodPost, "/object/"+imageBucket+"/"+kind+"/"+next, media, content); err != nil {
				return imageUnavailable(c)
			}
		}

		result, err := a.store.pool.Exec(ctx, update, target, previous, next)
		if err != nil {
			// A connection failure can leave the update outcome unknown. Check before deleting the new object.
			if next != "" {
				a.cleanUnattachedImage(ctx, kind, next)
			}
			return err
		}
		if result.RowsAffected() != 1 {
			if next != "" {
				a.removeImage(ctx, kind, next)
			}
			return fail(c, 409, "STATE_CONFLICT", "Foto sudah berubah. Muat ulang sebelum mencoba lagi.")
		}
		if previous != "" {
			a.removeImage(ctx, kind, previous)
		}
		if kind == "profile" {
			a.invalidateMapCache()
		}
		if deleteImage {
			return respond(c, 200, fiber.Map{"image_id": nil}, "")
		}
		return respond(c, 200, fiber.Map{"image_id": next}, "")
	}
}

func validatedImageType(content []byte) string {
	if len(content) == 0 || len(content) > maxImageSize {
		return ""
	}
	media := http.DetectContentType(content)
	if media != "image/jpeg" && media != "image/png" && media != "image/webp" {
		return ""
	}
	config, _, err := image.DecodeConfig(bytes.NewReader(content))
	if err != nil || config.Width < 1 || config.Height < 1 ||
		config.Width > 8192 || config.Height > 8192 || config.Width*config.Height > 25_000_000 {
		return ""
	}
	return media
}

func (a api) cleanUnattachedImage(ctx context.Context, kind, imageID string) {
	probeCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), time.Second)
	defer cancel()
	query := "SELECT EXISTS (SELECT 1 FROM lokama.businesses WHERE image_id=$1)"
	if kind == "product" {
		query = "SELECT EXISTS (SELECT 1 FROM lokama.products WHERE image_id=$1)"
	}
	var attached bool
	if a.store.pool.QueryRow(probeCtx, query, imageID).Scan(&attached) == nil && !attached {
		a.removeImage(probeCtx, kind, imageID)
	}
}

func (a api) removeImage(ctx context.Context, kind, imageID string) {
	cleanCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), time.Second)
	defer cancel()
	if err := a.storage.removeObject(cleanCtx, imageBucket, kind+"/"+imageID); err != nil {
		log.Print("Lokama Storage: pembersihan objek lama belum berhasil")
	}
}

func imageNotFound(c fiber.Ctx) error {
	return fail(c, 404, "NOT_FOUND", "Foto tidak tersedia.")
}

func imageUnavailable(c fiber.Ctx) error {
	return fail(c, 503, "DEPENDENCY_UNAVAILABLE", "Penyimpanan foto belum tersedia. Coba lagi nanti.")
}

const publicProfileImage = `
 SELECT EXISTS (SELECT 1 FROM lokama.businesses b JOIN lokama.profiles u ON u.user_id=b.owner_id
 WHERE b.image_id=$1 AND b.visibility='public' AND u.status='active')`
const publicProductImage = `
 SELECT EXISTS (SELECT 1 FROM lokama.products p JOIN lokama.businesses b ON b.id=p.business_id
 JOIN lokama.profiles u ON u.user_id=b.owner_id
 WHERE p.image_id=$1 AND NOT p.archived AND p.visibility='public' AND b.visibility='public' AND u.status='active')`
const privateProfileImage = `
 SELECT EXISTS (SELECT 1 FROM lokama.businesses WHERE image_id=$1 AND id=$2::uuid)`
const privateProductImage = `
 SELECT EXISTS (SELECT 1 FROM lokama.products p WHERE p.image_id=$1 AND
 (p.business_id=$2::uuid OR (NOT p.archived AND EXISTS (
  SELECT 1 FROM lokama.shipments s WHERE s.product_id=p.id AND s.retailer_id=$2::uuid AND s.available_quantity>0))))`

func (a api) publicImage(c fiber.Ctx) error {
	return a.readImage(c, "", false)
}

func (a api) privateImage(c fiber.Ctx) error {
	if c.Locals("account").(account).Role == "admin" {
		return a.readImage(c, "", true)
	}
	actor, err := a.businessActor(c)
	if err != nil {
		return tradeError(c, err)
	}
	return a.readImage(c, actor.BusinessID, false)
}

func (a api) readImage(c fiber.Ctx, businessID string, admin bool) error {
	kind, imageID := c.Params("kind"), c.Params("image")
	if !imageIDPattern.MatchString(imageID) || (kind != "profile" && kind != "product") {
		return imageNotFound(c)
	}
	if a.store.pool == nil {
		return imageUnavailable(c)
	}
	args := []any{imageID}
	query := publicProfileImage
	if kind == "product" {
		query = publicProductImage
	}
	if admin {
		query = "SELECT EXISTS (SELECT 1 FROM lokama.businesses WHERE image_id=$1)"
		if kind == "product" {
			query = "SELECT EXISTS (SELECT 1 FROM lokama.products WHERE image_id=$1)"
		}
	} else if businessID != "" {
		args = append(args, businessID)
		query = privateProfileImage
		if kind == "product" {
			query = privateProductImage
		}
	}
	var allowed bool
	if err := a.store.pool.QueryRow(c.Context(), query, args...).Scan(&allowed); err != nil {
		return err
	}
	if !allowed {
		return imageNotFound(c)
	}
	if a.storage == nil {
		return imageUnavailable(c)
	}
	link, err := a.storage.signedObjectLink(c.Context(), imageBucket, kind+"/"+imageID)
	if err != nil {
		return imageUnavailable(c)
	}
	if businessID == "" && !admin {
		c.Set("Cache-Control", "public, max-age=60")
		return c.Redirect().Status(fiber.StatusFound).To(link)
	}
	return respond(c, 200, fiber.Map{"url": link, "expires_in": signedLinkExpirySeconds}, "")
}

const maxBatchImageItems = 60

func (a api) batchPublicImages(c fiber.Ctx) error {
	return a.batchImages(c, false, "", true)
}

func (a api) batchPrivateImages(c fiber.Ctx) error {
	isAdmin := c.Locals("account").(account).Role == "admin"
	businessID := ""
	if !isAdmin {
		actor, err := a.businessActor(c)
		if err != nil {
			return tradeError(c, err)
		}
		businessID = actor.BusinessID
	}
	return a.batchImages(c, isAdmin, businessID, false)
}

func (a api) batchImages(c fiber.Ctx, isAdmin bool, businessID string, publicOnly bool) error {
	var in struct {
		Items []struct {
			Kind string `json:"kind"`
			ID   string `json:"id"`
		} `json:"items"`
	}
	if !decodeJSON(c, &in) || len(in.Items) > maxBatchImageItems {
		return fail(c, 422, "VALIDATION_FAILED", "Permintaan tautan foto tidak valid.")
	}
	if a.store.pool == nil || a.storage == nil {
		return imageUnavailable(c)
	}

	profileSeen := make(map[string]struct{})
	productSeen := make(map[string]struct{})
	profileIDs := make([]string, 0)
	productIDs := make([]string, 0)
	for _, item := range in.Items {
		if !imageIDPattern.MatchString(item.ID) {
			continue
		}
		switch item.Kind {
		case "profile":
			if _, ok := profileSeen[item.ID]; !ok {
				profileSeen[item.ID] = struct{}{}
				profileIDs = append(profileIDs, item.ID)
			}
		case "product":
			if _, ok := productSeen[item.ID]; !ok {
				productSeen[item.ID] = struct{}{}
				productIDs = append(productIDs, item.ID)
			}
		}
	}
	if len(profileIDs) == 0 && len(productIDs) == 0 {
		return respond(c, 200, fiber.Map{"urls": map[string]string{}, "expires_in": signedLinkExpirySeconds}, "")
	}

	allowedObjects := make([]string, 0, len(profileIDs)+len(productIDs))
	if len(profileIDs) > 0 {
		var rows pgx.Rows
		var err error
		if publicOnly {
			rows, err = a.store.pool.Query(c.Context(), `SELECT DISTINCT b.image_id FROM lokama.businesses b
				JOIN lokama.profiles u ON u.user_id=b.owner_id
				WHERE b.image_id = ANY($1::text[]) AND b.visibility='public' AND u.status='active'`, profileIDs)
		} else if isAdmin {
			rows, err = a.store.pool.Query(c.Context(), `SELECT DISTINCT image_id FROM lokama.businesses WHERE image_id = ANY($1::text[])`, profileIDs)
		} else {
			rows, err = a.store.pool.Query(c.Context(), `SELECT DISTINCT image_id FROM lokama.businesses WHERE image_id = ANY($1::text[]) AND id=$2::uuid`, profileIDs, businessID)
		}
		if err != nil {
			return err
		}
		for rows.Next() {
			var id string
			if err := rows.Scan(&id); err != nil {
				rows.Close()
				return err
			}
			allowedObjects = append(allowedObjects, "profile/"+id)
		}
		rows.Close()
		if err := rows.Err(); err != nil {
			return err
		}
	}
	if len(productIDs) > 0 {
		var rows pgx.Rows
		var err error
		if publicOnly {
			rows, err = a.store.pool.Query(c.Context(), `SELECT DISTINCT p.image_id FROM lokama.products p
				JOIN lokama.businesses b ON b.id=p.business_id
				JOIN lokama.profiles u ON u.user_id=b.owner_id
				WHERE p.image_id = ANY($1::text[]) AND NOT p.archived AND p.visibility='public' AND b.visibility='public' AND u.status='active'`, productIDs)
		} else if isAdmin {
			rows, err = a.store.pool.Query(c.Context(), `SELECT DISTINCT image_id FROM lokama.products WHERE image_id = ANY($1::text[])`, productIDs)
		} else {
			rows, err = a.store.pool.Query(c.Context(), `SELECT DISTINCT p.image_id FROM lokama.products p
				WHERE p.image_id = ANY($1::text[]) AND (p.business_id=$2::uuid OR (NOT p.archived AND EXISTS (
					SELECT 1 FROM lokama.shipments s WHERE s.product_id=p.id AND s.retailer_id=$2::uuid AND s.available_quantity>0
				)))`, productIDs, businessID)
		}
		if err != nil {
			return err
		}
		for rows.Next() {
			var id string
			if err := rows.Scan(&id); err != nil {
				rows.Close()
				return err
			}
			allowedObjects = append(allowedObjects, "product/"+id)
		}
		rows.Close()
		if err := rows.Err(); err != nil {
			return err
		}
	}

	signed := a.storage.signedObjectLinks(c.Context(), imageBucket, allowedObjects)
	urls := make(map[string]string, len(signed))
	for object, link := range signed {
		// Convert "product/<id>" -> "product:<id>"
		if kind, id, ok := cutObjectKey(object); ok {
			urls[kind+":"+id] = link
		}
	}
	return respond(c, 200, fiber.Map{"urls": urls, "expires_in": signedLinkExpirySeconds}, "")
}

func cutObjectKey(object string) (string, string, bool) {
	for i := 0; i < len(object); i++ {
		if object[i] == '/' {
			return object[:i], object[i+1:], true
		}
	}
	return "", "", false
}

func (a api) signPublicImageMap(ctx context.Context, kind string, ids []string) map[string]string {
	if a.storage == nil || len(ids) == 0 || (kind != "profile" && kind != "product") {
		return nil
	}
	seen := make(map[string]struct{}, len(ids))
	objects := make([]string, 0, len(ids))
	for _, id := range ids {
		if !imageIDPattern.MatchString(id) {
			continue
		}
		if _, ok := seen[id]; !ok {
			seen[id] = struct{}{}
			objects = append(objects, kind+"/"+id)
		}
	}
	if len(objects) == 0 {
		return nil
	}
	signed := a.storage.signedObjectLinks(ctx, imageBucket, objects)
	if len(signed) == 0 {
		return nil
	}
	out := make(map[string]string, len(signed))
	for object, link := range signed {
		if _, id, ok := cutObjectKey(object); ok && link != "" {
			out[id] = link
		}
	}
	return out
}

func (a api) injectImageURLIntoJSONArray(ctx context.Context, kind, idField, urlField string, raw json.RawMessage) json.RawMessage {
	if a.storage == nil || len(raw) == 0 {
		return raw
	}
	var items []map[string]any
	if json.Unmarshal(raw, &items) != nil || len(items) == 0 {
		return raw
	}
	ids := make([]string, 0, len(items))
	for _, item := range items {
		if id, ok := item[idField].(string); ok && id != "" {
			ids = append(ids, id)
		}
	}
	urls := a.signPublicImageMap(ctx, kind, ids)
	if len(urls) == 0 {
		return raw
	}
	for _, item := range items {
		if id, ok := item[idField].(string); ok {
			if link := urls[id]; link != "" {
				item[urlField] = link
			}
		}
	}
	encoded, err := json.Marshal(items)
	if err != nil {
		return raw
	}
	return encoded
}

func (a api) injectImageURLIntoJSONObject(ctx context.Context, kind, idField, urlField string, raw json.RawMessage) json.RawMessage {
	if a.storage == nil || len(raw) == 0 {
		return raw
	}
	var item map[string]any
	if json.Unmarshal(raw, &item) != nil || item == nil {
		return raw
	}
	id, ok := item[idField].(string)
	if !ok || id == "" {
		return raw
	}
	urls := a.signPublicImageMap(ctx, kind, []string{id})
	if link := urls[id]; link != "" {
		item[urlField] = link
		if encoded, err := json.Marshal(item); err == nil {
			return encoded
		}
	}
	return raw
}

func (a api) injectImageURLIntoJSONItems(ctx context.Context, kind, idField, urlField string, items []json.RawMessage) []json.RawMessage {
	if a.storage == nil || len(items) == 0 {
		return items
	}
	parsed := make([]map[string]any, len(items))
	ids := make([]string, 0, len(items))
	for i, raw := range items {
		var m map[string]any
		if json.Unmarshal(raw, &m) == nil && m != nil {
			parsed[i] = m
			if id, ok := m[idField].(string); ok && id != "" {
				ids = append(ids, id)
			}
		}
	}
	urls := a.signPublicImageMap(ctx, kind, ids)
	if len(urls) == 0 {
		return items
	}
	for i, m := range parsed {
		if m == nil {
			continue
		}
		if id, ok := m[idField].(string); ok {
			if link := urls[id]; link != "" {
				m[urlField] = link
				if encoded, err := json.Marshal(m); err == nil {
					items[i] = encoded
				}
			}
		}
	}
	return items
}
