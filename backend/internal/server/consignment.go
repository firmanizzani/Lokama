package server

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

func (a api) partnerships(c fiber.Ctx) error {
	return a.actorRead(c, `SELECT COALESCE(jsonb_agg(to_jsonb(t)),'[]'::jsonb) FROM (
 SELECT k.*,p.name AS product_name,p.unit,p.category AS product_category,
 b.name AS producer_name, r.name AS retailer_name,$1::uuid AS viewer_id,
 peer.name AS partner_name,peer.slug AS partner_slug,peer.category AS partner_category,
 CASE WHEN peer.visibility='public' THEN peer.image_id END AS partner_image_id,
 (SELECT COALESCE(sum(s.available_quantity),0) FROM lokama.shipments s WHERE s.partnership_id=k.id) AS consigned_quantity,
 (SELECT COALESCE(sum(GREATEST(0,inv.total_amount-(SELECT COALESCE(sum(pay.amount),0) FROM lokama.payments pay WHERE pay.invoice_id=inv.id AND pay.status='confirmed'))),0)
  FROM lokama.invoices inv WHERE inv.partnership_id=k.id AND inv.due_date<`+businessDate+`) AS overdue_amount,
 GREATEST(0,(SELECT COALESCE(sum(e.amount),0) FROM lokama.payable_events e WHERE e.partnership_id=k.id)
  -(SELECT COALESCE(sum(pay.amount),0) FROM lokama.payments pay JOIN lokama.invoices inv ON inv.id=pay.invoice_id
    WHERE inv.partnership_id=k.id AND pay.status='confirmed')) AS outstanding_amount,
 (SELECT COALESCE(jsonb_agg(to_jsonb(g)||jsonb_build_object('acceptances',
  (SELECT COALESCE(jsonb_agg(x.business_id),'[]'::jsonb) FROM lokama.agreement_acceptances x WHERE x.agreement_id=g.id))
  ORDER BY g.revision DESC),'[]'::jsonb) FROM lokama.agreement_versions g WHERE g.partnership_id=k.id AND g.state<>'superseded') AS agreements
 FROM lokama.partnerships k JOIN lokama.products p ON p.id=k.product_id
 JOIN lokama.businesses b ON b.id=k.producer_id JOIN lokama.businesses r ON r.id=k.retailer_id
 JOIN lokama.businesses peer ON peer.id=CASE WHEN k.producer_id=$1::uuid THEN k.retailer_id ELSE k.producer_id END
 WHERE $1::uuid IN (k.producer_id,k.retailer_id) ORDER BY k.created_at DESC LIMIT 100) t`)
}

type agreementInput struct {
	versionInput
	SalePrice       int64  `json:"unit_sale_price"`
	SettlementPrice int64  `json:"unit_settlement_price"`
	Minimum         int32  `json:"min_quantity"`
	DueDays         int32  `json:"settlement_due_days"`
	Delivery        string `json:"delivery_terms"`
	Returns         string `json:"return_terms"`
	Loss            string `json:"loss_terms"`
	Ending          string `json:"ending_terms"`
}

func (a api) proposeAgreement(c fiber.Ctx) error {
	id := c.Params("id")
	var in agreementInput
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) || in.Version < 1 || in.Minimum < 1 || in.Minimum > 1000000 ||
		in.DueDays < 1 || in.DueDays > 90 || in.SalePrice < 1 || in.SalePrice > 1000000000 || in.SettlementPrice < 1 || in.SettlementPrice > in.SalePrice ||
		!validLength(in.Delivery, 2, 800) || !validLength(in.Returns, 2, 800) || !validLength(in.Loss, 2, 800) || !validLength(in.Ending, 2, 800) {
		return fail(c, 422, "VALIDATION_FAILED", "Lengkapi harga, jumlah minimum, jadwal setoran dan ketentuan.")
	}
	return a.mutate(c, "agreement.propose."+id, in, 201, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		k, err := lockPartnership(ctx, tx, id, actor.BusinessID)
		if err != nil {
			return nil, err
		}
		if k.Version != in.Version || k.Status == "ended" {
			return nil, fiber.NewError(409, "Kemitraan sudah berubah. Muat ulang sebelum mengusulkan versi baru.")
		}
		_, err = tx.Exec(ctx, `UPDATE lokama.agreement_versions SET state='superseded' WHERE partnership_id=$1::uuid AND state='proposed'`, id)
		if err != nil {
			return nil, err
		}
		_, err = tx.Exec(ctx, `UPDATE lokama.partnerships SET version=version+1 WHERE id=$1::uuid`, id)
		if err != nil {
			return nil, err
		}
		return readJSON(tx.QueryRow(ctx, `INSERT INTO lokama.agreement_versions AS g (partnership_id,revision,author_id,unit_sale_price,unit_settlement_price,
   min_quantity,settlement_due_days,delivery_terms,return_terms,loss_terms,ending_terms) VALUES($1::uuid,$2,$3::uuid,$4,$5,$6,$7,$8,$9,$10,$11)
   RETURNING to_jsonb(g)`, id, k.Version, actor.BusinessID, in.SalePrice, in.SettlementPrice, in.Minimum, in.DueDays, in.Delivery, in.Returns, in.Loss, in.Ending))
	})
}

type partnershipLock struct {
	Producer string
	Retailer string
	Product  string
	Status   string
	Version  int64
}

func lockPartnership(ctx context.Context, tx pgx.Tx, id, actor string) (partnershipLock, error) {
	var k partnershipLock
	err := tx.QueryRow(ctx, `SELECT producer_id::text,retailer_id::text,product_id::text,status,version
 FROM lokama.partnerships WHERE id=$1::uuid AND $2::uuid IN (producer_id,retailer_id) FOR UPDATE`, id, actor).
		Scan(&k.Producer, &k.Retailer, &k.Product, &k.Status, &k.Version)
	return k, err
}

func (a api) acceptAgreement(c fiber.Ctx) error {
	id := c.Params("id")
	var in versionInput
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) || in.Version < 1 {
		return fail(c, 422, "VALIDATION_FAILED", "Versi kesepakatan tidak valid.")
	}
	return a.mutate(c, "agreement.accept."+id, in, 200, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		var kID string
		err := tx.QueryRow(ctx, `SELECT g.partnership_id::text FROM lokama.agreement_versions g JOIN lokama.partnerships k ON k.id=g.partnership_id
   WHERE g.id=$1::uuid AND $2::uuid IN (k.producer_id,k.retailer_id)`, id, actor.BusinessID).Scan(&kID)
		if err != nil {
			return nil, err
		}
		k, err := lockPartnership(ctx, tx, kID, actor.BusinessID)
		if err != nil {
			return nil, err
		}
		var state string
		err = tx.QueryRow(ctx, `SELECT state FROM lokama.agreement_versions WHERE id=$1::uuid AND revision=$2`, id, in.Version).Scan(&state)
		if err != nil {
			return nil, err
		}
		if state != "proposed" || k.Status == "ended" {
			return nil, fiber.NewError(409, "Versi ini sudah tidak dapat disetujui.")
		}
		_, err = tx.Exec(ctx, `INSERT INTO lokama.agreement_acceptances(agreement_id,business_id,actor_user_id)
   VALUES($1::uuid,$2::uuid,$3::uuid) ON CONFLICT DO NOTHING`, id, actor.BusinessID, actor.UserID)
		if err != nil {
			return nil, err
		}
		var accepted int
		err = tx.QueryRow(ctx, `SELECT count(*) FROM lokama.agreement_acceptances WHERE agreement_id=$1::uuid AND business_id IN ($2::uuid,$3::uuid)`, id, k.Producer, k.Retailer).Scan(&accepted)
		if err != nil {
			return nil, err
		}
		if accepted == 2 {
			_, err = tx.Exec(ctx, `UPDATE lokama.agreement_versions SET state='superseded' WHERE partnership_id=$1::uuid AND state='active'`, kID)
			if err != nil {
				return nil, err
			}
			_, err = tx.Exec(ctx, `UPDATE lokama.agreement_versions SET state='active' WHERE id=$1::uuid`, id)
			if err != nil {
				return nil, err
			}
			_, err = tx.Exec(ctx, `UPDATE lokama.partnerships SET status='active',version=version+1 WHERE id=$1::uuid`, kID)
			if err != nil {
				return nil, err
			}
			state = "active"
		}
		return json.Marshal(fiber.Map{"id": id, "state": state, "acceptance_count": accepted})
	})
}

func (a api) endPartnership(c fiber.Ctx) error {
	id := c.Params("id")
	var in versionInput
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) || in.Version < 1 {
		return fail(c, 422, "VALIDATION_FAILED", "Versi kemitraan tidak valid.")
	}
	return a.mutate(c, "partnership.end."+id, in, 200, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		k, err := lockPartnership(ctx, tx, id, actor.BusinessID)
		if err != nil {
			return nil, err
		}
		if k.Version != in.Version || k.Status == "ended" {
			return nil, fiber.NewError(409, "Kemitraan sudah berubah atau telah diakhiri.")
		}
		var availableStock, transitStock int64
		if err = tx.QueryRow(ctx, `SELECT COALESCE(sum(available_quantity),0),COALESCE(sum(transit_quantity),0)
   FROM lokama.shipments WHERE partnership_id=$1::uuid`, id).Scan(&availableStock, &transitStock); err != nil {
			return nil, err
		}
		if availableStock > 0 || transitStock > 0 {
			return nil, fiber.NewError(409, "Kemitraan belum dapat diakhiri selama masih ada stok titipan di toko atau barang dalam pengiriman.")
		}
		var outstanding int64
		if err = tx.QueryRow(ctx, `SELECT GREATEST(0,
   (SELECT COALESCE(sum(e.amount),0) FROM lokama.payable_events e WHERE e.partnership_id=$1::uuid)-
   (SELECT COALESCE(sum(pay.amount),0) FROM lokama.payments pay JOIN lokama.invoices inv ON inv.id=pay.invoice_id
    WHERE inv.partnership_id=$1::uuid AND pay.status='confirmed'))`, id).Scan(&outstanding); err != nil {
			return nil, err
		}
		if outstanding > 0 {
			return nil, fiber.NewError(409, "Kemitraan belum dapat diakhiri karena masih ada setoran yang belum diselesaikan atau dikonfirmasi.")
		}
		return readJSON(tx.QueryRow(ctx, `UPDATE lokama.partnerships k SET status='ended',version=version+1
   WHERE id=$1::uuid AND version=$2 AND $3::uuid IN (producer_id,retailer_id) AND status<>'ended' RETURNING to_jsonb(k)`, id, in.Version, actor.BusinessID))
	})
}

const stockMovementSQL = `INSERT INTO lokama.stock_movements(batch_id,shipment_id,owner_id,holder_id,actor_user_id,source_id,source_kind,bucket,quantity_delta)
 VALUES($1::uuid,NULLIF($2,'')::uuid,$3::uuid,$4::uuid,$5::uuid,$6::uuid,$7,$8,$9)`

func movement(ctx context.Context, tx pgx.Tx, batch, shipment, owner, holder, actor, source, kind, bucket string, delta int32) error {
	_, err := tx.Exec(ctx, stockMovementSQL, batch, shipment, owner, holder, actor, source, kind, bucket, delta)
	return err
}

type batchInput struct {
	ProductID string `json:"product_id"`
	Lot       string `json:"lot_code"`
	Expires   string `json:"expires_on"`
	Quantity  int32  `json:"quantity"`
}

func (a api) openingStock(c fiber.Ctx) error {
	var in batchInput
	if !decodeJSON(c, &in) || !uuidPattern.MatchString(in.ProductID) || !validLength(strings.TrimSpace(in.Lot), 1, 40) || in.Quantity < 1 || in.Quantity > 1000000 {
		return fail(c, 422, "VALIDATION_FAILED", "Isi produk, kode batch, dan jumlah stok awal.")
	}
	if in.Expires != "" {
		if _, err := time.Parse(time.DateOnly, in.Expires); err != nil {
			return fail(c, 422, "VALIDATION_FAILED", "Tanggal kedaluwarsa tidak valid.")
		}
	}
	in.Lot = strings.ToUpper(strings.TrimSpace(in.Lot))
	return a.mutate(c, "stock.open", in, 201, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		row, _, err := postOpeningBatch(ctx, tx, actor, in)
		return row, err
	})
}

func postOpeningBatch(ctx context.Context, tx pgx.Tx, actor tradeActor, in batchInput) (json.RawMessage, string, error) {
	var id string
	var row json.RawMessage
	err := tx.QueryRow(ctx, `INSERT INTO lokama.stock_batches AS b (owner_id,product_id,lot_code,expires_on,opening_quantity,available_quantity)
 SELECT $1::uuid,id,$3,NULLIF($4,'')::date,$5,$5 FROM lokama.products WHERE id=$2::uuid AND business_id=$1::uuid AND NOT archived
 RETURNING b.id::text,to_jsonb(b)`, actor.BusinessID, in.ProductID, in.Lot, in.Expires, in.Quantity).Scan(&id, &row)
	if err != nil {
		return nil, "", err
	}
	return row, id, movement(ctx, tx, id, "", actor.BusinessID, actor.BusinessID, actor.UserID, id, "opening", "own", in.Quantity)
}

func (a api) deleteStockBatch(c fiber.Ctx) error {
	id := c.Params("id")
	if !uuidPattern.MatchString(id) {
		return fail(c, 422, "VALIDATION_FAILED", "ID batch tidak valid.")
	}
	actor, err := a.businessActor(c)
	if err != nil {
		return tradeError(c, err)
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
	err = tx.QueryRow(c.Context(), `SELECT id::text FROM lokama.stock_batches WHERE id=$1::uuid AND owner_id=$2::uuid FOR UPDATE`, id, actor.BusinessID).Scan(&existingID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return fail(c, 404, "NOT_FOUND", "Batch stok tidak ditemukan.")
		}
		return err
	}

	var hasHistory bool
	err = tx.QueryRow(c.Context(), `SELECT EXISTS(SELECT 1 FROM lokama.shipments WHERE batch_id=$1::uuid)
 OR EXISTS(SELECT 1 FROM lokama.sale_allocations WHERE batch_id=$1::uuid)
 OR EXISTS(SELECT 1 FROM lokama.stock_movements WHERE batch_id=$1::uuid AND source_kind<>'opening')`, id).Scan(&hasHistory)
	if err != nil {
		return err
	}
	if hasHistory {
		return fail(c, 409, "STATE_CONFLICT", "Batch ini sudah memiliki riwayat penjualan, titipan, atau koreksi sehingga tidak dapat dihapus.")
	}

	if _, err = tx.Exec(c.Context(), `UPDATE lokama.ai_drafts SET confirmed_batch_id=NULL WHERE confirmed_batch_id=$1::uuid`, id); err != nil {
		return err
	}
	if _, err = tx.Exec(c.Context(), `DELETE FROM lokama.stock_movements WHERE batch_id=$1::uuid AND owner_id=$2::uuid`, id, actor.BusinessID); err != nil {
		return err
	}
	if _, err = tx.Exec(c.Context(), `DELETE FROM lokama.stock_batches WHERE id=$1::uuid AND owner_id=$2::uuid`, id, actor.BusinessID); err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23503" {
			return fail(c, 409, "STATE_CONFLICT", "Batch ini masih terhubung dengan data lain sehingga tidak dapat dihapus.")
		}
		return err
	}
	if err = tx.Commit(c.Context()); err != nil {
		return err
	}
	return respond(c, 200, fiber.Map{"id": id, "deleted": true}, "")
}

func (a api) inventory(c fiber.Ctx) error {
	return a.actorRead(c, `SELECT jsonb_build_object(
 'own',(SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
  SELECT b.*,p.name AS product_name,p.unit,p.image_id,p.category FROM lokama.stock_batches b JOIN lokama.products p ON p.id=b.product_id
  WHERE b.owner_id=$1::uuid ORDER BY b.created_at DESC LIMIT 200) x),
 'incoming',(SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
  SELECT s.*,p.name AS product_name,p.unit,p.image_id,p.category,b.lot_code,b.expires_on,partner.name AS partner_name,s.quantity-s.received_quantity AS transit_quantity
  FROM lokama.shipments s JOIN lokama.products p ON p.id=s.product_id JOIN lokama.stock_batches b ON b.id=s.batch_id
  JOIN lokama.businesses partner ON partner.id=s.producer_id
  WHERE s.retailer_id=$1::uuid ORDER BY s.dispatched_at DESC LIMIT 200) x),
 'outgoing',(SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
  SELECT s.*,p.name AS product_name,p.unit,p.image_id,p.category,b.lot_code,b.expires_on,partner.name AS partner_name,s.quantity-s.received_quantity AS transit_quantity
  FROM lokama.shipments s JOIN lokama.products p ON p.id=s.product_id JOIN lokama.stock_batches b ON b.id=s.batch_id
  JOIN lokama.businesses partner ON partner.id=s.retailer_id
  WHERE s.producer_id=$1::uuid ORDER BY s.dispatched_at DESC LIMIT 200) x))`)
}

func (a api) stockLedger(c fiber.Ctx) error {
	return a.actorRead(c, `SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
  SELECT m.id,m.batch_id,m.shipment_id,m.owner_id,m.holder_id,m.source_id,m.source_kind,m.bucket,m.quantity_delta,m.occurred_at,p.name AS product_name,p.unit,b.lot_code
  FROM lokama.stock_movements m JOIN lokama.stock_batches b ON b.id=m.batch_id JOIN lokama.products p ON p.id=b.product_id
  WHERE m.owner_id=$1::uuid OR m.holder_id=$1::uuid ORDER BY m.occurred_at DESC,m.id LIMIT 200) x`)
}

func (a api) shipments(c fiber.Ctx) error {
	return a.actorRead(c, `SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
  SELECT s.*,p.name AS product_name,p.unit,b.lot_code,b.expires_on,s.quantity-s.received_quantity AS transit_quantity,$1::uuid AS viewer_id
  FROM lokama.shipments s JOIN lokama.products p ON p.id=s.product_id JOIN lokama.stock_batches b ON b.id=s.batch_id
  WHERE $1::uuid IN (s.producer_id,s.retailer_id) ORDER BY s.dispatched_at DESC LIMIT 200) x`)
}

func (a api) dispatchShipment(c fiber.Ctx) error {
	var in struct {
		PartnershipID string `json:"partnership_id"`
		BatchID       string `json:"batch_id"`
		Quantity      int32  `json:"quantity"`
	}
	if !decodeJSON(c, &in) || !uuidPattern.MatchString(in.PartnershipID) || !uuidPattern.MatchString(in.BatchID) || in.Quantity < 1 || in.Quantity > 1000000 {
		return fail(c, 422, "VALIDATION_FAILED", "Pilih kemitraan, batch, dan jumlah yang akan dikirim.")
	}
	return a.mutate(c, "shipment.dispatch", in, 201, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		k, err := lockPartnership(ctx, tx, in.PartnershipID, actor.BusinessID)
		if err != nil {
			return nil, err
		}
		if k.Producer != actor.BusinessID || k.Status != "active" {
			return nil, fiber.NewError(403, "Hanya produsen pada kemitraan aktif yang dapat mengirim barang.")
		}
		var agreementID string
		var minimum int32
		err = tx.QueryRow(ctx, `SELECT id::text,min_quantity FROM lokama.agreement_versions WHERE partnership_id=$1::uuid AND state='active'`, in.PartnershipID).Scan(&agreementID, &minimum)
		if err != nil {
			return nil, err
		}
		if in.Quantity < minimum {
			return nil, fiber.NewError(422, "Jumlah kirim belum mencapai minimum dalam kesepakatan.")
		}
		stock, err := tx.Exec(ctx, `UPDATE lokama.stock_batches b SET available_quantity=b.available_quantity-$4,version=b.version+1
   FROM lokama.products p WHERE p.id=b.product_id AND NOT p.archived AND p.id=$3::uuid AND b.id=$1::uuid AND b.owner_id=$2::uuid
   AND b.available_quantity>=$4 AND (b.expires_on IS NULL OR b.expires_on >= (now() AT TIME ZONE 'Asia/Jakarta')::date)`,
			in.BatchID, k.Producer, k.Product, in.Quantity)
		if err != nil {
			return nil, err
		}
		if stock.RowsAffected() != 1 {
			return nil, fiber.NewError(409, "Stok batch tidak cukup atau tidak dapat dikirim.")
		}
		var id string
		var row json.RawMessage
		err = tx.QueryRow(ctx, `INSERT INTO lokama.shipments AS s (partnership_id,agreement_id,producer_id,retailer_id,product_id,batch_id,quantity)
   VALUES($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::uuid,$6::uuid,$7) RETURNING s.id::text,to_jsonb(s)`,
			in.PartnershipID, agreementID, k.Producer, k.Retailer, k.Product, in.BatchID, in.Quantity).Scan(&id, &row)
		if err != nil {
			return nil, err
		}
		err = movement(ctx, tx, in.BatchID, id, k.Producer, k.Producer, actor.UserID, id, "dispatch", "own", -in.Quantity)
		if err != nil {
			return nil, err
		}
		return row, movement(ctx, tx, in.BatchID, id, k.Producer, k.Retailer, actor.UserID, id, "dispatch", "transit", in.Quantity)
	})
}

func (a api) receiveShipment(c fiber.Ctx) error {
	id := c.Params("id")
	var in struct {
		versionInput
		Quantity int32 `json:"quantity"`
	}
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) || in.Version < 1 || in.Quantity < 1 || in.Quantity > 1000000 {
		return fail(c, 422, "VALIDATION_FAILED", "Masukkan kuantitas fisik yang diterima.")
	}
	return a.mutate(c, "shipment.receive."+id, in, 200, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		var row json.RawMessage
		var batch, producer string
		err := tx.QueryRow(ctx, `UPDATE lokama.shipments s SET received_quantity=s.received_quantity+$4,
   available_quantity=s.available_quantity+$4,version=s.version+1,
   status=CASE WHEN s.received_quantity+$4=s.quantity THEN 'received' ELSE 'partially_received' END
   WHERE id=$1::uuid AND retailer_id=$2::uuid AND version=$3 AND quantity-received_quantity >= $4
   RETURNING to_jsonb(s),batch_id::text,producer_id::text`, id, actor.BusinessID, in.Version, in.Quantity).Scan(&row, &batch, &producer)
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, fiber.NewError(409, "Jumlah, penerima, atau versi pengiriman sudah berubah.")
		}
		if err != nil {
			return nil, err
		}
		var receipt string
		err = tx.QueryRow(ctx, `INSERT INTO lokama.shipment_receipts(shipment_id,actor_user_id,quantity) VALUES($1::uuid,$2::uuid,$3) RETURNING id::text`,
			id, actor.UserID, in.Quantity).Scan(&receipt)
		if err != nil {
			return nil, err
		}
		err = movement(ctx, tx, batch, id, producer, actor.BusinessID, actor.UserID, receipt, "receipt", "transit", -in.Quantity)
		if err != nil {
			return nil, err
		}
		return row, movement(ctx, tx, batch, id, producer, actor.BusinessID, actor.UserID, receipt, "receipt", "consignment", in.Quantity)
	})
}
