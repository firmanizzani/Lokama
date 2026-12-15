// seed-business-positions balances supplies_products and accepts_consignment flags
// across seeded demo-* businesses while respecting active partnerships and the main demo account.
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
	apply := flag.Bool("apply", false, "update supplies_products and accepts_consignment flags")
	runtimeURL := flag.Bool("use-runtime-url", false, "use DATABASE_URL")
	flag.Parse()
	if err := run(*apply, *runtimeURL); err != nil {
		var dbErr *pgconn.PgError
		if errors.As(err, &dbErr) {
			log.Fatalf("Gagal memperbarui peran usaha: SQLSTATE %s", dbErr.Code)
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
	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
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

	rows, err := tx.Query(ctx, `SELECT
  b.id::text,
  b.slug,
  b.name,
  b.supplies_products,
  b.accepts_consignment,
  EXISTS(SELECT 1 FROM lokama.partnerships k WHERE k.producer_id=b.id AND k.status IN ('active','ended')) AS active_producer,
  EXISTS(SELECT 1 FROM lokama.partnerships k WHERE k.retailer_id=b.id AND k.status IN ('active','ended')) AS active_retailer,
  EXISTS(SELECT 1 FROM lokama.partnership_opportunities o WHERE o.business_id=b.id AND o.seeking='producer' AND o.status='published') AS seeks_producer
 FROM lokama.businesses b
 JOIN lokama.profiles p ON p.user_id=b.owner_id
 WHERE b.slug LIKE 'demo-%'
   AND b.visibility='public'
   AND p.status='active'
   AND lower(COALESCE(p.email,'')) <> 'umkm@lokama.com'
 ORDER BY b.name, b.slug`)
	if err != nil {
		return err
	}

	type row struct {
		id, slug, name                                       string
		supplies, accepts                                    bool
		activeProducer, activeRetailer, seeksProducer        bool
	}
	var items []row
	for rows.Next() {
		var r row
		if err = rows.Scan(&r.id, &r.slug, &r.name, &r.supplies, &r.accepts, &r.activeProducer, &r.activeRetailer, &r.seeksProducer); err != nil {
			rows.Close()
			return err
		}
		items = append(items, r)
	}
	rows.Close()
	if err = rows.Err(); err != nil {
		return err
	}

	var onlyProd, onlyRet, both, updated int
	flexIdx := 0

	for _, item := range items {
		nextSupplies := true
		nextAccepts := true

		switch {
		case item.activeProducer && !item.activeRetailer && !item.seeksProducer:
			// Active supplier only -> pure producer
			nextSupplies, nextAccepts = true, false
		case !item.activeProducer && (item.activeRetailer || item.seeksProducer):
			// Active consignment shop / seeking products -> pure retailer (unless every 3rd one keeps both for realistic dual-role shops)
			if item.seeksProducer && flexIdx%3 == 0 {
				nextSupplies, nextAccepts = true, true
			} else {
				nextSupplies, nextAccepts = false, true
			}
			flexIdx++
		case item.activeProducer && (item.activeRetailer || item.seeksProducer):
			// Active in both roles -> keep both
			nextSupplies, nextAccepts = true, true
		default:
			// Flexible (no active partnerships): distribute 50% pure producer, 25% pure retailer, 25% both
			switch flexIdx % 4 {
			case 0, 1:
				nextSupplies, nextAccepts = true, false
			case 2:
				nextSupplies, nextAccepts = false, true
			default:
				nextSupplies, nextAccepts = true, true
			}
			flexIdx++
		}

		if nextSupplies && !nextAccepts {
			onlyProd++
		} else if !nextSupplies && nextAccepts {
			onlyRet++
		} else {
			both++
		}

		if nextSupplies == item.supplies && nextAccepts == item.accepts {
			continue
		}
		updated++
		if apply {
			if _, err = tx.Exec(ctx, `UPDATE lokama.businesses SET supplies_products=$2, accepts_consignment=$3 WHERE id=$1::uuid`,
				item.id, nextSupplies, nextAccepts); err != nil {
				return err
			}
		}
	}

	var syncedOpps int64
	if apply {
		tag, err := tx.Exec(ctx, `UPDATE lokama.partnership_opportunities o
 SET status='archived', version=o.version+1
 FROM lokama.businesses b
 WHERE b.id=o.business_id
   AND b.slug LIKE 'demo-%'
   AND o.status='published'
   AND ((o.seeking='retailer' AND NOT b.supplies_products)
     OR (o.seeking='producer' AND NOT b.accepts_consignment))`)
		if err != nil {
			return err
		}
		syncedOpps = tag.RowsAffected()
		if err = tx.Commit(ctx); err != nil {
			return err
		}
	}

	fmt.Printf("Demo businesses (%d): only_producer=%d, only_retailer=%d, both=%d | updated=%d | archived_mismatched_opps=%d (apply=%t)\n",
		len(items), onlyProd, onlyRet, both, updated, syncedOpps, apply)
	return nil
}
