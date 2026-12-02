// seed-jabodetabek creates explicitly marked, confirmed demo accounts without sending email.
package main

import (
	"bytes"
	"context"
	"encoding/csv"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"log"
	"math"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/joho/godotenv"
)

const demoPassword = "demo1234"

type regionConfig struct {
	name        string
	count       int
	emailOffset int
}

func configFor(name string) (regionConfig, error) {
	switch name {
	case "jabodetabek":
		return regionConfig{name, 25, 0}, nil
	case "nusantara":
		return regionConfig{name, 34, 25}, nil
	default:
		return regionConfig{}, errors.New("wilayah demo tidak dikenal")
	}
}

type business struct {
	Owner       string          `json:"owner"`
	Name        string          `json:"name"`
	Slug        string          `json:"slug"`
	City        string          `json:"city"`
	Area        string          `json:"area"`
	Latitude    float64         `json:"latitude"`
	Longitude   float64         `json:"longitude"`
	Catalog     string          `json:"catalog"`
	Products    json.RawMessage `json:"-"`
	Email       string          `json:"-"`
	LegacyEmail string          `json:"-"`
	UserID      string          `json:"-"`
}
type catalog struct {
	Category string          `json:"category"`
	Unit     string          `json:"unit"`
	Products json.RawMessage `json:"products"`
}
type authClient struct {
	base, key string
	http      *http.Client
}

func (a authClient) request(ctx context.Context, method, path string, body any, target any) error {
	var data []byte
	var err error
	if body != nil {
		data, err = json.Marshal(body)
		if err != nil {
			return err
		}
	}
	req, err := http.NewRequestWithContext(ctx, method, a.base+"/auth/v1"+path, bytes.NewReader(data))
	if err != nil {
		return err
	}
	req.Header.Set("apikey", a.key)
	if !strings.HasPrefix(a.key, "sb_secret_") {
		req.Header.Set("Authorization", "Bearer "+a.key)
	}
	req.Header.Set("Content-Type", "application/json")
	res, err := a.http.Do(req)
	if err != nil {
		return errors.New("layanan Auth tidak dapat dihubungi")
	}
	defer res.Body.Close()
	if res.StatusCode < 200 || res.StatusCode >= 300 {
		var e struct {
			Code      string `json:"code"`
			ErrorCode string `json:"error_code"`
		}
		_ = json.NewDecoder(io.LimitReader(res.Body, 8192)).Decode(&e)
		return fmt.Errorf("Auth HTTP %d (%s %s)", res.StatusCode, e.Code, e.ErrorCode)
	}
	if target != nil {
		return json.NewDecoder(io.LimitReader(res.Body, 1<<20)).Decode(target)
	}
	return nil
}

func loadFixture(region regionConfig) ([]business, map[string]catalog, error) {
	data, err := os.ReadFile("database/seeds/" + region.name + ".json")
	if err != nil {
		return nil, nil, err
	}
	var shops []business
	if err = json.Unmarshal(data, &shops); err != nil {
		return nil, nil, err
	}
	data, err = os.ReadFile("database/seeds/jabodetabek-products.json")
	if err != nil {
		return nil, nil, err
	}
	var catalogs map[string]catalog
	if err = json.Unmarshal(data, &catalogs); err != nil {
		return nil, nil, err
	}
	if len(shops) != region.count {
		return nil, nil, fmt.Errorf("fixture harus berisi tepat %d UMKM", region.count)
	}
	data, err = os.ReadFile("database/seeds/regional-specialties.json")
	if err != nil {
		return nil, nil, err
	}
	var specialties map[string][]any
	if err = json.Unmarshal(data, &specialties); err != nil {
		return nil, nil, err
	}
	seen := map[string]bool{}
	for i := range shops {
		s := &shops[i]
		s.Email = strings.ToLower(s.Owner) + "@lokama.com"
		s.LegacyEmail = fmt.Sprintf("%s.lokama.demo%02d@gmail.com", strings.ToLower(s.Owner), i+1+region.emailOffset)
		if seen[s.Slug] || seen[s.Email] || s.Name == "" || s.Area == "" || s.Latitude < -11.5 || s.Latitude > 6.1 || s.Longitude < 94.8 || s.Longitude > 141.2 {
			return nil, nil, errors.New("fixture usaha tidak valid")
		}
		seen[s.Slug] = true
		seen[s.Email] = true
		c, ok := catalogs[s.Catalog]
		if !ok {
			return nil, nil, errors.New("katalog tidak ditemukan")
		}
		var products [][]any
		if json.Unmarshal(c.Products, &products) != nil || len(products) != 5 {
			return nil, nil, errors.New("setiap katalog dasar harus berisi lima produk")
		}
		specialty := specialties[s.Slug]
		if len(specialty) != 2 {
			return nil, nil, fmt.Errorf("produk unggulan untuk %s belum valid", s.Slug)
		}
		name, validName := specialty[0].(string)
		price, validPrice := specialty[1].(float64)
		if !validName || strings.TrimSpace(name) == "" || !validPrice || price < 1 || math.Trunc(price) != price {
			return nil, nil, fmt.Errorf("nama atau harga produk unggulan untuk %s belum valid", s.Slug)
		}
		for _, product := range products {
			if len(product) > 0 && product[0] == name {
				return nil, nil, fmt.Errorf("produk unggulan untuk %s sudah ada di katalog dasar", s.Slug)
			}
		}
		s.Products, err = json.Marshal(append(products, specialty))
		if err != nil {
			return nil, nil, err
		}
	}
	return shops, catalogs, nil
}

func distance(a, b business) float64 {
	rad := math.Pi / 180
	dlat := (b.Latitude - a.Latitude) * rad
	dlng := (b.Longitude - a.Longitude) * rad
	v := math.Pow(math.Sin(dlat/2), 2) + math.Cos(a.Latitude*rad)*math.Cos(b.Latitude*rad)*math.Pow(math.Sin(dlng/2), 2)
	return 6371 * 2 * math.Asin(math.Sqrt(v))
}

// Resolve both email formats and the business owner before changing anything. A collision
// with another account must fail rather than create a second user or take over an address.
func resolveDemoUser(ctx context.Context, conn *pgx.Conn, s business, marker string) (string, string, error) {
	rows, err := conn.Query(ctx, `SELECT u.id::text,u.email,COALESCE(u.raw_app_meta_data->>'lokama_demo_batch','')
 FROM auth.users u LEFT JOIN lokama.businesses b ON b.owner_id=u.id
 WHERE b.slug=$1 OR lower(u.email) IN(lower($2),lower($3))`, s.Slug, s.Email, s.LegacyEmail)
	if err != nil {
		return "", "", err
	}
	defer rows.Close()
	var id, email, foundMarker string
	count := 0
	for rows.Next() {
		if err = rows.Scan(&id, &email, &foundMarker); err != nil {
			return "", "", err
		}
		count++
	}
	if err = rows.Err(); err != nil {
		return "", "", err
	}
	if count == 0 {
		return "", "", pgx.ErrNoRows
	}
	if count != 1 {
		return "", "", fmt.Errorf("alamat %s berbenturan dengan akun lain; tidak diubah", s.Email)
	}
	if foundMarker != marker {
		return "", "", fmt.Errorf("akun untuk %s bukan bagian batch demo; tidak diubah", s.Slug)
	}
	if !strings.EqualFold(email, s.Email) && !strings.EqualFold(email, s.LegacyEmail) {
		return "", "", fmt.Errorf("email %s sudah diubah di luar seed; periksa dahulu", s.Slug)
	}
	return id, email, nil
}

func run(apply, verifyLogin, shortenEmails bool, region regionConfig, targetTotal, targetPublic int) error {
	_ = godotenv.Load("backend/.env")
	shops, catalogs, err := loadFixture(region)
	if err != nil {
		return err
	}
	for i, s := range shops {
		neighbors := 0
		for j, other := range shops {
			if i != j && distance(s, other) <= 2 {
				neighbors++
			}
		}
		if neighbors < 1 || neighbors > 2 {
			return fmt.Errorf("%s perlu satu atau dua tetangga dalam radius 2 km", s.Name)
		}
	}
	fmt.Printf("Rencana %s: %d UMKM, %d produk, %d struk; tiap UMKM memiliki 1–2 tetangga dalam radius 2 km.\n", region.name, len(shops), len(shops)*6, len(shops)*12)
	if !apply && !verifyLogin && !shortenEmails {
		return nil
	}
	dsn := os.Getenv("MIGRATION_DATABASE_URL")
	if dsn == "" {
		dsn = os.Getenv("DATABASE_URL")
	}
	if dsn == "" {
		return errors.New("DATABASE_URL belum tersedia")
	}
	cfg, err := pgx.ParseConfig(dsn)
	if err != nil {
		return errors.New("konfigurasi database tidak valid")
	}
	cfg.DefaultQueryExecMode = pgx.QueryExecModeExec
	cfg.ConnectTimeout = 8 * time.Second
	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Minute)
	defer cancel()
	conn, err := pgx.ConnectConfig(ctx, cfg)
	if err != nil {
		return errors.New("koneksi database gagal")
	}
	defer conn.Close(ctx)
	slugs := make([]string, len(shops))
	for i, s := range shops {
		slugs[i] = s.Slug
	}
	if apply && targetTotal > 0 {
		var otherCount int
		if err = conn.QueryRow(ctx, `SELECT count(*) FROM lokama.businesses WHERE NOT(slug=ANY($1::text[]))`, slugs).Scan(&otherCount); err != nil {
			return err
		}
		if otherCount+len(shops) != targetTotal {
			return fmt.Errorf("jumlah setelah seed akan menjadi %d, target %d; periksa data sebelum menambah akun", otherCount+len(shops), targetTotal)
		}
		fmt.Printf("Jumlah terverifikasi: %d usaha lama + %d tambahan = %d.\n", otherCount, len(shops), targetTotal)
	}
	if apply && targetPublic > 0 {
		var otherCount int
		if err = conn.QueryRow(ctx, `SELECT count(*) FROM lokama.businesses WHERE visibility='public' AND NOT(slug=ANY($1::text[]))`, slugs).Scan(&otherCount); err != nil {
			return err
		}
		if otherCount+len(shops) != targetPublic {
			return fmt.Errorf("jumlah publik setelah seed akan menjadi %d, target %d; periksa data sebelum menambah akun", otherCount+len(shops), targetPublic)
		}
		fmt.Printf("Jumlah publik terverifikasi: %d usaha lama + %d tambahan = %d.\n", otherCount, len(shops), targetPublic)
	}
	batchMarker := region.name + "-v1"
	admin := authClient{strings.TrimRight(os.Getenv("SUPABASE_URL"), "/"), os.Getenv("SUPABASE_STORAGE_SERVER_CREDENTIAL"), &http.Client{Timeout: 15 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}}
	if admin.base == "" || admin.key == "" {
		return errors.New("kredensial server Auth belum tersedia")
	}
	if shortenEmails {
		// Preflight every account in the batch before making the first update.
		currentEmails := make([]string, len(shops))
		for i := range shops {
			shops[i].UserID, currentEmails[i], err = resolveDemoUser(ctx, conn, shops[i], batchMarker)
			if err != nil {
				return fmt.Errorf("periksa %s: %w", shops[i].Email, err)
			}
		}
		for i, s := range shops {
			if !strings.EqualFold(currentEmails[i], s.Email) {
				var updated struct {
					ID    string `json:"id"`
					Email string `json:"email"`
				}
				if err = admin.request(ctx, "PUT", "/admin/users/"+s.UserID, map[string]any{"email": s.Email, "email_confirm": true}, &updated); err != nil {
					return fmt.Errorf("ubah email %s: %w", s.Email, err)
				}
				if updated.ID != s.UserID || !strings.EqualFold(updated.Email, s.Email) {
					return errors.New("hasil perubahan email tidak sesuai akun asal")
				}
			}
			fmt.Printf("Email %02d/%d siap: %s\n", i+1, len(shops), s.Email)
		}
		if err = writeAccounts(shops, region); err != nil {
			return err
		}
	}
	if apply {
		// Confirm the server credential before making any change.
		if err = admin.request(ctx, "GET", "/admin/users?page=1&per_page=1", nil, nil); err != nil {
			return err
		}
		for i := range shops {
			s := &shops[i]
			var currentEmail string
			s.UserID, currentEmail, err = resolveDemoUser(ctx, conn, *s, batchMarker)
			if errors.Is(err, pgx.ErrNoRows) {
				var created struct {
					ID string `json:"id"`
				}
				err = admin.request(ctx, "POST", "/admin/users", map[string]any{"email": s.Email, "password": demoPassword, "email_confirm": true,
					"app_metadata": map[string]string{"lokama_demo_batch": batchMarker}, "user_metadata": map[string]any{"display_name": s.Owner, "is_demo": true}}, &created)
				if err != nil {
					return fmt.Errorf("buat %s: %w", s.Email, err)
				}
				if created.ID == "" {
					return errors.New("Auth tidak mengembalikan ID pengguna")
				}
				s.UserID = created.ID
			} else if err != nil {
				return err
			} else if !strings.EqualFold(currentEmail, s.Email) {
				return errors.New("akun masih memakai email lama; jalankan -shorten-emails terlebih dahulu")
			}
			fmt.Printf("Akun %02d/%d siap: %s\n", i+1, len(shops), s.Email)
		}
		_, err = conn.Exec(ctx, `CREATE TEMP TABLE demo_region_input(owner_id uuid PRIMARY KEY,slug text UNIQUE,name text,city text,area text,latitude double precision,longitude double precision,category text,unit text,products jsonb)`)
		if err != nil {
			return err
		}
		for _, s := range shops {
			c := catalogs[s.Catalog]
			_, err = conn.Exec(ctx, `INSERT INTO demo_region_input VALUES($1::uuid,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb)`, s.UserID, s.Slug, s.Name, s.City, s.Area, s.Latitude, s.Longitude, c.Category, c.Unit, string(s.Products))
			if err != nil {
				return err
			}
		}
		if _, err = conn.Exec(ctx, `SELECT set_config('lokama.demo_batch',$1,false)`, batchMarker); err != nil {
			return err
		}
		sql, err := os.ReadFile("database/seeds/jabodetabek.sql")
		if err != nil {
			return err
		}
		if _, err = conn.Exec(ctx, string(sql), pgx.QueryExecModeSimpleProtocol); err != nil {
			return err
		}
		if err = writeAccounts(shops, region); err != nil {
			return err
		}
	}
	var stats string
	err = conn.QueryRow(ctx, `WITH shops AS(SELECT id FROM lokama.businesses WHERE slug=ANY($1::text[])) SELECT jsonb_build_object(
 'businesses',(SELECT count(*) FROM shops),
 'total_businesses',(SELECT count(*) FROM lokama.businesses),
 'total_public_businesses',(SELECT count(*) FROM lokama.businesses WHERE visibility='public'),
 'categories',(SELECT jsonb_object_agg(category,n) FROM (SELECT category,count(*) n FROM lokama.businesses WHERE visibility='public' GROUP BY category) c),
 'public_businesses',(SELECT count(*) FROM lokama.businesses WHERE id IN(SELECT id FROM shops) AND visibility='public'),
 'products',(SELECT count(*) FROM lokama.products WHERE business_id IN(SELECT id FROM shops)),
 'sales',(SELECT count(*) FROM lokama.sales WHERE retailer_id IN(SELECT id FROM shops)),
 'empty_catalogs',(SELECT count(*) FROM shops WHERE NOT EXISTS(SELECT 1 FROM lokama.products WHERE business_id=shops.id AND visibility='public')),
 'receipt_mismatches',(SELECT count(*) FROM lokama.sales s WHERE retailer_id IN(SELECT id FROM shops) AND total_amount<>(SELECT sum(quantity*unit_sale_price) FROM lokama.sale_allocations WHERE sale_id=s.id)),
 'stock_mismatches',(SELECT count(*) FROM lokama.stock_batches b WHERE owner_id IN(SELECT id FROM shops) AND available_quantity<>(SELECT COALESCE(sum(quantity_delta),0) FROM lokama.stock_movements WHERE batch_id=b.id AND bucket='own' AND holder_id=b.owner_id))
 )::text`, slugs).Scan(&stats)
	if err != nil {
		return err
	}
	fmt.Println("Verifikasi Supabase:", stats)
	if verifyLogin {
		public := admin
		public.key = os.Getenv("SUPABASE_PUBLISHABLE_KEY")
		for i, s := range shops {
			var result struct {
				AccessToken string `json:"access_token"`
				User        struct {
					ID string `json:"id"`
				} `json:"user"`
			}
			if err = public.request(ctx, "POST", "/token?grant_type=password", map[string]string{"email": s.Email, "password": demoPassword}, &result); err != nil {
				return fmt.Errorf("login %s: %w", s.Email, err)
			}
			if result.AccessToken == "" || result.User.ID == "" {
				return fmt.Errorf("sesi login %s tidak lengkap", s.Email)
			}
			if s.UserID != "" && result.User.ID != s.UserID {
				return fmt.Errorf("ID login %s tidak sesuai akun asal", s.Email)
			}
			fmt.Printf("Login %02d/%d berhasil: %s\n", i+1, len(shops), s.Email)
		}
	}
	return nil
}

func writeAccounts(shops []business, region regionConfig) error {
	path := "output/demo/akun-" + region.name + ".csv"
	if err := os.MkdirAll(filepath.Dir(path), 0755); err != nil {
		return err
	}
	f, err := os.Create(path)
	if err != nil {
		return err
	}
	defer f.Close()
	w := csv.NewWriter(f)
	defer w.Flush()
	_ = w.Write([]string{"nama_usaha", "email", "password", "wilayah", "kota", "slug"})
	for _, s := range shops {
		if err = w.Write([]string{s.Name, s.Email, demoPassword, s.Area, s.City, s.Slug}); err != nil {
			return err
		}
	}
	w.Flush()
	if err = w.Error(); err != nil {
		return err
	}
	fmt.Println("Daftar akun:", path)
	return nil
}

func main() {
	apply := flag.Bool("apply", false, "create marked demo accounts and additive business data")
	verify := flag.Bool("verify-login", false, "verify every demo account with its requested password")
	shorten := flag.Bool("shorten-emails", false, "rename existing marked demo emails to name@lokama.com without changing passwords or user IDs")
	regionName := flag.String("region", "jabodetabek", "demo fixture: jabodetabek or nusantara")
	target := flag.Int("target-total", 0, "require this exact final business count before applying")
	publicTarget := flag.Int("target-public", 0, "require this exact final public directory count before applying")
	flag.Parse()
	if *apply && *shorten {
		log.Fatal("gunakan -shorten-emails terpisah dari -apply")
	}
	region, err := configFor(*regionName)
	if err != nil {
		log.Fatal(err)
	}
	if err := run(*apply, *verify, *shorten, region, *target, *publicTarget); err != nil {
		var e *pgconn.PgError
		if errors.As(err, &e) {
			log.Fatalf("Seed gagal: SQLSTATE %s (%s)", e.Code, e.Message)
		}
		log.Fatal(err)
	}
}
