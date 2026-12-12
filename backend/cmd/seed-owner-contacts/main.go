// seed-owner-contacts fills missing owner contacts for the competition dataset.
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

func main() {
	apply := flag.Bool("apply", false, "fill missing owner contacts")
	runtimeURL := flag.Bool("use-runtime-url", false, "use DATABASE_URL")
	flag.Parse()
	if err := run(*apply, *runtimeURL); err != nil {
		var dbErr *pgconn.PgError
		if errors.As(err, &dbErr) {
			log.Fatalf("Kontak gagal disimpan: SQLSTATE %s", dbErr.Code)
		}
		log.Fatal(err)
	}
}

func run(apply, runtimeURL bool) error {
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
	if _, err = tx.Exec(ctx, `SELECT pg_advisory_xact_lock(314150234)`); err != nil {
		return err
	}

	owners := map[string]string{}
	for _, file := range []string{"database/seeds/jabodetabek.json", "database/seeds/nusantara.json"} {
		data, err := os.ReadFile(file)
		if err != nil {
			return errors.New("fixture pemilik tidak dapat dibaca")
		}
		var records []struct {
			Slug  string `json:"slug"`
			Owner string `json:"owner"`
		}
		if json.Unmarshal(data, &records) != nil {
			return errors.New("fixture pemilik tidak valid")
		}
		for _, record := range records {
			owners[record.Slug] = record.Owner
		}
	}
	rows, err := tx.Query(ctx, `SELECT id::text,slug,owner_name,owner_phone FROM lokama.businesses ORDER BY slug FOR UPDATE`)
	if err != nil {
		return err
	}
	type contact struct{ id, slug, name, phone string }
	var contacts []contact
	for rows.Next() {
		var item contact
		if err = rows.Scan(&item.id, &item.slug, &item.name, &item.phone); err != nil {
			rows.Close()
			return err
		}
		contacts = append(contacts, item)
	}
	rows.Close()
	if err = rows.Err(); err != nil {
		return err
	}
	firstNames := []string{"Rina", "Budi", "Dewi", "Andi", "Sari", "Rizal", "Maya", "Hendra", "Intan", "Arif"}
	lastNames := []string{"Pratama", "Lestari", "Saputra", "Wulandari", "Ramadhan", "Permata", "Wijaya", "Pertiwi", "Nugraha", "Kusuma"}
	changed := 0
	for i, item := range contacts {
		if item.name != "" && item.phone != "" {
			continue
		}
		changed++
		first := owners[item.slug]
		if first == "" {
			first = firstNames[i%len(firstNames)]
		}
		if first == "cutrina" {
			first = "Cut Rina"
		}
		first = strings.ToUpper(first[:1]) + first[1:]
		name := first + " " + lastNames[i%len(lastNames)]
		phone := fmt.Sprintf("%d", int64(6281581238231)+int64(i))
		if apply {
			_, err = tx.Exec(ctx, `UPDATE lokama.businesses SET
 owner_name=CASE WHEN owner_name='' THEN $2 ELSE owner_name END,
 owner_phone_visibility=CASE WHEN owner_phone='' THEN 'public' ELSE owner_phone_visibility END,
 owner_phone=CASE WHEN owner_phone='' THEN $3 ELSE owner_phone END,
 version=version+1 WHERE id=$1::uuid`, item.id, name, phone)
			if err != nil {
				return err
			}
		}
	}
	if !apply {
		var publicPhones, validPhones, uniquePhones int
		if err = tx.QueryRow(ctx, `SELECT
 count(*) FILTER (WHERE owner_phone<>'' AND owner_phone_visibility='public'),
 count(*) FILTER (WHERE owner_phone ~ '^628[0-9]{5,10}$'),
 count(DISTINCT NULLIF(owner_phone,'')) FROM lokama.businesses`).Scan(&publicPhones, &validPhones, &uniquePhones); err != nil {
			return err
		}
		fmt.Printf("Total UMKM: %d. Kontak perlu dilengkapi: %d. Nomor publik: %d. Format 62 maksimal 13 digit: %d. Nomor berbeda: %d. Tidak ada perubahan.\n", len(contacts), changed, publicPhones, validPhones, uniquePhones)
		return nil
	}
	var complete int
	if err = tx.QueryRow(ctx, `SELECT count(*) FROM lokama.businesses WHERE owner_name<>'' AND owner_phone<>''`).Scan(&complete); err != nil {
		return err
	}
	if complete != len(contacts) {
		return errors.New("verifikasi kelengkapan kontak gagal")
	}
	if err = tx.Commit(ctx); err != nil {
		return err
	}
	fmt.Printf("Kontak tersimpan. UMKM diperbarui: %d. Kontak lengkap: %d dari %d.\n", changed, complete, len(contacts))
	return nil
}
