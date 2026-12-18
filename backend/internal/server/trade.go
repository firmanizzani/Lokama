package server

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"strings"

	"github.com/gofiber/fiber/v3"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

type tradeActor struct {
	UserID     string
	BusinessID string
}
type tradeMutation func(context.Context, pgx.Tx, tradeActor) (json.RawMessage, error)

func (a api) registerTrade(v1 fiber.Router) {
	v1.Get("/opportunities", a.publicOpportunities)
	v1.Get("/opportunities/me", a.authorize, a.ownOpportunities)
	v1.Post("/opportunities", a.authorize, a.createOpportunity)
	v1.Post("/opportunities/:id/:action", a.authorize, a.opportunityTransition)
	v1.Get("/applications", a.authorize, a.applications)
	v1.Post("/applications", a.authorize, a.createApplication)
	v1.Post("/applications/:id/comments", a.authorize, a.applicationComment)
	v1.Post("/applications/:id/decision", a.authorize, a.applicationDecision)
	v1.Get("/partnerships", a.authorize, a.partnerships)
	v1.Post("/partnerships/:id/agreements", a.authorize, a.proposeAgreement)
	v1.Post("/agreements/:id/accept", a.authorize, a.acceptAgreement)
	v1.Post("/partnerships/:id/end", a.authorize, a.endPartnership)
	v1.Get("/inventory/balances", a.authorize, a.inventory)
	v1.Get("/inventory/ledger", a.authorize, a.stockLedger)
	v1.Post("/inventory/opening-stock", a.authorize, a.openingStock)
	v1.Delete("/inventory/batches/:id", a.authorize, a.deleteStockBatch)
	v1.Get("/shipments", a.authorize, a.shipments)
	v1.Post("/shipments", a.authorize, a.dispatchShipment)
	v1.Post("/shipments/:id/receipts", a.authorize, a.receiveShipment)
}

func (a api) businessActor(c fiber.Ctx) (tradeActor, error) {
	user, ok := a.manager(c)
	if !ok {
		return tradeActor{}, fiber.NewError(403, "Akses khusus pengelola UMKM.")
	}
	actor := tradeActor{UserID: user.ID}
	if user.BusinessID == nil {
		return actor, fiber.NewError(409, "Buat profil usaha untuk melanjutkan.")
	}
	actor.BusinessID = *user.BusinessID
	return actor, nil
}

func readJSON(row pgx.Row) (json.RawMessage, error) {
	var value json.RawMessage
	err := row.Scan(&value)
	return value, err
}

func (a api) actorRead(c fiber.Ctx, sql string, args ...any) error {
	actor, err := a.businessActor(c)
	if err != nil {
		return tradeError(c, err)
	}
	result, err := readJSON(a.store.pool.QueryRow(c.Context(), sql, append([]any{actor.BusinessID}, args...)...))
	if err != nil {
		return tradeError(c, err)
	}
	return respond(c, 200, result, "")
}

func tradeError(c fiber.Ctx, err error) error {
	var status *fiber.Error
	var pgErr *pgconn.PgError
	switch {
	case errors.As(err, &status):
		return fail(c, status.Code, httpCode(status.Code), status.Message)
	case errors.Is(err, pgx.ErrNoRows):
		return fail(c, 404, "NOT_FOUND", "Data tidak ditemukan atau tidak dapat diakses.")
	case errors.As(err, &pgErr) && (pgErr.Code == "23505" || pgErr.Code == "40001" || pgErr.Code == "40P01"):
		return fail(c, 409, "STATE_CONFLICT", "Data sudah ada atau sedang berubah. Periksa riwayat dan coba lagi.")
	case errors.As(err, &pgErr) && (pgErr.Code == "23503" || pgErr.Code == "23514"):
		return fail(c, 422, "VALIDATION_FAILED", "Periksa data dan status sebelum melanjutkan.")
	default:
		return err
	}
}

func (a api) mutate(c fiber.Ctx, operation string, payload any, status int, change tradeMutation) error {
	actor, err := a.businessActor(c)
	if err != nil {
		return tradeError(c, err)
	}
	return a.mutateAs(c, actor, operation, payload, status, change)
}

func (a api) mutateAs(c fiber.Ctx, actor tradeActor, operation string, payload any, status int, change tradeMutation) error {
	key := c.Get("Idempotency-Key")
	if !uuidPattern.MatchString(key) {
		return fail(c, 400, "INVALID_REQUEST", "Kunci pengiriman tidak valid.")
	}
	raw, err := json.Marshal(payload)
	if err != nil {
		return err
	}
	hash := sha256.Sum256(raw)
	ctx := c.Context()
	tx, err := a.store.pool.Begin(ctx)
	if err != nil {
		return tradeError(c, err)
	}
	defer tx.Rollback(ctx)
	result, err := tx.Exec(ctx, `INSERT INTO lokama.operation_keys(actor_user_id,operation,key,request_hash)
 VALUES ($1::uuid,$2,$3::uuid,$4) ON CONFLICT DO NOTHING`, actor.UserID, operation, key, hash[:])
	if err != nil {
		return tradeError(c, err)
	}
	if result.RowsAffected() == 0 {
		saved, err := readJSON(tx.QueryRow(ctx, `SELECT response FROM lokama.operation_keys WHERE actor_user_id=$1::uuid
   AND operation=$2 AND key=$3::uuid AND request_hash=$4`, actor.UserID, operation, key, hash[:]))
		if errors.Is(err, pgx.ErrNoRows) {
			return fail(c, 409, "IDEMPOTENCY_CONFLICT", "Kunci pengiriman ini sudah digunakan untuk data berbeda.")
		}
		if err != nil {
			return tradeError(c, err)
		}
		return respond(c, status, saved, "")
	}
	response, err := change(ctx, tx, actor)
	if err != nil {
		return tradeError(c, err)
	}
	_, err = tx.Exec(ctx, `UPDATE lokama.operation_keys SET response=$4::jsonb WHERE actor_user_id=$1::uuid
  AND operation=$2 AND key=$3::uuid`, actor.UserID, operation, key, response)
	if err != nil {
		return tradeError(c, err)
	}
	if err = tx.Commit(ctx); err != nil {
		return tradeError(c, err)
	}
	return respond(c, status, response, "")
}

type opportunityInput struct {
	Seeking      string `json:"seeking"`
	Title        string `json:"title"`
	Category     string `json:"category"`
	Region       string `json:"region"`
	Quantity     int32  `json:"quantity"`
	Unit         string `json:"unit"`
	Schedule     string `json:"schedule"`
	Requirements string `json:"requirements"`
}

func (a api) publicOpportunities(c fiber.Ctx) error {
	if a.store.pool == nil {
		return fail(c, 503, "DEPENDENCY_UNAVAILABLE", "Peluang belum tersedia.")
	}
	q, category, region, seeking, cursor := strings.TrimSpace(c.Query("q")), c.Query("category"), strings.TrimSpace(c.Query("region")), c.Query("seeking"), c.Query("cursor")
	sortBy := c.Query("sort")
	if !validLength(q, 0, 100) || !validLength(region, 0, 80) || len(category) > 40 || (seeking != "" && seeking != "producer" && seeking != "retailer") ||
		(cursor != "" && !uuidPattern.MatchString(cursor)) {
		return fail(c, 400, "INVALID_REQUEST", "Filter peluang tidak valid.")
	}
	var order, after string
	switch sortBy {
	case "", "newest":
		order = "o.created_at DESC,o.id DESC"
		after = "(o.created_at,o.id) < (SELECT co.created_at,co.id FROM lokama.partnership_opportunities co WHERE co.id=NULLIF($5,'')::uuid)"
	case "oldest":
		order = "o.created_at ASC,o.id ASC"
		after = "(o.created_at,o.id) > (SELECT co.created_at,co.id FROM lokama.partnership_opportunities co WHERE co.id=NULLIF($5,'')::uuid)"
	case "name":
		order = "lower(o.title),o.id"
		after = "(lower(o.title),o.id) > (SELECT lower(co.title),co.id FROM lokama.partnership_opportunities co WHERE co.id=NULLIF($5,'')::uuid)"
	default:
		return fail(c, 400, "INVALID_REQUEST", "Urutan peluang tidak valid.")
	}
	rows, err := a.store.pool.Query(c.Context(), `SELECT o.id::text,to_jsonb(o)-'business_id'-'version'||jsonb_build_object('business_name',b.name,'business_slug',b.slug,'business_image_id',b.image_id)
 FROM lokama.partnership_opportunities o JOIN lokama.businesses b ON b.id=o.business_id JOIN lokama.profiles u ON u.user_id=b.owner_id
 WHERE o.status='published' AND b.visibility='public' AND u.status='active'
 AND ($1='' OR strpos(lower(o.title),lower($1))>0) AND ($2='' OR o.category=$2)
 AND ($3='' OR lower(o.region)=lower($3)) AND ($4='' OR o.seeking=$4) AND ($5='' OR `+after+`)
 ORDER BY `+order+` LIMIT 21`, q, category, region, seeking, cursor)
	if err != nil {
		return err
	}
	defer rows.Close()
	items := make([]json.RawMessage, 0, 21)
	next := ""
	more := false
	for rows.Next() {
		var id string
		var item json.RawMessage
		if err = rows.Scan(&id, &item); err != nil {
			return err
		}
		if len(items) == 20 {
			more = true
			break
		}
		next = id
		items = append(items, item)
	}
	if err = rows.Err(); err != nil {
		return err
	}
	if !more {
		next = ""
	}
	items = a.injectImageURLIntoJSONItems(c.Context(), "profile", "business_image_id", "business_image_url", items)
	return respond(c, 200, items, next)
}

func (a api) ownOpportunities(c fiber.Ctx) error {
	return a.actorRead(c, `SELECT COALESCE(jsonb_agg(to_jsonb(t)),'[]'::jsonb)
 FROM (SELECT * FROM lokama.partnership_opportunities WHERE business_id=$1::uuid ORDER BY created_at DESC LIMIT 100) t`)
}

func (a api) createOpportunity(c fiber.Ctx) error {
	if c.Locals("account").(account).Status != "active" {
		return fail(c, 403, "FORBIDDEN", "Akun sedang dalam pembatasan sementara oleh admin.")
	}
	var in opportunityInput
	if !decodeJSON(c, &in) || (in.Seeking != "producer" && in.Seeking != "retailer") || !validLength(in.Title, 3, 100) || !validLength(in.Region, 2, 80) ||
		!validLength(in.Unit, 1, 20) || !validLength(in.Schedule, 2, 120) || !validLength(in.Requirements, 0, 800) || len(in.Category) > 40 || in.Quantity < 1 || in.Quantity > 1000000 {
		return fail(c, 422, "VALIDATION_FAILED", "Lengkapi kebutuhan, wilayah, jumlah, satuan, dan jadwal.")
	}
	return a.mutate(c, "opportunity.create", in, 201, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		return readJSON(tx.QueryRow(ctx, `INSERT INTO lokama.partnership_opportunities AS o (business_id,seeking,title,category,region,quantity,unit,schedule,requirements)
   VALUES($1::uuid,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING to_jsonb(o)`, actor.BusinessID, in.Seeking, strings.TrimSpace(in.Title), in.Category,
			strings.TrimSpace(in.Region), in.Quantity, strings.TrimSpace(in.Unit), strings.TrimSpace(in.Schedule), in.Requirements))
	})
}

type versionInput struct {
	Version int64 `json:"expected_version"`
}

func (a api) opportunityTransition(c fiber.Ctx) error {
	id, action := c.Params("id"), c.Params("action")
	var in versionInput
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) || in.Version < 1 {
		return fail(c, 422, "VALIDATION_FAILED", "Versi peluang tidak valid.")
	}
	var from, to string
	switch action {
	case "publish":
		if c.Locals("account").(account).Status != "active" {
			return fail(c, 403, "FORBIDDEN", "Akun sedang dalam pembatasan sementara oleh admin.")
		}
		from, to = "draft", "published"
	case "close":
		from, to = "published", "closed"
	case "archive":
		from, to = "closed", "archived"
	default:
		return fail(c, 404, "NOT_FOUND", "Aksi peluang tidak tersedia.")
	}
	return a.mutate(c, "opportunity."+action+"."+id, in, 200, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		return readJSON(tx.QueryRow(ctx, `UPDATE lokama.partnership_opportunities o SET status=$4,version=o.version+1
   FROM lokama.businesses b WHERE b.id=o.business_id AND b.id=$1::uuid AND o.id=$2::uuid AND o.version=$3 AND o.status=$5
   AND ($4<>'published' OR (b.visibility='public' AND ((o.seeking='producer' AND b.accepts_consignment)
   OR (o.seeking='retailer' AND b.supplies_products)))) RETURNING to_jsonb(o)`, actor.BusinessID, id, in.Version, to, from))
	})
}

type applicationInput struct {
	TargetSlug    string `json:"target_slug"`
	ProductID     string `json:"product_id"`
	Role          string `json:"position"`
	OpportunityID string `json:"opportunity_id"`
	Quantity      int32  `json:"quantity"`
	Schedule      string `json:"schedule"`
	Note          string `json:"note"`
}

func (a api) createApplication(c fiber.Ctx) error {
	if c.Locals("account").(account).Status != "active" {
		return fail(c, 403, "FORBIDDEN", "Akun sedang dalam pembatasan sementara oleh admin.")
	}
	var in applicationInput
	if !decodeJSON(c, &in) || !uuidPattern.MatchString(in.ProductID) || len(in.TargetSlug) > 100 || !slugPattern.MatchString(in.TargetSlug) ||
		(in.Role != "producer" && in.Role != "retailer") || (in.OpportunityID != "" && !uuidPattern.MatchString(in.OpportunityID)) || in.Quantity < 1 || in.Quantity > 1000000 ||
		!validLength(in.Schedule, 2, 120) || !validLength(in.Note, 0, 800) {
		return fail(c, 422, "VALIDATION_FAILED", "Lengkapi produk, jumlah, jadwal dan posisi kemitraan.")
	}
	return a.mutate(c, "application.create", in, 201, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		var target string
		err := tx.QueryRow(ctx, `SELECT b.id::text FROM lokama.businesses b JOIN lokama.profiles u ON u.user_id=b.owner_id
   WHERE b.slug=$1 AND b.id<>$2::uuid AND b.visibility='public' AND u.status='active'
   AND (($3='producer' AND b.accepts_consignment) OR ($3='retailer' AND b.supplies_products))`, in.TargetSlug, actor.BusinessID, in.Role).Scan(&target)
		if err != nil {
			return nil, err
		}
		producer, retailer := actor.BusinessID, target
		if in.Role == "retailer" {
			producer, retailer = retailer, producer
		}
		if in.OpportunityID != "" {
			var found string
			err = tx.QueryRow(ctx, `SELECT id::text FROM lokama.partnership_opportunities WHERE id=$1::uuid AND business_id=$2::uuid AND status='published'
    AND seeking=$3 FOR SHARE`, in.OpportunityID, target, in.Role).Scan(&found)
			if err != nil {
				return nil, err
			}
		}
		return readJSON(tx.QueryRow(ctx, `INSERT INTO lokama.applications AS app (producer_id,retailer_id,product_id,initiated_by,opportunity_id,quantity,schedule,note)
   SELECT $1::uuid,$2::uuid,p.id,$4::uuid,NULLIF($5,'')::uuid,$6,$7,$8 FROM lokama.products p
   JOIN lokama.businesses b ON b.id=$4::uuid WHERE p.id=$3::uuid AND p.business_id=$1::uuid AND NOT p.archived
   AND (($4::uuid=$1::uuid AND b.supplies_products) OR ($4::uuid=$2::uuid AND b.accepts_consignment AND p.visibility='public'))
   AND NOT EXISTS (SELECT 1 FROM lokama.partnerships k WHERE k.producer_id=$1::uuid AND k.retailer_id=$2::uuid AND k.product_id=p.id AND k.status<>'ended')
   RETURNING to_jsonb(app)`, producer, retailer, in.ProductID, actor.BusinessID, in.OpportunityID, in.Quantity, in.Schedule, in.Note))
	})
}

func (a api) applications(c fiber.Ctx) error {
	return a.actorRead(c, `SELECT COALESCE(jsonb_agg(to_jsonb(t)),'[]'::jsonb) FROM (
 SELECT app.*,p.name AS product_name,p.category,p.unit,b.name AS producer_name,r.name AS retailer_name,$1::uuid AS viewer_id,
 peer.name AS partner_name,peer.slug AS partner_slug,peer.category AS partner_category,
 CASE WHEN peer.visibility='public' THEN peer.image_id END AS partner_image_id,
 (SELECT COALESCE(jsonb_agg(jsonb_build_object('body',body,'author_id',author_id,'created_at',created_at) ORDER BY created_at),'[]'::jsonb)
  FROM lokama.application_comments x WHERE x.application_id=app.id) AS comments
 FROM lokama.applications app JOIN lokama.products p ON p.id=app.product_id
 JOIN lokama.businesses b ON b.id=app.producer_id JOIN lokama.businesses r ON r.id=app.retailer_id
 JOIN lokama.businesses peer ON peer.id=CASE WHEN app.producer_id=$1::uuid THEN app.retailer_id ELSE app.producer_id END
 WHERE $1::uuid IN (app.producer_id,app.retailer_id) ORDER BY app.created_at DESC LIMIT 100) t`)
}

func (a api) applicationComment(c fiber.Ctx) error {
	id := c.Params("id")
	var in struct {
		Body string `json:"body"`
	}
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) || !validLength(strings.TrimSpace(in.Body), 1, 800) {
		return fail(c, 422, "VALIDATION_FAILED", "Masukkan komentar dengan panjang maksimal 800 karakter.")
	}
	return a.mutate(c, "application.comment."+id, in, 201, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		return readJSON(tx.QueryRow(ctx, `INSERT INTO lokama.application_comments AS c (application_id,author_id,body)
   SELECT id,$1::uuid,$3 FROM lokama.applications WHERE id=$2::uuid AND $1::uuid IN (producer_id,retailer_id)
   AND status='pending' RETURNING to_jsonb(c)`, actor.BusinessID, id, strings.TrimSpace(in.Body)))
	})
}

func (a api) applicationDecision(c fiber.Ctx) error {
	id := c.Params("id")
	var in struct {
		versionInput
		Decision string `json:"decision"`
	}
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) || in.Version < 1 ||
		(in.Decision != "accepted" && in.Decision != "rejected" && in.Decision != "withdrawn") {
		return fail(c, 422, "VALIDATION_FAILED", "Keputusan pengajuan tidak valid.")
	}
	return a.mutate(c, "application.decision."+id, in, 200, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		result, err := readJSON(tx.QueryRow(ctx, `UPDATE lokama.applications app SET status=$3,version=version+1
   WHERE id=$2::uuid AND status='pending' AND version=$4 AND $1::uuid IN (producer_id,retailer_id)
   AND ((initiated_by=$1::uuid AND $3='withdrawn') OR (initiated_by<>$1::uuid AND $3 IN ('accepted','rejected')))
   RETURNING to_jsonb(app)`, actor.BusinessID, id, in.Decision, in.Version))
		if err != nil {
			return nil, err
		}
		if in.Decision == "accepted" {
			_, err = tx.Exec(ctx, `INSERT INTO lokama.partnerships (application_id,producer_id,retailer_id,product_id)
    SELECT id,producer_id,retailer_id,product_id FROM lokama.applications WHERE id=$1::uuid`, id)
		}
		return result, err
	})
}
