package server

import (
	"context"
	"encoding/json"
	"errors"
	"strings"

	"github.com/gofiber/fiber/v3"
	"github.com/jackc/pgx/v5"
)

func (a api) registerExceptions(v1 fiber.Router) {
	v1.Get("/sale-corrections", a.authorize, a.corrections)
	v1.Post("/sales/:id/corrections", a.authorize, a.createCorrection)
	v1.Post("/sale-corrections/:id/:action", a.authorize, a.transitionCorrection)
	v1.Get("/returns", a.authorize, a.returns)
	v1.Post("/returns", a.authorize, a.requestReturn)
	v1.Post("/returns/:id/:action", a.authorize, a.transitionReturn)
	v1.Get("/reconciliations", a.authorize, a.reconciliations)
	v1.Post("/reconciliations", a.authorize, a.createReconciliation)
	v1.Post("/reconciliations/:id/:action", a.authorize, a.transitionReconciliation)
}

func (a api) corrections(c fiber.Ctx) error {
	return a.actorRead(c, `SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
 SELECT v.id,v.allocation_id,v.quantity,v.condition,v.reason,v.status,v.version,v.created_at,v.posted_at,
  l.product_name,l.unit,l.unit_sale_price,l.unit_settlement_price,l.shipment_id,
  (s.retailer_id=$1::uuid) AS is_retailer
 FROM lokama.sale_corrections v JOIN lokama.sale_allocations l ON l.id=v.allocation_id JOIN lokama.sales s ON s.id=l.sale_id
 WHERE s.retailer_id=$1::uuid OR (l.product_owner_id=$1::uuid AND l.shipment_id IS NOT NULL)
 ORDER BY v.created_at DESC LIMIT 100) x`)
}

func (a api) createCorrection(c fiber.Ctx) error {
	saleID := c.Params("id")
	var in struct {
		AllocationID string `json:"allocation_id"`
		Quantity     int32  `json:"quantity"`
		Condition    string `json:"condition"`
		Reason       string `json:"reason"`
	}
	if !decodeJSON(c, &in) || !uuidPattern.MatchString(saleID) || !uuidPattern.MatchString(in.AllocationID) || in.Quantity < 1 ||
		(in.Condition != "sellable" && in.Condition != "damaged") || !validLength(strings.TrimSpace(in.Reason), 3, 500) {
		return fail(c, 422, "VALIDATION_FAILED", "Isi jumlah, kondisi barang, dan alasan koreksi.")
	}
	return a.mutate(c, "correction.create."+saleID, in, 201, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		var original int32
		var consignment bool
		// Lock the source allocation before reserving a portion for correction.
		err := tx.QueryRow(ctx, `SELECT l.quantity,l.shipment_id IS NOT NULL FROM lokama.sale_allocations l JOIN lokama.sales s ON s.id=l.sale_id
   WHERE l.id=$1::uuid AND s.id=$2::uuid AND s.retailer_id=$3::uuid `, in.AllocationID, saleID, actor.BusinessID).Scan(&original, &consignment)
		if err != nil {
			return nil, err
		}
		if _, err = tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtextextended($1,0))`, in.AllocationID); err != nil {
			return nil, err
		}
		var reserved int64
		err = tx.QueryRow(ctx, `SELECT COALESCE(sum(quantity),0) FROM lokama.sale_corrections WHERE allocation_id=$1::uuid AND status<>'rejected'`,
			in.AllocationID).Scan(&reserved)
		if err != nil {
			return nil, err
		}
		if int64(in.Quantity)+reserved > int64(original) {
			return nil, fiber.NewError(409, "Jumlah koreksi melebihi sisa penjualan yang dapat dikoreksi.")
		}
		state := "approved"
		if consignment {
			state = "pending"
		}
		return readJSON(tx.QueryRow(ctx, `INSERT INTO lokama.sale_corrections AS v(allocation_id,actor_user_id,quantity,condition,reason,status)
   VALUES($1::uuid,$2::uuid,$3,$4,$5,$6) RETURNING to_jsonb(v)-'actor_user_id'`, in.AllocationID, actor.UserID, in.Quantity, in.Condition,
			strings.TrimSpace(in.Reason), state))
	})
}

type correctionLock struct {
	Allocation, Owner, Retailer, Batch, Shipment, Partnership, Condition, Status string
	Quantity                                                                     int32
	Settlement                                                                   int64
}

func (a api) transitionCorrection(c fiber.Ctx) error {
	id, action := c.Params("id"), c.Params("action")
	var in versionInput
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) || in.Version < 1 ||
		(action != "approve" && action != "reject" && action != "post") {
		return fail(c, 422, "VALIDATION_FAILED", "Aksi atau versi koreksi tidak valid.")
	}
	return a.mutate(c, "correction."+action+"."+id, in, 200, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		var v correctionLock
		err := tx.QueryRow(ctx, `SELECT l.id::text,l.product_owner_id::text,s.retailer_id::text,l.batch_id::text,COALESCE(l.shipment_id::text,''),
   COALESCE(l.partnership_id::text,''),v.condition,v.status,v.quantity,l.unit_settlement_price
   FROM lokama.sale_corrections v JOIN lokama.sale_allocations l ON l.id=v.allocation_id JOIN lokama.sales s ON s.id=l.sale_id
   WHERE v.id=$1::uuid AND v.version=$2 AND $3::uuid IN (s.retailer_id,l.product_owner_id) FOR UPDATE OF v`,
			id, in.Version, actor.BusinessID).Scan(&v.Allocation, &v.Owner, &v.Retailer, &v.Batch, &v.Shipment, &v.Partnership, &v.Condition, &v.Status, &v.Quantity, &v.Settlement)
		if err != nil {
			return nil, err
		}
		if action != "post" {
			if v.Shipment == "" || v.Owner != actor.BusinessID || v.Status != "pending" {
				return nil, fiber.NewError(403, "Keputusan koreksi hanya tersedia bagi produsen terkait.")
			}
			next := "approved"
			if action == "reject" {
				next = "rejected"
			}
			return readJSON(tx.QueryRow(ctx, `UPDATE lokama.sale_corrections v SET status=$2,version=version+1,decided_by=$3::uuid,decided_at=now()
    WHERE id=$1::uuid RETURNING to_jsonb(v)-'actor_user_id'-'decided_by'`, id, next, actor.UserID))
		}
		if v.Retailer != actor.BusinessID || v.Status != "approved" {
			return nil, fiber.NewError(403, "Toko hanya dapat memposting koreksi yang sudah disetujui.")
		}
		if err = postCorrection(ctx, tx, actor, id, v); err != nil {
			return nil, err
		}
		return readJSON(tx.QueryRow(ctx, `UPDATE lokama.sale_corrections v SET status='posted',version=version+1,posted_at=now()
   WHERE id=$1::uuid RETURNING to_jsonb(v)-'actor_user_id'-'decided_by'`, id))
	})
}

func postCorrection(ctx context.Context, tx pgx.Tx, actor tradeActor, id string, v correctionLock) error {
	bucket := "damaged"
	if v.Condition == "sellable" {
		bucket = "own"
		query := `UPDATE lokama.stock_batches SET available_quantity=available_quantity+$2,version=version+1
   WHERE id=$1::uuid AND (expires_on IS NULL OR expires_on >= ` + businessDate + `)`
		stockID := v.Batch
		if v.Shipment != "" {
			bucket = "consignment"
			stockID = v.Shipment
			query = `UPDATE lokama.shipments s SET available_quantity=s.available_quantity+$2,version=s.version+1
    FROM lokama.stock_batches b WHERE s.id=$1::uuid AND s.batch_id=b.id
    AND (b.expires_on IS NULL OR b.expires_on >= ` + businessDate + `)`
		}
		result, err := tx.Exec(ctx, query, stockID, v.Quantity)
		if err != nil {
			return err
		}
		if result.RowsAffected() != 1 {
			return fiber.NewError(409, "Barang kedaluwarsa tidak dapat dikembalikan ke stok jual.")
		}
	}
	if err := movement(ctx, tx, v.Batch, v.Shipment, v.Owner, v.Retailer, actor.UserID, id, "correction", bucket, v.Quantity); err != nil {
		return err
	}
	if v.Shipment == "" {
		return nil
	}
	_, err := tx.Exec(ctx, `INSERT INTO lokama.payable_events (partnership_id,allocation_id,kind,amount,correction_id)
  VALUES($1::uuid,$2::uuid,'correction',$3,$4::uuid)`, v.Partnership, v.Allocation, -int64(v.Quantity)*v.Settlement, id)
	return err
}

func (a api) returns(c fiber.Ctx) error {
	return a.actorRead(c, `SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
 SELECT r.id,r.shipment_id,r.quantity,r.kind,r.reason,r.status,r.version,r.created_at,p.name AS product_name,b.lot_code,
  ($1::uuid=s.retailer_id) AS is_retailer
 FROM lokama.return_requests r JOIN lokama.shipments s ON s.id=r.shipment_id JOIN lokama.products p ON p.id=s.product_id
 JOIN lokama.stock_batches b ON b.id=s.batch_id WHERE $1::uuid IN (s.producer_id,s.retailer_id)
 ORDER BY r.created_at DESC LIMIT 100) x`)
}

func (a api) requestReturn(c fiber.Ctx) error {
	var in struct {
		ShipmentID string `json:"shipment_id"`
		Kind       string `json:"kind"`
		Quantity   int32  `json:"quantity"`
		Reason     string `json:"reason"`
	}
	if !decodeJSON(c, &in) || !uuidPattern.MatchString(in.ShipmentID) || in.Quantity < 1 ||
		(in.Kind != "unsold" && in.Kind != "damaged" && in.Kind != "expired") || !validLength(strings.TrimSpace(in.Reason), 3, 500) {
		return fail(c, 422, "VALIDATION_FAILED", "Pilih batch, kondisi, jumlah, dan alasan retur.")
	}
	return a.mutate(c, "return.request", in, 201, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		var batch, producer string
		err := tx.QueryRow(ctx, `UPDATE lokama.shipments SET available_quantity=available_quantity-$3,version=version+1
   WHERE id=$1::uuid AND retailer_id=$2::uuid AND available_quantity >= $3 RETURNING batch_id::text,producer_id::text`,
			in.ShipmentID, actor.BusinessID, in.Quantity).Scan(&batch, &producer)
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, fiber.NewError(409, "Jumlah retur melebihi stok yang dapat ditahan.")
		}
		if err != nil {
			return nil, err
		}
		var id string
		var row json.RawMessage
		err = tx.QueryRow(ctx, `INSERT INTO lokama.return_requests AS r (shipment_id,actor_user_id,quantity,kind,reason)
   VALUES($1::uuid,$2::uuid,$3,$4,$5) RETURNING id::text,to_jsonb(r)-'actor_user_id'`, in.ShipmentID, actor.UserID, in.Quantity, in.Kind, strings.TrimSpace(in.Reason)).Scan(&id, &row)
		if err != nil {
			return nil, err
		}
		err = movement(ctx, tx, batch, in.ShipmentID, producer, actor.BusinessID, actor.UserID, id, "return", "consignment", -in.Quantity)
		if err != nil {
			return nil, err
		}
		return row, movement(ctx, tx, batch, in.ShipmentID, producer, actor.BusinessID, actor.UserID, id, "return", "hold", in.Quantity)
	})
}

type returnLock struct {
	Shipment, Batch, Producer, Retailer, Kind, Status string
	Quantity                                          int32
	Sellable                                          bool
}

func (a api) transitionReturn(c fiber.Ctx) error {
	id, action := c.Params("id"), c.Params("action")
	var in versionInput
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) || in.Version < 1 {
		return fail(c, 422, "VALIDATION_FAILED", "Versi retur tidak valid.")
	}
	if action != "approve" && action != "reject" && action != "dispatch" && action != "receive" {
		return fail(c, 404, "NOT_FOUND", "Aksi retur tidak tersedia.")
	}
	return a.mutate(c, "return."+action+"."+id, in, 200, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		var r returnLock
		err := tx.QueryRow(ctx, `SELECT s.id::text,s.batch_id::text,s.producer_id::text,s.retailer_id::text,r.kind,r.status,r.quantity,
   (b.expires_on IS NULL OR b.expires_on >= `+businessDate+`)
   FROM lokama.return_requests r JOIN lokama.shipments s ON s.id=r.shipment_id JOIN lokama.stock_batches b ON b.id=s.batch_id
   WHERE r.id=$1::uuid AND r.version=$2 AND $3::uuid IN (s.producer_id,s.retailer_id) FOR UPDATE OF r`,
			id, in.Version, actor.BusinessID).Scan(&r.Shipment, &r.Batch, &r.Producer, &r.Retailer, &r.Kind, &r.Status, &r.Quantity, &r.Sellable)
		if err != nil {
			return nil, err
		}
		next, err := applyReturn(ctx, tx, actor, id, action, r)
		if err != nil {
			return nil, err
		}
		return readJSON(tx.QueryRow(ctx, `UPDATE lokama.return_requests r SET status=$2,version=version+1,
   decision_at=CASE WHEN $2 IN ('approved','rejected') THEN now() ELSE decision_at END,
   dispatched_at=CASE WHEN $2='dispatched' THEN now() ELSE dispatched_at END,
   received_at=CASE WHEN $2='received' THEN now() ELSE received_at END
   WHERE id=$1::uuid RETURNING to_jsonb(r)-'actor_user_id'`, id, next))
	})
}

func applyReturn(ctx context.Context, tx pgx.Tx, actor tradeActor, id, action string, r returnLock) (string, error) {
	const unavailable = "Status retur sudah berubah atau akun ini tidak berhak melanjutkan."
	add := func(holder, bucket string, delta int32) error {
		return movement(ctx, tx, r.Batch, r.Shipment, r.Producer, holder, actor.UserID, id, "return", bucket, delta)
	}
	switch action {
	case "approve", "reject":
		if actor.BusinessID != r.Producer || r.Status != "requested" {
			return "", fiber.NewError(409, unavailable)
		}
		if action == "approve" {
			return "approved", nil
		}
		if err := add(r.Retailer, "hold", -r.Quantity); err != nil {
			return "", err
		}
		if r.Kind == "unsold" && r.Sellable {
			_, err := tx.Exec(ctx, `UPDATE lokama.shipments SET available_quantity=available_quantity+$2,version=version+1 WHERE id=$1::uuid`, r.Shipment, r.Quantity)
			if err != nil {
				return "", err
			}
			// The release reverses the original stock movement.
			return "rejected", add(r.Retailer, "consignment", r.Quantity)
		}
		return "rejected", add(r.Retailer, "damaged", r.Quantity)
	case "dispatch":
		if actor.BusinessID != r.Retailer || r.Status != "approved" {
			return "", fiber.NewError(409, unavailable)
		}
		if err := add(r.Retailer, "hold", -r.Quantity); err != nil {
			return "", err
		}
		return "dispatched", add(r.Producer, "transit", r.Quantity)
	case "receive":
		if actor.BusinessID != r.Producer || r.Status != "dispatched" {
			return "", fiber.NewError(409, unavailable)
		}
		if err := add(r.Producer, "transit", -r.Quantity); err != nil {
			return "", err
		}
		if r.Kind == "unsold" && r.Sellable {
			_, err := tx.Exec(ctx, `UPDATE lokama.stock_batches SET available_quantity=available_quantity+$2,version=version+1 WHERE id=$1::uuid`, r.Batch, r.Quantity)
			if err != nil {
				return "", err
			}
			return "received", add(r.Producer, "own", r.Quantity)
		}
		return "received", add(r.Producer, "damaged", r.Quantity)
	default:
		return "", fiber.NewError(404, unavailable)
	}
}

func (a api) reconciliations(c fiber.Ctx) error {
	return a.actorRead(c, `SELECT COALESCE(jsonb_agg(to_jsonb(x)),'[]'::jsonb) FROM (
 SELECT r.id,r.shipment_id,r.expected_quantity,r.actual_quantity,r.reason,r.status,r.version,r.created_at,
  p.name AS product_name,b.lot_code,($1::uuid=s.retailer_id) AS is_retailer
 FROM lokama.reconciliation_sessions r JOIN lokama.shipments s ON s.id=r.shipment_id
 JOIN lokama.products p ON p.id=s.product_id JOIN lokama.stock_batches b ON b.id=s.batch_id
 WHERE $1::uuid IN (s.producer_id,s.retailer_id) ORDER BY r.created_at DESC LIMIT 100) x`)
}

func (a api) createReconciliation(c fiber.Ctx) error {
	var in struct {
		ShipmentID string `json:"shipment_id"`
		Actual     int32  `json:"actual_quantity"`
		Reason     string `json:"reason"`
	}
	if !decodeJSON(c, &in) || !uuidPattern.MatchString(in.ShipmentID) || in.Actual < 0 || !validLength(strings.TrimSpace(in.Reason), 3, 500) {
		return fail(c, 422, "VALIDATION_FAILED", "Isi stok fisik dan alasan selisih.")
	}
	return a.mutate(c, "stock.reconcile", in, 201, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		var expected int32
		var stockVersion int64
		err := tx.QueryRow(ctx, `SELECT available_quantity,version FROM lokama.shipments
   WHERE id=$1::uuid AND retailer_id=$2::uuid FOR UPDATE`, in.ShipmentID, actor.BusinessID).Scan(&expected, &stockVersion)
		if err != nil {
			return nil, err
		}
		if in.Actual >= expected {
			return nil, fiber.NewError(422, "Alur ini mencatat kekurangan stok titipan dari saldo siap jual.")
		}
		return readJSON(tx.QueryRow(ctx, `INSERT INTO lokama.reconciliation_sessions AS r(shipment_id,actor_user_id,expected_quantity,actual_quantity,stock_version,reason)
   VALUES($1::uuid,$2::uuid,$3,$4,$5,$6) RETURNING to_jsonb(r)-'actor_user_id'`, in.ShipmentID, actor.UserID, expected, in.Actual, stockVersion, strings.TrimSpace(in.Reason)))
	})
}

func (a api) transitionReconciliation(c fiber.Ctx) error {
	id, action := c.Params("id"), c.Params("action")
	var in versionInput
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) || in.Version < 1 ||
		(action != "approve" && action != "reject" && action != "post") {
		return fail(c, 422, "VALIDATION_FAILED", "Aksi atau versi rekonsiliasi tidak valid.")
	}
	return a.mutate(c, "reconciliation."+action+"."+id, in, 200, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		var shipment, batch, producer, retailer, status string
		var expected, actual int32
		var stockVersion int64
		err := tx.QueryRow(ctx, `SELECT s.id::text,s.batch_id::text,s.producer_id::text,s.retailer_id::text,r.status,r.expected_quantity,r.actual_quantity,r.stock_version
   FROM lokama.reconciliation_sessions r JOIN lokama.shipments s ON s.id=r.shipment_id
   WHERE r.id=$1::uuid AND r.version=$2 AND $3::uuid IN (s.producer_id,s.retailer_id) FOR UPDATE OF r`,
			id, in.Version, actor.BusinessID).Scan(&shipment, &batch, &producer, &retailer, &status, &expected, &actual, &stockVersion)
		if err != nil {
			return nil, err
		}
		next := "posted"
		if action == "post" {
			if actor.BusinessID != retailer || status != "approved" {
				return nil, fiber.NewError(409, "Rekonsiliasi belum dapat diposting.")
			}
			updated, err := tx.Exec(ctx, `UPDATE lokama.shipments SET available_quantity=$2,version=version+1 WHERE id=$1::uuid AND version=$3 AND available_quantity=$4`,
				shipment, actual, stockVersion, expected)
			if err != nil {
				return nil, err
			}
			if updated.RowsAffected() != 1 {
				return nil, fiber.NewError(409, "Saldo sudah berubah sejak hitung fisik. Produsen perlu menolak sesi ini sebelum toko membuat hitung ulang.")
			}
			if err := movement(ctx, tx, batch, shipment, producer, retailer, actor.UserID, id, "adjustment", "consignment", actual-expected); err != nil {
				return nil, err
			}
		} else {
			if actor.BusinessID != producer || (status != "pending" && !(status == "approved" && action == "reject")) {
				return nil, fiber.NewError(409, "Akun ini tidak dapat memutuskan sesi tersebut.")
			}
			next = "approved"
			if action == "reject" {
				next = "rejected"
			}
		}
		return readJSON(tx.QueryRow(ctx, `UPDATE lokama.reconciliation_sessions r SET status=$2,version=version+1,
   decided_at=CASE WHEN $2 IN ('approved','rejected') THEN now() ELSE decided_at END,
   posted_at=CASE WHEN $2='posted' THEN now() ELSE posted_at END WHERE id=$1::uuid RETURNING to_jsonb(r)-'actor_user_id'`, id, next))
	})
}
