package server

import (
	"context"
	"encoding/json"
	"strings"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/jackc/pgx/v5"
)

func (a api) invoices(c fiber.Ctx) error {
	return a.actorRead(c, `SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
 SELECT i.*,b.name AS producer_name,r.name AS retailer_name,
  b.payment_bank_name AS producer_payment_bank_name,
  b.payment_account_number AS producer_payment_account_number,
  b.payment_account_holder AS producer_payment_account_holder,
  b.qris_merchant_id AS producer_qris_merchant_id,
  ($1::uuid=k.producer_id) AS is_producer,
  COALESCE((SELECT sum(p.amount) FROM lokama.payments p WHERE p.invoice_id=i.id AND p.status='confirmed'),0) AS confirmed_amount,
  COALESCE((SELECT sum(p.amount) FROM lokama.payments p WHERE p.invoice_id=i.id AND p.status='reported'),0) AS pending_amount,
  (SELECT COALESCE(jsonb_agg(to_jsonb(detail)),'[]'::jsonb) FROM (
   SELECT a.product_name,a.unit,a.unit_sale_price,a.unit_settlement_price,
    COALESCE(sum(a.quantity) FILTER (WHERE e.kind='sale'),0) AS quantity,
    COALESCE(sum(v.amount) FILTER (WHERE e.kind='correction'),0) AS adjustments,
    sum(v.amount) AS amount
   FROM lokama.invoice_items v JOIN lokama.payable_events e ON e.id=v.payable_event_id
   JOIN lokama.sale_allocations a ON a.id=e.allocation_id
   WHERE v.invoice_id=i.id
   GROUP BY a.product_name,a.unit,a.unit_sale_price,a.unit_settlement_price
   ORDER BY a.product_name,a.unit_sale_price,a.unit_settlement_price) detail) AS items,
  (SELECT COALESCE(jsonb_agg((to_jsonb(p)-'reported_by'-'decided_by'||jsonb_build_object('has_evidence',EXISTS(SELECT 1 FROM lokama.payment_evidence e WHERE e.payment_id=p.id))) ORDER BY p.created_at),'[]'::jsonb)
   FROM lokama.payments p WHERE p.invoice_id=i.id) AS payments
 FROM lokama.invoices i JOIN lokama.partnerships k ON k.id=i.partnership_id
 JOIN lokama.businesses b ON b.id=k.producer_id JOIN lokama.businesses r ON r.id=k.retailer_id
 WHERE $1::uuid IN (k.producer_id,k.retailer_id) ORDER BY i.created_at DESC LIMIT 100) x`)
}

func (a api) previewInvoice(c fiber.Ctx) error {
	actor, err := a.businessActor(c)
	if err != nil {
		return tradeError(c, err)
	}
	partnership, startText, endText := c.Query("partnership"), c.Query("start"), c.Query("end")
	start, startErr := time.Parse(time.DateOnly, startText)
	end, endErr := time.Parse(time.DateOnly, endText)
	if !uuidPattern.MatchString(partnership) || startErr != nil || endErr != nil || end.Before(start) || end.Sub(start) > 90*24*time.Hour {
		return fail(c, 422, "VALIDATION_FAILED", "Pilih kemitraan dan periode tanggal dengan rentang maksimal 90 hari.")
	}
	var allowed bool
	err = a.store.pool.QueryRow(c.Context(), `SELECT EXISTS(SELECT 1 FROM lokama.partnerships WHERE id=$1::uuid AND producer_id=$2::uuid)`, partnership, actor.BusinessID).Scan(&allowed)
	if err != nil {
		return tradeError(c, err)
	}
	if !allowed {
		return fail(c, 403, "FORBIDDEN", "Hanya produsen terkait yang dapat meninjau tagihan.")
	}
	result, err := readJSON(a.store.pool.QueryRow(c.Context(), `WITH eligible AS (
  SELECT e.amount,e.kind,x.quantity,x.unit_sale_price,x.unit_settlement_price
  FROM lokama.payable_events e JOIN lokama.sale_allocations x ON x.id=e.allocation_id
  WHERE e.partnership_id=$1::uuid
   AND (e.created_at AT TIME ZONE 'Asia/Jakarta')::date <= $3::text::date
   AND (e.kind='correction' OR (e.created_at AT TIME ZONE 'Asia/Jakarta')::date >= $2::text::date)
   AND NOT EXISTS(SELECT 1 FROM lokama.invoice_items v WHERE v.payable_event_id=e.id)
 ) SELECT jsonb_build_object(
  'sales_gross',COALESCE(sum(quantity*unit_sale_price) FILTER(WHERE kind='sale'),0),
  'retailer_share',COALESCE(sum(quantity*(unit_sale_price-unit_settlement_price)) FILTER(WHERE kind='sale'),0),
  'adjustments',COALESCE(sum(amount) FILTER(WHERE kind='correction'),0),
  'total_amount',COALESCE(sum(amount),0)
 ) FROM eligible`, partnership, startText, endText))
	if err != nil {
		return tradeError(c, err)
	}
	return respond(c, 200, result, "")
}

func (a api) generateInvoice(c fiber.Ctx) error {
	var in struct {
		PartnershipID string `json:"partnership_id"`
		Start         string `json:"period_start"`
		End           string `json:"period_end"`
	}
	if !decodeJSON(c, &in) || !uuidPattern.MatchString(in.PartnershipID) {
		return fail(c, 422, "VALIDATION_FAILED", "Pilih kemitraan dan periode tagihan.")
	}
	start, errStart := time.Parse(time.DateOnly, in.Start)
	end, errEnd := time.Parse(time.DateOnly, in.End)
	if errStart != nil || errEnd != nil || end.Before(start) || end.Sub(start) > 90*24*time.Hour {
		return fail(c, 422, "VALIDATION_FAILED", "Gunakan periode tanggal yang valid dengan rentang maksimal 90 hari.")
	}
	return a.mutate(c, "invoice.generate", in, 201, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		k, err := lockPartnership(ctx, tx, in.PartnershipID, actor.BusinessID)
		if err != nil {
			return nil, err
		}
		if k.Producer != actor.BusinessID {
			return nil, fiber.NewError(403, "Hanya produsen terkait yang dapat menerbitkan tagihan.")
		}
		var id string
		var row json.RawMessage
		var total int64
		var dueDays int32
		err = tx.QueryRow(ctx, `SELECT COALESCE(sum(e.amount),0), COALESCE(max(g.settlement_due_days),0)
   FROM lokama.payable_events e JOIN lokama.sale_allocations x ON x.id=e.allocation_id
   JOIN lokama.agreement_versions g ON g.id=x.agreement_id
   WHERE e.partnership_id=$1::uuid AND (e.created_at AT TIME ZONE 'Asia/Jakarta')::date <= $3::text::date AND (e.kind='correction' OR (e.created_at AT TIME ZONE 'Asia/Jakarta')::date >= $2::text::date)
   AND NOT EXISTS (SELECT 1 FROM lokama.invoice_items v WHERE v.payable_event_id=e.id)`, in.PartnershipID, in.Start, in.End).Scan(&total, &dueDays)
		if err != nil {
			return nil, err
		}
		if total <= 0 {
			return nil, fiber.NewError(422, "Tidak ada kewajiban positif yang belum ditagihkan dalam periode ini.")
		}
		err = tx.QueryRow(ctx, `INSERT INTO lokama.invoices AS i (partnership_id,period_start,period_end,due_date,total_amount)
   VALUES($1::uuid,$2::text::date,$3::text::date,greatest($3::text::date,`+businessDate+`)+$4::integer,$5)
   RETURNING i.id::text,to_jsonb(i)`, in.PartnershipID, in.Start, in.End, dueDays, total).Scan(&id, &row)
		if err != nil {
			return nil, err
		}
		// Aggregate from the actual inserted rows. This keeps a sale posted concurrently
		// from making the invoice header differ from its immutable detail.
		var allocated int64
		err = tx.QueryRow(ctx, `WITH assigned AS (
   INSERT INTO lokama.invoice_items(invoice_id,payable_event_id,amount)
   SELECT $1::uuid,e.id,e.amount FROM lokama.payable_events e
   WHERE e.partnership_id=$2::uuid AND (e.created_at AT TIME ZONE 'Asia/Jakarta')::date <= $4::text::date AND (e.kind='correction' OR (e.created_at AT TIME ZONE 'Asia/Jakarta')::date >= $3::text::date)
   AND NOT EXISTS(SELECT 1 FROM lokama.invoice_items x WHERE x.payable_event_id=e.id) RETURNING amount)
   SELECT COALESCE(sum(amount),0) FROM assigned`, id, in.PartnershipID, in.Start, in.End).Scan(&allocated)
		if err != nil {
			return nil, err
		}
		if allocated != total {
			return nil, fiber.NewError(409, "Penjualan baru tercatat saat membuat tagihan. Ulangi agar nominal terbaru ikut dihitung.")
		}
		return row, nil
	})
}

type invoiceLock struct {
	ID, Producer, Retailer string
	Total                  int64
}

func lockInvoice(ctx context.Context, tx pgx.Tx, id, actor string) (invoiceLock, error) {
	var invoice invoiceLock
	err := tx.QueryRow(ctx, `SELECT i.id::text,k.producer_id::text,k.retailer_id::text,i.total_amount
 FROM lokama.invoices i JOIN lokama.partnerships k ON k.id=i.partnership_id
 WHERE i.id=$1::uuid AND $2::uuid IN (k.producer_id,k.retailer_id) FOR UPDATE OF i`, id, actor).
		Scan(&invoice.ID, &invoice.Producer, &invoice.Retailer, &invoice.Total)
	return invoice, err
}

func paymentTotals(ctx context.Context, tx pgx.Tx, invoiceID string) (int64, int64, error) {
	var confirmed, pending int64
	err := tx.QueryRow(ctx, `SELECT COALESCE(sum(amount) FILTER (WHERE status='confirmed'),0),
 COALESCE(sum(amount) FILTER (WHERE status='reported'),0) FROM lokama.payments WHERE invoice_id=$1::uuid`,
		invoiceID).Scan(&confirmed, &pending)
	return confirmed, pending, err
}

func (a api) reportPayment(c fiber.Ctx) error {
	id := c.Params("id")
	var in struct {
		Amount    int64  `json:"amount"`
		Method    string `json:"method"`
		Reference string `json:"reference"`
	}
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) || in.Amount < 1 || in.Amount > maxSaleTotal || !validMethod(in.Method) || !validLength(in.Reference, 0, 120) {
		return fail(c, 422, "VALIDATION_FAILED", "Isi metode dan nominal setoran yang sudah dikirim.")
	}
	return a.mutate(c, "payment.report."+id, in, 201, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		invoice, err := lockInvoice(ctx, tx, id, actor.BusinessID)
		if err != nil {
			return nil, err
		}
		if invoice.Retailer != actor.BusinessID {
			return nil, fiber.NewError(403, "Hanya toko terkait yang dapat melaporkan setoran.")
		}
		confirmed, pending, err := paymentTotals(ctx, tx, id)
		if err != nil {
			return nil, err
		}
		if in.Amount > invoice.Total-confirmed-pending {
			return nil, fiber.NewError(409, "Nominal melebihi saldo yang masih bisa dilaporkan.")
		}
		return readJSON(tx.QueryRow(ctx, `INSERT INTO lokama.payments AS p (invoice_id,reported_by,amount,method,reference)
   VALUES($1::uuid,$2::uuid,$3,$4,$5) RETURNING to_jsonb(p)-'reported_by'`, id, actor.UserID, in.Amount, in.Method, strings.TrimSpace(in.Reference)))
	})
}

func (a api) decidePayment(c fiber.Ctx) error {
	id, decision := c.Params("id"), c.Params("decision")
	var in struct {
		Reason string `json:"reason"`
	}
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) || (decision != "confirm" && decision != "reject") || !validLength(in.Reason, 0, 300) ||
		(decision == "reject" && strings.TrimSpace(in.Reason) == "") {
		return fail(c, 422, "VALIDATION_FAILED", "Sertakan alasan saat menolak laporan setoran.")
	}
	return a.mutate(c, "payment."+decision+"."+id, in, 200, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		var invoiceID string
		err := tx.QueryRow(ctx, `SELECT p.invoice_id::text FROM lokama.payments p JOIN lokama.invoices i ON i.id=p.invoice_id
   JOIN lokama.partnerships k ON k.id=i.partnership_id WHERE p.id=$1::uuid AND $2::uuid=k.producer_id`, id, actor.BusinessID).Scan(&invoiceID)
		if err != nil {
			return nil, err
		}
		invoice, err := lockInvoice(ctx, tx, invoiceID, actor.BusinessID)
		if err != nil {
			return nil, err
		}
		confirmed, _, err := paymentTotals(ctx, tx, invoiceID)
		if err != nil {
			return nil, err
		}
		state := "confirmed"
		if decision == "reject" {
			state = "rejected"
		}
		return readJSON(tx.QueryRow(ctx, `UPDATE lokama.payments p SET status=$2,decided_at=now(),decided_by=$3::uuid,reason=NULLIF($4,'')
   WHERE p.id=$1::uuid AND status='reported' AND ($2='rejected' OR p.amount<=$5)
   RETURNING to_jsonb(p)-'reported_by'-'decided_by'`, id, state, actor.UserID, strings.TrimSpace(in.Reason), invoice.Total-confirmed))
	})
}
