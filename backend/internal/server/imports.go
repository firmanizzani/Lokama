package server

import (
	"context"
	"encoding/csv"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/gofiber/fiber/v3"
	"github.com/jackc/pgx/v5"
	"github.com/xuri/excelize/v2"
)

var importHeaders = []string{"sku", "nama", "kategori", "satuan", "harga", "stok_awal"}

type importItem struct {
	Row      int      `json:"row"`
	SKU      string   `json:"sku"`
	Name     string   `json:"name"`
	Category string   `json:"category"`
	Unit     string   `json:"unit"`
	Price    int64    `json:"price_amount"`
	Stock    int32    `json:"opening_stock"`
	Errors   []string `json:"errors"`
}

func readImportFile(src io.Reader, extension string) ([][]string, error) {
	switch extension {
	case ".csv":
		data, err := io.ReadAll(io.LimitReader(src, (1<<20)+1))
		if err != nil || len(data) > 1<<20 || !utf8.Valid(data) {
			return nil, errors.New("CSV harus UTF-8 dan berukuran paling banyak 1 MB")
		}
		reader := csv.NewReader(strings.NewReader(strings.TrimPrefix(string(data), "\ufeff")))
		reader.FieldsPerRecord = -1
		return collectImportRows(reader.Read)
	case ".xlsx":
		file, err := excelize.OpenReader(src, excelize.Options{UnzipSizeLimit: 12 << 20, UnzipXMLSizeLimit: 2 << 20, RawCellValue: true})
		if err != nil {
			return nil, errors.New("file XLSX tidak dapat dibaca")
		}
		defer file.Close()
		sheets := file.GetSheetList()
		if len(sheets) != 1 {
			return nil, errors.New("gunakan tepat satu lembar XLSX")
		}
		rows, err := file.Rows(sheets[0])
		if err != nil {
			return nil, err
		}
		defer rows.Close()
		return collectImportRows(func() ([]string, error) {
			if !rows.Next() {
				if err := rows.Error(); err != nil {
					return nil, err
				}
				return nil, io.EOF
			}
			return rows.Columns()
		})
	default:
		return nil, errors.New("gunakan file CSV atau XLSX")
	}
}

func collectImportRows(next func() ([]string, error)) ([][]string, error) {
	header, err := next()
	if err != nil || !slices.Equal(header, importHeaders) {
		return nil, errors.New("judul kolom belum sesuai contoh")
	}
	var rows [][]string
	for {
		cells, err := next()
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			return nil, err
		}
		if len(rows) >= 500 {
			return nil, errors.New("batas 500 produk per unggahan")
		}
		rows = append(rows, cells)
	}
	if len(rows) == 0 {
		return nil, errors.New("file belum berisi produk")
	}
	return rows, nil
}

func validateImportRow(index int, cells []string, categories, existing map[string]bool, seen map[string]int) importItem {
	row := importItem{Row: index + 2, Errors: []string{}}
	if len(cells) != len(importHeaders) {
		row.Errors = append(row.Errors, "Jumlah kolom tidak sesuai.")
		return row
	}
	row.SKU = strings.ToUpper(strings.TrimSpace(cells[0]))
	row.Name = strings.TrimSpace(cells[1])
	row.Category = strings.ToLower(strings.TrimSpace(cells[2]))
	row.Unit = strings.TrimSpace(cells[3])
	price, priceErr := strconv.ParseInt(strings.TrimSpace(cells[4]), 10, 64)
	stock, stockErr := strconv.ParseInt(strings.TrimSpace(cells[5]), 10, 32)
	row.Price, row.Stock = price, int32(stock)
	if !validLength(row.SKU, 1, 40) {
		row.Errors = append(row.Errors, "SKU wajib diisi, maksimal 40 karakter.")
	}
	if !validLength(row.Name, 2, 90) {
		row.Errors = append(row.Errors, "Nama wajib 2 sampai 90 karakter.")
	}
	if !categories[row.Category] {
		row.Errors = append(row.Errors, "Kode kategori tidak dikenal.")
	}
	if !validLength(row.Unit, 1, 20) {
		row.Errors = append(row.Errors, "Satuan wajib diisi, maksimal 20 karakter.")
	}
	if priceErr != nil || price < 0 || price > 1000000000 {
		row.Errors = append(row.Errors, "Harga harus bilangan bulat rupiah.")
	}
	if stockErr != nil || stock < 0 || stock > 1000000 {
		row.Errors = append(row.Errors, "Stok awal harus bilangan bulat 0 sampai 1.000.000.")
	}
	if existing[row.SKU] {
		row.Errors = append(row.Errors, "SKU sudah ada dalam katalog usaha.")
	}
	if first, ok := seen[row.SKU]; ok {
		row.Errors = append(row.Errors, fmt.Sprintf("SKU juga muncul di baris %d.", first))
	} else {
		seen[row.SKU] = row.Row
	}
	return row
}

func (a api) previewImport(c fiber.Ctx) error {
	actor, err := a.businessActor(c)
	if err != nil {
		return tradeError(c, err)
	}
	attachment, err := c.FormFile("file")
	if err != nil || attachment.Size > 1<<20 {
		return fail(c, 422, "VALIDATION_FAILED", "Unggah file CSV atau XLSX hingga 1 MB.")
	}
	reader, err := attachment.Open()
	if err != nil {
		return fail(c, 422, "VALIDATION_FAILED", "File tidak dapat dibuka.")
	}
	defer reader.Close()
	records, err := readImportFile(reader, strings.ToLower(filepath.Ext(attachment.Filename)))
	if err != nil {
		return fail(c, 422, "VALIDATION_FAILED", "Periksa format, ukuran, dan judul kolom file.")
	}
	query, err := a.store.pool.Query(c.Context(), `SELECT code FROM lokama.categories`)
	if err != nil {
		return err
	}
	codes, err := pgx.CollectRows(query, pgx.RowTo[string])
	if err != nil {
		return err
	}
	categories := make(map[string]bool, len(codes))
	for _, code := range codes {
		categories[code] = true
	}
	seen := make(map[string]int, len(records))
	keys := make([]string, 0, len(records))
	for _, cells := range records {
		if len(cells) > 0 {
			keys = append(keys, strings.ToUpper(strings.TrimSpace(cells[0])))
		}
	}
	query, err = a.store.pool.Query(c.Context(), `SELECT sku FROM lokama.products WHERE business_id=$1::uuid AND sku=ANY($2::text[])`, actor.BusinessID, keys)
	if err != nil {
		return err
	}
	skus, err := pgx.CollectRows(query, pgx.RowTo[string])
	if err != nil {
		return err
	}
	existing := make(map[string]bool, len(skus))
	for _, sku := range skus {
		existing[sku] = true
	}
	valid := true
	preview := make([]importItem, 0, len(records))
	for index, cells := range records {
		row := validateImportRow(index, cells, categories, existing, seen)
		if len(row.Errors) > 0 {
			valid = false
		}
		preview = append(preview, row)
	}
	draftID := ""
	if valid {
		encoded, err := json.Marshal(preview)
		if err != nil {
			return err
		}
		err = a.store.pool.QueryRow(c.Context(), `INSERT INTO lokama.product_imports(business_id,actor_user_id,rows)
   VALUES($1::uuid,$2::uuid,$3::jsonb) RETURNING id::text`, actor.BusinessID, actor.UserID, string(encoded)).Scan(&draftID)
		if err != nil {
			return tradeError(c, err)
		}
	}
	return respond(c, 200, fiber.Map{"draft_id": draftID, "rows": preview, "can_confirm": valid}, "")
}

func (a api) confirmImport(c fiber.Ctx) error {
	id := c.Params("id")
	var in struct {
		Confirm bool `json:"confirm"`
	}
	if !uuidPattern.MatchString(id) || !decodeJSON(c, &in) || !in.Confirm {
		return fail(c, 422, "VALIDATION_FAILED", "Konfirmasi pratinjau impor.")
	}
	return a.mutate(c, "product_import.confirm."+id, in, 201, func(ctx context.Context, tx pgx.Tx, actor tradeActor) (json.RawMessage, error) {
		raw, err := readJSON(tx.QueryRow(ctx, `SELECT rows FROM lokama.product_imports WHERE id=$1::uuid AND business_id=$2::uuid
   AND actor_user_id=$3::uuid AND expires_at>now() AND confirmed_at IS NULL FOR UPDATE`, id, actor.BusinessID, actor.UserID))
		if err != nil {
			return nil, err
		}
		var rows []importItem
		if err = json.Unmarshal(raw, &rows); err != nil {
			return nil, err
		}
		var stocked int
		for _, row := range rows {
			var productID string
			err = tx.QueryRow(ctx, `INSERT INTO lokama.products(business_id,name,sku,category,unit,price_amount)
    VALUES($1::uuid,$2,$3,$4,$5,$6) RETURNING id::text`, actor.BusinessID, row.Name, row.SKU, row.Category, row.Unit, row.Price).Scan(&productID)
			if err != nil {
				return nil, err
			}
			if row.Stock > 0 {
				_, _, err = postOpeningBatch(ctx, tx, actor, batchInput{ProductID: productID, Lot: "IMP-" + strings.ToUpper(id[:12]), Quantity: row.Stock})
				if err != nil {
					return nil, err
				}
				stocked++
			}
		}
		_, err = tx.Exec(ctx, `UPDATE lokama.product_imports SET confirmed_at=now() WHERE id=$1::uuid`, id)
		if err != nil {
			return nil, err
		}
		return json.Marshal(fiber.Map{"products": len(rows), "stock_batches": stocked})
	})
}
