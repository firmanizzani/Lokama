// seed-activity fills operational activity using existing businesses and products.
package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/joho/godotenv"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
)

type investor struct {
	Email  string `json:"email"`
	Name   string `json:"name"`
	Region string `json:"region"`
	ID     string `json:"user_id"`
}

var investors = []investor{{Email: "investor@lokama.com", Name: "Raka Pratama", Region: "Jakarta"}, {Email: "investor.bima@lokama.com", Name: "Bima Santoso", Region: "Semarang"}, {Email: "investor.nadia@lokama.com", Name: "Nadia Putri", Region: "Jakarta"}, {Email: "investor.dimas@lokama.com", Name: "Dimas Wicaksono", Region: "Bandung"}}

const summarySQL = `SELECT jsonb_build_object(
 'date',(now() AT TIME ZONE 'Asia/Jakarta')::date,
 'businesses',(SELECT count(*) FROM lokama.businesses),
 'investors',(SELECT count(*) FROM lokama.profiles WHERE role='capital_partner'),
 'active_partnerships',(SELECT count(*) FROM lokama.partnerships WHERE status='active'),
 'main_active_partnerships',(SELECT count(*) FROM lokama.partnerships k JOIN lokama.businesses b ON b.id IN(k.producer_id,k.retailer_id) JOIN auth.users u ON u.id=b.owner_id WHERE u.email='umkm@lokama.com' AND k.status='active'),
 'businesses_with_sales_today',(SELECT count(DISTINCT retailer_id) FROM lokama.sales WHERE (created_at AT TIME ZONE 'Asia/Jakarta')::date=(now() AT TIME ZONE 'Asia/Jakarta')::date),
 'sales',(SELECT count(*) FROM lokama.sales),
 'shipments',(SELECT count(*) FROM lokama.shipments),
 'businesses_with_consignment',(SELECT count(DISTINCT id) FROM (SELECT producer_id id FROM lokama.shipments UNION SELECT retailer_id FROM lokama.shipments) a),
 'invoices',(SELECT count(*) FROM lokama.invoices),'payments',(SELECT count(*) FROM lokama.payments),
 'plans',(SELECT count(*) FROM lokama.expansion_plans),'reports',(SELECT count(*) FROM lokama.moderation_reports),
 'tickets',(SELECT count(*) FROM lokama.support_tickets),'logs',(SELECT count(*) FROM lokama.admin_activity_logs),
 'investor_activity',(SELECT jsonb_agg(x) FROM (SELECT p.display_name name,p.email,count(DISTINCT e.business_id) stores,count(DISTINCT d.id) conversations,(SELECT count(*) FROM lokama.discussion_messages m JOIN lokama.expansion_discussions r ON r.id=m.discussion_id WHERE r.partner_user_id=p.user_id) messages FROM lokama.profiles p LEFT JOIN lokama.expansion_discussions d ON d.partner_user_id=p.user_id LEFT JOIN lokama.expansion_plans e ON e.id=d.plan_id WHERE p.role='capital_partner' GROUP BY p.user_id ORDER BY p.email) x)
)::text`

func main() {
	apply := flag.Bool("apply", false, "populate activity in the configured database")
	backupOnly := flag.Bool("backup-only", false, "save a local snapshot without modifying remote data")
	flag.Parse()
	if err := run(*apply, *backupOnly); err != nil {
		var pg *pgconn.PgError
		if errors.As(err, &pg) {
			fmt.Fprintf(os.Stderr, "Database SQLSTATE %s: %s\n", pg.Code, pg.Message)
		} else {
			fmt.Fprintln(os.Stderr, err)
		}
		os.Exit(1)
	}
}
func connect(ctx context.Context) (*pgx.Conn, error) {
	for _, name := range []string{"MIGRATION_DATABASE_URL", "DATABASE_URL"} {
		dsn := os.Getenv(name)
		if dsn == "" {
			continue
		}
		cfg, err := pgx.ParseConfig(dsn)
		if err != nil {
			continue
		}
		cfg.ConnectTimeout = 8 * time.Second
		cfg.DefaultQueryExecMode = pgx.QueryExecModeExec
		conn, err := pgx.ConnectConfig(ctx, cfg)
		if err == nil {
			return conn, nil
		}
	}
	return nil, errors.New("database connection unavailable")
}
func snapshot(ctx context.Context, c *pgx.Conn) (string, error) {
	tables := []string{"profiles", "businesses", "products", "applications", "application_comments", "partnerships", "agreement_versions", "agreement_acceptances", "stock_batches", "shipments", "shipment_receipts", "stock_movements", "sales", "sale_allocations", "payable_events", "invoices", "invoice_items", "payments", "supply_requests", "expansion_plans", "expansion_snapshots", "expansion_discussions", "discussion_messages", "expansion_access", "discussion_outcomes", "partner_chat_messages", "moderation_reports", "moderation_actions", "support_tickets", "support_ticket_replies", "admin_activity_logs", "admin_settings"}
	data := map[string]json.RawMessage{}
	var users []byte
	if err := c.QueryRow(ctx, `SELECT COALESCE(jsonb_agg(jsonb_build_object('id',id,'email',email)),'[]') FROM auth.users`).Scan(&users); err != nil {
		return "", err
	}
	data["auth_users"] = users
	for _, t := range tables {
		var raw []byte
		if err := c.QueryRow(ctx, "SELECT COALESCE(jsonb_agg(to_jsonb(t)),'[]'::jsonb) FROM lokama."+t+" t").Scan(&raw); err != nil {
			return "", err
		}
		data[t] = raw
	}
	body, err := json.Marshal(data)
	if err != nil {
		return "", err
	}
	dir := filepath.Join(".toolchain", "activity-backups")
	if err = os.MkdirAll(dir, 0700); err != nil {
		return "", err
	}
	path := filepath.Join(dir, time.Now().UTC().Format("20060102T150405.000000000Z")+".json")
	return path, os.WriteFile(path, body, 0600)
}
func authRequest(ctx context.Context, method, path string, payload any, out any) error {
	key := os.Getenv("SUPABASE_STORAGE_SERVER_CREDENTIAL")
	base := strings.TrimRight(os.Getenv("SUPABASE_URL"), "/")
	if key == "" || base == "" {
		return errors.New("Auth server credentials unavailable")
	}
	body, err := json.Marshal(payload)
	if err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, method, base+"/auth/v1"+path, bytes.NewReader(body))
	if err != nil {
		return errors.New("invalid Auth configuration")
	}
	req.Header.Set("apikey", key)
	if !strings.HasPrefix(key, "sb_secret_") {
		req.Header.Set("Authorization", "Bearer "+key)
	}
	req.Header.Set("Content-Type", "application/json")
	client := &http.Client{Timeout: 20 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	res, err := client.Do(req)
	if err != nil {
		return errors.New("Auth request unavailable")
	}
	defer res.Body.Close()
	if res.StatusCode < 200 || res.StatusCode >= 300 {
		return fmt.Errorf("Auth HTTP %d", res.StatusCode)
	}
	if out != nil {
		return json.NewDecoder(io.LimitReader(res.Body, 1<<20)).Decode(out)
	}
	return nil
}
func run(apply, backupOnly bool) error {
	_ = godotenv.Load("backend/.env")
	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Minute)
	defer cancel()
	c, err := connect(ctx)
	if err != nil {
		return err
	}
	defer c.Close(ctx)
	if apply || backupOnly {
		path, err := snapshot(ctx, c)
		if err != nil {
			return err
		}
		fmt.Println("Local snapshot saved:", path)
	}
	if apply {
		var count int
		if err = c.QueryRow(ctx, "SELECT count(*) FROM lokama.profiles WHERE role='capital_partner'").Scan(&count); err != nil {
			return err
		}
		if count > 4 {
			return errors.New("more than four investors already exist; refusing to change unrelated accounts")
		}
		for i := range investors {
			var role string
			err = c.QueryRow(ctx, "SELECT u.id::text,COALESCE(p.role,'') FROM auth.users u LEFT JOIN lokama.profiles p ON p.user_id=u.id WHERE lower(u.email)=$1", investors[i].Email).Scan(&investors[i].ID, &role)
			if err != nil && !errors.Is(err, pgx.ErrNoRows) {
				return err
			}
			if investors[i].ID != "" && role != "" && role != "capital_partner" {
				return fmt.Errorf("account role conflict for %s", investors[i].Email)
			}
			if investors[i].ID == "" {
				var u struct {
					ID string `json:"id"`
				}
				err = authRequest(ctx, "POST", "/admin/users", map[string]any{"email": investors[i].Email, "password": "demo1234", "email_confirm": true, "user_metadata": map[string]any{"display_name": investors[i].Name}, "app_metadata": map[string]string{"lokama_activity_batch": "activity-v1"}}, &u)
				if err != nil {
					return err
				}
				investors[i].ID = u.ID
				fmt.Println("Investor account created:", investors[i].Email)
			}
		}
		config, _ := json.Marshal(investors)
		if _, err = c.Exec(ctx, "SELECT set_config('lokama.activity_investors',$1,false)", string(config)); err != nil {
			return err
		}
		sql, err := os.ReadFile("database/seeds/activity.sql")
		if err != nil {
			return err
		}
		if _, err = c.Exec(ctx, string(sql), pgx.QueryExecModeSimpleProtocol); err != nil {
			return err
		}
		fmt.Println("Activity transaction committed")
	}
	var summary string
	err = c.QueryRow(ctx, summarySQL).Scan(&summary)
	if err != nil {
		return err
	}
	fmt.Println(summary)
	return nil
}
