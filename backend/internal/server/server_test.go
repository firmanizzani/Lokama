package server

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestFoundationRoutes(t *testing.T) {
	app := newApp(supabaseAuth{}, nil)
	cases := []struct {
		path   string
		status int
		code   string
	}{
		{"/api/v1/health", 200, ""},
		{"/api/v1/ready", 503, "DEPENDENCY_UNAVAILABLE"},
		{"/api/v1/me", 401, "UNAUTHENTICATED"},
		{"/api/v1/businesses/me", 401, "UNAUTHENTICATED"},
		{"/api/v1/businesses?position=admin", 400, "INVALID_REQUEST"},
		{"/api/v1/businesses?sort=nearest", 400, "INVALID_REQUEST"},
		{"/api/v1/businesses?sort=nearest&lat=-6.2&lng=106.8", 503, "DEPENDENCY_UNAVAILABLE"},
		{"/api/v1/businesses?sort=oldest", 503, "DEPENDENCY_UNAVAILABLE"},
		{"/api/v1/businesses", 503, "DEPENDENCY_UNAVAILABLE"},
		{"/api/v1/unknown", 404, "NOT_FOUND"},
	}
	for _, tt := range cases {
		t.Run(tt.path, func(t *testing.T) {
			res, err := app.Test(httptest.NewRequest(http.MethodGet, tt.path, nil))
			if err != nil {
				t.Fatal(err)
			}
			defer res.Body.Close()
			var body struct {
				Error struct{ Code string }
				Meta  struct {
					RequestID string `json:"request_id"`
				}
			}
			if err := json.NewDecoder(res.Body).Decode(&body); err != nil {
				t.Fatal(err)
			}
			if res.StatusCode != tt.status || body.Error.Code != tt.code || body.Meta.RequestID == "" {
				t.Fatalf("status = %d, error = %q, request ID = %q", res.StatusCode, body.Error.Code, body.Meta.RequestID)
			}
		})
	}
	mutating := []struct {
		method string
		path   string
	}{
		{http.MethodPost, "/api/v1/products/10000000-0000-4000-8000-000000000001/archive"},
		{http.MethodPost, "/api/v1/products/10000000-0000-4000-8000-000000000001/restore"},
		{http.MethodDelete, "/api/v1/products/10000000-0000-4000-8000-000000000001"},
		{http.MethodPatch, "/api/v1/businesses/me/payment-account"},
	}
	for _, tt := range mutating {
		t.Run(tt.method+" "+tt.path, func(t *testing.T) {
			res, err := app.Test(httptest.NewRequest(tt.method, tt.path, nil))
			if err != nil {
				t.Fatal(err)
			}
			defer res.Body.Close()
			if res.StatusCode != 401 {
				t.Fatalf("status = %d, want 401", res.StatusCode)
			}
		})
	}
}

func TestSupabaseVerifiesBearer(t *testing.T) {
	const userID = "10000000-0000-4000-8000-000000000001"
	authServer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/auth/v1/user" || r.Header.Get("apikey") != "test-key" || r.Header.Get("Authorization") != "Bearer valid-token" {
			w.WriteHeader(401)
			return
		}
		_, _ = w.Write([]byte(`{"id":"` + userID + `","email":"test@example.invalid","user_metadata":{"role":"admin"}}`))
	}))
	defer authServer.Close()
	auth := supabaseAuth{endpoint: authServer.URL + "/auth/v1/user", key: "test-key", client: &http.Client{Timeout: time.Second}}
	user, err := auth.Verify(t.Context(), "Bearer valid-token")
	if err != nil || user.ID != userID {
		t.Fatalf("verify = %v, err = %v", user, err)
	}
	if _, err := auth.Verify(t.Context(), "Bearer invalid"); err != errUnauthenticated {
		t.Fatalf("bad token: got %v", err)
	}
}

func TestPublicBusinessProjection(t *testing.T) {
	public := publicBusiness{Slug: "usaha-aman", businessInput: businessInput{Name: "Usaha Aman", City: "Semarang", Producer: true}}
	payload, err := json.Marshal(public)
	if err != nil {
		t.Fatal(err)
	}
	var fields map[string]any
	if err := json.Unmarshal(payload, &fields); err != nil {
		t.Fatal(err)
	}
	if len(fields) != 7 || fields["supplies_products"] != true || fields["name"] != "Usaha Aman" {
		t.Fatalf("unexpected public fields: %s", payload)
	}
}
