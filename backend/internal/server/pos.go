package server

import (
	"context"
	"encoding/json"

	"sort"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/jackc/pgx/v5"
)

const businessDate = "(now() AT TIME ZONE 'Asia/Jakarta')::date"
const maxSaleTotal int64 = 1_000_000_000_000

func (a api) registerPointOfSale(v1 fiber.Router) {
	v1.Get("/pos/catalog", a.authorize, a.posCatalog)
	v1.Post("/sales/preview", a.authorize, a.previewSale)
	v1.Get("/sales", a.authorize, a.sales)
	v1.Post("/sales", a.authorize, a.postSale)
	v1.Get("/sales/:id", a.authorize, a.receipt)
	v1.Get("/consignment/sales", a.authorize, a.producerSales)
	v1.Get("/invoices", a.authorize, a.invoices)
	v1.Get("/invoices/preview", a.authorize, a.previewInvoice)
	v1.Post("/invoices/generate", a.authorize, a.generateInvoice)
	v1.Post("/invoices/:id/payments", a.authorize, a.reportPayment)
	v1.Post("/payments/:id/evidence", a.authorize, a.uploadEvidence)
	v1.Get("/payments/:id/evidence", a.authorize, a.evidenceLink)
	v1.Post("/payments/:id/:decision", a.authorize, a.decidePayment)
}

const sellableStock = `
 SELECT p.id AS product_id,p.business_id AS owner_id,p.name AS product_name,p.unit,p.category,b.id AS batch_id,
  NULL::uuid AS shipment_id,NULL::uuid AS partnership_id,NULL::uuid AS agreement_id,b.expires_on,b.created_at,
  b.available_quantity,p.price_amount AS sale_price,0::bigint AS settlement_price
 FROM lokama.stock_batches b JOIN lokama.products p ON p.id=b.product_id
 WHERE b.owner_id=$1::uuid AND b.available_quantity>0 AND NOT p.archived AND p.price_amount>0
  AND (b.expires_on IS NULL OR b.expires_on >= ` + businessDate + `)
 UNION ALL
 SELECT p.id,p.business_id,p.name,p.unit,p.category,b.id,s.id,s.partnership_id,s.agreement_id,b.expires_on,s.dispatched_at,
  s.available_quantity,g.unit_sale_price,g.unit_settlement_price
 FROM lokama.shipments s JOIN lokama.stock_batches b ON b.id=s.batch_id
 JOIN lokama.products p ON p.id=s.product_id JOIN lokama.agreement_versions g ON g.id=s.agreement_id
 WHERE s.retailer_id=$1::uuid AND s.available_quantity>0 AND NOT p.archived
  AND (b.expires_on IS NULL OR b.expires_on >= ` + businessDate + `)`

func (a api) posCatalog(c fiber.Ctx) error {
	q, category, source := c.Query("q"), c.Query("category"), c.Query("source")
	if !validLength(q, 0, 100) || len(category) > 40 || (source != "" && source != "own" && source != "consignment") {
		return fail(c, 400, "INVALID_REQUEST", "Filter kasir tidak valid.")
	}
	return a.actorRead(c, `WITH sellable AS (`+sellableStock+`)
 SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
  SELECT product_id,product_name,s.unit,s.category,s.owner_id,b.name AS owner_name,sale_price,asset.image_id,
   (s.owner_id=$1::uuid) AS is_own,sum(available_quantity) AS available_quantity
  FROM sellable s JOIN lokama.businesses b ON b.id=s.owner_id JOIN lokama.products asset ON asset.id=s.product_id WHERE
   ($2='' OR strpos(lower(product_name),lower($2))>0 OR strpos(lower(b.name),lower($2))>0)
   AND ($3='' OR s.category=$3)
   AND ($4='' OR ($4='own' AND s.owner_id=$1::uuid) OR ($4='consignment' AND s.owner_id<>$1::uuid))
  GROUP BY product_id,product_name,s.unit,s.category,s.owner_id,b.name,sale_price,asset.image_id ORDER BY product_name,product_id,sale_price LIMIT 250
 ) x`, q, category, source)
}

type saleItemInput struct {
	ProductID string `json:"product_id"`
	SalePrice int64  `json:"unit_sale_price"`
	Quantity  int32  `json:"quantity"`
}
type saleInput struct {
	Items         []saleItemInput `json:"items"`
	ExpectedTotal int64           `json:"expected_total"`
	Method        string          `json:"method"`
	CashReceived  *int64          `json:"cash_received"`
	Confirmed     bool            `json:"payment_received_confirmed"`
}
type saleAllocation struct {
	ProductID       string `json:"product_id"`
	OwnerID         string `json:"owner_id"`
	Name            string `json:"product_name"`
	Unit            string `json:"unit"`
	BatchID         string `json:"batch_id"`
	ShipmentID      string `json:"shipment_id,omitempty"`
	PartnershipID   string `json:"-"`
	AgreementID     string `json:"-"`
	Quantity        int32  `json:"quantity"`
	SalePrice       int64  `json:"unit_sale_price"`
	SettlementPrice int64  `json:"unit_settlement_price"`
}
type saleQuote struct {
	ID               string           `json:"id,omitempty"`
	Method           string           `json:"method,omitempty"`
	Allocations      []saleAllocation `json:"allocations"`
	Total            int64            `json:"total_amount"`
	Own              int64            `json:"own_sales"`
	ConsignmentGross int64            `json:"consignment_gross"`
	Payable          int64            `json:"payables_created"`
	RetailerShare    int64            `json:"retailer_consignment_share"`
	CashReceived     *int64           `json:"cash_received,omitempty"`
	Change           *int64           `json:"change_amount,omitempty"`
}
type itemGroup struct {
	ProductID string
	Price     int64
}

func validateItems(input []saleItemInput) ([]string, error) {
	if len(input) == 0 || len(input) > 100 {
		return nil, fiber.NewError(422, "Keranjang harus berisi antara 1 dan 100 baris.")
	}
	groups := make(map[itemGroup]bool, len(input))
	products := make(map[string]bool, len(input))
	for _, item := range input {
		if !uuidPattern.MatchString(item.ProductID) || item.SalePrice < 1 || item.SalePrice > 1_000_000_000 || item.Quantity < 1 || item.Quantity > 1_000_000 {
			return nil, fiber.NewError(422, "Kuantitas atau harga pada keranjang tidak valid.")
		}
		k := itemGroup{item.ProductID, item.SalePrice}
		if groups[k] {
			return nil, fiber.NewError(422, "Gabungkan jumlah produk pada kelompok harga yang sama.")
		}
		groups[k] = true
		products[item.ProductID] = true
	}
	ids := make([]string, 0, len(products))
	for id := range products {
		ids = append(ids, id)
	}
	sort.Strings(ids)
	return ids, nil
}

type quoteQuery interface {
	Query(context.Context, string, ...any) (pgx.Rows, error)
}

func priceSale(ctx context.Context, db quoteQuery, businessID string, ids []string, items []saleItemInput) (saleQuote, error) {
	rows, err := db.Query(ctx, `WITH sellable AS (`+sellableStock+`)
 SELECT product_id::text,owner_id::text,product_name,unit,batch_id::text,COALESCE(shipment_id::text,''),
 COALESCE(partnership_id::text,''),COALESCE(agreement_id::text,''),available_quantity,sale_price,settlement_price
 FROM sellable WHERE product_id::text=ANY($2::text[])
 ORDER BY expires_on NULLS LAST,created_at,batch_id,shipment_id`, businessID, ids)
	if err != nil {
		return saleQuote{}, err
	}
	defer rows.Close()
	candidates := make(map[itemGroup][]saleAllocation, len(items))
	for rows.Next() {
		var x saleAllocation
		if err = rows.Scan(&x.ProductID, &x.OwnerID, &x.Name, &x.Unit, &x.BatchID, &x.ShipmentID, &x.PartnershipID, &x.AgreementID, &x.Quantity, &x.SalePrice, &x.SettlementPrice); err != nil {
			return saleQuote{}, err
		}
		key := itemGroup{x.ProductID, x.SalePrice}
		candidates[key] = append(candidates[key], x)
	}
	if err = rows.Err(); err != nil {
		return saleQuote{}, err
	}
	return allocateSale(items, candidates)
}

func allocateSale(items []saleItemInput, candidates map[itemGroup][]saleAllocation) (saleQuote, error) {
	quote := saleQuote{}
	for _, item := range items {
		needed := item.Quantity
		for _, x := range candidates[itemGroup{item.ProductID, item.SalePrice}] {
			x.Quantity = min(needed, x.Quantity)
			line := int64(x.Quantity) * x.SalePrice
			if line > maxSaleTotal-quote.Total {
				return saleQuote{}, fiber.NewError(422, "Total keranjang melebihi batas transaksi.")
			}
			quote.Total += line
			if x.ShipmentID == "" {
				quote.Own += line
			} else {
				rights := int64(x.Quantity) * x.SettlementPrice
				quote.ConsignmentGross += line
				quote.Payable += rights
				quote.RetailerShare += line - rights
			}
			quote.Allocations = append(quote.Allocations, x)
			needed -= x.Quantity
			if needed == 0 {
				break
			}
		}
		if needed != 0 {
			return saleQuote{}, fiber.NewError(409, "Stok atau harga sudah berubah. Periksa keranjang kembali.")
		}
	}
	return quote, nil
}

func (a api) previewSale(c fiber.Ctx) error {
	var in saleInput
	if !decodeJSON(c, &in) {
		return fail(c, 400, "MALFORMED_JSON", "Keranjang tidak valid.")
	}
	ids, err := validateItems(in.Items)
	if err != nil {
		return tradeError(c, err)
	}
	actor, err := a.businessActor(c)
	if err != nil {
		return tradeError(c, err)
	}
	quote, err := priceSale(c.Context(), a.store.pool, actor.BusinessID, ids, in.Items)
	if err != nil {
		return tradeError(c, err)
	}
	return respond(c, 200, quote, "")
}

func (a api) postSale(c fiber.Ctx) error {
	var in saleInput
	if !decodeJSON(c, &in) || !in.Confirmed || in.ExpectedTotal < 1 || in.ExpectedTotal > maxSaleTotal || !validMethod(in.Method) {
		return fail(c, 422, "VALIDATION_FAILED", "Konfirmasi pembayaran yang diterima dan periksa jumlah transaksi.")
	}
	if (in.Method == "cash" && (in.CashReceived == nil || *in.CashReceived < in.ExpectedTotal || *in.CashReceived > maxSaleTotal)) ||
		(in.Method != "cash" && in.CashReceived != nil) {
		return fail(c, 422, "VALIDATION_FAILED", "Nominal pembayaran tunai tidak valid.")
	}
	ids, err := validateItems(in.Items)
	if err != nil {
		return tradeError(c, err)
	}
	return a.mutate(c, "sale.post", in, 201, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		if err := lockSellable(ctx, tx, actor.BusinessID, ids); err != nil {
			return nil, err
		}
		quote, err := priceSale(ctx, tx, actor.BusinessID, ids, in.Items)
		if err != nil {
			return nil, err
		}
		if quote.Total != in.ExpectedTotal {
			return nil, fiber.NewError(409, "Total transaksi berubah. Periksa ulang sebelum konfirmasi.")
		}
		quote.Method = in.Method
		quote.CashReceived = in.CashReceived
		if in.CashReceived != nil {
			change := *in.CashReceived - quote.Total
			quote.Change = &change
		}
		err = tx.QueryRow(ctx, `INSERT INTO lokama.sales(retailer_id,actor_user_id,method,total_amount,cash_received,change_amount)
   VALUES($1::uuid,$2::uuid,$3,$4,$5,$6) RETURNING id::text`, actor.BusinessID, actor.UserID, in.Method, quote.Total, quote.CashReceived, quote.Change).Scan(&quote.ID)
		if err != nil {
			return nil, err
		}
		for _, x := range quote.Allocations {
			if err = persistAllocation(ctx, tx, actor, quote.ID, x); err != nil {
				return nil, err
			}
		}
		return json.Marshal(quote)
	})
}

func lockSellable(ctx context.Context, tx pgx.Tx, business string, ids []string) error {
	const ownLock = `SELECT id FROM lokama.stock_batches WHERE owner_id=$1::uuid AND product_id::text=ANY($2::text[]) AND available_quantity>0 ORDER BY id FOR UPDATE`
	const shipmentLock = `SELECT id FROM lokama.shipments WHERE retailer_id=$1::uuid AND product_id::text=ANY($2::text[]) AND available_quantity>0 ORDER BY id FOR UPDATE`
	for _, query := range []string{ownLock, shipmentLock} {
		if _, err := tx.Exec(ctx, query, business, ids); err != nil {
			return err
		}
	}
	_, err := tx.Exec(ctx, `SELECT id FROM lokama.products WHERE id::text=ANY($2::text[]) AND
 (business_id=$1::uuid OR EXISTS(SELECT 1 FROM lokama.shipments s WHERE s.product_id=products.id AND s.retailer_id=$1::uuid))
 ORDER BY id FOR SHARE`, business, ids)
	return err
}

func persistAllocation(ctx context.Context, tx pgx.Tx, actor tradeActor, saleID string, x saleAllocation) error {
	bucket := "own"
	update := `UPDATE lokama.stock_batches SET available_quantity=available_quantity-$2,version=version+1 WHERE id=$1::uuid AND available_quantity >= $2`
	stockID := x.BatchID
	if x.ShipmentID != "" {
		bucket = "consignment"
		stockID = x.ShipmentID
		update = `UPDATE lokama.shipments SET available_quantity=available_quantity-$2,version=version+1 WHERE id=$1::uuid AND available_quantity >= $2`
	}
	result, err := tx.Exec(ctx, update, stockID, x.Quantity)
	if err != nil {
		return err
	}
	if result.RowsAffected() != 1 {
		return fiber.NewError(409, "Stok berubah selama transaksi.")
	}
	var allocationID string
	err = tx.QueryRow(ctx, `INSERT INTO lokama.sale_allocations(sale_id,product_id,batch_id,shipment_id,product_owner_id,partnership_id,agreement_id,
  product_name,unit,quantity,unit_sale_price,unit_settlement_price)
  VALUES($1::uuid,$2::uuid,$3::uuid,NULLIF($4,'')::uuid,$5::uuid,NULLIF($6,'')::uuid,NULLIF($7,'')::uuid,$8,$9,$10,$11,$12)
  RETURNING id::text`, saleID, x.ProductID, x.BatchID, x.ShipmentID, x.OwnerID, x.PartnershipID, x.AgreementID,
		x.Name, x.Unit, x.Quantity, x.SalePrice, x.SettlementPrice).Scan(&allocationID)
	if err != nil {
		return err
	}
	if err = movement(ctx, tx, x.BatchID, x.ShipmentID, x.OwnerID, actor.BusinessID, actor.UserID, allocationID, "sale", bucket, -x.Quantity); err != nil {
		return err
	}
	if x.ShipmentID != "" {
		_, err = tx.Exec(ctx, `INSERT INTO lokama.payable_events(partnership_id,allocation_id,amount) VALUES($1::uuid,$2::uuid,$3)`,
			x.PartnershipID, allocationID, int64(x.Quantity)*x.SettlementPrice)
	}
	return err
}

func validMethod(method string) bool {
	return method == "cash" || method == "qris" || method == "transfer"
}

const receiptSQL = `SELECT to_jsonb(s)-'actor_user_id'||jsonb_build_object('allocations',
 (SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM lokama.sale_allocations x WHERE x.sale_id=s.id),
 'own_sales',COALESCE((SELECT sum(x.quantity*x.unit_sale_price) FROM lokama.sale_allocations x WHERE x.sale_id=s.id AND x.shipment_id IS NULL),0),
 'payables_created',COALESCE((SELECT sum(x.quantity*x.unit_settlement_price) FROM lokama.sale_allocations x WHERE x.sale_id=s.id),0),
 'retailer_consignment_share',COALESCE((SELECT sum(x.quantity*(x.unit_sale_price-x.unit_settlement_price))
  FROM lokama.sale_allocations x WHERE x.sale_id=s.id AND x.shipment_id IS NOT NULL),0))
 FROM lokama.sales s WHERE s.retailer_id=$1::uuid AND s.id=$2::uuid`

func (a api) receipt(c fiber.Ctx) error {
	id := c.Params("id")
	if !uuidPattern.MatchString(id) {
		return fail(c, 404, "NOT_FOUND", "Struk tidak ditemukan.")
	}
	return a.actorRead(c, receiptSQL, id)
}

func (a api) sales(c fiber.Ctx) error {
	rangeKey := c.Query("range")
	start, end := c.Query("start"), c.Query("end")
	switch {
	case (rangeKey == "" || rangeKey == "all") && start == "" && end == "":
	case (rangeKey == "7" || rangeKey == "30") && start == "" && end == "":
		period := reportPeriod(reportFilter{})
		start, end = period.Start, period.End
		if rangeKey == "7" {
			lastDay, _ := time.Parse(time.DateOnly, end)
			start = lastDay.AddDate(0, 0, -6).Format(time.DateOnly)
		}
	case rangeKey == "" && periodValid(start, end, 366):
	default:
		return fail(c, 422, "VALIDATION", "Periksa periode transaksi.")
	}
	return a.actorRead(c, `SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
 SELECT id,method,total_amount,cash_received,change_amount,created_at FROM lokama.sales
 WHERE retailer_id=$1::uuid
 AND ($2='' OR created_at >= (NULLIF($2,'')::date::timestamp AT TIME ZONE 'Asia/Jakarta'))
 AND ($3='' OR created_at < ((NULLIF($3,'')::date+1)::timestamp AT TIME ZONE 'Asia/Jakarta'))
 ORDER BY created_at DESC,id LIMIT 100) x`, start, end)
}

func (a api) producerSales(c fiber.Ctx) error {
	return a.actorRead(c, `SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
 SELECT a.id,a.product_name,a.quantity,a.unit,a.unit_sale_price,a.unit_settlement_price,a.partnership_id,
  e.amount AS amount_due,s.created_at AS sold_at
 FROM lokama.sale_allocations a JOIN lokama.payable_events e ON e.allocation_id=a.id AND e.kind='sale'
 JOIN lokama.sales s ON s.id=a.sale_id WHERE a.product_owner_id=$1::uuid AND a.shipment_id IS NOT NULL
 ORDER BY s.created_at DESC,a.id LIMIT 100) x`)
}
