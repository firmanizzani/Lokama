package server

import (
	"context"
	"encoding/json"
	"strings"

	"github.com/gofiber/fiber/v3"
	"github.com/jackc/pgx/v5"
)

func (a api) registerAdmin(v1 fiber.Router) {
	v1.Get("/support/tickets", a.authorize, a.userTickets)
	v1.Post("/support/tickets", a.authorize, a.createSupportTicket)
	v1.Get("/admin/overview", a.authorize, a.adminOverview)
	v1.Get("/admin/umkm", a.authorize, a.adminUmkmList)
	v1.Post("/admin/umkm/:id/moderate", a.authorize, a.adminModerateUmkm)
	v1.Get("/admin/investors", a.authorize, a.adminInvestorList)
	v1.Post("/admin/investors/:id/moderate", a.authorize, a.adminModerateInvestor)
	v1.Get("/admin/products", a.authorize, a.adminProductList)
	v1.Post("/admin/products/:id/moderate", a.authorize, a.adminModerateProduct)
	v1.Get("/admin/partnerships", a.authorize, a.adminPartnershipList)
	v1.Post("/admin/partnerships/:id/moderate", a.authorize, a.adminModeratePartnership)
	v1.Get("/admin/expansions", a.authorize, a.adminExpansionList)
	v1.Post("/admin/expansions", a.authorize, a.adminCreateExpansion)
	v1.Post("/admin/expansions/:id/moderate", a.authorize, a.adminModerateExpansion)
	v1.Get("/admin/tickets", a.authorize, a.adminTicketList)
	v1.Post("/admin/tickets/:id/reply", a.authorize, a.adminReplyTicket)
	v1.Get("/admin/activity-logs", a.authorize, a.adminActivityLogs)
	v1.Post("/admin/activity-logs", a.authorize, a.adminCreateNote)
	v1.Get("/admin/settings", a.authorize, a.adminGetSettings)
	v1.Post("/admin/settings", a.authorize, a.adminSaveSettings)
}

func requireAdmin(c fiber.Ctx) (account, bool) {
	user := c.Locals("account").(account)
	return user, user.Role == "admin"
}

func adminDisplayName(ctx context.Context, tx pgx.Tx, userID string) string {
	var name string
	err := tx.QueryRow(ctx, `SELECT COALESCE(NULLIF(full_name,''),'Admin Internal') FROM lokama.admin_settings WHERE user_id=$1::uuid`, userID).Scan(&name)
	if err != nil || strings.TrimSpace(name) == "" {
		return "Admin Internal"
	}
	return name
}

func recordAdminLog(ctx context.Context, tx pgx.Tx, actorID, activity, activityType, targetID, detail, shortSentence, shortTarget string) error {
	adminName := adminDisplayName(ctx, tx, actorID)
	_, err := tx.Exec(ctx, `INSERT INTO lokama.admin_activity_logs
  (actor_user_id,admin_name,activity,activity_type,target_id,detail,short_sentence,short_target)
  VALUES ($1::uuid,$2,$3,$4,$5,$6,$7,$8)`,
		actorID, adminName, strings.TrimSpace(activity), activityType, strings.TrimSpace(targetID),
		strings.TrimSpace(detail), strings.TrimSpace(shortSentence), strings.TrimSpace(shortTarget))
	return err
}

func (a api) adminOverview(c fiber.Ctx) error {
	if _, ok := requireAdmin(c); !ok {
		return fail(c, 403, "FORBIDDEN", "Area ini khusus admin internal.")
	}
	result, err := readJSON(a.store.pool.QueryRow(c.Context(), `SELECT jsonb_build_object(
  'total_umkm', (SELECT count(*) FROM lokama.businesses),
  'total_investors', (SELECT count(*) FROM lokama.profiles WHERE role='capital_partner'),
  'total_reports', (SELECT count(*) FROM lokama.moderation_reports),
  'suspended_accounts', (SELECT count(*) FROM lokama.profiles WHERE status='suspended')
 )`))
	if err != nil {
		return tradeError(c, err)
	}
	return respond(c, 200, result, "")
}

func (a api) adminUmkmList(c fiber.Ctx) error {
	if _, ok := requireAdmin(c); !ok {
		return fail(c, 403, "FORBIDDEN", "Area ini khusus admin internal.")
	}
	result, err := readJSON(a.store.pool.QueryRow(c.Context(), `SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
  SELECT b.id::text AS id,
   b.owner_id::text AS owner_id,
   b.slug,
   b.image_id,
   'UMKM-' || upper(left(replace(b.id::text,'-',''), 5)) AS code,
   b.name,
   COALESCE(NULLIF(p.display_name,''), NULLIF(split_part(p.email,'@',1),''), b.name) AS owner,
   p.email,
   COALESCE(c.label, b.category) AS category,
   b.city AS region,
   p.status AS account_status,
   p.verification_status,
   b.visibility,
   p.admin_note,
   b.created_at
  FROM lokama.businesses b
  JOIN lokama.profiles p ON p.user_id=b.owner_id
  LEFT JOIN lokama.categories c ON c.code=b.category
  ORDER BY b.created_at DESC, b.id DESC
  LIMIT 300
 ) x`))
	if err != nil {
		return tradeError(c, err)
	}
	return respond(c, 200, result, "")
}

func (a api) adminModerateUmkm(c fiber.Ctx) error {
	user, ok := requireAdmin(c)
	if !ok {
		return fail(c, 403, "FORBIDDEN", "Area ini khusus admin internal.")
	}
	id := c.Params("id")
	var in struct {
		Status             string `json:"status"`
		VerificationStatus string `json:"verification_status"`
		Note               string `json:"note"`
	}
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) ||
		(in.Status != "active" && in.Status != "suspended") ||
		(in.VerificationStatus != "verified" && in.VerificationStatus != "pending") ||
		len(strings.TrimSpace(in.Note)) > 700 {
		return fail(c, 422, "VALIDATION_FAILED", "Periksa status akun, verifikasi, dan catatan moderasi.")
	}
	note := strings.TrimSpace(in.Note)
	return a.mutateAs(c, tradeActor{UserID: user.ID}, "admin.umkm.moderate."+id, in, 200, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		var ownerID, businessName string
		err := tx.QueryRow(ctx, `SELECT b.owner_id::text, b.name FROM lokama.businesses b WHERE b.id=$1::uuid FOR UPDATE`, id).Scan(&ownerID, &businessName)
		if err != nil {
			return nil, err
		}
		res, err := tx.Exec(ctx, `UPDATE lokama.profiles SET status=$2, verification_status=$3, admin_note=$4
   WHERE user_id=$1::uuid AND role='business_manager'`, ownerID, in.Status, in.VerificationStatus, note)
		if err != nil {
			return nil, err
		}
		if res.RowsAffected() != 1 {
			return nil, fiber.NewError(409, "Akun pengelola UMKM tidak dapat dimoderasi.")
		}
		code := "UMKM-" + strings.ToUpper(strings.ReplaceAll(id, "-", "")[:5])
		activity := "Memperbarui moderasi UMKM"
		shortSentence := "memperbarui status"
		if in.Status == "suspended" {
			activity = "Menangguhkan akun UMKM"
			shortSentence = "menangguhkan akun"
		}
		detail := note
		if detail == "" {
			detail = "Status akun " + businessName + " diubah ke " + in.Status + " (" + in.VerificationStatus + ")."
		}
		if err := recordAdminLog(ctx, tx, actor.UserID, activity, "Moderasi Akun", code, detail, shortSentence, businessName); err != nil {
			return nil, err
		}
		return json.Marshal(fiber.Map{
			"id":                  id,
			"status":              in.Status,
			"verification_status": in.VerificationStatus,
			"note":                note,
		})
	})
}

func (a api) adminInvestorList(c fiber.Ctx) error {
	if _, ok := requireAdmin(c); !ok {
		return fail(c, 403, "FORBIDDEN", "Area ini khusus admin internal.")
	}
	result, err := readJSON(a.store.pool.QueryRow(c.Context(), `SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
  SELECT p.user_id::text AS id,
   'inv_' || COALESCE(NULLIF(regexp_replace(split_part(p.email,'@',1), '[^a-zA-Z0-9_]', '', 'g'),''), left(replace(p.user_id::text,'-',''), 6)) AS handle,
   COALESCE(NULLIF(p.display_name,''), NULLIF(split_part(p.email,'@',1),''), 'Mitra Modal') AS full_name,
   p.email,
   p.investor_type,
   COALESCE(NULLIF(p.region,''), 'Indonesia') AS region,
   p.status AS profile_status,
   p.verification_status,
   p.sandbox_participant,
   p.admin_note,
   p.created_at
  FROM lokama.profiles p
  WHERE p.role='capital_partner'
  ORDER BY p.created_at DESC, p.user_id DESC
  LIMIT 300
 ) x`))
	if err != nil {
		return tradeError(c, err)
	}
	return respond(c, 200, result, "")
}

func (a api) adminModerateInvestor(c fiber.Ctx) error {
	user, ok := requireAdmin(c)
	if !ok {
		return fail(c, 403, "FORBIDDEN", "Area ini khusus admin internal.")
	}
	id := c.Params("id")
	var in struct {
		Status             string `json:"status"`
		VerificationStatus string `json:"verification_status"`
		Note               string `json:"note"`
	}
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) ||
		(in.Status != "active" && in.Status != "suspended") ||
		(in.VerificationStatus != "verified" && in.VerificationStatus != "pending") ||
		len(strings.TrimSpace(in.Note)) > 700 {
		return fail(c, 422, "VALIDATION_FAILED", "Periksa status profil, verifikasi, dan catatan moderasi.")
	}
	note := strings.TrimSpace(in.Note)
	return a.mutateAs(c, tradeActor{UserID: user.ID}, "admin.investor.moderate."+id, in, 200, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		var email, displayName string
		err := tx.QueryRow(ctx, `SELECT email, display_name FROM lokama.profiles WHERE user_id=$1::uuid AND role='capital_partner' FOR UPDATE`, id).Scan(&email, &displayName)
		if err != nil {
			return nil, err
		}
		res, err := tx.Exec(ctx, `UPDATE lokama.profiles SET status=$2, verification_status=$3, admin_note=$4
   WHERE user_id=$1::uuid AND role='capital_partner'`, id, in.Status, in.VerificationStatus, note)
		if err != nil {
			return nil, err
		}
		if res.RowsAffected() != 1 {
			return nil, fiber.NewError(409, "Akun investor tidak dapat dimoderasi.")
		}
		target := strings.TrimSpace(displayName)
		if target == "" {
			if local, _, hasAt := strings.Cut(email, "@"); hasAt && local != "" {
				target = "inv_" + local
			} else {
				target = "inv_" + strings.ReplaceAll(id, "-", "")[:6]
			}
		}
		activity := "Memperbarui verifikasi investor"
		shortSentence := "memperbarui akun"
		if in.Status == "suspended" {
			activity = "Menangguhkan akun pengguna"
			shortSentence = "menangguhkan akun"
		}
		detail := note
		if detail == "" {
			detail = "Profil " + target + " diubah ke " + in.Status + " (" + in.VerificationStatus + ")."
		}
		if err := recordAdminLog(ctx, tx, actor.UserID, activity, "Moderasi Akun", target, detail, shortSentence, target); err != nil {
			return nil, err
		}
		return json.Marshal(fiber.Map{
			"id":                  id,
			"status":              in.Status,
			"verification_status": in.VerificationStatus,
			"note":                note,
		})
	})
}

func (a api) adminProductList(c fiber.Ctx) error {
	if _, ok := requireAdmin(c); !ok {
		return fail(c, 403, "FORBIDDEN", "Area ini khusus admin internal.")
	}
	result, err := readJSON(a.store.pool.QueryRow(c.Context(), `SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
  SELECT p.id::text AS id,
   p.name,
   p.sku,
   COALESCE(c.label, p.category) AS category,
   b.name AS umkm_name,
   'UMKM-' || upper(left(replace(b.id::text,'-',''), 5)) AS umkm_code,
   p.moderation_status,
   p.visibility,
   p.moderation_reason,
   p.image_id,
   COALESCE(p.moderated_at, p.created_at) AS reviewed_at
  FROM lokama.products p
  JOIN lokama.businesses b ON b.id=p.business_id
  LEFT JOIN lokama.categories c ON c.code=p.category
  WHERE NOT p.archived
  ORDER BY COALESCE(p.moderated_at, p.created_at) DESC, p.id DESC
  LIMIT 300
 ) x`))
	if err != nil {
		return tradeError(c, err)
	}
	return respond(c, 200, result, "")
}

func (a api) adminModerateProduct(c fiber.Ctx) error {
	user, ok := requireAdmin(c)
	if !ok {
		return fail(c, 403, "FORBIDDEN", "Area ini khusus admin internal.")
	}
	id := c.Params("id")
	var in struct {
		Status string `json:"status"`
		Reason string `json:"reason"`
	}
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) ||
		(in.Status != "published" && in.Status != "review" && in.Status != "rejected") ||
		len(strings.TrimSpace(in.Reason)) > 700 {
		return fail(c, 422, "VALIDATION_FAILED", "Periksa status moderasi dan catatan produk.")
	}
	reason := strings.TrimSpace(in.Reason)
	return a.mutateAs(c, tradeActor{UserID: user.ID}, "admin.product.moderate."+id, in, 200, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		var name, sku string
		err := tx.QueryRow(ctx, `UPDATE lokama.products
   SET moderation_status=$2, moderation_reason=$3, moderated_at=now(),
       visibility=CASE WHEN $2='published' THEN 'public' ELSE 'private' END,
       version=version+1
   WHERE id=$1::uuid RETURNING name, sku`, id, in.Status, reason).Scan(&name, &sku)
		if err != nil {
			return nil, err
		}
		activity := "Memoderasi produk (" + in.Status + ")"
		shortSentence := "memoderasi produk"
		if in.Status == "published" {
			activity = "Menyetujui listing produk"
			shortSentence = "menyetujui listing"
		}
		detail := reason
		if detail == "" {
			detail = `Produk "` + name + `" diperbarui ke status ` + in.Status + "."
		}
		if err := recordAdminLog(ctx, tx, actor.UserID, activity, "Moderasi Produk", sku, detail, shortSentence, name); err != nil {
			return nil, err
		}
		return json.Marshal(fiber.Map{
			"id":     id,
			"status": in.Status,
			"reason": reason,
		})
	})
}

func (a api) adminPartnershipList(c fiber.Ctx) error {
	if _, ok := requireAdmin(c); !ok {
		return fail(c, 403, "FORBIDDEN", "Area ini khusus admin internal.")
	}
	result, err := readJSON(a.store.pool.QueryRow(c.Context(), `SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
  SELECT k.id::text AS id,
   'KMT-' || upper(left(replace(k.id::text,'-',''), 5)) AS code,
   prod.name AS umkm_name,
   ret.name AS partner_name,
   p.name AS product_name,
   k.status,
   k.admin_flag,
   k.admin_flag_note,
   k.updated_at
  FROM lokama.partnerships k
  JOIN lokama.businesses prod ON prod.id=k.producer_id
  JOIN lokama.businesses ret ON ret.id=k.retailer_id
  JOIN lokama.products p ON p.id=k.product_id
  ORDER BY k.updated_at DESC, k.id DESC
  LIMIT 300
 ) x`))
	if err != nil {
		return tradeError(c, err)
	}
	return respond(c, 200, result, "")
}

func (a api) adminModeratePartnership(c fiber.Ctx) error {
	user, ok := requireAdmin(c)
	if !ok {
		return fail(c, 403, "FORBIDDEN", "Area ini khusus admin internal.")
	}
	id := c.Params("id")
	var in struct {
		Status    string `json:"status"`
		AdminFlag string `json:"admin_flag"`
		Note      string `json:"note"`
	}
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) ||
		(in.Status != "active" && in.Status != "negotiating" && in.Status != "ended") ||
		(in.AdminFlag != "none" && in.AdminFlag != "review" && in.AdminFlag != "complaint") ||
		len(strings.TrimSpace(in.Note)) > 700 {
		return fail(c, 422, "VALIDATION_FAILED", "Periksa status kemitraan dan flag tinjauan.")
	}
	note := strings.TrimSpace(in.Note)
	return a.mutateAs(c, tradeActor{UserID: user.ID}, "admin.partnership.moderate."+id, in, 200, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		var updatedID string
		err := tx.QueryRow(ctx, `UPDATE lokama.partnerships
   SET status=$2, admin_flag=$3, admin_flag_note=$4, updated_at=now(), version=version+1
   WHERE id=$1::uuid RETURNING id::text`, id, in.Status, in.AdminFlag, note).Scan(&updatedID)
		if err != nil {
			return nil, err
		}
		code := "KMT-" + strings.ToUpper(strings.ReplaceAll(id, "-", "")[:5])
		detail := note
		if detail == "" {
			detail = "Kemitraan " + code + " diperbarui ke status " + in.Status + " (flag: " + in.AdminFlag + ")."
		}
		if err := recordAdminLog(ctx, tx, actor.UserID, "Meninjau isu kemitraan", "Moderasi Akun", code, detail, "meninjau kemitraan", code); err != nil {
			return nil, err
		}
		return json.Marshal(fiber.Map{
			"id":         updatedID,
			"status":     in.Status,
			"admin_flag": in.AdminFlag,
			"note":       note,
		})
	})
}

func (a api) adminExpansionList(c fiber.Ctx) error {
	if _, ok := requireAdmin(c); !ok {
		return fail(c, 403, "FORBIDDEN", "Area ini khusus admin internal.")
	}
	result, err := readJSON(a.store.pool.QueryRow(c.Context(), `SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
  SELECT ep.id::text AS id,
   'EXP-' || upper(left(replace(ep.id::text,'-',''), 4)) AS code,
   ep.title,
   b.name AS umkm_name,
   'UMKM-' || upper(left(replace(b.id::text,'-',''), 5)) AS umkm_code,
   COALESCE(c.label, b.category) AS sector,
   b.city AS target_region,
   ep.status,
   ep.review_status,
   ep.review_note,
   ep.funding_need,
   ep.created_at
  FROM lokama.expansion_plans ep
  JOIN lokama.businesses b ON b.id=ep.business_id
  LEFT JOIN lokama.categories c ON c.code=b.category
  ORDER BY ep.created_at DESC, ep.id DESC
  LIMIT 300
 ) x`))
	if err != nil {
		return tradeError(c, err)
	}
	return respond(c, 200, result, "")
}

func (a api) adminCreateExpansion(c fiber.Ctx) error {
	user, ok := requireAdmin(c)
	if !ok {
		return fail(c, 403, "FORBIDDEN", "Area ini khusus admin internal.")
	}
	var in struct {
		BusinessID    string `json:"business_id"`
		Title         string `json:"title"`
		PublicSummary string `json:"public_summary"`
		FundingNeed   int64  `json:"funding_need"`
	}
	title := ""
	summary := ""
	if decodeJSON(c, &in) {
		title = strings.TrimSpace(in.Title)
		summary = strings.TrimSpace(in.PublicSummary)
	}
	if !uuidPattern.MatchString(in.BusinessID) || !validLength(title, 3, 120) || len(summary) > 500 ||
		in.FundingNeed < 0 || in.FundingNeed > 1_000_000_000_000 {
		return fail(c, 422, "VALIDATION_FAILED", "Pilih UMKM dan isi judul peluang ekspansi (minimal 3 karakter).")
	}
	if summary == "" {
		summary = "Rencana ekspansi usaha " + title + " untuk pengajuan kurasi admin Lokama."
	}
	fundingNeed := in.FundingNeed
	if fundingNeed <= 0 {
		fundingNeed = 50_000_000
	}
	return a.mutateAs(c, tradeActor{UserID: user.ID}, "admin.expansion.create", in, 201, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		var businessName string
		if err := tx.QueryRow(ctx, `SELECT name FROM lokama.businesses WHERE id=$1::uuid`, in.BusinessID).Scan(&businessName); err != nil {
			return nil, err
		}
		budgetJSON, err := json.Marshal([]map[string]any{{"item": "Pengembangan operasional", "amount": fundingNeed}})
		if err != nil {
			return nil, err
		}
		var newID string
		err = tx.QueryRow(ctx, `INSERT INTO lokama.expansion_plans
   (business_id,status,review_status,title,objective,public_summary,funding_need,budget,current_capacity,target_capacity,capacity_unit,assumptions,risks)
   VALUES ($1::uuid,'draft','in_review',$2,$3,$4,$5,$6::jsonb,100,250,'unit/bulan',$7,$8)
   RETURNING id::text`,
			in.BusinessID,
			title,
			"Ekspansi kapasitas usaha dan jangkauan distribusi untuk "+businessName+".",
			summary,
			fundingNeed,
			string(budgetJSON),
			"Permintaan pasar konsisten dan kesiapan operasional telah dievaluasi.",
			"Fluktuasi pasokan bahan baku dimitigasi melalui kontrak pemasok.",
		).Scan(&newID)
		if err != nil {
			return nil, err
		}
		code := "EXP-" + strings.ToUpper(strings.ReplaceAll(newID, "-", "")[:4])
		detail := `Peluang "` + title + `" dari ` + businessName + ` ditambahkan untuk ditinjau.`
		if err := recordAdminLog(ctx, tx, actor.UserID, "Menambahkan peluang ekspansi", "Moderasi Produk", code, detail, "menambahkan peluang ekspansi", code); err != nil {
			return nil, err
		}
		return json.Marshal(fiber.Map{"id": newID, "title": title})
	})
}

func (a api) adminModerateExpansion(c fiber.Ctx) error {
	user, ok := requireAdmin(c)
	if !ok {
		return fail(c, 403, "FORBIDDEN", "Area ini khusus admin internal.")
	}
	id := c.Params("id")
	var in struct {
		ReviewStatus string `json:"review_status"`
		Publish      bool   `json:"publish"`
		Reason       string `json:"reason"`
	}
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) ||
		(in.ReviewStatus != "approved" && in.ReviewStatus != "in_review" && in.ReviewStatus != "needs_revision" && in.ReviewStatus != "rejected") ||
		len(strings.TrimSpace(in.Reason)) > 700 {
		return fail(c, 422, "VALIDATION_FAILED", "Periksa status review dan catatan peluang ekspansi.")
	}
	reason := strings.TrimSpace(in.Reason)
	nextPlanStatus := "draft"
	if in.ReviewStatus == "approved" && in.Publish {
		nextPlanStatus = "published"
	} else if in.ReviewStatus == "rejected" {
		nextPlanStatus = "closed"
	}
	return a.mutateAs(c, tradeActor{UserID: user.ID}, "admin.expansion.moderate."+id, in, 200, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		var title string
		err := tx.QueryRow(ctx, `UPDATE lokama.expansion_plans
   SET review_status=$2, review_note=$3, reviewed_at=now(), status=$4,
       published_at=CASE WHEN $4='published' THEN COALESCE(published_at, now()) ELSE published_at END,
       revision=revision+1
   WHERE id=$1::uuid RETURNING title`, id, in.ReviewStatus, reason, nextPlanStatus).Scan(&title)
		if err != nil {
			return nil, err
		}
		code := "EXP-" + strings.ToUpper(strings.ReplaceAll(id, "-", "")[:4])
		detail := reason
		if detail == "" {
			detail = `Peluang "` + title + `" ditetapkan sebagai ` + in.ReviewStatus + "."
		}
		if err := recordAdminLog(ctx, tx, actor.UserID, "Memperbarui peluang ekspansi ("+in.ReviewStatus+")", "Moderasi Produk", code, detail, "memperbarui peluang "+code+" menjadi", in.ReviewStatus); err != nil {
			return nil, err
		}
		return json.Marshal(fiber.Map{
			"id":            id,
			"review_status": in.ReviewStatus,
			"status":        nextPlanStatus,
			"reason":        reason,
		})
	})
}

func validTicketCategory(category string) bool {
	return category == "Akun & Profil" ||
		category == "Verifikasi" ||
		category == "Fitur & Layanan" ||
		category == "Peluang Ekspansi"
}

func (a api) userTickets(c fiber.Ctx) error {
	user := c.Locals("account").(account)
	result, err := readJSON(a.store.pool.QueryRow(c.Context(), `SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
  SELECT t.id::text AS id,
   '#BP-' || (10500 + t.ticket_number) AS ticket_code,
   t.user_name,
   t.subject,
   t.category,
   t.status,
   t.message,
   t.created_at,
   t.last_replied_at,
   (SELECT COALESCE(jsonb_agg(jsonb_build_object(
     'sender', r.sender_name,
     'body', r.body,
     'created_at', r.created_at
   ) ORDER BY r.created_at ASC),'[]'::jsonb)
   FROM lokama.support_ticket_replies r WHERE r.ticket_id=t.id) AS replies
  FROM lokama.support_tickets t
  WHERE t.user_id=$1::uuid
  ORDER BY t.created_at DESC, t.id DESC
  LIMIT 100
 ) x`, user.ID))
	if err != nil {
		return tradeError(c, err)
	}
	return respond(c, 200, result, "")
}

func (a api) createSupportTicket(c fiber.Ctx) error {
	user := c.Locals("account").(account)
	var in struct {
		Subject  string `json:"subject"`
		Category string `json:"category"`
		Message  string `json:"message"`
	}
	subject := ""
	message := ""
	if decodeJSON(c, &in) {
		subject = strings.TrimSpace(in.Subject)
		message = strings.TrimSpace(in.Message)
	}
	if !validLength(subject, 3, 160) || !validTicketCategory(in.Category) || !validLength(message, 3, 2000) {
		return fail(c, 422, "VALIDATION_FAILED", "Lengkapi subjek, kategori, dan pesan bantuan Anda.")
	}
	return a.mutateAs(c, tradeActor{UserID: user.ID}, "support.ticket.create", in, 201, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		var userName string
		_ = tx.QueryRow(ctx, `SELECT COALESCE(NULLIF(b.name,''), NULLIF(p.display_name,''), NULLIF(split_part(p.email,'@',1),''), 'Pengguna Lokama')
   FROM lokama.profiles p LEFT JOIN lokama.businesses b ON b.owner_id=p.user_id WHERE p.user_id=$1::uuid`, actor.UserID).Scan(&userName)
		if strings.TrimSpace(userName) == "" {
			userName = "Pengguna Lokama"
		}
		var newID string
		var num int64
		err := tx.QueryRow(ctx, `INSERT INTO lokama.support_tickets (user_id,user_name,subject,category,message)
   VALUES ($1::uuid,$2,$3,$4,$5) RETURNING id::text, ticket_number`,
			actor.UserID, userName, subject, in.Category, message).Scan(&newID, &num)
		if err != nil {
			return nil, err
		}
		return json.Marshal(fiber.Map{"id": newID, "ticket_number": num})
	})
}

func (a api) adminTicketList(c fiber.Ctx) error {
	if _, ok := requireAdmin(c); !ok {
		return fail(c, 403, "FORBIDDEN", "Area ini khusus admin internal.")
	}
	result, err := readJSON(a.store.pool.QueryRow(c.Context(), `SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
  SELECT t.id::text AS id,
   '#BP-' || (10500 + t.ticket_number) AS ticket_code,
   t.user_name,
   t.subject,
   t.category,
   t.status,
   t.message,
   t.created_at,
   t.last_replied_at,
   (SELECT COALESCE(jsonb_agg(jsonb_build_object(
     'sender', r.sender_name,
     'body', r.body,
     'created_at', r.created_at
   ) ORDER BY r.created_at ASC),'[]'::jsonb)
   FROM lokama.support_ticket_replies r WHERE r.ticket_id=t.id) AS replies
  FROM lokama.support_tickets t
  ORDER BY t.created_at DESC, t.id DESC
  LIMIT 300
 ) x`))
	if err != nil {
		return tradeError(c, err)
	}
	return respond(c, 200, result, "")
}

func (a api) adminReplyTicket(c fiber.Ctx) error {
	user, ok := requireAdmin(c)
	if !ok {
		return fail(c, 403, "FORBIDDEN", "Area ini khusus admin internal.")
	}
	id := c.Params("id")
	var in struct {
		Body   string `json:"body"`
		Status string `json:"status"`
	}
	body := ""
	if decodeJSON(c, &in) {
		body = strings.TrimSpace(in.Body)
	}
	if !uuidPattern.MatchString(id) || !validLength(body, 2, 2000) ||
		(in.Status != "in_progress" && in.Status != "resolved") {
		return fail(c, 422, "VALIDATION_FAILED", "Isi tanggapan dan pilih status tiket.")
	}
	return a.mutateAs(c, tradeActor{UserID: user.ID}, "admin.ticket.reply."+id, in, 200, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		var userName string
		var num int64
		err := tx.QueryRow(ctx, `UPDATE lokama.support_tickets
   SET status=$2, last_replied_at=now()
   WHERE id=$1::uuid RETURNING user_name, ticket_number`, id, in.Status).Scan(&userName, &num)
		if err != nil {
			return nil, err
		}
		adminName := adminDisplayName(ctx, tx, actor.UserID)
		if _, err := tx.Exec(ctx, `INSERT INTO lokama.support_ticket_replies (ticket_id,author_user_id,sender_name,body)
   VALUES ($1::uuid,$2::uuid,$3,$4)`, id, actor.UserID, adminName, body); err != nil {
			return nil, err
		}
		code := "#BP-" + formatTicketNum(10500+num)
		activity := "Menanggapi tiket bantuan"
		shortSentence := "menanggapi tiket bantuan"
		if in.Status == "resolved" {
			activity = "Menyelesaikan tiket bantuan"
			shortSentence = "menyelesaikan tiket bantuan"
		}
		preview := body
		if len(preview) > 72 {
			preview = preview[:72]
		}
		detail := "Balasan dikirim ke " + userName + `: "` + preview + `"`
		if err := recordAdminLog(ctx, tx, actor.UserID, activity, "Bantuan Pengguna", code, detail, shortSentence, code); err != nil {
			return nil, err
		}
		return json.Marshal(fiber.Map{"id": id, "status": in.Status})
	})
}

func formatTicketNum(n int64) string {
	b, _ := json.Marshal(n)
	return string(b)
}

func (a api) adminActivityLogs(c fiber.Ctx) error {
	if _, ok := requireAdmin(c); !ok {
		return fail(c, 403, "FORBIDDEN", "Area ini khusus admin internal.")
	}
	result, err := readJSON(a.store.pool.QueryRow(c.Context(), `SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
  SELECT id::text AS id,
   admin_name,
   activity,
   activity_type,
   target_id,
   detail,
   short_sentence,
   short_target,
   created_at
  FROM lokama.admin_activity_logs
  ORDER BY created_at DESC, id DESC
  LIMIT 300
 ) x`))
	if err != nil {
		return tradeError(c, err)
	}
	return respond(c, 200, result, "")
}

func (a api) adminCreateNote(c fiber.Ctx) error {
	user, ok := requireAdmin(c)
	if !ok {
		return fail(c, 403, "FORBIDDEN", "Area ini khusus admin internal.")
	}
	var in struct {
		ContextLabel string `json:"context_label"`
		TargetID     string `json:"target_id"`
		Detail       string `json:"detail"`
	}
	ctxLabel := ""
	targetID := ""
	detail := ""
	if decodeJSON(c, &in) {
		ctxLabel = strings.TrimSpace(in.ContextLabel)
		targetID = strings.TrimSpace(in.TargetID)
		detail = strings.TrimSpace(in.Detail)
	}
	if ctxLabel == "" {
		ctxLabel = "Platform"
	}
	if !validLength(targetID, 1, 120) || !validLength(detail, 2, 700) {
		return fail(c, 422, "VALIDATION_FAILED", "Isi target dan catatan internal admin.")
	}
	return a.mutateAs(c, tradeActor{UserID: user.ID}, "admin.note.create", in, 201, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		if err := recordAdminLog(ctx, tx, actor.UserID, "Menambahkan catatan "+ctxLabel, "Moderasi Akun", targetID, detail, "menambahkan catatan "+ctxLabel+" untuk", targetID); err != nil {
			return nil, err
		}
		return json.Marshal(fiber.Map{"target_id": targetID})
	})
}

func (a api) adminGetSettings(c fiber.Ctx) error {
	user, ok := requireAdmin(c)
	if !ok {
		return fail(c, 403, "FORBIDDEN", "Area ini khusus admin internal.")
	}
	result, err := readJSON(a.store.pool.QueryRow(c.Context(), `SELECT jsonb_build_object(
  'full_name', COALESCE(s.full_name, NULLIF(p.display_name,''), 'Admin Internal'),
  'role_title', COALESCE(s.role_title, 'Administrator Lokama'),
  'email', COALESCE(NULLIF(s.email,''), p.email, $2),
  'phone', COALESCE(s.phone, '+62 812-3456-7890'),
  'bio', COALESCE(s.bio, 'Akun admin utama untuk pengelolaan dan moderasi platform Lokama.'),
  'photo_data', COALESCE(s.photo_data, ''),
  'notifications', COALESCE(s.notifications, '{"newReports":true,"urgentTickets":true,"expansionSubmissions":true,"dailyDigest":false}'::jsonb),
  'system_prefs', COALESCE(s.system_prefs, '{"autoFlagThreshold":"3","productModerationMode":"manual","logRetentionDays":"365","maintenanceBanner":false}'::jsonb),
  'last_login_at', COALESCE(s.last_login_at, now()),
  'created_at', p.created_at
 )
 FROM lokama.profiles p
 LEFT JOIN lokama.admin_settings s ON s.user_id=p.user_id
 WHERE p.user_id=$1::uuid`, user.ID, user.Email))
	if err != nil {
		return tradeError(c, err)
	}
	return respond(c, 200, result, "")
}

func (a api) adminSaveSettings(c fiber.Ctx) error {
	user, ok := requireAdmin(c)
	if !ok {
		return fail(c, 403, "FORBIDDEN", "Area ini khusus admin internal.")
	}
	var in struct {
		FullName      string          `json:"full_name"`
		RoleTitle     string          `json:"role_title"`
		Email         string          `json:"email"`
		Phone         string          `json:"phone"`
		Bio           string          `json:"bio"`
		PhotoData     string          `json:"photo_data"`
		Notifications json.RawMessage `json:"notifications"`
		SystemPrefs   json.RawMessage `json:"system_prefs"`
	}
	if !decodeJSON(c, &in) ||
		!validLength(strings.TrimSpace(in.FullName), 2, 100) ||
		len(strings.TrimSpace(in.RoleTitle)) > 100 ||
		len(strings.TrimSpace(in.Email)) > 160 ||
		len(strings.TrimSpace(in.Phone)) > 40 ||
		len(strings.TrimSpace(in.Bio)) > 500 ||
		len(in.PhotoData) > 600_000 {
		return fail(c, 422, "VALIDATION_FAILED", "Periksa data profil atau ukuran foto admin.")
	}
	notif := in.Notifications
	if len(notif) == 0 {
		notif = json.RawMessage(`{"newReports":true,"urgentTickets":true,"expansionSubmissions":true,"dailyDigest":false}`)
	}
	sys := in.SystemPrefs
	if len(sys) == 0 {
		sys = json.RawMessage(`{"autoFlagThreshold":"3","productModerationMode":"manual","logRetentionDays":"365","maintenanceBanner":false}`)
	}
	fullName := strings.TrimSpace(in.FullName)
	roleTitle := strings.TrimSpace(in.RoleTitle)
	email := strings.TrimSpace(in.Email)
	phone := strings.TrimSpace(in.Phone)
	bio := strings.TrimSpace(in.Bio)
	return a.mutateAs(c, tradeActor{UserID: user.ID}, "admin.settings.save", in, 200, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		_, err := tx.Exec(ctx, `INSERT INTO lokama.admin_settings
   (user_id,full_name,role_title,email,phone,bio,photo_data,notifications,system_prefs,updated_at)
   VALUES ($1::uuid,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,now())
   ON CONFLICT (user_id) DO UPDATE SET
     full_name=EXCLUDED.full_name,
     role_title=EXCLUDED.role_title,
     email=EXCLUDED.email,
     phone=EXCLUDED.phone,
     bio=EXCLUDED.bio,
     photo_data=EXCLUDED.photo_data,
     notifications=EXCLUDED.notifications,
     system_prefs=EXCLUDED.system_prefs,
     updated_at=now()`,
			actor.UserID, fullName, roleTitle, email, phone, bio, in.PhotoData, string(notif), string(sys))
		if err != nil {
			return nil, err
		}
		_, _ = tx.Exec(ctx, `UPDATE lokama.profiles SET display_name=$2 WHERE user_id=$1::uuid`, actor.UserID, fullName)
		return json.Marshal(fiber.Map{"saved": true})
	})
}
