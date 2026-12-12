package server

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestAdminRoutesRequireAuth(t *testing.T) {
	app := newApp(supabaseAuth{}, nil)
	cases := []struct {
		method string
		path   string
	}{
		{http.MethodGet, "/api/v1/admin/overview"},
		{http.MethodGet, "/api/v1/admin/umkm"},
		{http.MethodPost, "/api/v1/admin/umkm/10000000-0000-4000-8000-000000000001/moderate"},
		{http.MethodGet, "/api/v1/admin/investors"},
		{http.MethodPost, "/api/v1/admin/investors/10000000-0000-4000-8000-000000000001/moderate"},
		{http.MethodGet, "/api/v1/admin/products"},
		{http.MethodPost, "/api/v1/admin/products/10000000-0000-4000-8000-000000000001/moderate"},
		{http.MethodGet, "/api/v1/admin/partnerships"},
		{http.MethodPost, "/api/v1/admin/partnerships/10000000-0000-4000-8000-000000000001/moderate"},
		{http.MethodGet, "/api/v1/admin/expansions"},
		{http.MethodPost, "/api/v1/admin/expansions"},
		{http.MethodPost, "/api/v1/admin/expansions/10000000-0000-4000-8000-000000000001/moderate"},
		{http.MethodGet, "/api/v1/support/tickets"},
		{http.MethodPost, "/api/v1/support/tickets"},
		{http.MethodGet, "/api/v1/moderation/reports/me"},
		{http.MethodGet, "/api/v1/admin/tickets"},
		{http.MethodPost, "/api/v1/admin/tickets/10000000-0000-4000-8000-000000000001/reply"},
		{http.MethodGet, "/api/v1/admin/activity-logs"},
		{http.MethodPost, "/api/v1/admin/activity-logs"},
		{http.MethodGet, "/api/v1/admin/settings"},
		{http.MethodPost, "/api/v1/admin/settings"},
	}
	for _, tt := range cases {
		t.Run(tt.method+" "+tt.path, func(t *testing.T) {
			res, err := app.Test(httptest.NewRequest(tt.method, tt.path, nil))
			if err != nil {
				t.Fatal(err)
			}
			defer res.Body.Close()
			var body struct {
				Error struct{ Code string }
			}
			if err := json.NewDecoder(res.Body).Decode(&body); err != nil {
				t.Fatal(err)
			}
			if res.StatusCode != 401 || body.Error.Code != "UNAUTHENTICATED" {
				t.Fatalf("status = %d, error = %q", res.StatusCode, body.Error.Code)
			}
		})
	}
}
