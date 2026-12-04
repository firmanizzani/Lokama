package server

import (
	"context"
	"encoding/json"
	"strings"

	"github.com/gofiber/fiber/v3"
	"github.com/jackc/pgx/v5"
)

func (a api) registerChat(v1 fiber.Router) {
	v1.Get("/chat/partners", a.authorize, a.chatPartners)
	v1.Get("/chat/unread", a.authorize, a.chatUnread)
	v1.Get("/chat/partners/:id/messages", a.authorize, a.chatMessages)
	v1.Post("/chat/partners/:id/messages", a.authorize, a.sendChatMessage)
	v1.Post("/chat/partners/:id/read", a.authorize, a.readPartnerChat)
	v1.Post("/chat/investor/:id/read", a.authorize, a.readInvestorChat)
}

const chatPeers = `
 WITH connections AS (
   SELECT CASE WHEN producer_id=$1::uuid THEN retailer_id ELSE producer_id END AS id, true AS active
   FROM lokama.partnerships WHERE $1::uuid IN (producer_id, retailer_id) AND status='active'
   UNION ALL
   SELECT recipient_id, false FROM lokama.partner_chat_messages WHERE sender_id=$1::uuid
   UNION ALL
   SELECT sender_id, false FROM lokama.partner_chat_messages WHERE recipient_id=$1::uuid
 ), peers AS (
   SELECT id, bool_or(active) AS can_send FROM connections GROUP BY id
 )`

func (a api) chatPartners(c fiber.Ctx) error {
	return a.actorRead(c, chatPeers+`
 SELECT COALESCE(jsonb_agg(to_jsonb(x) ORDER BY x.last_at DESC NULLS LAST, x.name, x.id), '[]'::jsonb)
 FROM (
   SELECT b.id,b.name,CASE WHEN b.visibility='public' THEN b.image_id END AS image_id,p.can_send,
     latest.body AS last_message,latest.created_at AS last_at,
     (SELECT count(*) FROM lokama.partner_chat_messages m
      WHERE m.sender_id=p.id AND m.recipient_id=$1::uuid AND m.read_at IS NULL) AS unread
   FROM peers p JOIN lokama.businesses b ON b.id=p.id
   LEFT JOIN LATERAL (
     SELECT m.body,m.created_at FROM lokama.partner_chat_messages m
     WHERE (m.sender_id,m.recipient_id) IN (($1::uuid,p.id),(p.id,$1::uuid))
     ORDER BY m.created_at DESC,m.id DESC LIMIT 1
   ) latest ON true
 ) x`)
}

func (a api) chatUnread(c fiber.Ctx) error {
	actor, err := a.businessActor(c)
	if err != nil {
		return tradeError(c, err)
	}
	result, err := readJSON(a.store.pool.QueryRow(c.Context(), `
 SELECT jsonb_build_object(
   'partners',(SELECT count(*) FROM lokama.partner_chat_messages WHERE recipient_id=$1::uuid AND read_at IS NULL),
   'investor',(SELECT count(*) FROM lokama.discussion_messages m
     JOIN lokama.expansion_discussions d ON d.id=m.discussion_id
     JOIN lokama.expansion_plans p ON p.id=d.plan_id
     JOIN lokama.profiles o ON o.user_id=$2::uuid AND o.sandbox_participant AND o.status='active'
     JOIN lokama.profiles v ON v.user_id=d.partner_user_id AND v.sandbox_participant AND v.status='active'
     LEFT JOIN lokama.notification_reads r ON r.user_id=$2::uuid AND r.event_key='discussion:'||m.id
     WHERE $3::boolean AND p.business_id=$1::uuid AND m.author_user_id<>$2::uuid AND r.read_at IS NULL)
 )`, actor.BusinessID, actor.UserID, a.sandboxEnabled))
	if err != nil {
		return tradeError(c, err)
	}
	return respond(c, 200, result, "")
}

func (a api) chatMessages(c fiber.Ctx) error {
	id := c.Params("id")
	if !uuidPattern.MatchString(id) {
		return fail(c, 404, "NOT_FOUND", "Percakapan tidak ditemukan.")
	}
	before := c.Query("before")
	if before != "" && !uuidPattern.MatchString(before) {
		return fail(c, 422, "VALIDATION_FAILED", "Posisi riwayat pesan tidak valid.")
	}
	return a.actorRead(c, chatPeers+`
 SELECT jsonb_build_object('can_send',p.can_send,'messages',(
   SELECT COALESCE(jsonb_agg(to_jsonb(m) ORDER BY m.created_at,m.id), '[]'::jsonb) FROM (
     SELECT m.id,m.body,m.created_at,m.sender_id=$1::uuid AS is_mine,m.read_at
     FROM lokama.partner_chat_messages m
     WHERE (m.sender_id,m.recipient_id) IN (($1::uuid,p.id),(p.id,$1::uuid))
       AND ($3='' OR (m.created_at,m.id) < (
         SELECT prior.created_at,prior.id FROM lokama.partner_chat_messages prior
         WHERE prior.id=NULLIF($3,'')::uuid
           AND (prior.sender_id,prior.recipient_id) IN (($1::uuid,p.id),(p.id,$1::uuid))
       ))
     ORDER BY m.created_at DESC,m.id DESC LIMIT 60
   ) m
 )) FROM peers p WHERE p.id=$2::uuid`, id, before)
}

func (a api) sendChatMessage(c fiber.Ctx) error {
	id := c.Params("id")
	var in struct {
		Body string `json:"body"`
	}
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) {
		return fail(c, 422, "VALIDATION_FAILED", "Data pesan tidak valid.")
	}
	in.Body = strings.TrimSpace(in.Body)
	if !validLength(in.Body, 1, 1200) {
		return fail(c, 422, "VALIDATION_FAILED", "Isi pesan antara 1 dan 1.200 karakter.")
	}
	return a.mutate(c, "chat.send."+id, in, 201, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		var partnershipID string
		err := tx.QueryRow(ctx, `SELECT id::text FROM lokama.partnerships
   WHERE status='active' AND (producer_id,retailer_id) IN (($1::uuid,$2::uuid),($2::uuid,$1::uuid))
   ORDER BY id LIMIT 1 FOR SHARE`, actor.BusinessID, id).Scan(&partnershipID)
		if err != nil {
			return nil, err
		}
		return readJSON(tx.QueryRow(ctx, `INSERT INTO lokama.partner_chat_messages(sender_id,recipient_id,body)
   VALUES($1::uuid,$2::uuid,$3)
   RETURNING jsonb_build_object('id',id,'body',body,'created_at',created_at,'is_mine',true,'read_at',read_at)`,
			actor.BusinessID, id, in.Body))
	})
}

func (a api) readPartnerChat(c fiber.Ctx) error {
	actor, err := a.businessActor(c)
	if err != nil {
		return tradeError(c, err)
	}
	id := c.Params("id")
	var in struct {
		Through string `json:"through"`
	}
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) || !uuidPattern.MatchString(in.Through) {
		return fail(c, 422, "VALIDATION_FAILED", "Posisi pesan tidak valid.")
	}
	_, err = a.store.pool.Exec(c.Context(), `UPDATE lokama.partner_chat_messages m SET read_at=now()
 FROM lokama.partner_chat_messages seen
 WHERE seen.id=$3::uuid AND (seen.sender_id,seen.recipient_id) IN (($1::uuid,$2::uuid),($2::uuid,$1::uuid))
   AND m.sender_id=$2::uuid AND m.recipient_id=$1::uuid AND m.read_at IS NULL
   AND (m.created_at,m.id)<=(seen.created_at,seen.id)`, actor.BusinessID, id, in.Through)
	if err != nil {
		return tradeError(c, err)
	}
	return respond(c, 200, fiber.Map{"status": "read"}, "")
}

func (a api) readInvestorChat(c fiber.Ctx) error {
	actor, err := a.sandboxActor(c)
	if err != nil {
		return tradeError(c, err)
	}
	id := c.Params("id")
	var in struct {
		Through string `json:"through"`
	}
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) || !uuidPattern.MatchString(in.Through) {
		return fail(c, 422, "VALIDATION_FAILED", "Posisi pesan tidak valid.")
	}
	_, err = a.store.pool.Exec(c.Context(), `
 WITH allowed AS (SELECT d.id`+discussionSource+` AND d.id=$2::uuid)
 INSERT INTO lokama.notification_reads(user_id,event_key)
 SELECT $1::uuid,'discussion:'||m.id FROM allowed
 JOIN lokama.discussion_messages seen ON seen.discussion_id=allowed.id AND seen.id=$3::uuid
 JOIN lokama.discussion_messages m ON m.discussion_id=allowed.id
 WHERE m.author_user_id<>$1::uuid AND (m.created_at,m.id)<=(seen.created_at,seen.id)
 ON CONFLICT DO NOTHING`, actor.UserID, id, in.Through)
	if err != nil {
		return tradeError(c, err)
	}
	return respond(c, 200, fiber.Map{"status": "read"}, "")
}
