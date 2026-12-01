package server

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/jackc/pgx/v5"
)

const evidenceBucket = "lokama-payment-evidence"

var evidenceTypes = map[string]string{"image/png": ".png", "image/jpeg": ".jpg", "application/pdf": ".pdf"}

type storageClient struct {
	Base, Key string
	HTTP      *http.Client
}

func configuredStorage() *storageClient {
	base := strings.TrimRight(strings.TrimSpace(os.Getenv("SUPABASE_URL")), "/")
	key := strings.TrimSpace(os.Getenv("SUPABASE_STORAGE_SERVER_CREDENTIAL"))
	if base == "" || key == "" {
		return nil
	}
	return &storageClient{Base: base, Key: key, HTTP: &http.Client{Timeout: 4 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}}
}
func (s *storageClient) request(ctx context.Context, method, path, media string, body []byte) ([]byte, error) {
	req, err := http.NewRequestWithContext(ctx, method, s.Base+"/storage/v1"+path, bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("apikey", s.Key)
	if !strings.HasPrefix(s.Key, "sb_secret_") {
		req.Header.Set("Authorization", "Bearer "+s.Key)
	}
	if media != "" {
		req.Header.Set("Content-Type", media)
	}
	res, err := s.HTTP.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	if res.StatusCode < 200 || res.StatusCode > 299 {
		return nil, errUnavailable
	}
	return io.ReadAll(io.LimitReader(res.Body, 16<<10))
}

func (a api) uploadEvidence(c fiber.Ctx) error {
	if a.storage == nil {
		return fail(c, 503, "DEPENDENCY_UNAVAILABLE", "Penyimpanan bukti belum dikonfigurasi. Cantumkan referensi pembayaran untuk sementara.")
	}
	id := c.Params("id")
	if !uuidPattern.MatchString(id) {
		return fail(c, 404, "NOT_FOUND", "Laporan setoran tidak ditemukan.")
	}
	actor, err := a.businessActor(c)
	if err != nil {
		return tradeError(c, err)
	}
	var allowed bool
	err = a.store.pool.QueryRow(c.Context(), `SELECT EXISTS (
  SELECT 1 FROM lokama.payments p JOIN lokama.invoices i ON i.id=p.invoice_id JOIN lokama.partnerships k ON k.id=i.partnership_id
  WHERE p.id=$1::uuid AND p.status='reported' AND k.retailer_id=$2::uuid
  AND NOT EXISTS (SELECT 1 FROM lokama.payment_evidence e WHERE e.payment_id=p.id))`, id, actor.BusinessID).Scan(&allowed)
	if err != nil {
		return tradeError(c, err)
	}
	if !allowed {
		return fail(c, 404, "NOT_FOUND", "Setoran tidak tersedia untuk penambahan bukti.")
	}
	header, err := c.FormFile("file")
	if err != nil || header.Size < 1 || header.Size > 1<<20 {
		return fail(c, 422, "VALIDATION_FAILED", "Unggah JPG, PNG, atau PDF sampai 1 MB.")
	}
	file, err := header.Open()
	if err != nil {
		return fail(c, 422, "VALIDATION_FAILED", "File bukti tidak bisa dibaca.")
	}
	defer file.Close()
	content, err := io.ReadAll(io.LimitReader(file, (1<<20)+1))
	if err != nil || len(content) == 0 || len(content) > 1<<20 {
		return fail(c, 422, "VALIDATION_FAILED", "Ukuran bukti tidak valid.")
	}
	media := http.DetectContentType(content)
	extension, ok := evidenceTypes[media]
	if !ok {
		return fail(c, 422, "VALIDATION_FAILED", "Gunakan bukti berformat JPG, PNG, atau PDF.")
	}
	var nonce [16]byte
	if _, err = rand.Read(nonce[:]); err != nil {
		return err
	}
	object := id + "/" + hex.EncodeToString(nonce[:]) + extension
	path := "/object/" + evidenceBucket + "/" + object
	if _, err = a.storage.request(c.Context(), http.MethodPost, path, media, content); err != nil {
		return fail(c, 503, "DEPENDENCY_UNAVAILABLE", "Unggahan bukti belum berhasil.")
	}
	result, err := a.store.pool.Exec(c.Context(), `INSERT INTO lokama.payment_evidence(payment_id,object_key,media_type,size_bytes)
  SELECT p.id,$3,$4,$5 FROM lokama.payments p JOIN lokama.invoices i ON i.id=p.invoice_id JOIN lokama.partnerships k ON k.id=i.partnership_id
  WHERE p.id=$1::uuid AND p.status='reported' AND k.retailer_id=$2::uuid ON CONFLICT DO NOTHING`,
		id, actor.BusinessID, object, media, len(content))
	if err != nil || result.RowsAffected() != 1 {
		cleanCtx, cancel := context.WithTimeout(context.WithoutCancel(c.Context()), time.Second)
		defer cancel()

		_ = a.storage.removeObject(cleanCtx, evidenceBucket, object)
		if err != nil {
			return tradeError(c, err)
		}
		return fail(c, 409, "STATE_CONFLICT", "Status laporan setoran berubah sebelum bukti disimpan.")
	}
	return respond(c, 201, fiber.Map{"payment_id": id, "has_evidence": true}, "")
}

func (a api) evidenceLink(c fiber.Ctx) error {
	if a.storage == nil {
		return fail(c, 503, "DEPENDENCY_UNAVAILABLE", "Penyimpanan bukti belum dikonfigurasi.")
	}
	id := c.Params("id")
	if !uuidPattern.MatchString(id) {
		return fail(c, 404, "NOT_FOUND", "Bukti setoran tidak ditemukan.")
	}
	actor, err := a.businessActor(c)
	if err != nil {
		return tradeError(c, err)
	}
	var object string
	err = a.store.pool.QueryRow(c.Context(), `SELECT e.object_key FROM lokama.payment_evidence e JOIN lokama.payments p ON p.id=e.payment_id
  JOIN lokama.invoices i ON i.id=p.invoice_id JOIN lokama.partnerships k ON k.id=i.partnership_id WHERE p.id=$1::uuid
  AND $2::uuid IN (k.producer_id,k.retailer_id)`, id, actor.BusinessID).Scan(&object)
	if errors.Is(err, pgx.ErrNoRows) {
		return fail(c, 404, "NOT_FOUND", "Bukti setoran tidak ditemukan.")
	}
	if err != nil {
		return tradeError(c, err)
	}
	link, err := a.storage.signedObjectLink(c.Context(), evidenceBucket, object)
	if err != nil {
		return fail(c, 503, "DEPENDENCY_UNAVAILABLE", "Tautan bukti belum dapat dibuat.")
	}
	return respond(c, 200, fiber.Map{"url": link, "expires_in": 120}, "")
}

func (s *storageClient) signedObjectLink(ctx context.Context, bucket, object string) (string, error) {
	path := "/object/sign/" + bucket + "/" + object
	raw, err := s.request(ctx, http.MethodPost, path, "application/json", []byte(`{"expiresIn":120}`))
	if err != nil {
		return "", err
	}
	var result struct {
		URL string `json:"signedURL"`
	}
	if err := json.Unmarshal(raw, &result); err != nil {
		return "", err
	}
	signed, err := url.Parse(result.URL)
	if err != nil || signed.IsAbs() || signed.Host != "" || signed.Path != path || signed.Query().Get("token") == "" {
		return "", errUnavailable
	}
	return s.Base + "/storage/v1" + signed.String(), nil
}

func (s *storageClient) removeObject(ctx context.Context, bucket, object string) error {
	body, err := json.Marshal(map[string][]string{"prefixes": {object}})
	if err != nil {
		return err
	}
	_, err = s.request(ctx, http.MethodDelete, "/object/"+bucket, "application/json", body)
	return err
}
