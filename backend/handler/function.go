package handler

import (
	"net/http"
	"sync"

	"github.com/firmanizzani/Lokama/backend/internal/server"
	"github.com/gofiber/fiber/v3/middleware/adaptor"
)

var functionHandler = sync.OnceValue(func() http.Handler {
	app, err := server.FromEnvironment()
	if err != nil {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusServiceUnavailable)
			_, _ = w.Write([]byte(`{"error":{"code":"DEPENDENCY_UNAVAILABLE","message":"Layanan belum tersedia."}}`))
		})
	}
	return adaptor.FiberApp(app)
})

func ServeHTTP(w http.ResponseWriter, r *http.Request) {
	r.RequestURI = r.URL.RequestURI()
	functionHandler().ServeHTTP(w, r)
}
