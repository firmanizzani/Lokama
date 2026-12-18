package server

import (
	"errors"
	"encoding/json"
	"math"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

type productInput struct {
	Name       string `json:"name"`
	SKU        string `json:"sku"`
	Category   string `json:"category"`
	Unit       string `json:"unit"`
	Price      int64  `json:"price_amount"`
	Visibility string `json:"visibility"`
	Version    int64  `json:"expected_version"`
}

type product struct {
	ID         string  `json:"id"`
	Name       string  `json:"name"`
	SKU        string  `json:"sku"`
	Category   string  `json:"category"`
	Unit       string  `json:"unit"`
	Price      int64   `json:"price_amount"`
	Visibility string  `json:"visibility"`
	Archived   bool    `json:"archived"`
	Version    int64   `json:"version"`
	ImageID    *string `json:"image_id,omitempty"`
}

type catalogItem struct {
	ID           string    `json:"id"`
	Name         string    `json:"name"`
	Category     string    `json:"category"`
	Unit         string    `json:"unit"`
	BusinessName string    `json:"business_name"`
	BusinessSlug string    `json:"business_slug"`
	ImageID      *string   `json:"image_id,omitempty"`
	PublicPrice  *int64    `json:"public_price,omitempty"`
	CreatedAt    time.Time `json:"created_at"`
	ImageURL     string    `json:"image_url,omitempty" db:"-"`
}

const ownProductColumns = "p.id::text, p.name, p.sku, p.category, p.unit, p.price_amount, p.visibility, p.archived, p.version, p.image_id"

func scanProduct(row interface{ Scan(...any) error }) (product, error) {
	var p product
	err := row.Scan(&p.ID, &p.Name, &p.SKU, &p.Category, &p.Unit, &p.Price, &p.Visibility, &p.Archived, &p.Version, &p.ImageID)
	return p, err
}

func (a api) registerCatalog(v1 fiber.Router) {
	v1.Get("/categories", a.categories)
	v1.Get("/discovery/stats", a.discoveryStats)
	v1.Get("/discovery/cities", a.directoryCities)
	v1.Get("/map/businesses", a.mapBusinesses)
	v1.Get("/map/filters", a.mapFilters)
	v1.Patch("/businesses/me", a.authorize, a.updateBusiness)
	v1.Patch("/businesses/me/payment-account", a.authorize, a.updateBusinessPaymentAccount)
	v1.Post("/businesses/me/hide", a.authorize, a.hideBusiness)
	v1.Get("/products/public", a.catalog)
	v1.Get("/products", a.authorize, a.myProducts)
	v1.Post("/products", a.authorize, a.createProduct)
	v1.Patch("/products/:id", a.authorize, a.updateProduct)
	v1.Post("/products/:id/archive", a.authorize, a.archiveProduct)
	v1.Post("/products/:id/restore", a.authorize, a.restoreProduct)
	v1.Delete("/products/:id", a.authorize, a.deleteProduct)
}

func (a api) manager(c fiber.Ctx) (account, bool) {
	user := c.Locals("account").(account)
	return user, user.Role == "business_manager"
}

func catalogError(c fiber.Ctx, err error) error {
	var pgErr *pgconn.PgError
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		return fail(c, 409, "VERSION_CONFLICT", "Data belum tersedia atau sudah diubah. Muat ulang untuk melanjutkan.")
	case errors.As(err, &pgErr) && pgErr.Code == "23505":
		return fail(c, 409, "DUPLICATE_SKU", "SKU sudah digunakan di usaha ini.")
	case errors.As(err, &pgErr) && (pgErr.Code == "23503" || pgErr.Code == "23514"):
		return fail(c, 422, "VALIDATION_FAILED", "Periksa kategori dan nilai yang dimasukkan.")
	default:
		return err
	}
}

func (a api) discoveryStats(c fiber.Ctx) error {
	if a.store.pool == nil {
		return fail(c, 503, "DEPENDENCY_UNAVAILABLE", "Statistik direktori belum tersedia.")
	}
	data, err := readJSON(a.store.pool.QueryRow(c.Context(), `WITH public_businesses AS (
  SELECT b.id,b.city FROM lokama.businesses b JOIN lokama.profiles u ON u.user_id=b.owner_id
  WHERE b.visibility='public' AND u.status='active'
 )
 SELECT jsonb_build_object(
  'businesses',(SELECT count(*) FROM public_businesses),
  'products',(SELECT count(*) FROM lokama.products p JOIN public_businesses b ON b.id=p.business_id WHERE p.visibility='public' AND NOT p.archived),
  'partnerships',(SELECT count(*) FROM lokama.partnerships k JOIN public_businesses a ON a.id=k.producer_id JOIN public_businesses b ON b.id=k.retailer_id WHERE k.status='active'),
  'cities',(SELECT count(DISTINCT lower(trim(city))) FROM public_businesses)
 )`))
	if err != nil {
		return err
	}
	return respond(c, 200, data, "")
}

func (a api) directoryCities(c fiber.Ctx) error {
	if a.store.pool == nil {
		return fail(c, 503, "DEPENDENCY_UNAVAILABLE", "Pilihan kota belum tersedia.")
	}
	data, err := readJSON(a.store.pool.QueryRow(c.Context(), `SELECT COALESCE(jsonb_agg(city ORDER BY lower(city)),'[]'::jsonb) FROM (
 SELECT min(trim(b.city)) AS city`+directoryTable+` GROUP BY lower(trim(b.city))) cities`))
	if err != nil {
		return err
	}
	return respond(c, 200, data, "")
}

func (a api) categories(c fiber.Ctx) error {
	if a.store.pool == nil {
		return fail(c, 503, "DEPENDENCY_UNAVAILABLE", "Kategori belum tersedia.")
	}
	type category struct {
		Code  string `json:"code"`
		Label string `json:"label"`
	}
	rows, err := a.store.pool.Query(c.Context(), "SELECT code, label FROM lokama.categories ORDER BY label")
	if err != nil {
		return err
	}
	items, err := pgx.CollectRows(rows, pgx.RowToStructByPos[category])
	if err != nil {
		return err
	}
	return respond(c, 200, items, "")
}

func (a api) myProducts(c fiber.Ctx) error {
	user, ok := a.manager(c)
	if !ok {
		return fail(c, 403, "FORBIDDEN", "Akses khusus pengelola UMKM.")
	}
	cursor := c.Query("cursor")
	if cursor != "" && !uuidPattern.MatchString(cursor) {
		return fail(c, 400, "INVALID_REQUEST", "Halaman katalog tidak valid.")
	}
	rows, err := a.store.pool.Query(c.Context(), `SELECT `+ownProductColumns+` FROM lokama.products p
 JOIN lokama.businesses b ON b.id=p.business_id WHERE b.owner_id=$1::uuid AND
 ($2='' OR p.id > NULLIF($2,'')::uuid) ORDER BY p.id LIMIT 21`, user.ID, cursor)
	if err != nil {
		return err
	}
	items, err := pgx.CollectRows(rows, func(r pgx.CollectableRow) (product, error) { return scanProduct(r) })
	if err != nil {
		return err
	}
	next := ""
	if len(items) > 20 {
		items = items[:20]
		next = items[19].ID
	}
	return respond(c, 200, items, next)
}

func readProduct(c fiber.Ctx) (productInput, bool) {
	var p productInput
	if !decodeJSON(c, &p) {
		return p, false
	}
	p.Name = strings.TrimSpace(p.Name)
	p.SKU = strings.ToUpper(strings.TrimSpace(p.SKU))
	p.Unit = strings.TrimSpace(p.Unit)
	return p, validLength(p.Name, 2, 90) && validLength(p.SKU, 1, 40) && validLength(p.Unit, 1, 20) &&
		len(p.Category) <= 40 && slugPattern.MatchString(p.Category) && p.Price >= 0 && p.Price <= 1000000000 &&
		(p.Visibility == "private" || p.Visibility == "public")
}

func (a api) createProduct(c fiber.Ctx) error {
	user, ok := a.manager(c)
	if !ok {
		return fail(c, 403, "FORBIDDEN", "Akses khusus pengelola UMKM.")
	}
	input, valid := readProduct(c)
	if !valid {
		return fail(c, 422, "VALIDATION_FAILED", "Lengkapi nama produk, SKU, kategori, satuan, dan harga.")
	}
	row := a.store.pool.QueryRow(c.Context(), `INSERT INTO lokama.products AS p
 (business_id,name,sku,category,unit,price_amount,visibility)
 SELECT id,$2,$3,$4,$5,$6,$7 FROM lokama.businesses WHERE owner_id=$1::uuid
 RETURNING `+ownProductColumns, user.ID, input.Name, input.SKU, input.Category, input.Unit, input.Price, input.Visibility)
	result, err := scanProduct(row)
	if err != nil {
		return catalogError(c, err)
	}
	return respond(c, 201, result, "")
}

func (a api) updateProduct(c fiber.Ctx) error {
	user, ok := a.manager(c)
	if !ok {
		return fail(c, 403, "FORBIDDEN", "Akses khusus pengelola UMKM.")
	}
	input, valid := readProduct(c)
	id := c.Params("id")
	if !valid || input.Version < 1 || !uuidPattern.MatchString(id) {
		return fail(c, 422, "VALIDATION_FAILED", "Data atau versi produk tidak valid.")
	}
	row := a.store.pool.QueryRow(c.Context(), `UPDATE lokama.products p SET name=$3,sku=$4,category=$5,unit=$6,
 price_amount=$7,visibility=$8,version=p.version+1 FROM lokama.businesses b WHERE b.id=p.business_id AND
 b.owner_id=$1::uuid AND p.id=$2::uuid AND p.version=$9 AND NOT p.archived RETURNING `+ownProductColumns,
		user.ID, id, input.Name, input.SKU, input.Category, input.Unit, input.Price, input.Visibility, input.Version)
	result, err := scanProduct(row)
	if err != nil {
		return catalogError(c, err)
	}
	return respond(c, 200, result, "")
}

func (a api) archiveProduct(c fiber.Ctx) error {
	user, ok := a.manager(c)
	if !ok {
		return fail(c, 403, "FORBIDDEN", "Akses khusus pengelola UMKM.")
	}
	var input struct {
		Version int64 `json:"expected_version"`
	}
	id := c.Params("id")
	if !decodeJSON(c, &input) || input.Version < 1 || !uuidPattern.MatchString(id) {
		return fail(c, 422, "VALIDATION_FAILED", "Versi produk tidak valid.")
	}
	row := a.store.pool.QueryRow(c.Context(), `UPDATE lokama.products p SET archived=true, visibility='private', version=p.version+1
 FROM lokama.businesses b WHERE b.id=p.business_id AND b.owner_id=$1::uuid AND p.id=$2::uuid AND p.version=$3 AND NOT p.archived
 RETURNING `+ownProductColumns, user.ID, id, input.Version)
	result, err := scanProduct(row)
	if err != nil {
		return catalogError(c, err)
	}
	return respond(c, 200, result, "")
}

func (a api) restoreProduct(c fiber.Ctx) error {
	user, ok := a.manager(c)
	if !ok {
		return fail(c, 403, "FORBIDDEN", "Akses khusus pengelola UMKM.")
	}
	var input struct {
		Version    int64  `json:"expected_version"`
		Visibility string `json:"visibility"`
	}
	id := c.Params("id")
	if !decodeJSON(c, &input) || input.Version < 1 || !uuidPattern.MatchString(id) {
		return fail(c, 422, "VALIDATION_FAILED", "Versi produk tidak valid.")
	}
	visibility := input.Visibility
	if visibility == "" {
		visibility = "public"
	}
	if visibility != "public" && visibility != "private" {
		return fail(c, 422, "VALIDATION_FAILED", "Visibilitas produk tidak valid.")
	}
	row := a.store.pool.QueryRow(c.Context(), `UPDATE lokama.products p SET archived=false, visibility=$4, version=p.version+1
 FROM lokama.businesses b WHERE b.id=p.business_id AND b.owner_id=$1::uuid AND p.id=$2::uuid AND p.version=$3 AND p.archived
 RETURNING `+ownProductColumns, user.ID, id, input.Version, visibility)
	result, err := scanProduct(row)
	if err != nil {
		return catalogError(c, err)
	}
	return respond(c, 200, result, "")
}

func (a api) deleteProduct(c fiber.Ctx) error {
	user, ok := a.manager(c)
	if !ok {
		return fail(c, 403, "FORBIDDEN", "Akses khusus pengelola UMKM.")
	}
	id := c.Params("id")
	if !uuidPattern.MatchString(id) {
		return fail(c, 422, "VALIDATION_FAILED", "Produk tidak valid.")
	}
	var expectedVersion int64
	if raw := strings.TrimSpace(c.Query("expected_version")); raw != "" {
		parsed, err := strconv.ParseInt(raw, 10, 64)
		if err != nil || parsed < 1 {
			return fail(c, 422, "VALIDATION_FAILED", "Versi produk tidak valid.")
		}
		expectedVersion = parsed
	}
	var imageID string
	err := a.store.pool.QueryRow(c.Context(), `DELETE FROM lokama.products p
 USING lokama.businesses b WHERE b.id=p.business_id AND b.owner_id=$1::uuid AND p.id=$2::uuid
 AND ($3::bigint = 0 OR p.version=$3)
 RETURNING COALESCE(p.image_id,'')`, user.ID, id, expectedVersion).Scan(&imageID)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23503" {
			return fail(c, 409, "STATE_CONFLICT", "Produk tidak bisa dihapus karena sudah memiliki riwayat stok, kemitraan, atau penjualan. Gunakan Arsipkan untuk menyembunyikannya.")
		}
		if errors.Is(err, pgx.ErrNoRows) {
			if expectedVersion > 0 {
				return fail(c, 409, "VERSION_CONFLICT", "Data belum tersedia atau sudah diubah. Muat ulang untuk melanjutkan.")
			}
			return fail(c, 404, "NOT_FOUND", "Produk tidak ditemukan.")
		}
		return err
	}
	if imageID != "" && a.storage != nil {
		a.removeImage(c.Context(), "product", imageID)
	}
	return respond(c, 200, fiber.Map{"id": id, "deleted": true}, "")
}

func (a api) catalog(c fiber.Ctx) error {
	if a.store.pool == nil {
		return fail(c, 503, "DEPENDENCY_UNAVAILABLE", "Katalog belum tersedia.")
	}
	q, category, owner, city, cursor := strings.TrimSpace(c.Query("q")), c.Query("category"), c.Query("business"), strings.TrimSpace(c.Query("city")), c.Query("cursor")
	sortBy := c.Query("sort")
	minimum, minErr := strconv.ParseInt(c.Query("min_price", "0"), 10, 64)
	maximum, maxErr := strconv.ParseInt(c.Query("max_price", "0"), 10, 64)
	if !validLength(q, 0, 100) || len(category) > 40 || len(owner) > 100 || !validLength(city, 0, 70) ||
		(cursor != "" && !uuidPattern.MatchString(cursor)) || minErr != nil || maxErr != nil ||
		minimum < 0 || minimum > 1_000_000_000 || maximum < 0 || maximum > 1_000_000_000 ||
		(maximum != 0 && maximum < minimum) {
		return fail(c, 400, "INVALID_REQUEST", "Filter katalog tidak valid.")
	}
	var order, after string
	switch sortBy {
	case "", "newest":
		order = "p.created_at DESC,p.id DESC"
		after = "(p.created_at,p.id) < (SELECT cp.created_at,cp.id FROM lokama.products cp WHERE cp.id=NULLIF($4,'')::uuid)"
	case "oldest":
		order = "p.created_at ASC,p.id ASC"
		after = "(p.created_at,p.id) > (SELECT cp.created_at,cp.id FROM lokama.products cp WHERE cp.id=NULLIF($4,'')::uuid)"
	case "name":
		order = "lower(p.name),p.id"
		after = "(lower(p.name),p.id) > (SELECT lower(cp.name),cp.id FROM lokama.products cp WHERE cp.id=NULLIF($4,'')::uuid)"
	default:
		return fail(c, 400, "INVALID_REQUEST", "Urutan katalog tidak valid.")
	}
	rows, err := a.store.pool.Query(c.Context(), `SELECT p.id::text,p.name,p.category,p.unit,b.name,b.slug,p.image_id,
 NULLIF(p.price_amount,0) AS public_price,p.created_at FROM lokama.products p
 JOIN lokama.businesses b ON b.id=p.business_id JOIN lokama.profiles u ON u.user_id=b.owner_id
 WHERE b.visibility='public' AND u.status='active' AND p.visibility='public' AND p.moderation_status='published' AND NOT p.archived
 AND ($1='' OR strpos(lower(p.name),lower($1))>0 OR strpos(lower(b.name),lower($1))>0)
 AND ($2='' OR p.category=$2) AND ($3='' OR b.slug=$3)
 AND ($5::bigint=0 OR p.price_amount >= $5) AND ($6::bigint=0 OR p.price_amount BETWEEN 1 AND $6)
 AND ($7='' OR strpos(lower(b.city),lower($7))>0)
 AND ($4='' OR `+after+`)
 ORDER BY `+order+` LIMIT 21`, q, category, owner, cursor, minimum, maximum, city)
	if err != nil {
		return err
	}
	items, err := pgx.CollectRows(rows, pgx.RowToStructByPos[catalogItem])
	if err != nil {
		return err
	}
	next := ""
	if len(items) > 20 {
		items = items[:20]
		next = items[19].ID
	}
	imageIDs := make([]string, 0, len(items))
	for _, item := range items {
		if item.ImageID != nil && *item.ImageID != "" {
			imageIDs = append(imageIDs, *item.ImageID)
		}
	}
	if urls := a.signPublicImageMap(c.Context(), "product", imageIDs); urls != nil {
		for i := range items {
			if items[i].ImageID != nil {
				items[i].ImageURL = urls[*items[i].ImageID]
			}
		}
	}
	return respond(c, 200, items, next)
}

type mapPoint struct {
	PublicStreetAddress string    `json:"public_street_address"`
	Slug                string    `json:"slug"`
	Name                string    `json:"name"`
	City                string    `json:"city"`
	Latitude            float64   `json:"public_latitude"`
	Longitude           float64   `json:"public_longitude"`
	Category            string    `json:"category"`
	ImageID             *string   `json:"image_id,omitempty"`
	Producer            bool      `json:"supplies_products"`
	Retailer            bool      `json:"accepts_consignment"`
	CreatedAt           time.Time `json:"created_at"`
	ImageURL            string    `json:"image_url,omitempty" db:"-"`
}

type publicMapCache struct {
	mu            sync.Mutex
	points        []mapPoint
	pointsUntil   time.Time
	filters       json.RawMessage
	filtersUntil  time.Time
}

const mapCacheTTL = 60 * time.Second

func newPublicMapCache() *publicMapCache {
	return &publicMapCache{}
}

func (a api) invalidateMapCache() {
	if a.mapCache == nil {
		return
	}
	a.mapCache.mu.Lock()
	a.mapCache.points = nil
	a.mapCache.pointsUntil = time.Time{}
	a.mapCache.filters = nil
	a.mapCache.filtersUntil = time.Time{}
	a.mapCache.mu.Unlock()
}

func (a api) mapBusinesses(c fiber.Ctx) error {
	if a.store.pool == nil {
		return fail(c, 503, "DEPENDENCY_UNAVAILABLE", "Peta belum tersedia.")
	}
	q, city, position, category := strings.TrimSpace(c.Query("q")), strings.TrimSpace(c.Query("city")), c.Query("position"), c.Query("category")
	bbox := c.Query("bbox")
	if !validLength(q, 0, 100) || !validLength(city, 0, 70) || len(category) > 40 || (position != "" && position != "producer" && position != "retailer") {
		return fail(c, 400, "INVALID_REQUEST", "Filter peta tidak valid.")
	}
	isDefault := q == "" && city == "" && position == "" && category == "" && bbox == ""
	if isDefault && a.mapCache != nil {
		a.mapCache.mu.Lock()
		if a.mapCache.points != nil && time.Now().Before(a.mapCache.pointsUntil) {
			cached := a.mapCache.points
			a.mapCache.mu.Unlock()
			return respond(c, 200, cached, "")
		}
		a.mapCache.mu.Unlock()
	}
	bounds := [4]float64{94.8, -11.5, 141.2, 6.1}
	if bbox != "" {
		values := strings.Split(bbox, ",")
		if len(values) != 4 {
			return fail(c, 400, "INVALID_REQUEST", "Batas peta tidak valid.")
		}
		for i, part := range values {
			value, err := strconv.ParseFloat(part, 64)
			if err != nil || math.IsNaN(value) || math.IsInf(value, 0) {
				return fail(c, 400, "INVALID_REQUEST", "Batas peta tidak valid.")
			}
			bounds[i] = value
		}
		if bounds[0] > bounds[2] || bounds[1] > bounds[3] {
			return fail(c, 400, "INVALID_REQUEST", "Batas peta tidak valid.")
		}
	}
	rows, err := a.store.pool.Query(c.Context(), `SELECT b.public_street_address,b.slug,b.name,b.city,b.public_latitude,b.public_longitude,b.category,b.image_id,b.supplies_products,b.accepts_consignment,b.created_at`+directoryTable+directoryFilter+`
 AND b.public_longitude BETWEEN $5 AND $7 AND b.public_latitude BETWEEN $6 AND $8 ORDER BY b.slug LIMIT 100`,
		q, city, position, category, bounds[0], bounds[1], bounds[2], bounds[3])
	if err != nil {
		return err
	}
	items, err := pgx.CollectRows(rows, pgx.RowToStructByPos[mapPoint])
	if err != nil {
		return err
	}
	if items == nil {
		items = []mapPoint{}
	}
	imageIDs := make([]string, 0, len(items))
	for _, item := range items {
		if item.ImageID != nil && *item.ImageID != "" {
			imageIDs = append(imageIDs, *item.ImageID)
		}
	}
	if urls := a.signPublicImageMap(c.Context(), "profile", imageIDs); urls != nil {
		for i := range items {
			if items[i].ImageID != nil {
				items[i].ImageURL = urls[*items[i].ImageID]
			}
		}
	}
	if isDefault && a.mapCache != nil {
		a.mapCache.mu.Lock()
		a.mapCache.points = items
		a.mapCache.pointsUntil = time.Now().Add(mapCacheTTL)
		a.mapCache.mu.Unlock()
	}
	return respond(c, 200, items, "")
}

func (a api) mapFilters(c fiber.Ctx) error {
	if a.store.pool == nil {
		return fail(c, 503, "DEPENDENCY_UNAVAILABLE", "Filter peta belum tersedia.")
	}
	if a.mapCache != nil {
		a.mapCache.mu.Lock()
		if a.mapCache.filters != nil && time.Now().Before(a.mapCache.filtersUntil) {
			cached := a.mapCache.filters
			a.mapCache.mu.Unlock()
			return respond(c, 200, cached, "")
		}
		a.mapCache.mu.Unlock()
	}
	data, err := readJSON(a.store.pool.QueryRow(c.Context(), `WITH mapped AS (
	 SELECT trim(b.city) AS city,b.category`+directoryTable+`
	 AND b.public_latitude IS NOT NULL AND b.public_longitude IS NOT NULL
	)
	SELECT jsonb_build_object(
	 'cities',COALESCE((SELECT jsonb_agg(city ORDER BY lower(city)) FROM
	  (SELECT min(city) AS city FROM mapped GROUP BY lower(city)) cities),'[]'::jsonb),
	 'categories',COALESCE((SELECT jsonb_agg(jsonb_build_object('code',code,'label',label) ORDER BY label)
	  FROM lokama.categories WHERE code IN (SELECT category FROM mapped)),'[]'::jsonb)
	)`))
	if err != nil {
		return err
	}
	if a.mapCache != nil {
		a.mapCache.mu.Lock()
		a.mapCache.filters = data
		a.mapCache.filtersUntil = time.Now().Add(mapCacheTTL)
		a.mapCache.mu.Unlock()
	}
	return respond(c, 200, data, "")
}

func validPublicPoint(latitude, longitude *float64) bool {
	if latitude == nil || longitude == nil {
		return latitude == nil && longitude == nil
	}
	return *latitude >= -11.5 && *latitude <= 6.1 && *longitude >= 94.8 && *longitude <= 141.2
}

func (a api) updateBusiness(c fiber.Ctx) error {
	user, ok := a.manager(c)
	if !ok {
		return fail(c, 403, "FORBIDDEN", "Akses khusus pengelola UMKM.")
	}
	var input struct {
		businessInput
		businessContactInput
		StreetAddress       *string  `json:"street_address"`
		PublicStreetAddress *string  `json:"public_street_address"`
		Category            string   `json:"category"`
		Latitude            *float64 `json:"public_latitude"`
		Longitude           *float64 `json:"public_longitude"`
		Version             int64    `json:"expected_version"`
	}
	if !decodeJSON(c, &input) {
		return fail(c, 400, "INVALID_REQUEST", "Profil tidak valid.")
	}
	input.Name = strings.TrimSpace(input.Name)
	input.City = strings.TrimSpace(input.City)
	input.Description = strings.TrimSpace(input.Description)
	if !input.businessContactInput.valid() {
		return fail(c, 422, "VALIDATION_FAILED", "Periksa nama pemilik, nomor telepon, dan visibilitas kontak.")
	}
	if input.Version < 1 || !validLength(input.Name, 2, 90) || !validLength(input.City, 2, 70) || !validLength(input.Description, 0, 500) ||
		(!input.Producer && !input.Retailer) || len(input.Category) > 40 || !slugPattern.MatchString(input.Category) ||
		!validPublicPoint(input.Latitude, input.Longitude) {
		return fail(c, 422, "VALIDATION_FAILED", "Periksa nama, kota, kategori, dan koordinat publik yang diisi.")
	}
	if input.StreetAddress != nil {
		*input.StreetAddress = strings.TrimSpace(*input.StreetAddress)
		if *input.StreetAddress != "" && !validLength(*input.StreetAddress, 3, 180) {
			return fail(c, 422, "VALIDATION_FAILED", "Periksa nama jalan yang diisi.")
		}
		if *input.StreetAddress != "" && input.Latitude == nil {
			return fail(c, 422, "VALIDATION_FAILED", "Pilih koordinat untuk alamat usaha yang diisi.")
		}
	}
	var result business
	if input.PublicStreetAddress != nil {
		*input.PublicStreetAddress = strings.TrimSpace(*input.PublicStreetAddress)
		if *input.PublicStreetAddress != "" && (!validLength(*input.PublicStreetAddress, 3, 180) || input.Latitude == nil) {
			return fail(c, 422, "VALIDATION_FAILED", "Isi nama jalan publik dan koordinat lokasi usaha.")
		}
	}
	err := a.store.pool.QueryRow(c.Context(), `UPDATE lokama.businesses b SET name=$2,city=$3,description=$4,supplies_products=$5,
 accepts_consignment=$6,category=$7,public_latitude=$8,public_longitude=$9,street_address=COALESCE($11, b.street_address),
 owner_name=COALESCE($12,b.owner_name),owner_phone=COALESCE($13,b.owner_phone),owner_phone_visibility=COALESCE($14,b.owner_phone_visibility),public_street_address=COALESCE($15,b.public_street_address),version=b.version+1
 WHERE owner_id=$1::uuid AND version=$10 RETURNING `+businessColumns,
		user.ID, input.Name, input.City, input.Description, input.Producer, input.Retailer, input.Category, input.Latitude, input.Longitude, input.Version, input.StreetAddress, input.OwnerName, input.OwnerPhone, input.PhoneVisibility, input.PublicStreetAddress).Scan(result.fields()...)
	if err != nil {
		return catalogError(c, err)
	}
	a.invalidateMapCache()
	return respond(c, 200, result, "")
}

func (a api) hideBusiness(c fiber.Ctx) error {
	user, ok := a.manager(c)
	if !ok {
		return fail(c, 403, "FORBIDDEN", "Akses khusus pengelola UMKM.")
	}
	var input struct {
		Version int64 `json:"expected_version"`
	}
	if !decodeJSON(c, &input) || input.Version < 1 {
		return fail(c, 422, "VALIDATION_FAILED", "Versi profil tidak valid.")
	}
	var result business
	err := a.store.pool.QueryRow(c.Context(), `UPDATE lokama.businesses b SET visibility='private',version=version+1
 WHERE b.owner_id=$1::uuid AND b.version=$2 AND b.visibility='public' RETURNING `+businessColumns,
		user.ID, input.Version).Scan(result.fields()...)
	if err != nil {
		return catalogError(c, err)
	}
	a.invalidateMapCache()
	return respond(c, 200, result, "")
}

func (a api) updateBusinessPaymentAccount(c fiber.Ctx) error {
	user, ok := a.manager(c)
	if !ok {
		return fail(c, 403, "FORBIDDEN", "Akses khusus pengelola UMKM.")
	}
	var input struct {
		BankName      string `json:"payment_bank_name"`
		AccountNumber string `json:"payment_account_number"`
		AccountHolder string `json:"payment_account_holder"`
		QrisID        string `json:"qris_merchant_id"`
	}
	if !decodeJSON(c, &input) {
		return fail(c, 400, "INVALID_REQUEST", "Data rekening pembayaran tidak valid.")
	}
	input.BankName = strings.TrimSpace(input.BankName)
	input.AccountNumber = strings.TrimSpace(input.AccountNumber)
	input.AccountHolder = strings.TrimSpace(input.AccountHolder)
	input.QrisID = strings.TrimSpace(input.QrisID)
	if !validLength(input.BankName, 0, 40) || !validLength(input.AccountNumber, 0, 32) ||
		!validLength(input.AccountHolder, 0, 90) || !validLength(input.QrisID, 0, 40) {
		return fail(c, 422, "VALIDATION_FAILED", "Panjang data rekening atau NMID QRIS melebihi batas.")
	}
	for _, r := range input.AccountNumber {
		if !((r >= '0' && r <= '9') || r == ' ' || r == '-') {
			return fail(c, 422, "VALIDATION_FAILED", "Nomor rekening hanya boleh berisi angka, spasi, atau tanda hubung.")
		}
	}
	if input.AccountNumber != "" && (input.BankName == "" || input.AccountHolder == "") {
		return fail(c, 422, "VALIDATION_FAILED", "Lengkapi nama bank dan nama pemilik rekening.")
	}
	var result business
	err := a.store.pool.QueryRow(c.Context(), `UPDATE lokama.businesses b
 SET payment_bank_name=$2, payment_account_number=$3, payment_account_holder=$4, qris_merchant_id=$5, version=b.version+1
 WHERE b.owner_id=$1::uuid RETURNING `+businessColumns,
		user.ID, input.BankName, input.AccountNumber, input.AccountHolder, input.QrisID).Scan(result.fields()...)
	if err != nil {
		return catalogError(c, err)
	}
	return respond(c, 200, result, "")
}
