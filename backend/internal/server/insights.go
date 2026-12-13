package server

import (
	"context"
	"encoding/json"
	"strings"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/jackc/pgx/v5"
)

func (a api) registerInsights(v1 fiber.Router) {
	v1.Get("/reports/summary", a.authorize, a.reportSummary)
	v1.Get("/reports/drilldown", a.authorize, a.reportDrilldown)
	v1.Get("/inventory/expiry", a.authorize, a.expiry)
	v1.Get("/partnerships/:id/health", a.authorize, a.partnershipHealth)
	v1.Get("/recommendations/partners", a.authorize, a.recommendations)
	v1.Get("/supply-requests", a.authorize, a.supplyRequests)
	v1.Post("/supply-requests", a.authorize, a.createSupply)
	v1.Post("/supply-requests/:id/decision", a.authorize, a.decideSupply)
	v1.Post("/supply-requests/:id/fulfillments", a.authorize, a.fulfillSupply)
	v1.Post("/ai/chat", a.authorize, a.assistantChat)
	v1.Get("/ai/conversations/current", a.authorize, a.getAssistantConversation)
	v1.Delete("/ai/conversations/current", a.authorize, a.clearAssistantConversation)
	v1.Post("/ai/analyze", a.authorize, a.analyze)
	v1.Post("/ai/record/parse", a.authorize, a.parseRecord)
	v1.Patch("/ai/record/drafts/:id", a.authorize, a.updateRecordDraft)
	v1.Post("/ai/record/drafts/:id/confirm", a.authorize, a.confirmRecord)
	v1.Post("/ai/record/drafts/:id/cancel", a.authorize, a.cancelRecordDraft)
}

type reportFilter struct {
	Start   string `json:"period_start"`
	End     string `json:"period_end"`
	Product string `json:"product_id"`
	Partner string `json:"partnership_id"`
}

func periodValid(start, end string, days int) bool {
	s, e1 := time.Parse(time.DateOnly, start)
	e, e2 := time.Parse(time.DateOnly, end)
	return e1 == nil && e2 == nil && !e.Before(s) && e.Sub(s) <= time.Duration(days)*24*time.Hour
}
func reportPeriod(in reportFilter) reportFilter {
	if in.Start == "" && in.End == "" {
		jakarta := time.FixedZone("WIB", 7*3600)
		today := time.Now().In(jakarta)
		in.End = today.Format(time.DateOnly)
		in.Start = today.AddDate(0, 0, -29).Format(time.DateOnly)
	}
	return in
}
func reportValid(in reportFilter) bool {
	return periodValid(in.Start, in.End, 366) && (in.Product == "" || uuidPattern.MatchString(in.Product)) &&
		(in.Partner == "" || uuidPattern.MatchString(in.Partner))
}

const reportRows = `
 SELECT x.*,s.retailer_id,s.created_at AS sold_at
 FROM lokama.sale_allocations x JOIN lokama.sales s ON s.id=x.sale_id
 WHERE (s.retailer_id=$1::uuid OR (x.product_owner_id=$1::uuid AND x.shipment_id IS NOT NULL))
 AND (s.created_at AT TIME ZONE 'Asia/Jakarta')::date BETWEEN $2::text::date AND $3::text::date
 AND ($4='' OR x.product_id=NULLIF($4,'')::uuid) AND ($5='' OR x.partnership_id=NULLIF($5,'')::uuid)`

const reportSummaryFieldsSQL = `WITH alloc AS (` + reportRows + `),
 corrections AS (
  SELECT v.quantity,x.unit_sale_price,x.unit_settlement_price,x.retailer_id,x.product_owner_id,x.shipment_id
  FROM alloc x JOIN lokama.sale_corrections v ON v.allocation_id=x.id WHERE v.status='posted'
 )
 SELECT jsonb_build_object('period_start',$2,'period_end',$3,
 'own_sales',COALESCE((SELECT sum(quantity*unit_sale_price) FROM alloc WHERE retailer_id=$1::uuid AND shipment_id IS NULL),0),
 'consignment_gross',COALESCE((SELECT sum(quantity*unit_sale_price) FROM alloc WHERE retailer_id=$1::uuid AND shipment_id IS NOT NULL),0),
 'retailer_share',COALESCE((SELECT sum(quantity*(unit_sale_price-unit_settlement_price)) FROM alloc WHERE retailer_id=$1::uuid AND shipment_id IS NOT NULL),0),
 'owed_to_producers',COALESCE((SELECT sum(quantity*unit_settlement_price) FROM alloc WHERE retailer_id=$1::uuid AND shipment_id IS NOT NULL),0),
 'producer_rights',COALESCE((SELECT sum(quantity*unit_settlement_price) FROM alloc WHERE product_owner_id=$1::uuid AND shipment_id IS NOT NULL),0),
 'posted_correction_gross',COALESCE((SELECT sum(quantity*unit_sale_price) FROM corrections WHERE retailer_id=$1::uuid),0),
 'producer_rights_corrections',COALESCE((SELECT sum(quantity*unit_settlement_price) FROM corrections WHERE product_owner_id=$1::uuid AND shipment_id IS NOT NULL),0),
 'sales_count',COALESCE((SELECT count(DISTINCT sale_id) FROM alloc WHERE retailer_id=$1::uuid),0),
 'daily_sales',COALESCE((
  SELECT jsonb_agg(jsonb_build_object('date',days.day::date,'total',COALESCE(totals.total,0)) ORDER BY days.day)
  FROM generate_series($2::text::date::timestamp,$3::text::date::timestamp,interval '1 day') days(day)
  LEFT JOIN (
   SELECT (sold_at AT TIME ZONE 'Asia/Jakarta')::date AS day,sum(quantity*unit_sale_price) AS total
   FROM alloc WHERE retailer_id=$1::uuid GROUP BY 1
  ) totals ON totals.day=days.day::date
 ),'[]'::jsonb),
 'product_units',COALESCE((SELECT sum(quantity) FROM alloc),0)`

const reportSummarySQL = reportSummaryFieldsSQL + ")"

const reportDashboardSQL = reportSummaryFieldsSQL + `
 ,'store_product_units',COALESCE((SELECT sum(quantity) FROM alloc WHERE retailer_id=$1::uuid),0)
 ,'active_partners',(SELECT count(DISTINCT CASE WHEN producer_id=$1::uuid THEN retailer_id ELSE producer_id END)
  FROM lokama.partnerships WHERE status='active' AND $1::uuid IN (producer_id,retailer_id))
 ,'top_products',COALESCE((SELECT jsonb_agg(to_jsonb(item) ORDER BY item.quantity DESC,item.sales DESC,item.name) FROM (
  SELECT a.product_id AS id,a.product_name AS name,a.unit,sum(a.quantity) AS quantity,sum(a.quantity*a.unit_sale_price) AS sales,
   CASE WHEN p.business_id=$1::uuid OR (p.visibility='public' AND NOT p.archived) THEN p.image_id END AS image_id,
   p.business_id=$1::uuid AS is_own
  FROM alloc a JOIN lokama.products p ON p.id=a.product_id WHERE a.retailer_id=$1::uuid
  GROUP BY a.product_id,a.product_name,a.unit,p.id
  ORDER BY quantity DESC,sales DESC,a.product_name,a.product_id LIMIT 8
 ) item),'[]'::jsonb)
 ,'categories',COALESCE((SELECT jsonb_agg(to_jsonb(item) ORDER BY item.sales DESC,item.category) FROM (
  SELECT p.category,sum(a.quantity*a.unit_sale_price) AS sales
  FROM alloc a JOIN lokama.products p ON p.id=a.product_id WHERE a.retailer_id=$1::uuid GROUP BY p.category
 ) item),'[]'::jsonb))`

func (a api) requestReportPeriod(c fiber.Ctx) (reportFilter, error) {
	in := reportFilter{Start: c.Query("start"), End: c.Query("end"), Product: c.Query("product_id"), Partner: c.Query("partnership_id")}
	switch c.Query("range") {
	case "":
		in = reportPeriod(in)
		if reportValid(in) {
			return in, nil
		}
	case "7", "30", "all":
		if in.Start != "" || in.End != "" {
			break
		}
		in = reportPeriod(in)
		if !reportValid(in) {
			break
		}
		if c.Query("range") == "7" {
			end, _ := time.Parse(time.DateOnly, in.End)
			in.Start = end.AddDate(0, 0, -6).Format(time.DateOnly)
		}
		if c.Query("range") == "all" {
			actor, err := a.businessActor(c)
			if err != nil {
				return in, err
			}
			err = a.store.pool.QueryRow(c.Context(), `SELECT COALESCE(min((s.created_at AT TIME ZONE 'Asia/Jakarta')::date),$2::text::date)::text
FROM lokama.sale_allocations x JOIN lokama.sales s ON s.id=x.sale_id
WHERE (s.retailer_id=$1::uuid OR (x.product_owner_id=$1::uuid AND x.shipment_id IS NOT NULL))
AND (s.created_at AT TIME ZONE 'Asia/Jakarta')::date <= $2::text::date
AND ($3='' OR x.product_id=NULLIF($3,'')::uuid) AND ($4='' OR x.partnership_id=NULLIF($4,'')::uuid)`,
				actor.BusinessID, in.End, in.Product, in.Partner,
			).Scan(&in.Start)
			if err != nil {
				return in, err
			}
		}
		return in, nil
	}
	return in, fiber.NewError(422, "Periksa periode dan filter laporan.")
}

func (a api) reportSummary(c fiber.Ctx) error {
	in, err := a.requestReportPeriod(c)
	if err != nil {
		return tradeError(c, err)
	}

	query := reportSummarySQL
	if c.Query("view") == "dashboard" {
		query = reportDashboardSQL
	}
	return a.actorRead(c, query, in.Start, in.End, in.Product, in.Partner)
}

func (a api) reportDrilldown(c fiber.Ctx) error {
	in, err := a.requestReportPeriod(c)
	if err != nil {
		return tradeError(c, err)
	}
	metric := c.Query("metric", "all")
	switch metric {
	case "all", "own_sales", "consignment_gross", "producer_rights":
	default:
		return fail(c, 400, "INVALID_REQUEST", "Metrik laporan tidak tersedia.")
	}

	return a.actorRead(c, `WITH alloc AS (`+reportRows+`) SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
 SELECT id,product_name,unit,quantity,sold_at,shipment_id IS NOT NULL AS is_consignment,
 CASE WHEN retailer_id=$1::uuid THEN unit_sale_price ELSE unit_settlement_price END AS visible_unit_value,
 CASE WHEN retailer_id=$1::uuid THEN 'toko' ELSE 'produsen' END AS position
 FROM alloc WHERE $6='all' OR
 ($6='own_sales' AND retailer_id=$1::uuid AND shipment_id IS NULL) OR
 ($6='consignment_gross' AND retailer_id=$1::uuid AND shipment_id IS NOT NULL) OR
 ($6='producer_rights' AND product_owner_id=$1::uuid AND shipment_id IS NOT NULL)
 ORDER BY sold_at DESC,id LIMIT 200) x`, in.Start, in.End, in.Product, in.Partner, metric)
}

func (a api) expiry(c fiber.Ctx) error {
	return a.actorRead(c, `WITH batch_positions AS (
  SELECT b.id,p.name AS product_name,b.lot_code,b.expires_on,b.available_quantity,p.unit,w.name AS location_name,'own' AS position,p.image_id
  FROM lokama.stock_batches b JOIN lokama.products p ON p.id=b.product_id JOIN lokama.businesses w ON w.id=b.owner_id
  WHERE b.owner_id=$1::uuid AND b.available_quantity>0 AND NOT p.archived
  UNION ALL
  SELECT s.id,p.name,b.lot_code,b.expires_on,s.available_quantity,p.unit,w.name,
   CASE WHEN s.retailer_id=$1::uuid THEN 'incoming' ELSE 'outgoing' END,p.image_id
  FROM lokama.shipments s JOIN lokama.stock_batches b ON b.id=s.batch_id JOIN lokama.products p ON p.id=s.product_id
  JOIN lokama.businesses w ON w.id=s.retailer_id WHERE $1::uuid IN (s.retailer_id,s.producer_id) AND s.available_quantity>0 AND NOT p.archived
 ) SELECT COALESCE(jsonb_agg(to_jsonb(q)),'[]'::jsonb) FROM (
  SELECT *,expires_on-`+businessDate+` AS days_remaining FROM batch_positions WHERE expires_on <= `+businessDate+`+14
  ORDER BY expires_on,id LIMIT 250) q`)
}

func (a api) partnershipHealth(c fiber.Ctx) error {
	id := c.Params("id")
	in := reportPeriod(reportFilter{Start: c.Query("start"), End: c.Query("end")})
	if !uuidPattern.MatchString(id) || !reportValid(in) {
		return fail(c, 422, "VALIDATION_FAILED", "Periksa kemitraan dan periode pemantauan.")
	}
	return a.actorRead(c, `WITH selected AS (SELECT * FROM lokama.partnerships WHERE id=$2::uuid AND $1::uuid IN (producer_id,retailer_id)),
 tagged_invoices AS(
  SELECT i.id,i.total_amount,i.due_date,
   COALESCE((SELECT sum(amount) FROM lokama.payments p WHERE p.invoice_id=i.id AND p.status='confirmed'),0) AS confirmed,
   COALESCE((SELECT sum(amount) FROM lokama.payments p WHERE p.invoice_id=i.id AND p.status='confirmed'
    AND (p.decided_at AT TIME ZONE 'Asia/Jakarta')::date<=i.due_date),0) AS on_time
  FROM lokama.invoices i JOIN selected k ON k.id=i.partnership_id
  WHERE i.due_date BETWEEN $3::text::date AND $4::text::date
 ), shipments_in_period AS(
  SELECT s.* FROM lokama.shipments s JOIN selected k ON k.id=s.partnership_id
  WHERE (s.dispatched_at AT TIME ZONE 'Asia/Jakarta')::date BETWEEN $3::text::date AND $4::text::date
 )
 SELECT jsonb_build_object('period_start',$3,'period_end',$4,
  'due_invoices',(SELECT count(*) FROM tagged_invoices WHERE due_date<=`+businessDate+`),
  'on_time_invoices',(SELECT count(*) FROM tagged_invoices WHERE due_date<=`+businessDate+` AND on_time>=total_amount),
  'outstanding',(SELECT COALESCE(sum(total_amount-confirmed),0) FROM tagged_invoices),
  'received_units',(SELECT COALESCE(sum(received_quantity),0) FROM shipments_in_period),
  'returned_units',(SELECT COALESCE(sum(r.quantity),0) FROM lokama.return_requests r JOIN shipments_in_period s ON s.id=r.shipment_id WHERE r.status='received'),
  'open_transit_units',(SELECT COALESCE(sum(s.quantity-s.received_quantity),0) FROM shipments_in_period s),
  'stock_discrepancies',(SELECT count(*) FROM lokama.reconciliation_sessions r JOIN shipments_in_period s ON s.id=r.shipment_id),
  'sales_days',(SELECT count(DISTINCT (o.created_at AT TIME ZONE 'Asia/Jakarta')::date) FROM lokama.sale_allocations x
   JOIN lokama.sales o ON o.id=x.sale_id JOIN selected k ON k.id=x.partnership_id
   WHERE (o.created_at AT TIME ZONE 'Asia/Jakarta')::date BETWEEN $3::text::date AND $4::text::date)
 ) FROM selected`, id, in.Start, in.End)
}

func (a api) recommendations(c fiber.Ctx) error {
	id := c.Query("product_id")
	if !uuidPattern.MatchString(id) {
		return fail(c, 422, "VALIDATION_FAILED", "Pilih produk untuk mendapat rekomendasi toko.")
	}
	return a.actorRead(c, `WITH source AS (SELECT p.category,p.unit,b.city,b.public_latitude,b.public_longitude
  FROM lokama.products p JOIN lokama.businesses b ON b.id=p.business_id WHERE p.id=$2::uuid AND p.business_id=$1::uuid AND NOT p.archived)
 SELECT COALESCE(jsonb_agg(to_jsonb(t)),'[]'::jsonb) FROM (
 SELECT b.slug,b.name,b.city,b.category,b.image_id,b.description,
  (b.category=s.category OR match.category IS NOT NULL) AS category_matches,
  (lower(b.city)=lower(s.city)) AS same_city,
  CASE WHEN match.unit=s.unit THEN match.quantity END AS stated_quantity,match.schedule,
  CASE WHEN s.public_latitude IS NOT NULL AND b.public_latitude IS NOT NULL THEN
   round(6371*acos(greatest(-1,least(1,sin(radians(s.public_latitude))*sin(radians(b.public_latitude))
   +cos(radians(s.public_latitude))*cos(radians(b.public_latitude))*cos(radians(b.public_longitude-s.public_longitude)))))) END AS estimated_km
 FROM source s CROSS JOIN lokama.businesses b JOIN lokama.profiles u ON u.user_id=b.owner_id
 LEFT JOIN LATERAL (SELECT o.category,o.unit,o.quantity,o.schedule FROM lokama.partnership_opportunities o
  WHERE o.business_id=b.id AND o.status='published' AND o.seeking='producer' AND o.category=s.category
  ORDER BY (o.unit=s.unit) DESC,o.created_at DESC LIMIT 1) match ON true
 WHERE b.id<>$1::uuid AND b.visibility='public' AND u.status='active' AND b.accepts_consignment
  AND (b.category=s.category OR match.category IS NOT NULL OR lower(b.city)=lower(s.city))
 ORDER BY category_matches DESC,same_city DESC,stated_quantity DESC NULLS LAST,estimated_km NULLS LAST,b.id LIMIT 20) t`, id)
}

func (a api) supplyRequests(c fiber.Ctx) error {
	return a.actorRead(c, `SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
 SELECT r.id,r.partnership_id,r.original_quantity,r.original_needed_on,r.quantity,r.needed_on,r.note,r.response_note,r.status,r.version,
  p.name AS product_name,p.unit,k.producer_id=$1::uuid AS is_producer,
  COALESCE((SELECT sum(s.quantity) FROM lokama.supply_fulfillments f JOIN lokama.shipments s ON s.id=f.shipment_id WHERE f.request_id=r.id),0) AS shipped,
  COALESCE((SELECT sum(s.received_quantity) FROM lokama.supply_fulfillments f JOIN lokama.shipments s ON s.id=f.shipment_id WHERE f.request_id=r.id),0) AS received
 FROM lokama.supply_requests r JOIN lokama.partnerships k ON k.id=r.partnership_id JOIN lokama.products p ON p.id=k.product_id
 WHERE $1::uuid IN (k.producer_id,k.retailer_id) ORDER BY r.created_at DESC LIMIT 100) x`)
}

func (a api) createSupply(c fiber.Ctx) error {
	var in struct {
		PartnershipID string `json:"partnership_id"`
		Quantity      int32  `json:"quantity"`
		NeededOn      string `json:"needed_on"`
		Note          string `json:"note"`
	}
	if !decodeJSON(c, &in) || !uuidPattern.MatchString(in.PartnershipID) || in.Quantity < 1 || in.Quantity > 1000000 || !periodValid(in.NeededOn, in.NeededOn, 0) ||
		!validLength(in.Note, 0, 500) {
		return fail(c, 422, "VALIDATION_FAILED", "Isi kemitraan aktif, jumlah, dan tanggal kebutuhan.")
	}
	return a.mutate(c, "supply.create", in, 201, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		k, err := lockPartnership(ctx, tx, in.PartnershipID, actor.BusinessID)
		if err != nil {
			return nil, err
		}
		if k.Retailer != actor.BusinessID || k.Status != "active" {
			return nil, fiber.NewError(403, "Permintaan dibuat oleh toko dalam kemitraan aktif.")
		}
		return readJSON(tx.QueryRow(ctx, `INSERT INTO lokama.supply_requests AS r (partnership_id,actor_user_id,original_quantity,
   original_needed_on,quantity,needed_on,note) VALUES($1::uuid,$2::uuid,$3,$4::text::date,$3,$4::text::date,$5)
   RETURNING to_jsonb(r)-'actor_user_id'`, in.PartnershipID, actor.UserID, in.Quantity, in.NeededOn, strings.TrimSpace(in.Note)))
	})
}

func (a api) decideSupply(c fiber.Ctx) error {
	id := c.Params("id")
	var in struct {
		versionInput
		Decision string `json:"decision"`
		Quantity int32  `json:"quantity"`
		NeededOn string `json:"needed_on"`
		Note     string `json:"note"`
	}
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) || in.Version < 1 || !validLength(in.Note, 0, 500) {
		return fail(c, 422, "VALIDATION_FAILED", "Tanggapan permintaan tidak valid.")
	}
	switch in.Decision {
	case "accepted", "rejected", "withdrawn":
	case "alternative":
		if in.Quantity < 1 || in.Quantity > 1000000 || !periodValid(in.NeededOn, in.NeededOn, 0) {
			return fail(c, 422, "VALIDATION_FAILED", "Isi jumlah dan tanggal alternatif.")
		}
	default:
		return fail(c, 422, "VALIDATION_FAILED", "Keputusan permintaan tidak valid.")
	}
	return a.mutate(c, "supply.decision."+id, in, 200, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		return readJSON(tx.QueryRow(ctx, `UPDATE lokama.supply_requests r SET status=$4,version=r.version+1,
   quantity=CASE WHEN $4='alternative' THEN $5 ELSE r.quantity END,
   needed_on=CASE WHEN $4='alternative' THEN NULLIF($6,'')::date ELSE r.needed_on END,
   response_note=CASE WHEN $7='' THEN r.response_note ELSE $7 END FROM lokama.partnerships k
   WHERE r.partnership_id=k.id AND r.id=$1::uuid AND r.version=$2 AND (
    (r.status='requested' AND k.producer_id=$3::uuid AND $4 IN ('accepted','rejected','alternative')) OR
    (r.status IN ('requested','alternative') AND k.retailer_id=$3::uuid AND $4='withdrawn') OR
    (r.status='alternative' AND k.retailer_id=$3::uuid AND $4 IN ('accepted','rejected')))
   RETURNING to_jsonb(r)-'actor_user_id'`, id, in.Version, actor.BusinessID, in.Decision, in.Quantity, in.NeededOn, in.Note))
	})
}

func (a api) fulfillSupply(c fiber.Ctx) error {
	id := c.Params("id")
	var in struct {
		ShipmentID string `json:"shipment_id"`
	}
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) || !uuidPattern.MatchString(in.ShipmentID) {
		return fail(c, 422, "VALIDATION_FAILED", "Pilih pengiriman untuk memenuhi permintaan.")
	}
	return a.mutate(c, "supply.fulfill."+id, in, 201, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		var partnership string
		var requested int32
		err := tx.QueryRow(ctx, `SELECT r.partnership_id::text,r.quantity FROM lokama.supply_requests r JOIN lokama.partnerships k ON k.id=r.partnership_id
   WHERE r.id=$1::uuid AND k.producer_id=$2::uuid AND r.status='accepted' FOR UPDATE OF r`, id, actor.BusinessID).Scan(&partnership, &requested)
		if err != nil {
			return nil, err
		}
		var used int64
		err = tx.QueryRow(ctx, `SELECT COALESCE(sum(s.quantity),0) FROM lokama.supply_fulfillments f JOIN lokama.shipments s ON s.id=f.shipment_id
   WHERE f.request_id=$1::uuid`, id).Scan(&used)
		if err != nil {
			return nil, err
		}
		return readJSON(tx.QueryRow(ctx, `INSERT INTO lokama.supply_fulfillments AS f (request_id,shipment_id,actor_user_id)
   SELECT $1::uuid,s.id,$2::uuid FROM lokama.shipments s WHERE s.id=$3::uuid AND s.partnership_id=$4::uuid AND s.quantity<=$5
   RETURNING to_jsonb(f)-'actor_user_id'`, id, actor.UserID, in.ShipmentID, partnership, int64(requested)-used))
	})
}
