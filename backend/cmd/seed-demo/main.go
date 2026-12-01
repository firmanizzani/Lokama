// seed-demo inspects or loads fictitious demo businesses and transactions.
package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"log"
	"os"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/joho/godotenv"
)

func main() {
	apply := flag.Bool("apply", false, "load demo data without replacing existing records")
	flag.Parse()
	if err := run(*apply); err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) {
			log.Fatalf("Data demo gagal: SQLSTATE %s (%s)", pgErr.Code, pgErr.Message)
		}
		log.Fatal(err)
	}
}

func run(apply bool) error {
	_ = godotenv.Load("backend/.env")
	dsn := os.Getenv("MIGRATION_DATABASE_URL")
	if dsn == "" {
		dsn = os.Getenv("DATABASE_URL")
	}
	if dsn == "" {
		return errors.New("atur MIGRATION_DATABASE_URL atau DATABASE_URL")
	}
	cfg, err := pgx.ParseConfig(dsn)
	if err != nil {
		return errors.New("konfigurasi koneksi database tidak valid")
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
	rows, err := conn.Query(ctx, `SELECT u.email, COALESCE(b.name,''), COALESCE(b.slug,'') FROM auth.users u LEFT JOIN lokama.businesses b ON b.owner_id=u.id WHERE u.email IN ('umkm@lokama.com','investor@lokama.com','toko@example.invalid','mitra-modal@example.invalid') ORDER BY u.email`)
	if err != nil {
		return err
	}
	for rows.Next() {
		var email, name, slug string
		if err = rows.Scan(&email, &name, &slug); err != nil {
			rows.Close()
			return err
		}
		fmt.Printf("Akun contoh: %s | %s | %s\n", email, name, slug)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return err
	}
	if apply {
		sql, err := os.ReadFile("database/seeds/demo.sql")
		if err != nil {
			return err
		}
		_, err = conn.Exec(ctx, string(sql), pgx.QueryExecModeSimpleProtocol)
		if err != nil {
			return err
		}
		fmt.Println("Data demo UMKM, katalog, stok, kemitraan, dan penjualan berhasil disiapkan.")
	}
	var summary string
	err = conn.QueryRow(ctx, `WITH own AS (
 SELECT b.id FROM lokama.businesses b JOIN auth.users u ON u.id=b.owner_id WHERE u.email IN ('umkm@lokama.com','toko@example.invalid')
), demo_products AS (SELECT id FROM lokama.products WHERE sku LIKE 'DEMO-%')
 SELECT jsonb_build_object(
 'public_businesses',(SELECT count(*) FROM lokama.businesses WHERE visibility='public'),
 'demo_products',(SELECT count(*) FROM demo_products),
 'shop_sales',(SELECT count(*) FROM lokama.sales WHERE retailer_id IN (SELECT id FROM own)),
 'shop_sales_total',(SELECT sum(total_amount) FROM lokama.sales WHERE retailer_id IN (SELECT id FROM own)),
 'partnerships',(SELECT count(*) FROM lokama.partnerships WHERE retailer_id IN (SELECT id FROM own)),
 'invoices',(SELECT count(*) FROM lokama.invoices i JOIN lokama.partnerships p ON p.id=i.partnership_id WHERE p.retailer_id IN (SELECT id FROM own)),
 'receipt_mismatches',(SELECT count(*) FROM lokama.sales s WHERE retailer_id IN (SELECT id FROM own) AND total_amount<>(SELECT sum(quantity*unit_sale_price) FROM lokama.sale_allocations WHERE sale_id=s.id)),
 'stock_mismatches',(SELECT count(*) FROM lokama.stock_batches b WHERE product_id IN (SELECT id FROM demo_products) AND available_quantity<>(SELECT COALESCE(sum(quantity_delta),0) FROM lokama.stock_movements WHERE batch_id=b.id AND bucket='own' AND holder_id=b.owner_id)),
 'consignment_mismatches',(SELECT count(*) FROM lokama.shipments s WHERE product_id IN (SELECT id FROM demo_products) AND available_quantity<>(SELECT COALESCE(sum(quantity_delta),0) FROM lokama.stock_movements WHERE shipment_id=s.id AND bucket='consignment'))
 )::text`).Scan(&summary)
	if err != nil {
		return err
	}
	fmt.Println("Verifikasi database:", summary)
	return nil
}
