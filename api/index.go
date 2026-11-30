package handler

import (
	"net/http"

	"github.com/firmanizzani/Lokama/backend/handler"
)

func Handler(w http.ResponseWriter, r *http.Request) {
	handler.ServeHTTP(w, r)
}
