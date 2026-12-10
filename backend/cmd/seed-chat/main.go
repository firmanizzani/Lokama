// seed-chat adds repeatable conversation fixtures for the two demo accounts.
package main

import (
	"context"
	"flag"
	"fmt"
	"log"
	"os"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/joho/godotenv"
)

func main() {
	apply := flag.Bool("apply", false, "insert demo chat history")
	runtimeURL := flag.Bool("use-runtime-url", false, "use DATABASE_URL instead of migration connection")
	flag.Parse()
	_ = godotenv.Load("backend/.env")
	dsn := os.Getenv("MIGRATION_DATABASE_URL")
	if dsn == "" || *runtimeURL {
		dsn = os.Getenv("DATABASE_URL")
	}
	cfg, err := pgx.ParseConfig(dsn)
	if err != nil || dsn == "" {
		log.Fatal("Konfigurasi database belum siap")
	}
	cfg.ConnectTimeout = 8 * time.Second
	cfg.DefaultQueryExecMode = pgx.QueryExecModeSimpleProtocol
	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
	defer cancel()
	conn, err := pgx.ConnectConfig(ctx, cfg)
	if err != nil {
		log.Fatal("Koneksi database gagal")
	}
	defer conn.Close(ctx)
	if *apply {
		sql, err := os.ReadFile("database/seeds/chat-demo.sql")
		if err != nil {
			log.Fatal(err)
		}
		if _, err = conn.Exec(ctx, string(sql)); err != nil {
			log.Fatal(err)
		}
		fmt.Println("Riwayat chat demo berhasil disiapkan.")
	}
	var summary string
	err = conn.QueryRow(ctx, `SELECT jsonb_build_object(
 'accounts',(SELECT jsonb_agg(jsonb_build_object('email',u.email,'role',p.role,'sandbox',p.sandbox_participant,'business',b.name)) FROM auth.users u JOIN lokama.profiles p ON p.user_id=u.id LEFT JOIN lokama.businesses b ON b.owner_id=u.id WHERE u.email IN ('umkm@lokama.com','investor@lokama.com')),
 'umkm_plans',(SELECT count(*) FROM lokama.expansion_plans p JOIN lokama.businesses b ON b.id=p.business_id JOIN auth.users u ON u.id=b.owner_id WHERE u.email='umkm@lokama.com'),
 'demo_partner_messages',(SELECT count(*) FROM lokama.partner_chat_messages WHERE id IN (SELECT md5('lokama-chat-demo:partner:'||n)::uuid FROM generate_series(1,8) n)),
 'demo_investor_messages',(SELECT count(*) FROM lokama.discussion_messages WHERE id IN (SELECT md5('lokama-chat-demo:investor:'||n)::uuid FROM generate_series(1,8) n))
 )::text`).Scan(&summary)
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println(summary)
}
