# Lokama

Lokama membantu produsen dan toko UMKM membangun saluran distribusi melalui konsinyasi. Rincian produk tersedia di PRD_Lokama.md dan build.md pada folder proyek.

## Fondasi backend

Go Fiber menyajikan REST API dari /api/v1. Supabase Auth memverifikasi access token melalui endpoint pengguna. Postgres menyimpan role akun dan profil usaha. Akun baru memulai sebagai pengelola UMKM dan bisa membuat satu profil. Profil dibuat privat dan bisa dipublikasikan oleh pemilik. Direktori menampilkan data publik dari akun yang aktif dan dapat difilter berdasarkan nama usaha, kota, atau jenis kemitraan.

## Jalankan lokal

1. Siapkan Go sesuai go.mod.
2. Untuk menggunakan fitur akun, jalankan database/migrations/0001_foundation.sql sekali pada proyek Supabase development melalui koneksi migrasi langsung atau session pooler.
3. Buat login PostgreSQL khusus backend dan berikan keanggotaan role lokama_app. Gunakan kredensial login tersebut dalam DATABASE_URL dengan TLS. Backend memakai pool terbatas dan menonaktifkan prepared statement tersimpan untuk transaction pooler.
4. Set DATABASE_URL, SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY pada environment proses. Daftar variabel tersedia di .env.example.
5. Jalankan go run ./backend/cmd/server. Server lokal berjalan di http://127.0.0.1:8080.

| Endpoint | Fungsi |
| --- | --- |
| GET /api/v1/health | Periksa proses Fiber |
| GET /api/v1/ready | Periksa koneksi database |
| GET /api/v1/me | Akun dan profil dari access token |
| GET /api/v1/businesses/me | Profil privat milik akun |
| POST /api/v1/businesses | Buat profil dengan Idempotency-Key UUID |
| POST /api/v1/businesses/me/publish | Publikasikan profil dengan expected_version |
| GET /api/v1/businesses | Direktori dengan filter q, city, position dan cursor |
| GET /api/v1/businesses/{slug} | Detail publik |

Jalankan go test ./... dan go vet ./... untuk validasi backend. Handler Go untuk Vercel tersedia di api/index.go. Rewrite, autentikasi Supabase dan koneksi pooler masih perlu diuji pada lingkungan preview.
