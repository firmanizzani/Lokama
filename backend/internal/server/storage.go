package server

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/jackc/pgx/v5"
)

const (
	evidenceBucket          = "lokama-payment-evidence"
	signedLinkExpirySeconds = 1800
	signedLinkCacheTTL      = 20 * time.Minute
	signedLinkCacheLimit    = 2048
)

var evidenceTypes = map[string]string{"image/png": ".png", "image/jpeg": ".jpg", "application/pdf": ".pdf"}

type cachedSignedLink struct {
	url   string
	until time.Time
}

type pendingSignedLink struct {
	done chan struct{}
	url  string
	err  error
}

type storageClient struct {
	Base, Key string
	HTTP      *http.Client
	mu        sync.Mutex
	cache     map[string]cachedSignedLink
	pending   map[string]*pendingSignedLink
	now       func() time.Time
}

func configuredStorage() *storageClient {
	base := strings.TrimRight(strings.TrimSpace(os.Getenv("SUPABASE_URL")), "/")
	key := strings.TrimSpace(os.Getenv("SUPABASE_STORAGE_SERVER_CREDENTIAL"))
	if base == "" || key == "" {
		return nil
	}
	transport := http.DefaultTransport.(*http.Transport).Clone()
	transport.MaxIdleConns = 64
	transport.MaxIdleConnsPerHost = 32
	return &storageClient{
		Base: base,
		Key:  key,
		HTTP: &http.Client{
			Timeout:       8 * time.Second,
			Transport:     transport,
			CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
		},
		cache:   make(map[string]cachedSignedLink),
		pending: make(map[string]*pendingSignedLink),
		now:     time.Now,
	}
}

func (s *storageClient) currentTime() time.Time {
	if s.now != nil {
		return s.now()
	}
	return time.Now()
}

func (s *storageClient) cacheKey(bucket, object string) string {
	return bucket + "/" + object
}

func (s *storageClient) getCachedLink(key string) (string, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.cache == nil {
		return "", false
	}
	entry, ok := s.cache[key]
	if !ok {
		return "", false
	}
	if !s.currentTime().Before(entry.until) {
		delete(s.cache, key)
		return "", false
	}
	return entry.url, true
}

func (s *storageClient) putCachedLinkLocked(key, link string, now time.Time) {
	if s.cache == nil {
		s.cache = make(map[string]cachedSignedLink)
	}
	if len(s.cache) >= signedLinkCacheLimit {
		for k, entry := range s.cache {
			if !now.Before(entry.until) {
				delete(s.cache, k)
			}
		}
		if len(s.cache) >= signedLinkCacheLimit {
			var oldestKey string
			var earliest time.Time
			for k, entry := range s.cache {
				if earliest.IsZero() || entry.until.Before(earliest) {
					oldestKey, earliest = k, entry.until
				}
			}
			delete(s.cache, oldestKey)
		}
	}
	s.cache[key] = cachedSignedLink{url: link, until: now.Add(signedLinkCacheTTL)}
}

func (s *storageClient) evictCachedLink(bucket, object string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.cache != nil {
		delete(s.cache, s.cacheKey(bucket, object))
	}
}

func (s *storageClient) request(ctx context.Context, method, path, media string, body []byte) ([]byte, error) {
	return s.requestLimit(ctx, method, path, media, body, 16<<10)
}

func (s *storageClient) requestLimit(ctx context.Context, method, path, media string, body []byte, limit int64) ([]byte, error) {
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
	return io.ReadAll(io.LimitReader(res.Body, limit))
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
	return respond(c, 200, fiber.Map{"url": link, "expires_in": signedLinkExpirySeconds}, "")
}

func (s *storageClient) validateSignedURL(bucket, object, rawURL string) (string, bool) {
	expectedPath := "/object/sign/" + bucket + "/" + object
	signed, err := url.Parse(rawURL)
	if err != nil || signed.IsAbs() || signed.Host != "" || signed.Path != expectedPath || signed.Query().Get("token") == "" {
		return "", false
	}
	return s.Base + "/storage/v1" + signed.String(), true
}

func (s *storageClient) signedObjectLink(ctx context.Context, bucket, object string) (string, error) {
	key := s.cacheKey(bucket, object)
	s.mu.Lock()
	if s.cache != nil {
		if entry, ok := s.cache[key]; ok && s.currentTime().Before(entry.until) {
			s.mu.Unlock()
			return entry.url, nil
		}
		delete(s.cache, key)
	}
	if s.pending != nil {
		if inflight, ok := s.pending[key]; ok {
			s.mu.Unlock()
			select {
			case <-ctx.Done():
				return "", ctx.Err()
			case <-inflight.done:
				return inflight.url, inflight.err
			}
		}
	} else {
		s.pending = make(map[string]*pendingSignedLink)
	}
	inflight := &pendingSignedLink{done: make(chan struct{})}
	s.pending[key] = inflight
	s.mu.Unlock()

	link, err := s.fetchSignedObjectLink(ctx, bucket, object)

	s.mu.Lock()
	if err == nil {
		s.putCachedLinkLocked(key, link, s.currentTime())
	}
	inflight.url, inflight.err = link, err
	delete(s.pending, key)
	close(inflight.done)
	s.mu.Unlock()
	return link, err
}

func (s *storageClient) fetchSignedObjectLink(ctx context.Context, bucket, object string) (string, error) {
	path := "/object/sign/" + bucket + "/" + object
	body := []byte(fmt.Sprintf(`{"expiresIn":%d}`, signedLinkExpirySeconds))
	raw, err := s.request(ctx, http.MethodPost, path, "application/json", body)
	if err != nil {
		return "", err
	}
	var result struct {
		URL string `json:"signedURL"`
	}
	if err := json.Unmarshal(raw, &result); err != nil {
		return "", err
	}
	full, ok := s.validateSignedURL(bucket, object, result.URL)
	if !ok {
		return "", errUnavailable
	}
	return full, nil
}

func (s *storageClient) signedObjectLinks(ctx context.Context, bucket string, objects []string) map[string]string {
	urls := make(map[string]string, len(objects))
	if len(objects) == 0 {
		return urls
	}
	seen := make(map[string]struct{}, len(objects))
	misses := make([]string, 0, len(objects))
	for _, object := range objects {
		if object == "" {
			continue
		}
		if _, dup := seen[object]; dup {
			continue
		}
		seen[object] = struct{}{}
		if cached, ok := s.getCachedLink(s.cacheKey(bucket, object)); ok {
			urls[object] = cached
			continue
		}
		misses = append(misses, object)
	}
	if len(misses) == 0 {
		return urls
	}
	if len(misses) == 1 {
		if link, err := s.signedObjectLink(ctx, bucket, misses[0]); err == nil {
			urls[misses[0]] = link
		}
		return urls
	}

	// Prefer Supabase Storage's native batch sign endpoint (1 HTTP call for all misses).
	if batch, err := s.fetchSignedObjectLinksBatch(ctx, bucket, misses); err == nil && len(batch) > 0 {
		now := s.currentTime()
		s.mu.Lock()
		for obj, link := range batch {
			s.putCachedLinkLocked(s.cacheKey(bucket, obj), link, now)
			urls[obj] = link
		}
		s.mu.Unlock()
		return urls
	}

	// Fallback for mock/legacy storage servers that only support single-object signing.
	var mu sync.Mutex
	var wg sync.WaitGroup
	sem := make(chan struct{}, 8)
	for _, obj := range misses {
		wg.Add(1)
		go func(target string) {
			defer wg.Done()
			select {
			case sem <- struct{}{}:
				defer func() { <-sem }()
			case <-ctx.Done():
				return
			}
			if link, err := s.signedObjectLink(ctx, bucket, target); err == nil {
				mu.Lock()
				urls[target] = link
				mu.Unlock()
			}
		}(obj)
	}
	wg.Wait()
	return urls
}

func (s *storageClient) fetchSignedObjectLinksBatch(ctx context.Context, bucket string, objects []string) (map[string]string, error) {
	payload, err := json.Marshal(struct {
		ExpiresIn int      `json:"expiresIn"`
		Paths     []string `json:"paths"`
	}{
		ExpiresIn: signedLinkExpirySeconds,
		Paths:     objects,
	})
	if err != nil {
		return nil, err
	}
	raw, err := s.requestLimit(ctx, http.MethodPost, "/object/sign/"+bucket, "application/json", payload, 256<<10)
	if err != nil {
		return nil, err
	}
	var entries []struct {
		Error     string `json:"error"`
		Path      string `json:"path"`
		SignedURL string `json:"signedURL"`
	}
	if err := json.Unmarshal(raw, &entries); err != nil {
		return nil, err
	}
	wanted := make(map[string]struct{}, len(objects))
	for _, object := range objects {
		wanted[object] = struct{}{}
	}
	out := make(map[string]string, len(entries))
	for _, entry := range entries {
		if entry.Error != "" || entry.Path == "" || entry.SignedURL == "" {
			continue
		}
		if _, ok := wanted[entry.Path]; !ok {
			continue
		}
		if full, ok := s.validateSignedURL(bucket, entry.Path, entry.SignedURL); ok {
			out[entry.Path] = full
		}
	}
	return out, nil
}

func (s *storageClient) removeObject(ctx context.Context, bucket, object string) error {
	s.evictCachedLink(bucket, object)
	body, err := json.Marshal(map[string][]string{"prefixes": {object}})
	if err != nil {
		return err
	}
	_, err = s.request(ctx, http.MethodDelete, "/object/"+bucket, "application/json", body)
	return err
}
