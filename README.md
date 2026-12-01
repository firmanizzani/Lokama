# Lokama

Lokama membantu produsen dan toko UMKM membangun saluran distribusi melalui konsinyasi. Rincian produk tersedia di PRD_Lokama.md dan build.md pada folder proyek.

## Jalankan lokal

1. Siapkan Go sesuai go.mod dan Node.js 24.
2. Salin backend/.env.example ke backend/.env dan frontend/.env.example ke frontend/.env. Kedua file .env lokal diabaikan oleh Git.
3. Isi SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY dan DATABASE_URL di backend/.env. Gunakan publishable atau anon key pada VITE_SUPABASE_ANON_KEY di frontend/.env. Isi juga VITE_SUPABASE_URL dengan URL proyek yang sama.
4. Untuk migrasi, isi MIGRATION_DATABASE_URL dengan koneksi langsung atau session pooler yang punya izin migrasi. Jalankan go run ./backend/cmd/migrate untuk memeriksa skema, lalu go run ./backend/cmd/migrate -apply untuk menerapkan migrasi berurutan. Runner mencatat checksum setiap migrasi.
5. Untuk runtime, buat login PostgreSQL dengan keanggotaan role lokama_app dan pakai TLS. Simpan koneksi login tersebut pada DATABASE_URL. Backend memakai pgx tanpa prepared statement tersimpan agar sesuai dengan transaction pooler.
6. Daftarkan redirect /app dan /atur-kata-sandi untuk URL lokal dan preview dalam pengaturan Supabase Auth. Dari folder backend, jalankan go run . (atau go run ./backend dari akar proyek). Pada terminal kedua di akar proyek, jalankan npm ci --prefix frontend dan npm run dev --prefix frontend.

Vite meneruskan /api/v1 ke Fiber di port 8080. Tabel aplikasi berada di schema lokama. Pilih schema itu di Table Editor Supabase. Kategori awal dimasukkan oleh migrasi. Profil dan produk muncul setelah akun masuk dan menyimpan data.

## Alur

- Buat akun dan usaha, terbitkan profil, kelola katalog, lalu temukan calon mitra di direktori atau peta.
- Buat peluang, ajukan kemitraan, lalu aktifkan kesepakatan setelah kedua pihak menyetujui versi yang sama.
- Catat stok batch, kirim produk, konfirmasi penerimaan sebagian, dan lihat saldo dalam perjalanan.
- Catat kasir campuran, cetak struk, kelola koreksi, retur, dan rekonsiliasi. Terbitkan tagihan dari penjualan titipan dan konfirmasi setoran yang dilaporkan.
- Pantau laporan, kedaluwarsa, kesehatan kemitraan, rekomendasi mitra, dan pemenuhan pasokan. Impor produk sendiri lewat CSV atau XLSX dengan pratinjau.
- Susun rencana ekspansi simulasi, catat minat dan hasil diskusi privat, serta berikan atau cabut izin laporan.
- Tinjau notifikasi dan laporkan profil ke admin. Role admin ditetapkan melalui pengelolaan database internal.

## Konfigurasi opsional dan data demo

- Untuk AI, isi AI_PROVIDER=openai, AI_MODEL, dan AI_API_KEY di backend. Aktifkan AI_RECORD_ENABLED atau AI_ANALYZE_ENABLED per kebutuhan. AI Pencatatan saat ini menyiapkan draf stok awal. Tanpa model, analisis menggunakan ringkasan laporan dan stok dapat dicatat manual.
- Isi SUPABASE_STORAGE_SERVER_CREDENTIAL dengan secret key Supabase di backend/.env dan pada variabel backend Vercel. Migrasi menyiapkan bucket privat lokama-images untuk foto profil dan produk serta lokama-payment-evidence untuk bukti setoran.
- Unggah foto profil dari Pengaturan > Profil usaha dan foto produk dari Tambah produk atau Edit. Foto menerima JPG, PNG, atau WebP sampai 2 MB. Foto tampil di direktori dan katalog sesuai visibilitas profil dan produk. Tautan gambar dan bukti setoran berlaku dua menit.
- Untuk mengisi demo Supabase, siapkan akun Auth `umkm@lokama.com` (atau `toko@example.invalid`), lalu jalankan `go run ./backend/cmd/seed-demo -apply` dari akar proyek. Runner memakai `MIGRATION_DATABASE_URL`, atau `DATABASE_URL` jika kosong, dengan izin mengisi `auth.users` dan schema `lokama`. Tanpa `-apply`, runner hanya memeriksa akun demo dan jumlah data.
- Seed menyiapkan enam UMKM publik, 18 produk, stok dan mutasinya, tiga kemitraan aktif, 60 struk campuran selama 30 hari terakhir, tagihan, setoran lunas/sebagian/menunggu konfirmasi, permintaan pasokan, peringatan kedaluwarsa, serta rencana ekspansi. Akun UMKM yang sudah ada tetap memakai nama, profil, dan kata sandinya. Lima pemilik usaha fiktif menggunakan alamat `example.invalid` tanpa kata sandi atau identitas login.
- Seed dapat dijalankan ulang tanpa menggandakan transaksi atau mengatur ulang stok; tanggal data awal tetap dipertahankan. Gunakan `EXPANSION_SANDBOX=true` untuk membuka fitur simulasi. Signup publik tidak memberikan akses calon mitra modal atau admin. Validasi seed dengan `node tests/integration/demo-seed.mjs` setelah dependensi integrasi dipasang.

## Uji dan deploy

Jalankan go test ./..., go vet ./..., dan npm run build --prefix frontend. Untuk regresi lintas modul, pasang dependensi tests/integration, bangun backend ke direktori temporer, lalu jalankan node tests/integration/business-flow.mjs dengan path executable. Suite memakai PostgreSQL dan layanan Auth/Storage tiruan di localhost.

Handler Go untuk Vercel berada di api/index.go. Hubungkan repo dengan root project pada akar repo, isi variabel backend dan VITE_ melalui pengaturan Vercel, lalu uji URL preview untuk deep link, endpoint /api/v1/ready, email Auth, dan transaksi fiktif. Tinjau akses bucket dan gunakan kredensial runtime khusus sebelum membuka preview ke publik.
