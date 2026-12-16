package server

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/jackc/pgx/v5"
)

func (a api) registerExpansion(v1 fiber.Router) {
	v1.Get("/expansion/plans", a.publicPlans)
	v1.Get("/expansion/plans/me", a.authorize, a.ownedPlans)
	v1.Get("/expansion/plans/:id", a.publicPlan)
	v1.Post("/expansion/plans", a.authorize, a.createPlan)
	v1.Post("/expansion/plans/:id/publish", a.authorize, a.publishPlan)
	v1.Post("/expansion/plans/:id/close", a.authorize, a.closePlan)
	v1.Post("/expansion/plans/:id/reopen", a.authorize, a.reopenPlan)
	v1.Delete("/expansion/plans/:id", a.authorize, a.deletePlan)
	v1.Post("/expansion/plans/:id/interest", a.authorize, a.requestInterest)
	v1.Get("/expansion/discussions", a.authorize, a.discussions)
	v1.Get("/expansion/discussions/:id", a.authorize, a.discussion)
	v1.Post("/expansion/discussions/:id/messages", a.authorize, a.sendDiscussion)
	v1.Post("/expansion/discussions/:id/access", a.authorize, a.requestAccess)
	v1.Post("/expansion/discussions/:id/outcomes", a.authorize, a.saveOutcome)
	v1.Post("/expansion/access/:id/:decision", a.authorize, a.decideAccess)
	v1.Get("/expansion/discussions/:id/report", a.authorize, a.discussionReport)
}

func (a api) sandboxActor(c fiber.Ctx) (tradeActor, error) {
	if !a.sandboxEnabled {
		return tradeActor{}, fiber.NewError(503, "Ruang simulasi belum diaktifkan.")
	}
	user := c.Locals("account").(account)
	if user.Role != "business_manager" && user.Role != "capital_partner" {
		return tradeActor{}, fiber.NewError(403, "Ruang ini hanya tersedia untuk peserta simulasi.")
	}
	var allowed bool
	err := a.store.pool.QueryRow(c.Context(), `SELECT sandbox_participant FROM lokama.profiles WHERE user_id=$1::uuid`, user.ID).Scan(&allowed)
	if err != nil {
		return tradeActor{}, err
	}
	if !allowed {
		return tradeActor{}, fiber.NewError(403, "Akun belum terdaftar sebagai peserta simulasi.")
	}
	if user.Role == "business_manager" {
		return a.businessActor(c)
	}
	return tradeActor{UserID: user.ID}, nil
}

const publicPlanFields = `p.id,p.title,p.public_summary,p.funding_need,p.mode,p.published_at,b.name AS business_name,b.city,b.category,CASE WHEN b.visibility='public' THEN b.image_id END AS image_id`
const publicPlanSource = ` FROM lokama.expansion_plans p JOIN lokama.businesses b ON b.id=p.business_id JOIN lokama.profiles u ON u.user_id=b.owner_id
 WHERE p.status='published' AND p.review_status='approved' AND u.status='active' AND u.sandbox_participant`

func (a api) publicPlans(c fiber.Ctx) error {
	if !a.sandboxEnabled {
		return respond(c, 200, []any{}, "")
	}
	if a.store.pool == nil {
		return fail(c, 503, "DEPENDENCY_UNAVAILABLE", "Peluang ekspansi belum tersedia.")
	}
	result, err := readJSON(a.store.pool.QueryRow(c.Context(), `SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (SELECT `+
		publicPlanFields+publicPlanSource+` ORDER BY p.published_at DESC,p.id LIMIT 60) x`))
	if err != nil {
		return err
	}
	result = a.injectImageURLIntoJSONArray(c.Context(), "profile", "image_id", "image_url", result)
	return respond(c, 200, result, "")
}

func (a api) publicPlan(c fiber.Ctx) error {
	id := c.Params("id")
	if !a.sandboxEnabled || !uuidPattern.MatchString(id) {
		return fail(c, 404, "NOT_FOUND", "Rencana simulasi tidak ditemukan.")
	}
	if a.store.pool == nil {
		return fail(c, 503, "DEPENDENCY_UNAVAILABLE", "Peluang ekspansi belum tersedia.")
	}
	result, err := readJSON(a.store.pool.QueryRow(c.Context(), `SELECT to_jsonb(x) FROM (SELECT `+publicPlanFields+publicPlanSource+` AND p.id=$1::uuid) x`, id))
	if err != nil {
		return tradeError(c, err)
	}
	result = a.injectImageURLIntoJSONObject(c.Context(), "profile", "image_id", "image_url", result)
	return respond(c, 200, result, "")
}

func (a api) ownedPlans(c fiber.Ctx) error {
	actor, err := a.sandboxActor(c)
	if err != nil {
		return tradeError(c, err)
	}
	if actor.BusinessID == "" {
		return fail(c, 403, "FORBIDDEN", "Hanya UMKM simulasi yang menyusun rencana.")
	}
	result, err := readJSON(a.store.pool.QueryRow(c.Context(), `SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM(
  SELECT p.*,EXISTS(SELECT 1 FROM lokama.expansion_snapshots s WHERE s.plan_id=p.id) AS has_report
  FROM lokama.expansion_plans p WHERE business_id=$1::uuid ORDER BY created_at DESC LIMIT 50) x`, actor.BusinessID))
	if err != nil {
		return err
	}
	return respond(c, 200, result, "")
}

type planInput struct {
	Title         string `json:"title"`
	Objective     string `json:"objective"`
	PublicSummary string `json:"public_summary"`
	FundingNeed   int64  `json:"funding_need"`
	Budget        []struct {
		Label  string `json:"label"`
		Amount int64  `json:"amount"`
	} `json:"budget"`
	Current     int32  `json:"current_capacity"`
	Target      int32  `json:"target_capacity"`
	Unit        string `json:"capacity_unit"`
	Assumptions string `json:"assumptions"`
	Risks       string `json:"risks"`
}

func validPlan(in planInput) bool {
	if !validLength(strings.TrimSpace(in.Title), 3, 120) || !validLength(in.Objective, 3, 800) || !validLength(in.PublicSummary, 3, 500) ||
		!validLength(in.Unit, 1, 40) || !validLength(in.Assumptions, 3, 800) || !validLength(in.Risks, 3, 800) || in.Current < 0 ||
		in.Target <= in.Current || in.Target > 1000000000 || in.FundingNeed < 1 || in.FundingNeed > maxSaleTotal || len(in.Budget) < 1 || len(in.Budget) > 20 {
		return false
	}
	var sum int64
	for _, line := range in.Budget {
		if !validLength(strings.TrimSpace(line.Label), 2, 90) || line.Amount < 1 || line.Amount > in.FundingNeed-sum {
			return false
		}
		sum += line.Amount
	}
	return sum == in.FundingNeed
}

func (a api) createPlan(c fiber.Ctx) error {
	actor, err := a.sandboxActor(c)
	if err != nil {
		return tradeError(c, err)
	}
	if actor.BusinessID == "" {
		return fail(c, 403, "FORBIDDEN", "Hanya UMKM simulasi yang menyusun rencana.")
	}
	var in planInput
	if !decodeJSON(c, &in) || !validPlan(in) {
		return fail(c, 422, "VALIDATION_FAILED", "Lengkapi kebutuhan modal, anggaran, target kapasitas, dan asumsi simulasi.")
	}
	return a.mutateAs(c, actor, "expansion.plan.create", in, 201, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		budget, err := json.Marshal(in.Budget)
		if err != nil {
			return nil, err
		}
		return readJSON(tx.QueryRow(ctx, `INSERT INTO lokama.expansion_plans AS p (business_id,title,objective,public_summary,funding_need,
   budget,current_capacity,target_capacity,capacity_unit,assumptions,risks)
   VALUES($1::uuid,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10,$11) RETURNING to_jsonb(p)`, actor.BusinessID, in.Title, in.Objective, in.PublicSummary,
			in.FundingNeed, string(budget), in.Current, in.Target, in.Unit, in.Assumptions, in.Risks))
	})
}

func (a api) publishPlan(c fiber.Ctx) error {
	id := c.Params("id")
	actor, err := a.sandboxActor(c)
	if err != nil {
		return tradeError(c, err)
	}
	if actor.BusinessID == "" {
		return fail(c, 403, "FORBIDDEN", "Hanya pemilik rencana yang dapat menerbitkan.")
	}
	var in struct {
		versionInput
		IncludeReport bool `json:"include_report"`
	}
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) || in.Version < 1 {
		return fail(c, 422, "VALIDATION_FAILED", "Versi rencana tidak valid.")
	}
	return a.mutateAs(c, actor, "expansion.plan.publish."+id, in, 200, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		result, err := readJSON(tx.QueryRow(ctx, `UPDATE lokama.expansion_plans p SET status='published',revision=revision+1,published_at=now()
   WHERE id=$1::uuid AND business_id=$2::uuid AND status='draft' AND revision=$3 RETURNING to_jsonb(p)`, id, actor.BusinessID, in.Version))
		if err != nil {
			return nil, err
		}
		if in.IncludeReport {
			period := reportPeriod(reportFilter{})
			facts, err := readJSON(tx.QueryRow(ctx, reportSummarySQL, actor.BusinessID, period.Start, period.End, "", ""))
			if err != nil {
				return nil, err
			}
			_, err = tx.Exec(ctx, `INSERT INTO lokama.expansion_snapshots(plan_id,facts) VALUES($1::uuid,$2::jsonb)`, id, string(facts))
			if err != nil {
				return nil, err
			}
		}
		return result, nil
	})
}

func (a api) transitionPlan(c fiber.Ctx, fromStatus, toStatus, opName string) error {
	id := c.Params("id")
	actor, err := a.sandboxActor(c)
	if err != nil {
		return tradeError(c, err)
	}
	if actor.BusinessID == "" {
		return fail(c, 403, "FORBIDDEN", "Hanya pemilik rencana yang dapat mengubah status.")
	}
	var in versionInput
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) || in.Version < 1 {
		return fail(c, 422, "VALIDATION_FAILED", "Versi rencana tidak valid.")
	}
	return a.mutateAs(c, actor, opName+"."+id, in, 200, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		return readJSON(tx.QueryRow(ctx, `UPDATE lokama.expansion_plans p SET status=$4,revision=revision+1
   WHERE id=$1::uuid AND business_id=$2::uuid AND status=$3 AND revision=$5 RETURNING to_jsonb(p)`,
			id, actor.BusinessID, fromStatus, toStatus, in.Version))
	})
}

func (a api) closePlan(c fiber.Ctx) error {
	return a.transitionPlan(c, "published", "closed", "expansion.plan.close")
}

func (a api) reopenPlan(c fiber.Ctx) error {
	return a.transitionPlan(c, "closed", "published", "expansion.plan.reopen")
}

func (a api) deletePlan(c fiber.Ctx) error {
	id := c.Params("id")
	if !uuidPattern.MatchString(id) {
		return fail(c, 422, "VALIDATION_FAILED", "ID rencana ekspansi tidak valid.")
	}
	actor, err := a.sandboxActor(c)
	if err != nil {
		return tradeError(c, err)
	}
	if actor.BusinessID == "" {
		return fail(c, 403, "FORBIDDEN", "Hanya pemilik rencana yang dapat menghapus.")
	}
	if a.store.pool == nil {
		return fail(c, 503, "DEPENDENCY_UNAVAILABLE", "Layanan data belum tersedia.")
	}
	tx, err := a.store.pool.Begin(c.Context())
	if err != nil {
		return err
	}
	defer tx.Rollback(c.Context())

	var existingID string
	err = tx.QueryRow(c.Context(), `SELECT id::text FROM lokama.expansion_plans WHERE id=$1::uuid AND business_id=$2::uuid FOR UPDATE`, id, actor.BusinessID).Scan(&existingID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return fail(c, 404, "NOT_FOUND", "Rencana ekspansi tidak ditemukan.")
		}
		return err
	}

	cleanup := []string{
		`DELETE FROM lokama.expansion_access WHERE discussion_id IN (SELECT id FROM lokama.expansion_discussions WHERE plan_id=$1::uuid) OR snapshot_id IN (SELECT id FROM lokama.expansion_snapshots WHERE plan_id=$1::uuid)`,
		`DELETE FROM lokama.discussion_messages WHERE discussion_id IN (SELECT id FROM lokama.expansion_discussions WHERE plan_id=$1::uuid)`,
		`DELETE FROM lokama.discussion_outcomes WHERE discussion_id IN (SELECT id FROM lokama.expansion_discussions WHERE plan_id=$1::uuid)`,
		`DELETE FROM lokama.expansion_discussions WHERE plan_id=$1::uuid`,
		`DELETE FROM lokama.expansion_snapshots WHERE plan_id=$1::uuid`,
		`DELETE FROM lokama.expansion_plans WHERE id=$1::uuid AND business_id=$2::uuid`,
	}
	for i, stmt := range cleanup {
		if i == len(cleanup)-1 {
			_, err = tx.Exec(c.Context(), stmt, id, actor.BusinessID)
		} else {
			_, err = tx.Exec(c.Context(), stmt, id)
		}
		if err != nil {
			return err
		}
	}
	if err = tx.Commit(c.Context()); err != nil {
		return err
	}
	return respond(c, 200, fiber.Map{"id": id, "deleted": true}, "")
}

func (a api) requestInterest(c fiber.Ctx) error {
	actor, err := a.sandboxActor(c)
	if err != nil {
		return tradeError(c, err)
	}
	if actor.BusinessID != "" {
		return fail(c, 403, "FORBIDDEN", "Minat diskusi hanya tersedia untuk calon mitra modal simulasi.")
	}
	id := c.Params("id")
	var in struct {
		Intro string `json:"intro"`
	}
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) || !validLength(strings.TrimSpace(in.Intro), 3, 1200) {
		return fail(c, 422, "VALIDATION_FAILED", "Tulis pengantar singkat untuk penjajakan simulasi.")
	}
	return a.mutateAs(c, actor, "expansion.interest."+id, in, 201, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		var discussionID string
		var result json.RawMessage
		err := tx.QueryRow(ctx, `INSERT INTO lokama.expansion_discussions AS d(plan_id,partner_user_id)
   SELECT p.id,$2::uuid FROM lokama.expansion_plans p JOIN lokama.businesses b ON b.id=p.business_id
   JOIN lokama.profiles u ON u.user_id=b.owner_id WHERE p.id=$1::uuid AND p.status='published' AND p.review_status='approved' AND u.status='active' AND u.sandbox_participant
   RETURNING d.id::text,jsonb_build_object('id',d.id,'status',d.status)`, id, actor.UserID).Scan(&discussionID, &result)
		if err != nil {
			return nil, err
		}
		_, err = tx.Exec(ctx, `INSERT INTO lokama.discussion_messages(discussion_id,author_user_id,kind,body) VALUES($1::uuid,$2::uuid,'message',$3)`,
			discussionID, actor.UserID, strings.TrimSpace(in.Intro))
		return result, err
	})
}

const discussionSource = `
 FROM lokama.expansion_discussions d JOIN lokama.expansion_plans p ON p.id=d.plan_id JOIN lokama.businesses b ON b.id=p.business_id
 JOIN lokama.profiles o ON o.user_id=b.owner_id JOIN lokama.profiles m ON m.user_id=d.partner_user_id
 WHERE $1::uuid IN (b.owner_id,d.partner_user_id) AND o.status='active' AND m.status='active' AND o.sandbox_participant AND m.sandbox_participant`

func (a api) discussions(c fiber.Ctx) error {
	actor, err := a.sandboxActor(c)
	if err != nil {
		return tradeError(c, err)
	}
	result, err := readJSON(a.store.pool.QueryRow(c.Context(), `SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
  SELECT d.id,d.plan_id,d.status,d.created_at,p.title,b.name AS business_name,(b.owner_id=$1::uuid) AS is_owner,
   COALESCE(NULLIF(btrim(m.display_name),''),NULLIF(split_part(m.email,'@',1),''),'Investor') AS investor_name,
   b.image_id,b.city,p.funding_need,(p.id=md5('lokama-investor-demo-plan:'||b.slug)::uuid) AS demo_sample,
   (SELECT jsonb_build_object('body',m.body,'created_at',m.created_at) FROM lokama.discussion_messages m
    WHERE m.discussion_id=d.id ORDER BY m.created_at DESC,m.id DESC LIMIT 1) AS last_message,
   (SELECT count(*) FROM lokama.discussion_messages m WHERE m.discussion_id=d.id AND m.author_user_id<>$1::uuid
    AND NOT EXISTS(SELECT 1 FROM lokama.notification_reads r WHERE r.user_id=$1::uuid AND r.event_key='discussion:'||m.id)) AS unread,
   (SELECT COALESCE(jsonb_agg(to_jsonb(m) ORDER BY m.meeting_at),'[]'::jsonb) FROM (
    SELECT id,meeting_at,body FROM lokama.discussion_messages
    WHERE discussion_id=d.id AND meeting_at IS NOT NULL ORDER BY meeting_at DESC,id LIMIT 30) m) AS meetings,
   (SELECT COALESCE(jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC),'[]'::jsonb) FROM (
    SELECT id,status,purpose,expires_at,created_at FROM lokama.expansion_access
    WHERE discussion_id=d.id ORDER BY created_at DESC,id LIMIT 30) r) AS access,
   (SELECT jsonb_build_object('outcome',v.outcome,'note',v.note) FROM lokama.discussion_outcomes v
    WHERE v.discussion_id=d.id ORDER BY v.created_at DESC,v.id DESC LIMIT 1) AS outcome`+
		discussionSource+` ORDER BY d.created_at DESC LIMIT 100) x`, actor.UserID))
	if err != nil {
		return tradeError(c, err)
	}
	return respond(c, 200, result, "")
}
func (a api) discussion(c fiber.Ctx) error {
	actor, err := a.sandboxActor(c)
	if err != nil {
		return tradeError(c, err)
	}
	id := c.Params("id")
	if !uuidPattern.MatchString(id) {
		return fail(c, 404, "NOT_FOUND", "Diskusi tidak ditemukan.")
	}
	result, err := readJSON(a.store.pool.QueryRow(c.Context(), `SELECT jsonb_build_object('id',d.id,'title',p.title,'status',d.status,'is_owner',b.owner_id=$1::uuid,
  'plan_id',d.plan_id,'funding_need',p.funding_need,'created_at',d.created_at,
  'investor_name',COALESCE(NULLIF(btrim(m.display_name),''),NULLIF(split_part(m.email,'@',1),''),'Investor'),
  'business_name',b.name,'image_id',CASE WHEN b.visibility='public' THEN b.image_id END,'has_report',EXISTS(SELECT 1 FROM lokama.expansion_snapshots r WHERE r.plan_id=p.id),
  'messages',(SELECT COALESCE(jsonb_agg(to_jsonb(x) ORDER BY x.created_at,x.id),'[]'::jsonb) FROM
   (SELECT msg.id,msg.kind,msg.body,msg.meeting_at,msg.created_at,msg.author_user_id=$1::uuid AS is_mine,
    CASE WHEN msg.author_user_id=b.owner_id THEN b.name
     ELSE COALESCE(NULLIF(btrim(m.display_name),''),NULLIF(split_part(m.email,'@',1),''),'Investor') END AS author_name
    FROM lokama.discussion_messages msg WHERE msg.discussion_id=d.id ORDER BY msg.created_at DESC,msg.id LIMIT 200) x),
  'access',(SELECT COALESCE(jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC),'[]'::jsonb) FROM lokama.expansion_access r WHERE r.discussion_id=d.id),
  'outcomes',(SELECT COALESCE(jsonb_agg(to_jsonb(v)-'actor_user_id' ORDER BY v.created_at),'[]'::jsonb)
   FROM lokama.discussion_outcomes v WHERE v.discussion_id=d.id))`+discussionSource+` AND d.id=$2::uuid`, actor.UserID, id))
	if err != nil {
		return tradeError(c, err)
	}
	return respond(c, 200, result, "")
}

func lockDiscussion(ctx context.Context, tx pgx.Tx, id, user string) (bool, error) {
	var owner bool
	err := tx.QueryRow(ctx, `SELECT b.owner_id=$1::uuid`+discussionSource+` AND d.id=$2::uuid AND d.status='open' FOR UPDATE OF d`, user, id).Scan(&owner)
	return owner, err
}

func (a api) sendDiscussion(c fiber.Ctx) error {
	actor, err := a.sandboxActor(c)
	if err != nil {
		return tradeError(c, err)
	}
	id := c.Params("id")
	var in struct {
		Body      string `json:"body"`
		MeetingAt string `json:"meeting_at"`
	}
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) || !validLength(strings.TrimSpace(in.Body), 2, 1200) {
		return fail(c, 422, "VALIDATION_FAILED", "Isi pesan untuk peserta diskusi.")
	}
	kind := "message"
	if in.MeetingAt != "" {
		moment, err := time.Parse(time.RFC3339, in.MeetingAt)
		if err != nil || moment.Before(time.Now()) {
			return fail(c, 422, "VALIDATION_FAILED", "Waktu usulan pertemuan harus di masa depan.")
		}
		kind = "meeting"
	}
	return a.mutateAs(c, actor, "expansion.message."+id, in, 201, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		if _, err := lockDiscussion(ctx, tx, id, actor.UserID); err != nil {
			return nil, err
		}
		return readJSON(tx.QueryRow(ctx, `INSERT INTO lokama.discussion_messages AS m(discussion_id,author_user_id,kind,body,meeting_at)
   VALUES($1::uuid,$2::uuid,$3,$4,NULLIF($5,'')::timestamptz) RETURNING to_jsonb(m)-'author_user_id'`, id, actor.UserID, kind, in.Body, in.MeetingAt))
	})
}

func (a api) requestAccess(c fiber.Ctx) error {
	actor, err := a.sandboxActor(c)
	if err != nil {
		return tradeError(c, err)
	}
	id := c.Params("id")
	var in struct {
		Purpose string `json:"purpose"`
	}
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) || !validLength(strings.TrimSpace(in.Purpose), 3, 500) {
		return fail(c, 422, "VALIDATION_FAILED", "Jelaskan tujuan meminta laporan simulasi.")
	}
	return a.mutateAs(c, actor, "expansion.access.request."+id, in, 201, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		owner, err := lockDiscussion(ctx, tx, id, actor.UserID)
		if err != nil {
			return nil, err
		}
		if owner {
			return nil, fiber.NewError(403, "Akses laporan diminta oleh calon mitra modal.")
		}
		_, err = tx.Exec(ctx, `UPDATE lokama.expansion_access SET status='revoked',decided_at=now()
   WHERE discussion_id=$1::uuid AND status='approved' AND expires_at<=now()`, id)
		if err != nil {
			return nil, err
		}
		return readJSON(tx.QueryRow(ctx, `INSERT INTO lokama.expansion_access AS r(discussion_id,snapshot_id,purpose)
   SELECT d.id,s.id,$2 FROM lokama.expansion_discussions d JOIN lokama.expansion_snapshots s ON s.plan_id=d.plan_id
   WHERE d.id=$1::uuid RETURNING to_jsonb(r)`, id, in.Purpose))
	})
}

func (a api) decideAccess(c fiber.Ctx) error {
	actor, err := a.sandboxActor(c)
	if err != nil {
		return tradeError(c, err)
	}
	id, decision := c.Params("id"), c.Params("decision")
	var in struct {
		Days int32 `json:"days"`
	}
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) || (decision != "approve" && decision != "reject" && decision != "revoke") ||
		(decision == "approve" && (in.Days < 1 || in.Days > 14)) {
		return fail(c, 422, "VALIDATION_FAILED", "Pilih durasi akses antara 1 dan 14 hari.")
	}
	return a.mutateAs(c, actor, "expansion.access."+decision+"."+id, in, 200, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		var discussionID string
		err := tx.QueryRow(ctx, `SELECT discussion_id::text FROM lokama.expansion_access WHERE id=$1::uuid`, id).Scan(&discussionID)
		if err != nil {
			return nil, err
		}
		owner, err := lockDiscussion(ctx, tx, discussionID, actor.UserID)
		if err != nil {
			return nil, err
		}
		if !owner {
			return nil, fiber.NewError(403, "Izin laporan dikelola oleh pemilik rencana.")
		}
		before, after := "requested", "approved"
		if decision == "reject" {
			after = "rejected"
		}
		if decision == "revoke" {
			before, after = "approved", "revoked"
		}
		return readJSON(tx.QueryRow(ctx, `UPDATE lokama.expansion_access r SET status=$3,decided_at=now(),
   expires_at=CASE WHEN $3='approved' THEN now()+make_interval(days=>$4::integer) ELSE expires_at END
   WHERE id=$1::uuid AND status=$2 RETURNING to_jsonb(r)`, id, before, after, in.Days))
	})
}

func (a api) discussionReport(c fiber.Ctx) error {
	actor, err := a.sandboxActor(c)
	if err != nil {
		return tradeError(c, err)
	}
	id := c.Params("id")
	if !uuidPattern.MatchString(id) {
		return fail(c, 404, "NOT_FOUND", "Laporan tidak ditemukan.")
	}
	result, err := readJSON(a.store.pool.QueryRow(c.Context(), `SELECT (SELECT jsonb_build_object('title',x.title,'mode','simulation','facts',x.facts) FROM lokama.expansion_snapshots x WHERE x.plan_id=d.plan_id)`+
		discussionSource+` AND d.id=$2::uuid AND (b.owner_id=$1::uuid OR EXISTS(
  SELECT 1 FROM lokama.expansion_access r JOIN lokama.expansion_snapshots s ON s.id=r.snapshot_id
  WHERE r.discussion_id=d.id AND s.plan_id=d.plan_id AND r.status='approved' AND r.expires_at>now()))`, actor.UserID, id))
	// Snapshot is tied to the same plan and can only be reached through an approved grant.
	if err != nil {
		return tradeError(c, err)
	}
	return respond(c, 200, result, "")
}

func (a api) saveOutcome(c fiber.Ctx) error {
	actor, err := a.sandboxActor(c)
	if err != nil {
		return tradeError(c, err)
	}
	id := c.Params("id")
	var in struct {
		Outcome string `json:"outcome"`
		Note    string `json:"note"`
	}
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) || (in.Outcome != "needs_revision" && in.Outcome != "closed" && in.Outcome != "further_review") ||
		!validLength(strings.TrimSpace(in.Note), 3, 1000) {
		return fail(c, 422, "VALIDATION_FAILED", "Pilih hasil penjajakan dan catat langkah berikutnya.")
	}
	return a.mutateAs(c, actor, "expansion.outcome."+id, in, 201, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		owner, err := lockDiscussion(ctx, tx, id, actor.UserID)
		if err != nil {
			return nil, err
		}
		result, err := readJSON(tx.QueryRow(ctx, `INSERT INTO lokama.discussion_outcomes AS v(discussion_id,actor_user_id,outcome,note)
   VALUES($1::uuid,$2::uuid,$3,$4) RETURNING to_jsonb(v)-'actor_user_id'`, id, actor.UserID, in.Outcome, in.Note))
		if err != nil {
			return nil, err
		}
		if in.Outcome == "closed" {
			_, err = tx.Exec(ctx, `UPDATE lokama.expansion_discussions SET status='closed' WHERE id=$1::uuid`, id)
			if err != nil {
				return nil, err
			}
			// A finished exploration settles every report request still waiting
			// so it cannot stay pending once the room is closed. Only the owner
			// closing the room may grant access; a partner closing rejects it.
			if owner {
				_, err = tx.Exec(ctx, `UPDATE lokama.expansion_access SET status='approved',decided_at=now(),
   expires_at=now()+make_interval(days=>14)
   WHERE discussion_id=$1::uuid AND status='requested'`, id)
			} else {
				_, err = tx.Exec(ctx, `UPDATE lokama.expansion_access SET status='rejected',decided_at=now()
   WHERE discussion_id=$1::uuid AND status='requested'`, id)
			}
		}
		return result, err
	})
}
