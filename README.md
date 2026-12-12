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
- Nama pemilik, nomor telepon, dan visibilitas nomor diatur melalui Pengaturan > Profil usaha. Nama tampil di detail profil publik. Nomor publik dapat dilihat tanpa login; nomor khusus mitra hanya diberikan kepada pemilik dan mitra aktif melalui API terautentikasi.
- Untuk melengkapi kontak pada dataset lomba, jalankan `go run ./backend/cmd/seed-owner-contacts` untuk memeriksa data, lalu tambahkan `-apply` untuk menyimpan. Runner mengisi bagian kontak yang kosong dengan nama contoh dan nomor contoh berupa angka berawalan `62`, mempertahankan kontak yang sudah ada, serta mengatur nomor contoh menjadi publik. Flag `-use-runtime-url` memakai `DATABASE_URL` secara eksplisit.
- Untuk mengisi demo Supabase, siapkan akun Auth `umkm@lokama.com` (atau `toko@example.invalid`), lalu jalankan `go run ./backend/cmd/seed-demo -apply` dari akar proyek. Runner memakai `MIGRATION_DATABASE_URL`, atau `DATABASE_URL` jika kosong, dengan izin mengisi `auth.users` dan schema `lokama`. Tanpa `-apply`, runner hanya memeriksa akun demo dan jumlah data.
- Seed menyiapkan enam UMKM publik, 18 produk, stok dan mutasinya, tiga kemitraan aktif, 60 struk campuran selama 30 hari terakhir, tagihan, setoran lunas/sebagian/menunggu konfirmasi, permintaan pasokan, peringatan kedaluwarsa, serta rencana ekspansi. Akun UMKM yang sudah ada tetap memakai nama, profil, dan kata sandinya. Lima pemilik usaha fiktif menggunakan alamat `example.invalid` tanpa kata sandi atau identitas login.
- Seed dapat dijalankan ulang tanpa menggandakan transaksi atau mengatur ulang stok; tanggal data awal tetap dipertahankan. Gunakan `EXPANSION_SANDBOX=true` untuk membuka fitur simulasi. Signup publik tidak memberikan akses calon mitra modal atau admin. Validasi seed dengan `node tests/integration/demo-seed.mjs` setelah dependensi integrasi dipasang.
- Tambahan demo Jabodetabek: jalankan `go run ./backend/cmd/seed-jabodetabek` untuk memeriksa rencana, atau tambahkan `-apply -verify-login` untuk membuat 25 akun demo, 25 UMKM publik, 150 produk dengan stok, 300 transaksi, dan 25 peluang kemitraan. Fixture berada di `database/seeds/jabodetabek.json` dan `jabodetabek-products.json`, dengan satu produk khas tambahan per usaha di `regional-specialties.json`; setiap usaha memiliki 1–2 tetangga dalam radius 2 km di sembilan kelompok wilayah. Koordinat merupakan lokasi simulasi, bukan alamat usaha nyata.
- Akun tambahan memakai format singkat `raihan@lokama.com` dan kata sandi demo bersama `demo1234`, sesuai kebutuhan pengujian. Alamat tersebut hanya identitas akun demo Lokama, bukan kotak email yang disediakan. Runner memakai Supabase Admin API dengan kredensial server, mengonfirmasi akun demo tanpa mengirim email, dan menandainya dengan `app_metadata.lokama_demo_batch`. Akun lain dan pengaturan verifikasi signup publik tidak diubah. Daftar akun dibuat di `output/demo/akun-jabodetabek.csv`. Jalankan `node tests/integration/jabodetabek-seed.mjs` untuk memverifikasi fixture, mutasi stok, dan keamanan pengulangan seed.
- Perluasan Sumatra, Jawa, Bali, dan Lombok: jalankan runner yang sama dengan `-region nusantara -target-public 65 -apply -verify-login`. Fixture `database/seeds/nusantara.json` menambah 34 UMKM, 204 produk dan 408 transaksi; 28 usaha tambahan berada di kategori fesyen, kerajinan, rumah tangga, atau lainnya. Setiap usaha memiliki satu tetangga dalam radius 2 km di 17 kelompok kota. Target 65 menghitung profil publik untuk direktori/peta; profil privat pengguna tetap dipertahankan. `-target-total` tersedia jika ingin memeriksa jumlah seluruh profil, termasuk privat.
- Akun Nusantara juga memakai format `nama@lokama.com` dengan kata sandi yang sama dan marker `nusantara-v1`; daftar tersedia di `output/demo/akun-nusantara.csv`. Kedua wilayah menggunakan seed SQL bersama dengan namespace ID yang terpisah, sehingga seed ulang tidak menggandakan stok atau transaksi. Uji perluasan dengan `node tests/integration/jabodetabek-seed.mjs nusantara`.
- Untuk memperpendek email akun demo lama, jalankan `go run ./backend/cmd/seed-jabodetabek -shorten-emails -verify-login` lalu ulangi dengan `-region nusantara`. Runner memeriksa marker dan benturan alamat sebelum memperbarui satu batch melalui Admin API. ID pengguna, password, kepemilikan usaha, katalog dan transaksi dipertahankan; tidak ada email konfirmasi yang dikirim. Jangan gabungkan `-shorten-emails` dengan `-apply`. Pengulangan migrasi akan melewati alamat yang sudah diperbarui.

## Demo kerja sama dua akun

Pada proyek demo yang sudah disiapkan, gunakan halaman **Masuk** dengan password `demo1234`:

| Akun | Email | Peran dalam kerja sama |
| --- | --- | --- |
| Toko Roti | `umkm@lokama.com` | Toko penerima titipan dan pencatat penjualan |
| Brownies Bu Rina | `burina@lokama.com` | Produsen pengirim brownies dan penerima setoran |

Buka akun toko di browser biasa dan akun Bu Rina di browser lain atau jendela incognito agar sesi terpisah. Keduanya sudah memiliki kerja sama aktif untuk Brownies Cokelat. Harga jual Rp24.000 per kotak, bagian produsen Rp18.000, dan margin toko Rp6.000. Data contoh mencakup pengiriman, penjualan, tagihan, dan permintaan pasokan; jumlah serta status berubah saat tim bertransaksi.

1. Di kedua akun, buka **Kemitraan** untuk melihat mitra dan kesepakatan yang sama.
2. Di akun Bu Rina, buka **Konsinyasi → Pengiriman** dan kirim stok brownies. Di akun toko, buka halaman yang sama untuk mengonfirmasi penerimaan.
3. Di akun toko, buka **Kasir**, jual brownies titipan, lalu periksa **Riwayat transaksi**. Lihat perubahan stok serta laporan dari kedua akun.
4. Di akun Bu Rina, buka **Setoran** untuk menerbitkan tagihan atas penjualan yang belum ditagihkan. Di akun toko, laporkan setoran, lalu kembali ke akun Bu Rina untuk mengonfirmasinya.
5. Di akun toko, buka **Konsinyasi → Pasokan** untuk meminta tambahan stok. Akun Bu Rina dapat menindaklanjuti permintaan tersebut.

Akun `investor@lokama.com` tetap terpisah untuk demo mitra modal. Seed memakai email baru Bu Rina dan tetap mengenali email demo lama tanpa menggandakan usaha atau transaksi. Seed SQL tidak membuat password maupun identitas login Supabase.

Untuk riwayat chat contoh, jalankan `go run ./backend/cmd/seed-chat -apply` setelah migrasi dan akun demo siap. Tambahkan `-use-runtime-url` bila ingin memakai `DATABASE_URL`. Seed menambah delapan pesan Toko Roti–Bu Rina serta delapan pesan UMKM–investor dalam rencana simulasi penambahan etalase Toko Roti. Akun `umkm@lokama.com` melihatnya di Chat (tab Mitra dan Investor), sedangkan `investor@lokama.com` melihat percakapan yang sama di Diskusi. Pengulangan seed mempertahankan pesan dan status baca yang sudah ada.

Halaman Kemitraan memiliki tab Mitra Aktif, Pengajuan, Peluang Kemitraan, Rekomendasi Mitra, dan Kondisi Mitra. Detail mitra menampilkan Ringkasan, Produk, Kesepakatan, serta Riwayat dari kerja sama yang dipilih. Pengajuan baru memakai tiga langkah: Data Pengajuan, Detail Produk, dan Konfirmasi; setiap produk menghasilkan satu pengajuan. Usulan harga bersifat opsional dan dicantumkan pada pesan, sementara harga final mengikuti kesepakatan bersama.

Nama, kategori, dan foto usaha memakai profil toko yang sama di setiap halaman. Saldo setoran mencakup penjualan yang belum ditagihkan, dikurangi pembayaran yang sudah dikonfirmasi. Data pengajuan, kemitraan, pengiriman, pasokan, tagihan, dan notifikasi diperbarui otomatis setiap 15 detik selama halaman aktif. Untuk tombol Hubungi Mitra, pastikan migrasi `0013_partner_chat.sql` sudah diterapkan; akses percakapan dibatasi pada mitra yang terhubung.

## Uji dan deploy

Jalankan go test ./..., go vet ./..., dan npm run build --prefix frontend. Untuk regresi lintas modul, pasang dependensi tests/integration, bangun backend ke direktori temporer, lalu jalankan node tests/integration/business-flow.mjs dengan path executable. Suite memakai PostgreSQL dan layanan Auth/Storage tiruan di localhost.

Handler Go untuk Vercel berada di api/index.go. Hubungkan repo dengan root project pada akar repo, isi variabel backend dan VITE_ melalui pengaturan Vercel, lalu uji URL preview untuk deep link, endpoint /api/v1/ready, email Auth, dan transaksi fiktif. Tinjau akses bucket dan gunakan kredensial runtime khusus sebelum membuka preview ke publik.
