// seed-business-locations synchronizes reviewed public map locations.
package main

import (
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"log"
	"os"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/joho/godotenv"
)

type location struct {
	Slug      string  `json:"slug"`
	City      string  `json:"city"`
	Street    string  `json:"public_street_address"`
	Latitude  float64 `json:"public_latitude"`
	Longitude float64 `json:"public_longitude"`
	OSMWayID  int64   `json:"osm_way_id"`
}

func main() {
	apply := flag.Bool("apply", false, "synchronize reviewed locations")
	runtimeURL := flag.Bool("use-runtime-url", false, "use DATABASE_URL")
	file := flag.String("file", "database/seeds/business-locations.json", "reviewed location fixture")
	flag.Parse()
	if err := run(*apply, *runtimeURL, *file); err != nil {
		var dbErr *pgconn.PgError
		if errors.As(err, &dbErr) {
			log.Fatalf("Sinkronisasi lokasi gagal: SQLSTATE %s", dbErr.Code)
		}
		log.Fatal(err)
	}
}

const locationRows = `jsonb_to_recordset($1::jsonb) AS input(slug text,city text,public_street_address text,public_latitude double precision,public_longitude double precision)`

func run(apply, runtimeURL bool, file string) error {
	data, err := os.ReadFile(file)
	if err != nil {
		return errors.New("fixture lokasi tidak dapat dibaca")
	}
	var items []location
	if json.Unmarshal(data, &items) != nil || len(items) == 0 {
		return errors.New("fixture lokasi tidak valid")
	}
	seen := map[string]bool{}
	for _, item := range items {
		if seen[item.Slug] || strings.TrimSpace(item.Slug) == "" || strings.TrimSpace(item.City) == "" || len(strings.TrimSpace(item.Street)) < 3 || len(item.Street) > 180 || item.Latitude < -11.5 || item.Latitude > 6.1 || item.Longitude < 94.8 || item.Longitude > 141.2 || item.OSMWayID <= 0 {
			return errors.New("periksa duplikasi, nama jalan, kota, sumber peta, dan koordinat pada fixture")
		}
		seen[item.Slug] = true
	}
	_ = godotenv.Load("backend/.env")
	dsn := os.Getenv("MIGRATION_DATABASE_URL")
	if runtimeURL || dsn == "" {
		dsn = os.Getenv("DATABASE_URL")
	}
	cfg, err := pgx.ParseConfig(dsn)
	if dsn == "" || err != nil {
		return errors.New("konfigurasi database tidak valid")
	}
	cfg.ConnectTimeout = 8 * time.Second
	cfg.DefaultQueryExecMode = pgx.QueryExecModeExec
	ctx, cancel := context.WithTimeout(context.Background(), 90*time.Second)
	defer cancel()
	conn, err := pgx.ConnectConfig(ctx, cfg)
	if err != nil {
		return errors.New("koneksi database gagal")
	}
	defer conn.Close(ctx)
	tx, err := conn.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if _, err = tx.Exec(ctx, `SELECT pg_advisory_xact_lock(314150235)`); err != nil {
		return err
	}
	var total, matched int
	if err = tx.QueryRow(ctx, `SELECT count(*) FROM lokama.businesses`).Scan(&total); err != nil {
		return err
	}
	if err = tx.QueryRow(ctx, `SELECT count(*) FROM lokama.businesses b JOIN `+locationRows+` ON input.slug=b.slug AND lower(input.city)=lower(b.city)`, string(data)).Scan(&matched); err != nil {
		return err
	}
	if matched != len(items) || matched != total {
		return fmt.Errorf("cakupan lokasi belum lengkap: fixture %d, cocok %d, total UMKM %d; perbarui fixture sebelum menyimpan", len(items), matched, total)
	}
	var changed int64
	if apply {
		result, err := tx.Exec(ctx, `UPDATE lokama.businesses b SET
 public_street_address=input.public_street_address,public_latitude=input.public_latitude,
 public_longitude=input.public_longitude,version=b.version+1 FROM `+locationRows+`
 WHERE b.slug=input.slug AND lower(b.city)=lower(input.city)
 AND (b.public_street_address,b.public_latitude,b.public_longitude) IS DISTINCT FROM
 (input.public_street_address,input.public_latitude,input.public_longitude)`, string(data))
		if err != nil {
			return err
		}
		changed = result.RowsAffected()
	}
	var complete, publicMapped int
	if err = tx.QueryRow(ctx, `SELECT count(*) FILTER (WHERE public_street_address<>'' AND public_latitude IS NOT NULL AND public_longitude IS NOT NULL),
 count(*) FILTER (WHERE public_street_address<>'' AND public_latitude IS NOT NULL AND public_longitude IS NOT NULL AND visibility='public') FROM lokama.businesses`).Scan(&complete, &publicMapped); err != nil {
		return err
	}
	if apply {
		if complete != total {
			return errors.New("verifikasi kelengkapan lokasi gagal")
		}
		if err = tx.Commit(ctx); err != nil {
			return err
		}
		fmt.Printf("Lokasi tersimpan. UMKM diperbarui: %d. Alamat dan koordinat lengkap: %d/%d. Profil publik berpeta: %d.\n", changed, complete, total, publicMapped)
	} else {
		fmt.Printf("Fixture cocok: %d/%d UMKM. Alamat dan koordinat lengkap: %d. Profil publik berpeta: %d. Tidak ada perubahan.\n", matched, total, complete, publicMapped)
	}
	return nil
}
