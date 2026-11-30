package devserver

import (
	"errors"
	"log"
	"os"

	"github.com/firmanizzani/Lokama/backend/internal/server"
	"github.com/joho/godotenv"
)

func Run() {
	err := godotenv.Load("backend/.env")
	if errors.Is(err, os.ErrNotExist) {
		err = godotenv.Load(".env")
	}
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		log.Fatal("Gagal membaca konfigurasi backend/.env")
	}
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	app, err := server.FromEnvironment()
	if err != nil {
		log.Fatal(err)
	}
	log.Fatal(app.Listen("127.0.0.1:" + port))
}
