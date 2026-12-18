package server

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log"
	"math"
	"net/http"
	"net/url"
	"os"
	"regexp"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/gofiber/fiber/v3"
	"github.com/gofiber/fiber/v3/middleware/requestid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

var slugPattern = regexp.MustCompile(`^[a-z0-9]+(-[a-z0-9]+)*$`)

type api struct {
	storage        *storageClient
	mapCache       *publicMapCache
	sandboxEnabled bool
	auth           authenticator
	store          store
	assistant      assistantProvider
	aiStore        assistantDataStore
	accountLookup  func(context.Context, identity, bool) (account, error)
	nowFunc        func() time.Time
	recordEnabled  bool
	analyzeEnabled bool
}

func FromEnvironment() (*fiber.App, error) {
	var pool *pgxpool.Pool
	if dsn := strings.TrimSpace(os.Getenv("DATABASE_URL")); dsn != "" {
		cfg, err := pgxpool.ParseConfig(dsn)
		if err != nil {
			return nil, errors.New("DATABASE_URL tidak valid")
		}
		cfg.MaxConns = min(cfg.MaxConns, 4)
		cfg.MinConns = 0
		cfg.ConnConfig.ConnectTimeout = 3 * time.Second
		cfg.ConnConfig.DefaultQueryExecMode = pgx.QueryExecModeExec
		pool, err = pgxpool.NewWithConfig(context.Background(), cfg)
		if err != nil {
			return nil, errors.New("gagal menyiapkan pool database")
		}
	}
	endpoint := strings.TrimRight(strings.TrimSpace(os.Getenv("SUPABASE_URL")), "/")
	if endpoint != "" {
		parsed, err := url.Parse(endpoint)
		if err != nil || parsed.Host == "" || parsed.User != nil || parsed.RawQuery != "" || parsed.Path != "" || parsed.Fragment != "" ||
			(parsed.Scheme != "https" && !(os.Getenv("APP_ENV") == "local" && parsed.Scheme == "http" && (parsed.Hostname() == "localhost" || parsed.Hostname() == "127.0.0.1"))) {
			return nil, errors.New("SUPABASE_URL tidak valid")
		}
		endpoint += "/auth/v1/user"
	}
	auth := supabaseAuth{endpoint: endpoint, key: os.Getenv("SUPABASE_PUBLISHABLE_KEY"), client: &http.Client{
		Timeout:       3 * time.Second,
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}}
	return newApp(newCachedAuth(auth), pool), nil
}

func newApp(auth authenticator, pool *pgxpool.Pool) *fiber.App {
	a := api{
		auth:           auth,
		store:          store{pool},
		assistant:      configuredAssistant(),
		storage:        configuredStorage(),
		mapCache:       newPublicMapCache(),
		sandboxEnabled: os.Getenv("EXPANSION_SANDBOX") == "true",
		recordEnabled:  os.Getenv("AI_RECORD_ENABLED") == "true",
		analyzeEnabled: os.Getenv("AI_ANALYZE_ENABLED") == "true",
	}
	if pool != nil {
		a.aiStore = pgAssistantStore{pool: pool, dailyLimit: configuredAssistantDailyLimit()}
	}
	return newAppWithAPI(a)
}

func newAppWithAPI(a api) *fiber.App {
	app := fiber.New(fiber.Config{BodyLimit: 2 << 20, ReadBufferSize: 32 << 10, ReadTimeout: 8 * time.Second, WriteTimeout: 30 * time.Second,
		ErrorHandler: func(c fiber.Ctx, err error) error {
			var httpError *fiber.Error
			if errors.As(err, &httpError) {
				return fail(c, httpError.Code, httpCode(httpError.Code), "Permintaan tidak dapat diproses.")
			}
			var pgError *pgconn.PgError
			if errors.As(err, &pgError) {
				log.Printf("request_id=%s sqlstate=%s", requestid.FromContext(c), pgError.Code)
			} else {
				log.Printf("request_id=%s error_type=%T", requestid.FromContext(c), err)
			}
			return fail(c, 500, "INTERNAL_ERROR", "Terjadi kesalahan pada layanan.")
		},
	})
	app.Use(requestid.New())
	app.Use(func(c fiber.Ctx) error {
		timeout := 6 * time.Second
		if strings.HasPrefix(c.Path(), "/api/v1/ai/") {
			timeout = 25 * time.Second
		}
		ctx, cancel := context.WithTimeout(c.Context(), timeout)
		defer cancel()
		c.SetContext(ctx)
		c.Set("Cache-Control", "no-store")
		c.Set("X-Content-Type-Options", "nosniff")
		err := c.Next()
		if err == nil && c.Method() == http.MethodGet && c.Get("Authorization") == "" &&
			c.Response().StatusCode() < 400 && isPublicCacheablePath(c.Path()) {
			c.Set("Cache-Control", "public, max-age=30, stale-while-revalidate=120")
		}
		return err
	})
	v1 := app.Group("/api/v1")
	v1.Get("/health", func(c fiber.Ctx) error { return respond(c, 200, fiber.Map{"status": "ok"}, "") })
	v1.Get("/ready", func(c fiber.Ctx) error {
		if a.store.pool == nil || a.store.pool.Ping(c.Context()) != nil {
			return fail(c, 503, "DEPENDENCY_UNAVAILABLE", "Database belum siap.")
		}
		return respond(c, 200, fiber.Map{"status": "ready"}, "")
	})
	v1.Get("/registration/investor", a.investorRegistrationStatus)
	v1.Get("/me", a.authorize, a.me)
	v1.Get("/businesses/me", a.authorize, a.ownBusiness)
	v1.Post("/businesses/me/publish", a.authorize, a.publish)
	v1.Post("/businesses", a.authorize, a.create)
	v1.Get("/businesses", a.directory)
	v1.Get("/businesses/:slug", a.detail)
	v1.Get("/businesses/:slug/contact", a.authorize, a.businessContact)
	a.registerCatalog(v1)
	a.registerImages(v1)
	a.registerTrade(v1)
	a.registerChat(v1)
	a.registerPointOfSale(v1)
	a.registerExceptions(v1)
	a.registerInsights(v1)
	a.registerExpansion(v1)
	a.registerPlatform(v1)
	a.registerAdmin(v1)
	return app
}

func isPublicCacheablePath(path string) bool {
	switch path {
	case "/api/v1/businesses",
		"/api/v1/products/public",
		"/api/v1/map/businesses",
		"/api/v1/map/filters",
		"/api/v1/discovery/stats",
		"/api/v1/discovery/cities",
		"/api/v1/categories",
		"/api/v1/opportunities",
		"/api/v1/expansion/plans":
		return true
	default:
		return strings.HasPrefix(path, "/api/v1/businesses/") && !strings.HasSuffix(path, "/contact") && !strings.HasPrefix(path, "/api/v1/businesses/me")
	}
}

func httpCode(status int) string {
	switch status {
	case 403:
		return "FORBIDDEN"
	case 404:
		return "NOT_FOUND"
	case 413:
		return "PAYLOAD_TOO_LARGE"
	case 429:
		return "RATE_LIMITED"
	default:
		return "INVALID_REQUEST"
	}
}

func respond(c fiber.Ctx, status int, data any, cursor string) error {
	meta := fiber.Map{"request_id": requestid.FromContext(c)}
	if cursor != "" {
		meta["next_cursor"] = cursor
	}
	return c.Status(status).JSON(fiber.Map{"data": data, "meta": meta})
}

func fail(c fiber.Ctx, status int, code, message string) error {
	return c.Status(status).JSON(fiber.Map{
		"error": fiber.Map{"code": code, "message": message},
		"meta":  fiber.Map{"request_id": requestid.FromContext(c)},
	})
}

func (a api) authorize(c fiber.Ctx) error {
	user, err := a.auth.Verify(c.Context(), c.Get("Authorization"))
	if errors.Is(err, errUnauthenticated) {
		return fail(c, 401, "UNAUTHENTICATED", "Silakan masuk kembali.")
	}
	if err != nil || (a.store.pool == nil && a.accountLookup == nil) {
		return fail(c, 503, "DEPENDENCY_UNAVAILABLE", "Layanan akun belum tersedia.")
	}
	lookup := a.store.account
	if a.accountLookup != nil {
		lookup = a.accountLookup
	}
	session, err := lookup(c.Context(), user, a.sandboxEnabled)
	if errors.Is(err, errInvestorSignupUnavailable) {
		return fail(c, 503, "DEPENDENCY_UNAVAILABLE", "Pendaftaran investor simulasi belum tersedia.")
	}
	if errors.Is(err, errInvestorEmailUnconfirmed) {
		return fail(c, 403, "EMAIL_VERIFICATION_REQUIRED", "Verifikasi email sebelum membuka akun investor.")
	}
	if err != nil {
		return err
	}
	if session.Status != "active" && session.Status != "suspended" {
		return fail(c, 403, "FORBIDDEN", "Akun ini sedang dibatasi.")
	}
	c.Locals("account", session)
	return c.Next()
}

func (a api) investorRegistrationStatus(c fiber.Ctx) error {
	enabled := false
	if a.sandboxEnabled && a.store.pool != nil {
		err := a.store.pool.QueryRow(c.Context(), `SELECT COALESCE(has_function_privilege(to_regprocedure($1), 'EXECUTE'), false)`,
			"lokama.register_sandbox_investor(uuid)").Scan(&enabled)
		if err != nil {
			return err
		}
	}
	return respond(c, 200, fiber.Map{"enabled": enabled}, "")
}

func (a api) me(c fiber.Ctx) error {
	session := c.Locals("account").(account)
	if session.Role == "business_manager" {
		result, err := a.store.ownedBusiness(c.Context(), session.ID)
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return err
		}
		if err == nil {
			session.Business = result
		}
	}
	return respond(c, 200, session, "")
}

func (a api) ownBusiness(c fiber.Ctx) error {
	session := c.Locals("account").(account)
	if session.Role != "business_manager" {
		return fail(c, 403, "FORBIDDEN", "Akses khusus pengelola UMKM.")
	}
	result, err := a.store.ownedBusiness(c.Context(), session.ID)
	if errors.Is(err, pgx.ErrNoRows) {
		return fail(c, 404, "NOT_FOUND", "Usaha belum dibuat.")
	}
	if err != nil {
		return err
	}
	if result.ImageID != nil && *result.ImageID != "" {
		if urls := a.signPublicImageMap(c.Context(), "profile", []string{*result.ImageID}); urls != nil {
			result.ImageURL = urls[*result.ImageID]
		}
	}
	return respond(c, 200, result, "")
}

func decodeJSON(c fiber.Ctx, target any) bool {
	decoder := json.NewDecoder(strings.NewReader(string(c.Body())))
	decoder.DisallowUnknownFields()
	return decoder.Decode(target) == nil && decoder.Decode(new(any)) == io.EOF
}

func (a api) create(c fiber.Ctx) error {
	session := c.Locals("account").(account)
	if session.Role != "business_manager" {
		return fail(c, 403, "FORBIDDEN", "Akses khusus pengelola UMKM.")
	}
	key := c.Get("Idempotency-Key")
	var input businessCreationInput
	if !uuidPattern.MatchString(key) || !decodeJSON(c, &input) {
		return fail(c, 400, "INVALID_REQUEST", "Isi profil dan kunci pengiriman tidak valid.")
	}
	input.Name = strings.TrimSpace(input.Name)
	input.City = strings.TrimSpace(input.City)
	input.Description = strings.TrimSpace(input.Description)
	input.Category = strings.TrimSpace(input.Category)
	if !input.businessContactInput.valid() {
		return fail(c, 422, "VALIDATION_FAILED", "Periksa nama pemilik, nomor telepon, dan visibilitas kontak.")
	}
	if !validLength(input.Name, 2, 90) || !validLength(input.City, 2, 70) || !validLength(input.Description, 0, 500) || (!input.Producer && !input.Retailer) ||
		(input.Category != "" && (len(input.Category) > 40 || !slugPattern.MatchString(input.Category))) {
		return fail(c, 422, "VALIDATION_FAILED", "Isi nama, kota, kategori, dan minimal satu jenis mitra.")
	}
	input.StreetAddress = strings.TrimSpace(input.StreetAddress)
	input.PublicStreetAddress = strings.TrimSpace(input.PublicStreetAddress)
	if input.PublicStreetAddress != "" && (!validLength(input.PublicStreetAddress, 3, 180) || input.Latitude == nil) {
		return fail(c, 422, "VALIDATION_FAILED", "Isi nama jalan publik dan koordinat lokasi usaha.")
	}
	if !validPublicPoint(input.Latitude, input.Longitude) ||
		(input.StreetAddress != "" && (!validLength(input.StreetAddress, 3, 180) || input.Latitude == nil)) {
		return fail(c, 422, "VALIDATION_FAILED", "Periksa nama jalan dan titik lokasi usaha di Indonesia.")
	}
	result, err := a.store.createBusiness(c.Context(), session.ID, key, input)
	if errors.Is(err, errConflict) {
		return fail(c, 409, "IDEMPOTENCY_CONFLICT", "Satu akun hanya dapat memiliki satu usaha. Muat ulang profil usaha.")
	}
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "23503" {
		return fail(c, 422, "VALIDATION_FAILED", "Kategori usaha yang dipilih tidak valid.")
	}
	if err != nil {
		return err
	}
	a.invalidateMapCache()
	return respond(c, 201, result, "")
}

func validLength(s string, min, max int) bool {
	length := utf8.RuneCountInString(s)
	return !strings.ContainsRune(s, 0) && length >= min && length <= max
}

func (a api) publish(c fiber.Ctx) error {
	session := c.Locals("account").(account)
	if session.Role != "business_manager" {
		return fail(c, 403, "FORBIDDEN", "Akses khusus pengelola UMKM.")
	}
	if session.Status != "active" {
		return fail(c, 403, "FORBIDDEN", "Akun sedang dalam pembatasan sementara oleh admin.")
	}
	var input struct {
		Version int64 `json:"expected_version"`
	}
	if !decodeJSON(c, &input) || input.Version <= 0 {
		return fail(c, 422, "VALIDATION_FAILED", "Versi profil tidak valid.")
	}
	result, err := a.store.publishBusiness(c.Context(), session.ID, input.Version)
	if errors.Is(err, pgx.ErrNoRows) {
		return fail(c, 409, "VERSION_CONFLICT", "Profil sudah berubah. Muat ulang untuk melihat status terbaru.")
	}
	if err != nil {
		return err
	}
	a.invalidateMapCache()
	return respond(c, 200, result, "")
}

func (a api) detail(c fiber.Ctx) error {
	slug := c.Params("slug")
	if len(slug) > 100 || !slugPattern.MatchString(slug) {
		return fail(c, 404, "NOT_FOUND", "Profil usaha tidak ditemukan.")
	}
	if a.store.pool == nil {
		return fail(c, 503, "DEPENDENCY_UNAVAILABLE", "Direktori belum tersedia.")
	}
	result, err := a.store.detail(c.Context(), slug)
	if errors.Is(err, pgx.ErrNoRows) {
		return fail(c, 404, "NOT_FOUND", "Profil usaha tidak ditemukan.")
	}
	if err != nil {
		return err
	}
	if result.ImageID != nil && *result.ImageID != "" {
		if urls := a.signPublicImageMap(c.Context(), "profile", []string{*result.ImageID}); urls != nil {
			result.ImageURL = urls[*result.ImageID]
		}
	}
	return respond(c, 200, result, "")
}

func (a api) directory(c fiber.Ctx) error {
	q, city, position, category, cursor := c.Query("q"), c.Query("city"), c.Query("position"), c.Query("category"), c.Query("cursor")
	sort := c.Query("sort")
	if !validLength(q, 0, 100) || !validLength(city, 0, 70) || len(category) > 40 || (position != "" && position != "producer" && position != "retailer") ||
		(sort != "" && sort != "name" && sort != "newest" && sort != "oldest" && sort != "nearest") ||
		(cursor != "" && (len(cursor) > 100 || !slugPattern.MatchString(cursor))) {
		return fail(c, 400, "INVALID_REQUEST", "Filter pencarian tidak valid.")
	}
	var lat, lng *float64
	if sort == "nearest" {
		rawLat, rawLng := strings.TrimSpace(c.Query("lat")), strings.TrimSpace(c.Query("lng"))
		parsedLat, errLat := strconv.ParseFloat(rawLat, 64)
		parsedLng, errLng := strconv.ParseFloat(rawLng, 64)
		if errLat != nil || errLng != nil || math.IsNaN(parsedLat) || math.IsInf(parsedLat, 0) ||
			math.IsNaN(parsedLng) || math.IsInf(parsedLng, 0) ||
			parsedLat < -90 || parsedLat > 90 || parsedLng < -180 || parsedLng > 180 {
			return fail(c, 400, "INVALID_REQUEST", "Koordinat lokasi tidak valid.")
		}
		lat, lng = &parsedLat, &parsedLng
	}
	if a.store.pool == nil {
		return fail(c, 503, "DEPENDENCY_UNAVAILABLE", "Direktori belum tersedia.")
	}
	const pageSize = 20
	items, err := a.store.directory(c.Context(), q, city, position, category, cursor, sort, lat, lng, pageSize+1)
	if err != nil {
		return err
	}
	next := ""
	if len(items) > pageSize {
		items = items[:pageSize]
		next = items[pageSize-1].Slug
	}
	if items == nil {
		items = []directoryBusiness{}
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
	return respond(c, 200, items, next)
}
