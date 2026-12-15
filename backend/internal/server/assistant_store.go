package server

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

type aiDailySale struct {
	Date  string `json:"date"`
	Total int64  `json:"total"`
}

type aiSalesSummary struct {
	PeriodStart               string        `json:"period_start"`
	PeriodEnd                 string        `json:"period_end"`
	OwnSales                  int64         `json:"own_sales"`
	ConsignmentGross          int64         `json:"consignment_gross"`
	RetailerShare             int64         `json:"retailer_share"`
	OwedToProducers           int64         `json:"owed_to_producers"`
	ProducerRights            int64         `json:"producer_rights"`
	PostedCorrectionGross     int64         `json:"posted_correction_gross"`
	ProducerRightsCorrections int64         `json:"producer_rights_corrections"`
	SalesCount                int64         `json:"sales_count"`
	ProductUnits              int64         `json:"product_units"`
	StoreProductUnits         int64         `json:"store_product_units"`
	ActivePartners            int64         `json:"active_partners"`
	DailySales                []aiDailySale `json:"daily_sales"`
}

type aiTopProduct struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	Unit     string `json:"unit"`
	Quantity int64  `json:"quantity"`
	Sales    int64  `json:"sales"`
	IsOwn    bool   `json:"is_own"`
}

type aiInventoryItem struct {
	ProductID         string `json:"product_id"`
	ProductName       string `json:"product_name"`
	Unit              string `json:"unit"`
	Category          string `json:"category"`
	Position          string `json:"position"` // own | incoming | outgoing
	LocationName      string `json:"location_name"`
	AvailableQuantity int64  `json:"available_quantity"`
	BatchCount        int64  `json:"batch_count"`
	EarliestExpiry    string `json:"earliest_expiry,omitempty"`
}

type aiExpiringBatch struct {
	ID                string `json:"id"`
	ProductName       string `json:"product_name"`
	LotCode           string `json:"lot_code"`
	ExpiresOn         string `json:"expires_on"`
	AvailableQuantity int64  `json:"available_quantity"`
	Unit              string `json:"unit"`
	LocationName      string `json:"location_name"`
	Position          string `json:"position"`
	DaysRemaining     int64  `json:"days_remaining"`
}

type aiPartnershipItem struct {
	ID                string `json:"id"`
	ProductName       string `json:"product_name"`
	Unit              string `json:"unit"`
	PartnerName       string `json:"partner_name"`
	Status            string `json:"status"`
	Role              string `json:"role"` // producer | retailer
	ConsignedQuantity int64  `json:"consigned_quantity"`
	OutstandingAmount int64  `json:"outstanding_amount"`
	OverdueAmount     int64  `json:"overdue_amount"`
}

type aiSettlementInvoice struct {
	ID              string `json:"id"`
	PartnershipID   string `json:"partnership_id"`
	PeriodStart     string `json:"period_start"`
	PeriodEnd       string `json:"period_end"`
	DueDate         string `json:"due_date"`
	ProducerName    string `json:"producer_name"`
	RetailerName    string `json:"retailer_name"`
	IsProducer      bool   `json:"is_producer"`
	TotalAmount     int64  `json:"total_amount"`
	ConfirmedAmount int64  `json:"confirmed_amount"`
	PendingAmount   int64  `json:"pending_amount"`
	RemainingAmount int64  `json:"remaining_amount"`
	Overdue         bool   `json:"overdue"`
}

type aiSettlementSummary struct {
	Invoices            []aiSettlementInvoice `json:"invoices"`
	UnbilledPayables    int64                 `json:"unbilled_payables"`
	UnbilledReceivables int64                 `json:"unbilled_receivables"`
}

type aiCatalogProduct struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	Unit        string `json:"unit"`
	Category    string `json:"category"`
	PriceAmount int64  `json:"price_amount"`
}

type aiSellableProduct struct {
	ProductID         string `json:"product_id"`
	ProductName       string `json:"product_name"`
	Unit              string `json:"unit"`
	Category          string `json:"category"`
	OwnerName         string `json:"owner_name"`
	SalePrice         int64  `json:"sale_price"`
	IsOwn             bool   `json:"is_own"`
	AvailableQuantity int64  `json:"available_quantity"`
}

type aiSaleDraftItem struct {
	ProductID         string `json:"product_id"`
	ProductName       string `json:"product_name"`
	Unit              string `json:"unit"`
	Quantity          int32  `json:"quantity"`
	UnitSalePrice     int64  `json:"unit_sale_price"`
	LineTotal         int64  `json:"line_total"`
	IsOwn             bool   `json:"is_own"`
	OwnerName         string `json:"owner_name,omitempty"`
	AvailableQuantity int64  `json:"available_quantity"`
}

type aiSaleDraft struct {
	Items            []aiSaleDraftItem `json:"items"`
	TotalAmount      int64             `json:"total_amount"`
	OwnSales         int64             `json:"own_sales"`
	ConsignmentGross int64             `json:"consignment_gross"`
	PayablesCreated  int64             `json:"payables_created"`
	RetailerShare    int64             `json:"retailer_consignment_share"`
	Method           string            `json:"method"` // cash | qris | transfer
	CashReceived     *int64            `json:"cash_received,omitempty"`
	Status           string            `json:"status"` // pending | saved | cancelled
}

type aiDraftRecord struct {
	ID               string    `json:"id"`
	ProductID        string    `json:"product_id"`
	ProductName      string    `json:"product_name"`
	Unit             string    `json:"unit"`
	Quantity         int32     `json:"quantity"`
	LotCode          string    `json:"lot_code"`
	ExpiresOn        string    `json:"expires_on,omitempty"`
	ExpiresAt        time.Time `json:"expires_at"`
	Status           string    `json:"status"` // pending | confirmed | cancelled | expired
	ConfirmedBatchID string    `json:"confirmed_batch_id,omitempty"`
	Model            string    `json:"-"`
}

type aiPartialDraft struct {
	ProductID     string `json:"product_id,omitempty"`
	ProductName   string `json:"product_name,omitempty"`
	Unit          string `json:"unit,omitempty"`
	Quantity      int32  `json:"quantity,omitempty"`
	LotCode       string `json:"lot_code,omitempty"`
	ExpiresOn     string `json:"expires_on,omitempty"`
	ExpirySkipped bool   `json:"expiry_skipped,omitempty"`
}

type aiPartialSale struct {
	ProductID    string `json:"product_id,omitempty"`
	ProductName  string `json:"product_name,omitempty"`
	Unit         string `json:"unit,omitempty"`
	SalePrice    int64  `json:"sale_price,omitempty"`
	Quantity     int32  `json:"quantity,omitempty"`
	Method       string `json:"method,omitempty"`
	CashReceived *int64 `json:"cash_received,omitempty"`
}

type aiClarificationOption struct {
	Kind  string `json:"kind"`
	ID    string `json:"id"`
	Label string `json:"label"`
	Meta  string `json:"meta,omitempty"`
}

type aiPendingClarification struct {
	Kind    string                  `json:"kind"` // product_for_draft | product_for_inventory | product_for_sale | missing_draft_fields | expiry_for_draft | missing_sale_fields | sale_method
	Query   string                  `json:"query,omitempty"`
	Options []aiClarificationOption `json:"options,omitempty"`
}

type aiConvContext struct {
	LastIntent           string                  `json:"last_intent,omitempty"`
	LastPeriodStart      string                  `json:"last_period_start,omitempty"`
	LastPeriodEnd        string                  `json:"last_period_end,omitempty"`
	LastPeriodLabel      string                  `json:"last_period_label,omitempty"`
	LastSourceFilter     string                  `json:"last_source_filter,omitempty"`
	LastCategory         string                  `json:"last_category,omitempty"`
	LastPartner          string                  `json:"last_partner,omitempty"`
	LastStockStatus      string                  `json:"last_stock_status,omitempty"`
	LastSortBy           string                  `json:"last_sort_by,omitempty"`
	LastProductID        string                  `json:"last_product_id,omitempty"`
	LastProductName      string                  `json:"last_product_name,omitempty"`
	PendingDraftID       string                  `json:"pending_draft_id,omitempty"`
	PendingDraftPartial  *aiPartialDraft         `json:"pending_draft_partial,omitempty"`
	PendingSalePartial   *aiPartialSale          `json:"pending_sale_partial,omitempty"`
	PendingClarification *aiPendingClarification `json:"pending_clarification,omitempty"`
}

type aiStoredMessage struct {
	ID        string          `json:"id"`
	Role      string          `json:"role"`
	Content   string          `json:"content"`
	Payload   json.RawMessage `json:"payload,omitempty"`
	CreatedAt time.Time       `json:"created_at"`
}

type aiConversation struct {
	ID       string            `json:"id"`
	Context  aiConvContext     `json:"context"`
	Messages []aiStoredMessage `json:"messages"`
}

type aiDraftCreateInput struct {
	ProductID string
	Quantity  int32
	LotCode   string
	ExpiresOn string
	Model     string
}

type aiDraftUpdateInput struct {
	ProductID string `json:"product_id"`
	Quantity  int32  `json:"quantity"`
	LotCode   string `json:"lot_code"`
	ExpiresOn string `json:"expires_on"`
}

type aiConfirmedDraft struct {
	DraftID     string `json:"draft_id"`
	BatchID     string `json:"batch_id"`
	ProductID   string `json:"product_id"`
	ProductName string `json:"product_name"`
	Unit        string `json:"unit"`
	Quantity    int32  `json:"quantity"`
	LotCode     string `json:"lot_code"`
	ExpiresOn   string `json:"expires_on,omitempty"`
	SourcePath  string `json:"source_path"`
}

type assistantDataStore interface {
	ChargeQuota(ctx context.Context, actor tradeActor, kind string) error
	GetSalesSummary(ctx context.Context, actor tradeActor, start, end, productID, partnerID string) (aiSalesSummary, error)
	GetTopProducts(ctx context.Context, actor tradeActor, start, end, sourceFilter, sortBy string, limit int) ([]aiTopProduct, error)
	GetInventory(ctx context.Context, actor tradeActor, sourceFilter string) ([]aiInventoryItem, error)
	GetExpiringBatches(ctx context.Context, actor tradeActor, daysAhead int) ([]aiExpiringBatch, error)
	GetPartnerships(ctx context.Context, actor tradeActor, statusFilter string) ([]aiPartnershipItem, error)
	GetSettlementSummary(ctx context.Context, actor tradeActor, unpaidOnly bool) (aiSettlementSummary, error)
	ListOwnProducts(ctx context.Context, actor tradeActor) ([]aiCatalogProduct, error)
	ListSellableProducts(ctx context.Context, actor tradeActor) ([]aiSellableProduct, error)
	PreviewSaleQuote(ctx context.Context, actor tradeActor, items []saleItemInput) (saleQuote, error)
	GetDraft(ctx context.Context, actor tradeActor, draftID string) (aiDraftRecord, error)
	CreateDraft(ctx context.Context, actor tradeActor, in aiDraftCreateInput) (aiDraftRecord, error)
	UpdateDraft(ctx context.Context, actor tradeActor, draftID string, in aiDraftUpdateInput) (aiDraftRecord, error)
	CancelDraft(ctx context.Context, actor tradeActor, draftID string) (aiDraftRecord, error)
	ConfirmDraft(ctx context.Context, actor tradeActor, draftID, idempotencyKey string) (aiConfirmedDraft, error)
	LoadConversation(ctx context.Context, actor tradeActor, convID string) (aiConversation, error)
	SaveConversationTurn(ctx context.Context, actor tradeActor, convID string, nextCtx aiConvContext, userText, assistantText string, payload json.RawMessage) (string, error)
	ClearConversation(ctx context.Context, actor tradeActor) error
}

const (
	defaultAssistantDailyLimit = 200
	maxAssistantDailyLimit     = 10000
)

func configuredAssistantDailyLimit() int {
	raw := strings.TrimSpace(os.Getenv("AI_DAILY_LIMIT"))
	if raw == "" {
		return defaultAssistantDailyLimit
	}
	v, err := strconv.Atoi(raw)
	if err != nil || v < 1 {
		return defaultAssistantDailyLimit
	}
	if v > maxAssistantDailyLimit {
		return maxAssistantDailyLimit
	}
	return v
}

type pgAssistantStore struct {
	pool       *pgxpool.Pool
	dailyLimit int
}

func (s pgAssistantStore) ChargeQuota(ctx context.Context, actor tradeActor, kind string) error {
	if s.pool == nil {
		return errUnavailable
	}
	limit := s.dailyLimit
	if limit <= 0 {
		limit = configuredAssistantDailyLimit()
	}
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if _, err = tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtextextended($1,1))`, actor.UserID); err != nil {
		return err
	}
	var allowed bool
	err = tx.QueryRow(ctx, `WITH quota AS (SELECT count(*) AS uses FROM lokama.ai_requests WHERE actor_user_id=$1::uuid
  AND (created_at AT TIME ZONE 'Asia/Jakarta')::date=`+businessDate+`), written AS (
   INSERT INTO lokama.ai_requests(actor_user_id,kind) SELECT $1::uuid,$2 FROM quota WHERE uses<$3 RETURNING id)
  SELECT EXISTS(SELECT 1 FROM written)`, actor.UserID, kind, limit).Scan(&allowed)
	if err != nil {
		return err
	}
	if !allowed {
		return fiber.NewError(429, "Batas penggunaan asisten hari ini sudah tercapai.")
	}
	return tx.Commit(ctx)
}

func (s pgAssistantStore) GetSalesSummary(ctx context.Context, actor tradeActor, start, end, productID, partnerID string) (aiSalesSummary, error) {
	if s.pool == nil {
		return aiSalesSummary{}, errUnavailable
	}
	raw, err := readJSON(s.pool.QueryRow(ctx, reportDashboardSQL, actor.BusinessID, start, end, productID, partnerID))
	if err != nil {
		return aiSalesSummary{}, err
	}
	var out aiSalesSummary
	if err = json.Unmarshal(raw, &out); err != nil {
		return aiSalesSummary{}, err
	}
	return out, nil
}

func (s pgAssistantStore) GetTopProducts(ctx context.Context, actor tradeActor, start, end, sourceFilter, sortBy string, limit int) ([]aiTopProduct, error) {
	if s.pool == nil {
		return nil, errUnavailable
	}
	if limit < 1 || limit > 15 {
		limit = 8
	}
	orderClause := `quantity DESC, sales DESC, a.product_name, a.product_id`
	if sortBy == "sales" {
		orderClause = `sales DESC, quantity DESC, a.product_name, a.product_id`
	}
	sql := `WITH alloc AS (` + reportRows + `)
 SELECT COALESCE(jsonb_agg(to_jsonb(item)),'[]'::jsonb) FROM (
  SELECT a.product_id::text AS id, a.product_name AS name, a.unit,
   COALESCE(sum(a.quantity),0) AS quantity,
   COALESCE(sum(a.quantity*a.unit_sale_price),0) AS sales,
   (p.business_id=$1::uuid) AS is_own
  FROM alloc a JOIN lokama.products p ON p.id=a.product_id
  WHERE a.retailer_id=$1::uuid
   AND ($6='all' OR ($6='own' AND a.shipment_id IS NULL) OR ($6='consignment' AND a.shipment_id IS NOT NULL))
  GROUP BY a.product_id, a.product_name, a.unit, p.business_id
  ORDER BY ` + orderClause + ` LIMIT $7::integer
 ) item`
	raw, err := readJSON(s.pool.QueryRow(ctx, sql, actor.BusinessID, start, end, "", "", sourceFilter, limit))
	if err != nil {
		return nil, err
	}
	var out []aiTopProduct
	if err = json.Unmarshal(raw, &out); err != nil {
		return nil, err
	}
	return out, nil
}

func (s pgAssistantStore) GetInventory(ctx context.Context, actor tradeActor, sourceFilter string) ([]aiInventoryItem, error) {
	if s.pool == nil {
		return nil, errUnavailable
	}
	sql := `WITH positions AS (
  SELECT p.id::text AS product_id, p.name AS product_name, p.unit, p.category,
   'own' AS position, w.name AS location_name,
   COALESCE(sum(b.available_quantity),0) AS available_quantity,
   count(b.id) FILTER (WHERE b.available_quantity>0) AS batch_count,
   COALESCE(min(b.expires_on) FILTER (WHERE b.available_quantity>0 AND b.expires_on IS NOT NULL)::text,'') AS earliest_expiry
  FROM lokama.products p
  JOIN lokama.businesses w ON w.id=p.business_id
  LEFT JOIN lokama.stock_batches b ON b.product_id=p.id AND b.owner_id=$1::uuid
  WHERE p.business_id=$1::uuid AND NOT p.archived
  GROUP BY p.id, p.name, p.unit, p.category, w.name
  UNION ALL
  SELECT p.id::text, p.name, p.unit, p.category,
   'incoming', partner.name,
   COALESCE(sum(s.available_quantity),0),
   count(s.id) FILTER (WHERE s.available_quantity>0),
   COALESCE(min(b.expires_on) FILTER (WHERE s.available_quantity>0 AND b.expires_on IS NOT NULL)::text,'')
  FROM lokama.shipments s
  JOIN lokama.products p ON p.id=s.product_id
  JOIN lokama.stock_batches b ON b.id=s.batch_id
  JOIN lokama.businesses partner ON partner.id=s.producer_id
  WHERE s.retailer_id=$1::uuid AND NOT p.archived AND s.available_quantity>0
  GROUP BY p.id, p.name, p.unit, p.category, partner.name
  UNION ALL
  SELECT p.id::text, p.name, p.unit, p.category,
   'outgoing', partner.name,
   COALESCE(sum(s.available_quantity),0),
   count(s.id) FILTER (WHERE s.available_quantity>0),
   COALESCE(min(b.expires_on) FILTER (WHERE s.available_quantity>0 AND b.expires_on IS NOT NULL)::text,'')
  FROM lokama.shipments s
  JOIN lokama.products p ON p.id=s.product_id
  JOIN lokama.stock_batches b ON b.id=s.batch_id
  JOIN lokama.businesses partner ON partner.id=s.retailer_id
  WHERE s.producer_id=$1::uuid AND NOT p.archived AND s.available_quantity>0
  GROUP BY p.id, p.name, p.unit, p.category, partner.name
 )
 SELECT COALESCE(jsonb_agg(to_jsonb(q)),'[]'::jsonb) FROM (
  SELECT * FROM positions
  WHERE $2='' OR $2='all'
   OR ($2='own' AND position='own')
   OR ($2='incoming' AND position='incoming')
   OR ($2='outgoing' AND position='outgoing')
   OR ($2='consignment' AND position IN ('incoming','outgoing'))
  ORDER BY CASE position WHEN 'own' THEN 1 WHEN 'incoming' THEN 2 ELSE 3 END, product_name, location_name
  LIMIT 250
 ) q`
	raw, err := readJSON(s.pool.QueryRow(ctx, sql, actor.BusinessID, sourceFilter))
	if err != nil {
		return nil, err
	}
	var out []aiInventoryItem
	if err = json.Unmarshal(raw, &out); err != nil {
		return nil, err
	}
	return out, nil
}

func (s pgAssistantStore) GetExpiringBatches(ctx context.Context, actor tradeActor, daysAhead int) ([]aiExpiringBatch, error) {
	if s.pool == nil {
		return nil, errUnavailable
	}
	if daysAhead < 1 || daysAhead > 90 {
		daysAhead = 14
	}
	sql := `WITH batch_positions AS (
  SELECT b.id::text, p.name AS product_name, b.lot_code, b.expires_on, b.available_quantity, p.unit, w.name AS location_name, 'own' AS position
  FROM lokama.stock_batches b JOIN lokama.products p ON p.id=b.product_id JOIN lokama.businesses w ON w.id=b.owner_id
  WHERE b.owner_id=$1::uuid AND b.available_quantity>0 AND NOT p.archived AND b.expires_on IS NOT NULL
  UNION ALL
  SELECT s.id::text, p.name, b.lot_code, b.expires_on, s.available_quantity, p.unit,
   CASE WHEN s.retailer_id=$1::uuid THEN prod.name ELSE ret.name END AS location_name,
   CASE WHEN s.retailer_id=$1::uuid THEN 'incoming' ELSE 'outgoing' END
  FROM lokama.shipments s JOIN lokama.stock_batches b ON b.id=s.batch_id JOIN lokama.products p ON p.id=s.product_id
  JOIN lokama.businesses prod ON prod.id=s.producer_id
  JOIN lokama.businesses ret ON ret.id=s.retailer_id
  WHERE $1::uuid IN (s.retailer_id,s.producer_id) AND s.available_quantity>0 AND NOT p.archived AND b.expires_on IS NOT NULL
 )
 SELECT COALESCE(jsonb_agg(to_jsonb(q)),'[]'::jsonb) FROM (
  SELECT id, product_name, lot_code, expires_on::text AS expires_on, available_quantity, unit, location_name, position,
   (expires_on - ` + businessDate + `) AS days_remaining
  FROM batch_positions
  WHERE expires_on <= ` + businessDate + ` + $2::integer
  ORDER BY expires_on, id LIMIT 100
 ) q`
	raw, err := readJSON(s.pool.QueryRow(ctx, sql, actor.BusinessID, daysAhead))
	if err != nil {
		return nil, err
	}
	var out []aiExpiringBatch
	if err = json.Unmarshal(raw, &out); err != nil {
		return nil, err
	}
	return out, nil
}

func (s pgAssistantStore) GetPartnerships(ctx context.Context, actor tradeActor, statusFilter string) ([]aiPartnershipItem, error) {
	if s.pool == nil {
		return nil, errUnavailable
	}
	sql := `SELECT COALESCE(jsonb_agg(to_jsonb(t)),'[]'::jsonb) FROM (
  SELECT k.id::text, p.name AS product_name, p.unit, peer.name AS partner_name, k.status,
   CASE WHEN k.producer_id=$1::uuid THEN 'producer' ELSE 'retailer' END AS role,
   (SELECT COALESCE(sum(s.available_quantity),0) FROM lokama.shipments s WHERE s.partnership_id=k.id) AS consigned_quantity,
   (SELECT COALESCE(sum(GREATEST(0,inv.total_amount-(SELECT COALESCE(sum(pay.amount),0) FROM lokama.payments pay WHERE pay.invoice_id=inv.id AND pay.status='confirmed'))),0)
    FROM lokama.invoices inv WHERE inv.partnership_id=k.id AND inv.due_date<` + businessDate + `) AS overdue_amount,
   GREATEST(0,(SELECT COALESCE(sum(e.amount),0) FROM lokama.payable_events e WHERE e.partnership_id=k.id)
    -(SELECT COALESCE(sum(pay.amount),0) FROM lokama.payments pay JOIN lokama.invoices inv ON inv.id=pay.invoice_id
      WHERE inv.partnership_id=k.id AND pay.status='confirmed')) AS outstanding_amount
  FROM lokama.partnerships k
  JOIN lokama.products p ON p.id=k.product_id
  JOIN lokama.businesses peer ON peer.id=CASE WHEN k.producer_id=$1::uuid THEN k.retailer_id ELSE k.producer_id END
  WHERE $1::uuid IN (k.producer_id,k.retailer_id)
   AND ($2='' OR $2='all' OR k.status=$2)
  ORDER BY CASE k.status WHEN 'active' THEN 1 WHEN 'negotiating' THEN 2 ELSE 3 END, k.created_at DESC
  LIMIT 100
 ) t`
	raw, err := readJSON(s.pool.QueryRow(ctx, sql, actor.BusinessID, statusFilter))
	if err != nil {
		return nil, err
	}
	var out []aiPartnershipItem
	if err = json.Unmarshal(raw, &out); err != nil {
		return nil, err
	}
	return out, nil
}

func (s pgAssistantStore) GetSettlementSummary(ctx context.Context, actor tradeActor, unpaidOnly bool) (aiSettlementSummary, error) {
	if s.pool == nil {
		return aiSettlementSummary{}, errUnavailable
	}
	sql := `WITH inv AS (
  SELECT i.id::text, i.partnership_id::text, i.period_start::text, i.period_end::text, i.due_date::text,
   b.name AS producer_name, r.name AS retailer_name, ($1::uuid=k.producer_id) AS is_producer,
   i.total_amount,
   COALESCE((SELECT sum(p.amount) FROM lokama.payments p WHERE p.invoice_id=i.id AND p.status='confirmed'),0) AS confirmed_amount,
   COALESCE((SELECT sum(p.amount) FROM lokama.payments p WHERE p.invoice_id=i.id AND p.status='reported'),0) AS pending_amount,
   i.due_date < ` + businessDate + ` AS past_due
  FROM lokama.invoices i
  JOIN lokama.partnerships k ON k.id=i.partnership_id
  JOIN lokama.businesses b ON b.id=k.producer_id
  JOIN lokama.businesses r ON r.id=k.retailer_id
  WHERE $1::uuid IN (k.producer_id,k.retailer_id)
 )
 SELECT jsonb_build_object(
  'invoices', COALESCE((SELECT jsonb_agg(jsonb_build_object(
   'id', id, 'partnership_id', partnership_id, 'period_start', period_start, 'period_end', period_end,
   'due_date', due_date, 'producer_name', producer_name, 'retailer_name', retailer_name,
   'is_producer', is_producer, 'total_amount', total_amount, 'confirmed_amount', confirmed_amount,
   'pending_amount', pending_amount, 'remaining_amount', GREATEST(0, total_amount - confirmed_amount),
   'overdue', (past_due AND total_amount > confirmed_amount)
  ) ORDER BY (past_due AND total_amount > confirmed_amount) DESC, due_date ASC)
   FROM inv WHERE NOT $2::boolean OR total_amount > confirmed_amount),'[]'::jsonb),
  'unbilled_payables', COALESCE((
   SELECT GREATEST(0, COALESCE(sum(e.amount),0))
   FROM lokama.payable_events e JOIN lokama.partnerships k ON k.id=e.partnership_id
   WHERE k.retailer_id=$1::uuid AND NOT EXISTS (SELECT 1 FROM lokama.invoice_items v WHERE v.payable_event_id=e.id)
  ),0),
  'unbilled_receivables', COALESCE((
   SELECT GREATEST(0, COALESCE(sum(e.amount),0))
   FROM lokama.payable_events e JOIN lokama.partnerships k ON k.id=e.partnership_id
   WHERE k.producer_id=$1::uuid AND NOT EXISTS (SELECT 1 FROM lokama.invoice_items v WHERE v.payable_event_id=e.id)
  ),0)
 )`
	raw, err := readJSON(s.pool.QueryRow(ctx, sql, actor.BusinessID, unpaidOnly))
	if err != nil {
		return aiSettlementSummary{}, err
	}
	var out aiSettlementSummary
	if err = json.Unmarshal(raw, &out); err != nil {
		return aiSettlementSummary{}, err
	}
	return out, nil
}

func (s pgAssistantStore) ListOwnProducts(ctx context.Context, actor tradeActor) ([]aiCatalogProduct, error) {
	if s.pool == nil {
		return nil, errUnavailable
	}
	raw, err := readJSON(s.pool.QueryRow(ctx, `SELECT COALESCE(jsonb_agg(to_jsonb(t)),'[]'::jsonb) FROM (
  SELECT id::text, name, unit, category, price_amount
  FROM lokama.products
  WHERE business_id=$1::uuid AND NOT archived
  ORDER BY name, id LIMIT 250
 ) t`, actor.BusinessID))
	if err != nil {
		return nil, err
	}
	var out []aiCatalogProduct
	if err = json.Unmarshal(raw, &out); err != nil {
		return nil, err
	}
	return out, nil
}

func (s pgAssistantStore) ListSellableProducts(ctx context.Context, actor tradeActor) ([]aiSellableProduct, error) {
	if s.pool == nil {
		return nil, errUnavailable
	}
	sql := `WITH sellable AS (` + sellableStock + `)
 SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
  SELECT product_id::text, product_name, s.unit, s.category, b.name AS owner_name,
   sale_price, (s.owner_id=$1::uuid) AS is_own, sum(available_quantity) AS available_quantity
  FROM sellable s JOIN lokama.businesses b ON b.id=s.owner_id
  GROUP BY product_id, product_name, s.unit, s.category, b.name, s.owner_id, sale_price
  ORDER BY product_name, product_id, sale_price LIMIT 250
 ) x`
	raw, err := readJSON(s.pool.QueryRow(ctx, sql, actor.BusinessID))
	if err != nil {
		return nil, err
	}
	var out []aiSellableProduct
	if err = json.Unmarshal(raw, &out); err != nil {
		return nil, err
	}
	return out, nil
}

func (s pgAssistantStore) PreviewSaleQuote(ctx context.Context, actor tradeActor, items []saleItemInput) (saleQuote, error) {
	if s.pool == nil {
		return saleQuote{}, errUnavailable
	}
	ids, err := validateItems(items)
	if err != nil {
		return saleQuote{}, err
	}
	return priceSale(ctx, s.pool, actor.BusinessID, ids, items)
}

func (s pgAssistantStore) GetDraft(ctx context.Context, actor tradeActor, draftID string) (aiDraftRecord, error) {
	if s.pool == nil {
		return aiDraftRecord{}, errUnavailable
	}
	var d aiDraftRecord
	var cancelled bool
	err := s.pool.QueryRow(ctx, `SELECT d.id::text, d.product_id::text, p.name, p.unit, d.quantity, d.lot_code,
  COALESCE(d.expires_on::text,''), d.expires_at, COALESCE(d.confirmed_batch_id::text,''), (d.cancelled_at IS NOT NULL), d.model
 FROM lokama.ai_drafts d
 JOIN lokama.products p ON p.id=d.product_id AND p.business_id=d.business_id
 WHERE d.id=$1::uuid AND d.actor_user_id=$2::uuid AND d.business_id=$3::uuid`, draftID, actor.UserID, actor.BusinessID).
		Scan(&d.ID, &d.ProductID, &d.ProductName, &d.Unit, &d.Quantity, &d.LotCode, &d.ExpiresOn, &d.ExpiresAt, &d.ConfirmedBatchID, &cancelled, &d.Model)
	if err != nil {
		return aiDraftRecord{}, err
	}
	d.Status = deriveDraftStatus(d.ConfirmedBatchID, cancelled, d.ExpiresAt, time.Now())
	return d, nil
}

func deriveDraftStatus(confirmedBatchID string, cancelled bool, expiresAt, now time.Time) string {
	switch {
	case confirmedBatchID != "":
		return "confirmed"
	case cancelled:
		return "cancelled"
	case !expiresAt.After(now):
		return "expired"
	default:
		return "pending"
	}
}

func (s pgAssistantStore) CreateDraft(ctx context.Context, actor tradeActor, in aiDraftCreateInput) (aiDraftRecord, error) {
	if s.pool == nil {
		return aiDraftRecord{}, errUnavailable
	}
	var d aiDraftRecord
	err := s.pool.QueryRow(ctx, `INSERT INTO lokama.ai_drafts AS d
  (actor_user_id, business_id, product_id, quantity, lot_code, expires_on, model)
 SELECT $1::uuid, $2::uuid, p.id, $4, $5, NULLIF($6,'')::date, $7
 FROM lokama.products p
 WHERE p.id=$3::uuid AND p.business_id=$2::uuid AND NOT p.archived
 RETURNING d.id::text, d.product_id::text, (SELECT name FROM lokama.products WHERE id=d.product_id),
  (SELECT unit FROM lokama.products WHERE id=d.product_id), d.quantity, d.lot_code,
  COALESCE(d.expires_on::text,''), d.expires_at, d.model`,
		actor.UserID, actor.BusinessID, in.ProductID, in.Quantity, strings.ToUpper(strings.TrimSpace(in.LotCode)), in.ExpiresOn, in.Model).
		Scan(&d.ID, &d.ProductID, &d.ProductName, &d.Unit, &d.Quantity, &d.LotCode, &d.ExpiresOn, &d.ExpiresAt, &d.Model)
	if err != nil {
		return aiDraftRecord{}, err
	}
	d.Status = "pending"
	return d, nil
}

func (s pgAssistantStore) UpdateDraft(ctx context.Context, actor tradeActor, draftID string, in aiDraftUpdateInput) (aiDraftRecord, error) {
	if s.pool == nil {
		return aiDraftRecord{}, errUnavailable
	}
	var d aiDraftRecord
	err := s.pool.QueryRow(ctx, `UPDATE lokama.ai_drafts d
 SET product_id=p.id, quantity=$4, lot_code=$5, expires_on=NULLIF($6,'')::date,
  expires_at=now()+interval '30 minutes', updated_at=now()
 FROM lokama.products p
 WHERE d.id=$1::uuid AND d.actor_user_id=$2::uuid AND d.business_id=$3::uuid
  AND d.confirmed_batch_id IS NULL AND d.cancelled_at IS NULL AND d.expires_at>now()
  AND p.id=$7::uuid AND p.business_id=$3::uuid AND NOT p.archived
 RETURNING d.id::text, d.product_id::text, p.name, p.unit, d.quantity, d.lot_code,
  COALESCE(d.expires_on::text,''), d.expires_at, d.model`,
		draftID, actor.UserID, actor.BusinessID, in.Quantity, strings.ToUpper(strings.TrimSpace(in.LotCode)), in.ExpiresOn, in.ProductID).
		Scan(&d.ID, &d.ProductID, &d.ProductName, &d.Unit, &d.Quantity, &d.LotCode, &d.ExpiresOn, &d.ExpiresAt, &d.Model)
	if err != nil {
		return aiDraftRecord{}, err
	}
	d.Status = "pending"
	return d, nil
}

func (s pgAssistantStore) CancelDraft(ctx context.Context, actor tradeActor, draftID string) (aiDraftRecord, error) {
	if s.pool == nil {
		return aiDraftRecord{}, errUnavailable
	}
	var d aiDraftRecord
	err := s.pool.QueryRow(ctx, `UPDATE lokama.ai_drafts d
 SET cancelled_at=now(), updated_at=now()
 FROM lokama.products p
 WHERE d.id=$1::uuid AND d.actor_user_id=$2::uuid AND d.business_id=$3::uuid
  AND d.confirmed_batch_id IS NULL AND d.cancelled_at IS NULL
  AND p.id=d.product_id AND p.business_id=d.business_id
 RETURNING d.id::text, d.product_id::text, p.name, p.unit, d.quantity, d.lot_code,
  COALESCE(d.expires_on::text,''), d.expires_at, d.model`,
		draftID, actor.UserID, actor.BusinessID).
		Scan(&d.ID, &d.ProductID, &d.ProductName, &d.Unit, &d.Quantity, &d.LotCode, &d.ExpiresOn, &d.ExpiresAt, &d.Model)
	if err != nil {
		return aiDraftRecord{}, err
	}
	d.Status = "cancelled"
	return d, nil
}

func (s pgAssistantStore) ConfirmDraft(_ context.Context, _ tradeActor, _, _ string) (aiConfirmedDraft, error) {
	// Production confirmation runs inside api.confirmRecord via api.mutate + postOpeningBatch.
	return aiConfirmedDraft{}, errors.New("use api.confirmRecord with pgxpool")
}

func isUndefinedRelation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && (pgErr.Code == "42P01" || pgErr.Code == "42703")
}

func (s pgAssistantStore) LoadConversation(ctx context.Context, actor tradeActor, convID string) (aiConversation, error) {
	if s.pool == nil {
		return aiConversation{}, errUnavailable
	}
	var conv aiConversation
	var rawCtx string
	var err error
	if convID != "" && uuidPattern.MatchString(convID) {
		err = s.pool.QueryRow(ctx, `SELECT id::text, COALESCE(context::text, '{}') FROM lokama.ai_conversations
   WHERE id=$1::uuid AND actor_user_id=$2::uuid AND business_id=$3::uuid AND cleared_at IS NULL`,
			convID, actor.UserID, actor.BusinessID).Scan(&conv.ID, &rawCtx)
	} else {
		err = s.pool.QueryRow(ctx, `SELECT id::text, COALESCE(context::text, '{}') FROM lokama.ai_conversations
   WHERE actor_user_id=$1::uuid AND business_id=$2::uuid AND cleared_at IS NULL
   ORDER BY updated_at DESC LIMIT 1`,
			actor.UserID, actor.BusinessID).Scan(&conv.ID, &rawCtx)
	}
	if errors.Is(err, pgx.ErrNoRows) || isUndefinedRelation(err) {
		return aiConversation{Messages: []aiStoredMessage{}}, nil
	}
	if err != nil {
		return aiConversation{}, err
	}
	if rawCtx != "" {
		_ = json.Unmarshal([]byte(rawCtx), &conv.Context)
	}
	rows, err := s.pool.Query(ctx, `SELECT id::text, role, content, COALESCE(payload::text, ''), created_at
  FROM lokama.ai_messages WHERE conversation_id=$1::uuid
  ORDER BY created_at ASC, id ASC LIMIT 60`, conv.ID)
	if isUndefinedRelation(err) {
		return aiConversation{Messages: []aiStoredMessage{}}, nil
	}
	if err != nil {
		return aiConversation{}, err
	}
	defer rows.Close()
	conv.Messages = []aiStoredMessage{}
	for rows.Next() {
		var m aiStoredMessage
		var rawPayload string
		if err = rows.Scan(&m.ID, &m.Role, &m.Content, &rawPayload, &m.CreatedAt); err != nil {
			return aiConversation{}, err
		}
		if rawPayload != "" && rawPayload != "null" {
			m.Payload = json.RawMessage(rawPayload)
		}
		conv.Messages = append(conv.Messages, m)
	}
	return conv, rows.Err()
}

func (s pgAssistantStore) SaveConversationTurn(ctx context.Context, actor tradeActor, convID string, nextCtx aiConvContext, userText, assistantText string, payload json.RawMessage) (string, error) {
	if s.pool == nil {
		return "", errUnavailable
	}
	ctxJSON, err := json.Marshal(nextCtx)
	if err != nil {
		return "", err
	}
	payloadText := "null"
	if len(payload) > 0 {
		payloadText = string(payload)
	}
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return "", err
	}
	defer tx.Rollback(ctx)
	if convID != "" && uuidPattern.MatchString(convID) {
		var found string
		err = tx.QueryRow(ctx, `UPDATE lokama.ai_conversations
   SET context=$4::jsonb, updated_at=now()
   WHERE id=$1::uuid AND actor_user_id=$2::uuid AND business_id=$3::uuid AND cleared_at IS NULL
   RETURNING id::text`, convID, actor.UserID, actor.BusinessID, string(ctxJSON)).Scan(&found)
		if errors.Is(err, pgx.ErrNoRows) {
			convID = ""
		} else if err != nil {
			return "", err
		}
	} else {
		convID = ""
	}
	if convID == "" {
		err = tx.QueryRow(ctx, `INSERT INTO lokama.ai_conversations (actor_user_id, business_id, context)
   VALUES ($1::uuid, $2::uuid, $3::jsonb) RETURNING id::text`,
			actor.UserID, actor.BusinessID, string(ctxJSON)).Scan(&convID)
		if err != nil {
			return "", err
		}
	}
	if _, err = tx.Exec(ctx, `INSERT INTO lokama.ai_messages (conversation_id, role, content)
  VALUES ($1::uuid, 'user', $2)`, convID, truncateRunes(userText, 4000)); err != nil {
		return "", err
	}
	if _, err = tx.Exec(ctx, `INSERT INTO lokama.ai_messages (conversation_id, role, content, payload)
  VALUES ($1::uuid, 'assistant', $2, NULLIF($3,'null')::jsonb)`, convID, truncateRunes(assistantText, 8000), payloadText); err != nil {
		return "", err
	}
	if err = tx.Commit(ctx); err != nil {
		return "", err
	}
	return convID, nil
}

func (s pgAssistantStore) ClearConversation(ctx context.Context, actor tradeActor) error {
	if s.pool == nil {
		return errUnavailable
	}
	_, err := s.pool.Exec(ctx, `UPDATE lokama.ai_conversations
  SET cleared_at=now(), updated_at=now()
  WHERE actor_user_id=$1::uuid AND business_id=$2::uuid AND cleared_at IS NULL`,
		actor.UserID, actor.BusinessID)
	if isUndefinedRelation(err) {
		return nil
	}
	return err
}

func truncateRunes(s string, max int) string {
	r := []rune(strings.TrimSpace(s))
	if len(r) <= max {
		return string(r)
	}
	return string(r[:max])
}
