package server

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestSignedObjectLinkCachesAndEvicts(t *testing.T) {
	var hits atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodDelete {
			w.WriteHeader(http.StatusOK)
			_, _ = w.Write([]byte(`[]`))
			return
		}
		hits.Add(1)
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]string{
			"signedURL": strings.TrimPrefix(r.URL.Path, "/storage/v1") + "?token=tok-" + r.Method,
		})
	}))
	defer srv.Close()

	now := time.Date(2026, 12, 15, 10, 0, 0, 0, time.UTC)
	client := &storageClient{
		Base: srv.URL,
		Key:  "test-key",
		HTTP: srv.Client(),
		now:  func() time.Time { return now },
	}

	first, err := client.signedObjectLink(context.Background(), imageBucket, "product/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa")
	if err != nil {
		t.Fatalf("first sign failed: %v", err)
	}
	second, err := client.signedObjectLink(context.Background(), imageBucket, "product/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa")
	if err != nil {
		t.Fatalf("second sign failed: %v", err)
	}
	if first != second {
		t.Fatalf("expected identical cached URL, got %q vs %q", first, second)
	}
	if hits.Load() != 1 {
		t.Fatalf("expected 1 upstream call, got %d", hits.Load())
	}

	// Evict on delete and confirm next sign re-fetches.
	if err := client.removeObject(context.Background(), imageBucket, "product/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"); err != nil {
		t.Fatalf("removeObject failed: %v", err)
	}
	if _, err := client.signedObjectLink(context.Background(), imageBucket, "product/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"); err != nil {
		t.Fatalf("sign after evict failed: %v", err)
	}
	if hits.Load() != 2 {
		t.Fatalf("expected 2 upstream calls after eviction, got %d", hits.Load())
	}

	// Expire TTL and confirm next sign re-fetches.
	now = now.Add(signedLinkCacheTTL + time.Minute)
	if _, err := client.signedObjectLink(context.Background(), imageBucket, "product/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"); err != nil {
		t.Fatalf("sign after expiry failed: %v", err)
	}
	if hits.Load() != 3 {
		t.Fatalf("expected 3 upstream calls after expiry, got %d", hits.Load())
	}
}

func TestSignedObjectLinksBatchAndFallback(t *testing.T) {
	t.Run("uses native batch endpoint and caches results", func(t *testing.T) {
		var batchCalls, singleCalls atomic.Int32
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "application/json")
			if r.URL.Path == "/storage/v1/object/sign/"+imageBucket {
				batchCalls.Add(1)
				var req struct {
					Paths []string `json:"paths"`
				}
				_ = json.NewDecoder(r.Body).Decode(&req)
				resp := make([]map[string]any, 0, len(req.Paths))
				for _, p := range req.Paths {
					resp = append(resp, map[string]any{
						"error":     nil,
						"path":      p,
						"signedURL": "/object/sign/" + imageBucket + "/" + p + "?token=batch-ok",
					})
				}
				_ = json.NewEncoder(w).Encode(resp)
				return
			}
			singleCalls.Add(1)
			w.WriteHeader(http.StatusNotFound)
		}))
		defer srv.Close()

		client := &storageClient{Base: srv.URL, Key: "test-key", HTTP: srv.Client()}
		objs := []string{
			"product/11111111111111111111111111111111",
			"product/22222222222222222222222222222222",
			"profile/33333333333333333333333333333333",
		}
		got := client.signedObjectLinks(context.Background(), imageBucket, objs)
		if len(got) != 3 {
			t.Fatalf("expected 3 signed URLs, got %d", len(got))
		}
		if batchCalls.Load() != 1 || singleCalls.Load() != 0 {
			t.Fatalf("expected 1 batch call and 0 single calls, got batch=%d single=%d", batchCalls.Load(), singleCalls.Load())
		}

		// Repeat call must be served 100% from cache.
		gotAgain := client.signedObjectLinks(context.Background(), imageBucket, objs)
		if len(gotAgain) != 3 || batchCalls.Load() != 1 {
			t.Fatalf("expected full cache hit, got len=%d batchCalls=%d", len(gotAgain), batchCalls.Load())
		}
	})

	t.Run("falls back to single sign when batch endpoint is unavailable", func(t *testing.T) {
		var mu sync.Mutex
		signedPaths := make([]string, 0)
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if r.URL.Path == "/storage/v1/object/sign/"+imageBucket {
				w.WriteHeader(http.StatusNotFound)
				return
			}
			mu.Lock()
			signedPaths = append(signedPaths, r.URL.Path)
			mu.Unlock()
			w.Header().Set("Content-Type", "application/json")
			_ = json.NewEncoder(w).Encode(map[string]string{
				"signedURL": strings.TrimPrefix(r.URL.Path, "/storage/v1") + "?token=single-ok",
			})
		}))
		defer srv.Close()

		client := &storageClient{Base: srv.URL, Key: "test-key", HTTP: srv.Client()}
		objs := []string{
			"product/44444444444444444444444444444444",
			"product/55555555555555555555555555555555",
		}
		got := client.signedObjectLinks(context.Background(), imageBucket, objs)
		if len(got) != 2 {
			t.Fatalf("expected 2 fallback signed URLs, got %d", len(got))
		}
		if len(signedPaths) != 2 {
			t.Fatalf("expected 2 fallback single-sign requests, got %d", len(signedPaths))
		}
	})
}
