# Lokama

Lokama membantu produsen dan toko UMKM membangun saluran distribusi melalui konsinyasi. Rincian produk tersedia di PRD_Lokama.md dan build.md pada folder proyek.

## Jalankan lokal

1. Siapkan Go sesuai go.mod dan Node.js 24.
2. Salin backend/.env.example ke backend/.env dan frontend/.env.example ke frontend/.env. File .env yang berisi konfigurasi lokal diabaikan oleh Git.
3. Pada Supabase development, jalankan file database/migrations dalam urutan nama. Gunakan koneksi migrasi langsung atau session pooler.
4. Buat database login khusus backend dengan keanggotaan role lokama_app. Isi DATABASE_URL di backend/.env dengan login tersebut dan aktifkan TLS. Backend membatasi pool dan menggunakan koneksi tanpa prepared statement yang tersimpan, sesuai mode transaction pooler.
5. Isi URL proyek dan publishable key Supabase pada kedua file .env. Daftarkan URL lokal dan URL preview untuk redirect /app dan /atur-kata-sandi pada pengaturan Supabase Auth.
6. Dari root repo, jalankan go run ./backend/cmd/server. Pada terminal kedua, jalankan npm ci --prefix frontend dan npm run dev --prefix frontend.

Vite meneruskan request /api/v1 ke Fiber di port 8080. React menggunakan konfigurasi publik dari frontend/.env. Simpan kredensial Postgres di backend/.env.

## Alur yang tersedia

- Pendaftaran, masuk, pemulihan kata sandi, dan keluar melalui Supabase Auth.
- Buat profil privat, ubah profil, terbitkan, atau sembunyikan dari direktori.
- Kelola katalog produk sendiri dengan SKU unik per usaha dan arsip produk.
- Cari usaha dan produk publik dengan filter. Peta hanya menampilkan titik perkiraan yang dipilih dan dipublikasikan pemilik.

- Publikasikan peluang, ajukan kerja sama, dan aktifkan kesepakatan setelah dua pihak menyetujui versi yang sama.
- Catat stok per batch, pengiriman, penerimaan sebagian, dan riwayat mutasi milik pihak terkait.

- Posting kasir campuran, struk, koreksi dengan persetujuan produsen, retur, dan rekonsiliasi atas kekurangan stok.
- Terbitkan tagihan dari penjualan titipan, laporkan setoran sebagian, dan konfirmasi pembayaran oleh produsen.

- Pantau laporan usaha, rekomendasi toko, kedaluwarsa, kondisi kemitraan, dan pemenuhan pasokan.
- Impor CSV atau XLSX dengan pratinjau dan konfirmasi atomik.
- AI Analis menggunakan angka dari laporan. AI Pencatatan menyiapkan draf stok awal yang perlu dikonfirmasi.

Untuk mengaktifkan model, isi AI_PROVIDER=openai, AI_MODEL dan AI_API_KEY pada backend/.env, kemudian aktifkan flag AI_RECORD_ENABLED atau AI_ANALYZE_ENABLED. Tanpa provider, halaman analisis tetap menampilkan ringkasan laporan dan stok tetap bisa dicatat manual.

## Validasi dan deploy

Jalankan go test ./..., go vet ./..., dan npm run build --prefix frontend. Handler Vercel berada di api/index.go. Gunakan root repo untuk proyek Vercel dan atur variabel lewat dashboard deployment. Verifikasi rewrite SPA, endpoint API, email Auth, dan koneksi pooler di preview. Tes browser lokal dapat memakai database dan layanan Auth uji.
