// The migration runner applies numbered SQL files to a Lokama database.
package main

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"flag"
	"fmt"
	"io/fs"
	"log"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/joho/godotenv"
)

var migrationName = regexp.MustCompile(`^[0-9]{4}_[a-z_]+\.sql$`)

func main() {
	apply := flag.Bool("apply", false, "apply pending migrations")
	useRuntime := flag.Bool("use-runtime-url", false, "explicitly allow DATABASE_URL for migrations")
	dir := flag.String("dir", "database/migrations", "migration directory")
	flag.Parse()
	if err := run(*apply, *useRuntime, *dir); err != nil {
		var dbErr *pgconn.PgError
		if errors.As(err, &dbErr) {
			log.Fatalf("Migrasi gagal. SQLSTATE %s", dbErr.Code)
		}
		log.Fatal(err)
	}
}

func run(apply, useRuntime bool, dir string) error {
	err := godotenv.Load("backend/.env")
	if errors.Is(err, os.ErrNotExist) {
		err = godotenv.Load(".env")
	}
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return errors.New("konfigurasi backend/.env tidak dapat dibaca")
	}
	dsn := os.Getenv("MIGRATION_DATABASE_URL")
	if dsn == "" && (!apply || useRuntime) {
		dsn = os.Getenv("DATABASE_URL")
	}
	if dsn == "" {
		return errors.New("atur MIGRATION_DATABASE_URL untuk menerapkan migrasi")
	}
	cfg, err := pgx.ParseConfig(dsn)
	if err != nil {
		return errors.New("format URL PostgreSQL tidak valid")
	}
	cfg.DefaultQueryExecMode = pgx.QueryExecModeExec
	cfg.ConnectTimeout = 6 * time.Second
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	defer cancel()
	conn, err := pgx.ConnectConfig(ctx, cfg)
	if err != nil {
		return errors.New("koneksi database migrasi gagal")
	}
	defer conn.Close(ctx)
	var schema, registry, categories, canCreateRole bool
	err = conn.QueryRow(ctx, `SELECT to_regnamespace('lokama') IS NOT NULL,
  to_regclass('lokama_migrations.applied') IS NOT NULL,
  to_regclass('lokama.categories') IS NOT NULL,
  EXISTS(SELECT 1 FROM pg_roles WHERE rolname=current_user AND (rolcreaterole OR rolsuper))`).
		Scan(&schema, &registry, &categories, &canCreateRole)
	if err != nil {
		return err
	}
	fmt.Printf("PostgreSQL terhubung. Skema Lokama: %t. Tabel kategori: %t. Registry migrasi: %t. Izin CREATE ROLE: %t.\n",
		schema, categories, registry, canCreateRole)
	if !apply {
		return nil
	}
	if schema && !registry {
		return errors.New("skema Lokama sudah ada tanpa registry migrasi. Verifikasi riwayat sebelum menerapkan perubahan")
	}
	if err = initRegistry(ctx, conn); err != nil {
		return err
	}
	files, err := os.ReadDir(dir)
	if err != nil {
		return errors.New("direktori migrasi tidak dapat dibaca")
	}
	for _, entry := range files {
		if entry.IsDir() || !migrationName.MatchString(entry.Name()) {
			continue
		}
		if err = applyFile(ctx, conn, os.DirFS(dir), entry.Name()); err != nil {
			return err
		}
	}
	return nil
}

func initRegistry(ctx context.Context, conn *pgx.Conn) error {
	tx, err := conn.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if _, err = tx.Exec(ctx, `SELECT pg_advisory_xact_lock(314150233)`); err != nil {
		return err
	}
	// Re-check inside the lock in case another migration runner started concurrently.
	var unmanaged bool
	err = tx.QueryRow(ctx, `SELECT to_regnamespace('lokama') IS NOT NULL AND to_regclass('lokama_migrations.applied') IS NULL`).Scan(&unmanaged)
	if err != nil {
		return err
	}
	if unmanaged {
		return errors.New("skema yang ada sudah memiliki riwayat di luar runner")
	}
	_, err = tx.Exec(ctx, `CREATE SCHEMA IF NOT EXISTS lokama_migrations;
 REVOKE ALL ON SCHEMA lokama_migrations FROM PUBLIC;
 CREATE TABLE IF NOT EXISTS lokama_migrations.applied(name text PRIMARY KEY,checksum text NOT NULL,applied_at timestamptz NOT NULL DEFAULT now())`,
		pgx.QueryExecModeSimpleProtocol)
	if err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func migrationBody(sql string) (string, error) {
	trimmed := strings.TrimSpace(sql)
	if !strings.HasPrefix(trimmed, "BEGIN;") || !strings.HasSuffix(trimmed, "COMMIT;") {
		return "", errors.New("migrasi harus memiliki pembungkus BEGIN dan COMMIT")
	}
	return strings.TrimSpace(strings.TrimSuffix(strings.TrimPrefix(trimmed, "BEGIN;"), "COMMIT;")), nil
}

func applyFile(ctx context.Context, conn *pgx.Conn, files fs.FS, name string) error {
	content, err := fs.ReadFile(files, filepath.ToSlash(name))
	if err != nil {
		return errors.New("baca migrasi " + name + " gagal")
	}
	digest := sha256.Sum256([]byte(strings.ReplaceAll(string(content), "\r\n", "\n")))
	checksum := hex.EncodeToString(digest[:])
	body, err := migrationBody(string(content))
	if err != nil {
		return err
	}
	tx, err := conn.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if _, err = tx.Exec(ctx, `SELECT pg_advisory_xact_lock(314150233)`); err != nil {
		return err
	}
	var previous string
	err = tx.QueryRow(ctx, `SELECT checksum FROM lokama_migrations.applied WHERE name=$1`, name).Scan(&previous)
	if err == nil {
		if previous != checksum {
			return errors.New("checksum migrasi berubah: " + name)
		}
		fmt.Println("Sudah diterapkan", name)
		return tx.Commit(ctx)
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return err
	}
	fmt.Println("Menerapkan", name)
	if _, err = tx.Exec(ctx, body, pgx.QueryExecModeSimpleProtocol); err != nil {
		return fmt.Errorf("%s: %w", name, err)
	}
	if _, err = tx.Exec(ctx, `INSERT INTO lokama_migrations.applied(name,checksum) VALUES ($1,$2)`, name, checksum); err != nil {
		return err
	}
	return tx.Commit(ctx)
}
