package server

import (
	"context"
	"encoding/json"
	"strings"

	"github.com/gofiber/fiber/v3"
	"github.com/jackc/pgx/v5"
)

func (a api) registerPlatform(v1 fiber.Router) {
	v1.Get("/notifications", a.authorize, a.notifications)
	v1.Post("/notifications/read", a.authorize, a.markNotification)
	v1.Post("/notifications/read-all", a.authorize, a.markAllNotifications)
	v1.Post("/moderation/reports", a.authorize, a.fileReport)
	v1.Get("/moderation/reports/me", a.authorize, a.userReports)
	v1.Get("/admin/reports", a.authorize, a.adminReports)
	v1.Post("/admin/reports/:id/actions", a.authorize, a.moderate)
}

const notificationEvents = `WITH actor AS (SELECT user_id FROM lokama.profiles WHERE user_id=$1::uuid),
 own AS (SELECT b.id FROM lokama.businesses b JOIN actor u ON b.owner_id=u.user_id),
 events AS (
  SELECT 'application:'||a.id||':'||a.version AS event_key,
    CASE a.status WHEN 'accepted' THEN 'Pengajuan disetujui: ' WHEN 'rejected' THEN 'Pengajuan ditolak: ' WHEN 'withdrawn' THEN 'Pengajuan ditarik: ' ELSE 'Pengajuan kemitraan baru: ' END||p.name AS title,
    '/app/kemitraan?view=applications' AS target,a.created_at AS occurred_at FROM lokama.applications a JOIN lokama.products p ON p.id=a.product_id
    JOIN own ON own.id IN (a.producer_id,a.retailer_id) WHERE a.initiated_by<>own.id OR a.status<>'pending'
  UNION ALL
  SELECT 'agreement:'||g.id||':'||g.state,'Versi kesepakatan: '||p.name,'/app/kemitraan?status=all',g.created_at
  FROM lokama.agreement_versions g JOIN lokama.partnerships k ON k.id=g.partnership_id JOIN own ON own.id IN (k.producer_id,k.retailer_id)
  JOIN lokama.products p ON p.id=k.product_id WHERE g.state IN ('proposed','active')
  UNION ALL
  SELECT 'shipment:'||s.id||':'||s.status,'Pengiriman konsinyasi: '||p.name,'/app/konsinyasi/pengiriman',s.dispatched_at
  FROM lokama.shipments s JOIN lokama.products p ON p.id=s.product_id JOIN own ON own.id IN (s.producer_id,s.retailer_id)
  UNION ALL
  SELECT 'return:'||r.id||':'||r.status,'Perubahan status retur','/app/konsinyasi/retur',greatest(r.created_at,r.decision_at,r.dispatched_at,r.received_at)
  FROM lokama.return_requests r JOIN lokama.shipments s ON s.id=r.shipment_id JOIN own ON own.id IN (s.producer_id,s.retailer_id)
  UNION ALL
  SELECT 'reconciliation:'||r.id||':'||r.status,'Perubahan rekonsiliasi stok','/app/konsinyasi/rekonsiliasi',greatest(r.created_at,r.decided_at,r.posted_at)
  FROM lokama.reconciliation_sessions r JOIN lokama.shipments s ON s.id=r.shipment_id JOIN own ON own.id IN (s.producer_id,s.retailer_id)
  UNION ALL
  SELECT 'invoice:'||i.id,'Tagihan konsinyasi tersedia','/app/setoran',i.created_at
  FROM lokama.invoices i JOIN lokama.partnerships k ON k.id=i.partnership_id JOIN own ON own.id=k.retailer_id
  UNION ALL
  SELECT 'payment:'||p.id||':'||p.status,CASE p.status WHEN 'confirmed' THEN 'Setoran dikonfirmasi' WHEN 'rejected' THEN 'Setoran ditolak' ELSE 'Setoran menunggu konfirmasi' END,'/app/setoran',greatest(p.created_at,p.decided_at)
  FROM lokama.payments p JOIN lokama.invoices i ON i.id=p.invoice_id JOIN lokama.partnerships k ON k.id=i.partnership_id
  JOIN own ON own.id IN (k.producer_id,k.retailer_id)
  UNION ALL
  SELECT 'expiry:'||b.id,'Periksa kedaluwarsa: '||p.name,'/app/stok/kedaluwarsa',b.expires_on::timestamptz
  FROM lokama.stock_batches b JOIN lokama.products p ON p.id=b.product_id JOIN own ON own.id=b.owner_id
  WHERE b.expires_on<=` + businessDate + `+14 AND b.available_quantity>0
  UNION ALL
  SELECT 'expiry-incoming:'||s.id,'Periksa kedaluwarsa titipan: '||p.name,'/app/stok/kedaluwarsa',b.expires_on::timestamptz
  FROM lokama.shipments s JOIN lokama.stock_batches b ON b.id=s.batch_id JOIN lokama.products p ON p.id=s.product_id
  JOIN own ON own.id IN (s.retailer_id,s.producer_id) WHERE b.expires_on<=` + businessDate + `+14 AND s.available_quantity>0
  UNION ALL
  SELECT 'supply:'||r.id||':'||r.version,'Perubahan permintaan pasokan','/app/pasokan',r.created_at
  FROM lokama.supply_requests r JOIN lokama.partnerships k ON k.id=r.partnership_id JOIN own ON own.id IN (k.producer_id,k.retailer_id)
  UNION ALL
  SELECT 'discussion:'||m.id,'Pesan baru di diskusi simulasi','/diskusi/'||d.id,m.created_at
  FROM lokama.discussion_messages m JOIN lokama.expansion_discussions d ON d.id=m.discussion_id JOIN lokama.expansion_plans p ON p.id=d.plan_id
  JOIN lokama.businesses b ON b.id=p.business_id JOIN actor ON actor.user_id IN (b.owner_id,d.partner_user_id)
  JOIN lokama.profiles u ON u.user_id=actor.user_id AND u.sandbox_participant
  WHERE $2::boolean AND m.author_user_id<>actor.user_id
 )`

const adminNotificationEvents = `WITH events AS (
 SELECT 'report:'||r.id||':'||r.status AS event_key,
  'Laporan #LP-'||upper(left(replace(r.id::text,'-',''),4))||': '||b.name AS title,
  '/admin/laporan' AS target,r.created_at AS occurred_at
 FROM lokama.moderation_reports r JOIN lokama.businesses b ON b.id=r.business_id
 WHERE r.status IN ('open','in_progress')
 UNION ALL
 SELECT 'ticket:'||t.id||':'||t.status,
  'Tiket #BP-'||(10500+t.ticket_number)||': '||t.subject,
  '/admin/bantuan',t.created_at
 FROM lokama.support_tickets t WHERE t.status IN ('open','waiting_response')
)`

func (a api) notifications(c fiber.Ctx) error {
	user := c.Locals("account").(account)
	var (
		result json.RawMessage
		err    error
	)
	if user.Role == "admin" {
		result, err = readJSON(a.store.pool.QueryRow(c.Context(), adminNotificationEvents+`
 SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
  SELECT e.*,r.read_at FROM events e LEFT JOIN lokama.notification_reads r ON r.event_key=e.event_key AND r.user_id=$1::uuid
  ORDER BY e.occurred_at DESC,e.event_key LIMIT 100) x`, user.ID))
	} else {
		result, err = readJSON(a.store.pool.QueryRow(c.Context(), notificationEvents+`
 SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
  SELECT e.*,r.read_at FROM events e LEFT JOIN lokama.notification_reads r ON r.event_key=e.event_key AND r.user_id=$1::uuid
  ORDER BY e.occurred_at DESC,e.event_key LIMIT 100) x`, user.ID, a.sandboxEnabled))
	}
	if err != nil {
		return tradeError(c, err)
	}
	return respond(c, 200, result, "")
}

func (a api) markNotification(c fiber.Ctx) error {
	user := c.Locals("account").(account)
	var in struct {
		Key string `json:"event_key"`
	}
	if !decodeJSON(c, &in) || !validLength(in.Key, 1, 130) {
		return fail(c, 422, "VALIDATION_FAILED", "Notifikasi tidak valid.")
	}
	var err error
	if user.Role == "admin" {
		_, err = a.store.pool.Exec(c.Context(), adminNotificationEvents+` INSERT INTO lokama.notification_reads(user_id,event_key)
  SELECT $1::uuid,event_key FROM events WHERE event_key=$2 ON CONFLICT DO NOTHING`, user.ID, in.Key)
	} else {
		_, err = a.store.pool.Exec(c.Context(), notificationEvents+` INSERT INTO lokama.notification_reads(user_id,event_key)
  SELECT $1::uuid,event_key FROM events WHERE event_key=$3 ON CONFLICT DO NOTHING`, user.ID, a.sandboxEnabled, in.Key)
	}
	if err != nil {
		return tradeError(c, err)
	}
	return respond(c, 200, fiber.Map{"status": "read"}, "")
}

func (a api) markAllNotifications(c fiber.Ctx) error {
	user := c.Locals("account").(account)
	var err error
	if user.Role == "admin" {
		_, err = a.store.pool.Exec(c.Context(), adminNotificationEvents+` INSERT INTO lokama.notification_reads(user_id,event_key)
  SELECT $1::uuid,event_key FROM events ON CONFLICT DO NOTHING`, user.ID)
	} else {
		_, err = a.store.pool.Exec(c.Context(), notificationEvents+` INSERT INTO lokama.notification_reads(user_id,event_key)
  SELECT $1::uuid,event_key FROM events ON CONFLICT DO NOTHING`, user.ID, a.sandboxEnabled)
	}
	if err != nil {
		return tradeError(c, err)
	}
	return respond(c, 200, fiber.Map{"status": "read"}, "")
}

func (a api) userReports(c fiber.Ctx) error {
	user := c.Locals("account").(account)
	result, err := readJSON(a.store.pool.QueryRow(c.Context(), `SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
 SELECT r.id,r.reason,r.category,r.status,r.created_at,b.name AS business_name,b.slug AS business_slug,
  (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',v.id,'action',v.action,'note',v.note,'created_at',v.created_at) ORDER BY v.created_at),'[]'::jsonb)
   FROM lokama.moderation_actions v WHERE v.report_id=r.id) AS actions
 FROM lokama.moderation_reports r JOIN lokama.businesses b ON b.id=r.business_id
 WHERE r.reporter_id=$1::uuid ORDER BY r.created_at DESC,r.id DESC LIMIT 100) x`, user.ID))
	if err != nil {
		return tradeError(c, err)
	}
	return respond(c, 200, result, "")
}

func validReportCategory(category string) bool {
	return category == "Konten Menyesatkan" || category == "Spam" || category == "Penyalahgunaan Akun" || category == "Lainnya"
}

func (a api) fileReport(c fiber.Ctx) error {
	user := c.Locals("account").(account)
	if user.Role == "admin" {
		return fail(c, 403, "FORBIDDEN", "Kirim laporan melalui akun pengguna.")
	}
	var in struct {
		Slug     string `json:"business_slug"`
		Reason   string `json:"reason"`
		Category string `json:"category"`
	}
	if !decodeJSON(c, &in) || len(in.Slug) > 100 || !slugPattern.MatchString(in.Slug) || !validLength(strings.TrimSpace(in.Reason), 10, 700) {
		return fail(c, 422, "VALIDATION_FAILED", "Jelaskan alasan laporan minimal 10 karakter.")
	}
	if in.Category == "" {
		in.Category = "Konten Menyesatkan"
	}
	if !validReportCategory(in.Category) {
		return fail(c, 422, "VALIDATION_FAILED", "Pilih alasan laporan yang tersedia.")
	}
	return a.mutateAs(c, tradeActor{UserID: user.ID}, "moderation.report", in, 201, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		return readJSON(tx.QueryRow(ctx, `INSERT INTO lokama.moderation_reports AS r (reporter_id,business_id,reason,category,has_evidence)
   SELECT $1::uuid,id,$3,$4,false FROM lokama.businesses WHERE slug=$2 AND visibility='public' AND owner_id<>$1::uuid
   RETURNING jsonb_build_object('id',r.id,'status',r.status)`, actor.UserID, in.Slug, strings.TrimSpace(in.Reason), in.Category))
	})
}

func (a api) adminReports(c fiber.Ctx) error {
	if c.Locals("account").(account).Role != "admin" {
		return fail(c, 403, "FORBIDDEN", "Area ini khusus admin internal.")
	}
	result, err := readJSON(a.store.pool.QueryRow(c.Context(), `SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
 SELECT r.id,r.reason,r.status,r.created_at,b.name AS business_name,u.status AS account_status,
  r.category,r.has_evidence,r.target_type,r.rejection_reason,
  COALESCE(NULLIF(rep.display_name,''), NULLIF(split_part(rep.email,'@',1),''), 'Pengguna Lokama') AS reporter_name,
  (SELECT COALESCE(jsonb_agg(to_jsonb(v)-'actor_user_id' ORDER BY v.created_at),'[]'::jsonb)
  FROM lokama.moderation_actions v WHERE v.report_id=r.id) AS actions
 FROM lokama.moderation_reports r
 JOIN lokama.businesses b ON b.id=r.business_id
 JOIN lokama.profiles u ON u.user_id=b.owner_id
 LEFT JOIN lokama.profiles rep ON rep.user_id=r.reporter_id
 ORDER BY r.created_at DESC LIMIT 100) x`))
	if err != nil {
		return tradeError(c, err)
	}
	return respond(c, 200, result, "")
}

func (a api) moderate(c fiber.Ctx) error {
	user := c.Locals("account").(account)
	if user.Role != "admin" {
		return fail(c, 403, "FORBIDDEN", "Area ini khusus admin internal.")
	}
	id := c.Params("id")
	var in struct {
		Action string `json:"action"`
		Note   string `json:"note"`
	}
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) ||
		(in.Action != "suspend" && in.Action != "restore" && in.Action != "dismiss" && in.Action != "process" && in.Action != "resolve") ||
		!validLength(strings.TrimSpace(in.Note), 3, 700) {
		return fail(c, 422, "VALIDATION_FAILED", "Pilih tindakan dan isi alasan moderasi.")
	}
	note := strings.TrimSpace(in.Note)
	return a.mutateAs(c, tradeActor{UserID: user.ID}, "moderation.action."+id, in, 201, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		var owner, reportState, businessName string
		err := tx.QueryRow(ctx, `SELECT b.owner_id::text,r.status,b.name FROM lokama.moderation_reports r JOIN lokama.businesses b ON b.id=r.business_id
   WHERE r.id=$1::uuid AND b.owner_id<>$2::uuid FOR UPDATE OF r`, id, actor.UserID).Scan(&owner, &reportState, &businessName)
		if err != nil {
			return nil, err
		}
		if in.Action == "restore" {
			result, err := tx.Exec(ctx, `UPDATE lokama.profiles SET status='active' WHERE user_id=$1::uuid AND status='suspended' AND role='business_manager'`, owner)
			if err != nil {
				return nil, err
			}
			if result.RowsAffected() != 1 {
				return nil, fiber.NewError(409, "Akun tidak sedang dibatasi.")
			}
		} else if reportState != "open" && reportState != "in_progress" {
			return nil, fiber.NewError(409, "Laporan ini sudah ditinjau.")
		}
		if in.Action == "suspend" {
			result, err := tx.Exec(ctx, `UPDATE lokama.profiles SET status='suspended' WHERE user_id=$1::uuid AND status='active' AND role='business_manager'`, owner)
			if err != nil {
				return nil, err
			}
			if result.RowsAffected() != 1 {
				return nil, fiber.NewError(409, "Akun sudah dibatasi atau tidak dapat dimoderasi.")
			}
		}
		state := "resolved"
		rejection := ""
		switch in.Action {
		case "dismiss":
			state = "dismissed"
			rejection = note
		case "process":
			state = "in_progress"
		}
		_, err = tx.Exec(ctx, `UPDATE lokama.moderation_reports SET status=$2, rejection_reason=CASE WHEN $3<>'' THEN $3 ELSE rejection_reason END WHERE id=$1::uuid`, id, state, rejection)
		if err != nil {
			return nil, err
		}
		reportCode := "#LP-" + strings.ToUpper(strings.ReplaceAll(id, "-", "")[:4])
		if err := recordAdminLog(ctx, tx, actor.UserID, "Menindaklanjuti laporan pengguna", "Laporan Pengguna", reportCode, note, "menindaklanjuti laporan "+reportCode+" untuk", businessName); err != nil {
			return nil, err
		}
		if in.Action == "process" || in.Action == "resolve" {
			return json.Marshal(fiber.Map{"id": id, "action": in.Action, "status": state, "note": note})
		}
		return readJSON(tx.QueryRow(ctx, `INSERT INTO lokama.moderation_actions AS v(report_id,actor_user_id,action,note)
   VALUES($1::uuid,$2::uuid,$3,$4) RETURNING to_jsonb(v)-'actor_user_id'`, id, actor.UserID, in.Action, note))
	})
}
