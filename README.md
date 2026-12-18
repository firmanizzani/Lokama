<div align="center">

<img src="frontend/public/images/lokama-logo.png" alt="Logo Lokama" width="88" />

# Lokama

### Ekosistem Kemitraan dan Operasional UMKM

Temukan mitra titip jual, kelola stok, catat penjualan, dan pantau setoran dalam satu platform.

**SWE Ball Knowledge · TECHCOMFEST 2027**

[Akses Aplikasi](https://lokamahub.vercel.app) · [Panduan Teknis](#panduan-teknis)

</div>

---

## Lomba dan Tim

| Keterangan | Detail |
| --- | --- |
| Kompetisi | Web Application Competition TECHCOMFEST 2027 |
| Subtema | Economy & Digital Empowerment (UMKM/Ekonomi Kreatif) |
| SDG terkait | SDG 8 — Decent Work and Economic Growth |
| Tim | **SWE Ball Knowledge** |

| Peran | Nama |
| --- | --- |
| Ketua | **Muhammad Firman Izzani** |
| Anggota | **Ibnu Ahmad Fauzan** |
| Anggota | **Muhammad Syarif Hidayah** |

## Mengapa Lokama?

Produsen lokal membutuhkan toko untuk menjangkau pelanggan. Toko membutuhkan produk yang sesuai dengan pasar mereka. Setelah kerja sama titip jual berjalan, kedua pihak perlu menyepakati harga, melacak barang, dan mencocokkan hasil penjualan dengan setoran.

Lokama menghubungkan pencarian mitra dengan pencatatan operasional bersama. Produsen dapat menemukan toko penerima titipan, sementara toko dapat menjual produk sendiri dan titipan melalui kasir yang sama. Pergerakan stok, hak produsen, serta pembayaran tercatat dalam alur yang dapat ditelusuri.

Kontribusi yang dituju sejalan dengan subtema digitalisasi UMKM:

- **Memperluas akses pasar** melalui direktori, katalog produk, peta, dan peluang kemitraan.
- **Meningkatkan efisiensi operasional** melalui pengelolaan barang, penjualan, dan setoran yang saling terhubung.
- **Mendukung transparansi kerja sama** melalui kesepakatan dua pihak dan konfirmasi pembayaran.

## Fitur Utama

| Fitur | Manfaat |
| --- | --- |
| **Direktori dan peta** | Menemukan usaha, produk, dan calon mitra berdasarkan kategori serta wilayah. |
| **Kemitraan** | Mengajukan kerja sama dan menyepakati harga serta pembagian hasil. Kedua pihak menyetujui versi kesepakatan yang sama sebelum aktivasi. |
| **Produk dan persediaan** | Mengelola stok per batch, mutasi, rekonsiliasi, serta tanggal kedaluwarsa. |
| **Konsinyasi** | Mencatat pengiriman, penerimaan sebagian atau seluruh barang, permintaan stok, dan retur. |
| **Kasir** | Menjual produk sendiri dan titipan sekaligus, menghitung pembagian hasil, serta menyimpan struk dan koreksi transaksi. |
| **Setoran dan laporan** | Membentuk tagihan dari penjualan titipan, mencatat pembayaran, mengonfirmasi penerimaan, dan meninjau kinerja berdasarkan periode. |
| **Loka AI** | Pencatatan dan analisis dalam satu panel chat. Kemampuan mengikuti konfigurasi backend, dengan draf perubahan data untuk ditinjau pengguna. |
| **Peluang ekspansi** | Membagikan rencana usaha, berdiskusi dengan calon investor, dan memberikan akses ringkasan laporan sesuai izin. |
| **Komunikasi dan admin** | Chat mitra, notifikasi, bantuan, pelaporan konten, serta moderasi dan pemantauan aktivitas platform. |

## Peran Pengguna

- **Pengunjung** dapat menjelajahi direktori, produk, peta, dan peluang publik.
- **Pengelola UMKM** mengelola operasional dan kemitraan. Satu usaha dapat menjadi produsen sekaligus penerima titipan.
- **Calon investor** meninjau rencana ekspansi, berdiskusi, dan meminta akses laporan.
- **Admin** menangani moderasi, dukungan pengguna, dan pemantauan aktivitas.

## Akun Demo

Gunakan satu akun sesuai peran pada [halaman masuk Lokama](https://lokamahub.vercel.app/masuk).

| Peran    | Email                 | Kata sandi |
| -------- | --------------------- | ---------- |
| UMKM     | `umkm@lokama.com`     | `demo1234` |
| Investor | `investor@lokama.com` | `demo1234` |
| Admin    | `admin@lokama.com`    | `demo1234` |


## Teknologi

| Bagian | Teknologi |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, React Router, TanStack Query |
| Antarmuka | Tailwind CSS, Radix UI, Lucide, Motion |
| Backend | Go 1.26, Fiber v3, pgx v5 |
| Data, akun, dan berkas | Supabase PostgreSQL, Auth, dan Storage |
| Email autentikasi | Brevo melalui Custom SMTP Supabase |
| Peta dan alamat | Leaflet, OpenStreetMap, Geoapify jika key dikonfigurasi, serta Photon |
| AI opsional | OpenAI atau Gemini sesuai konfigurasi backend |
| Hosting | Vercel |

Frontend mengakses API Go melalui `/api/v1`. Backend menerapkan otorisasi dan aturan bisnis sebelum mengakses database serta media. Frontend dan backend tersedia dalam **satu monorepo** untuk memudahkan peninjauan kode.

## Cakupan dan Aset

Dataset pengujian dan gambar ilustrasi digunakan untuk memperagakan alur aplikasi. Ekspansi mencakup simulasi penjajakan kerja sama. Pemrosesan investasi dan transfer modal berada di luar cakupan implementasi saat ini.

Sebagian gambar katalog dibuat dengan bantuan AI. Catatan sumber dan pemetaannya tersedia di [dokumentasi gambar produk](database/seeds/product-images.md). Atribusi OpenStreetMap dan Geoapify disertakan pada fitur terkait. Tim bertanggung jawab atas implementasi, pengujian, dan penjelasan kode saat penjurian.

## Panduan Teknis

<details>
<summary><strong>Buka panduan instalasi, konfigurasi, pengujian, dan deployment</strong></summary>

### Menjalankan proyek

#### Prasyarat

- Go **1.26**, sesuai `go.mod`.
- Node.js **24** dan npm.
- Proyek Supabase dengan PostgreSQL, Auth, dan Storage.
- API key Geoapify untuk mengaktifkan penyedia autocomplete tersebut.
- Kredensial penyedia AI jika ingin mengaktifkan Loka AI.

#### 1. Siapkan konfigurasi

Jalankan dari direktori utama repositori. Buat salinan berkas konfigurasi menggunakan PowerShell:

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

| Berkas | Konfigurasi |
| --- | --- |
| `backend/.env` | Isi `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, dan `DATABASE_URL`. Untuk migrasi, isi `MIGRATION_DATABASE_URL` menggunakan koneksi direct atau session pooler yang memiliki izin migrasi. |
| `frontend/.env` | Isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` dari proyek yang sama. Gunakan `VITE_API_BASE_URL=/api/v1`. Tambahkan `VITE_GEOAPIFY_API_KEY` untuk autocomplete Geoapify. |

Gunakan kredensial database runtime dengan keanggotaan `lokama_app` dan koneksi TLS. Kredensial server disimpan pada backend. Berkas `.env` diabaikan Git. Batasi key Geoapify untuk origin lokal dan domain deployment yang digunakan.

#### 2. Terapkan migrasi

Tinjau daftar migrasi, lalu terapkan pada database pengembangan:

```sh
go run ./backend/cmd/migrate
go run ./backend/cmd/migrate -apply
```

Runner mencatat checksum dan menerapkan migrasi secara berurutan. Tabel aplikasi berada dalam skema `lokama`.

#### 3. Atur autentikasi dan integrasi

Tambahkan URL berikut pada daftar redirect Supabase Auth:

```text
http://localhost:5173/app
http://localhost:5173/atur-kata-sandi
```

Aktifkan konfirmasi email dan konfigurasi Custom SMTP di Supabase agar pendaftaran serta pemulihan kata sandi dapat mengirim email.

Konfigurasi tambahan tersedia di `backend/.env`:

- **Unggah media** menggunakan `SUPABASE_STORAGE_SERVER_CREDENTIAL`. Bucket yang digunakan adalah `lokama-images` dan `lokama-payment-evidence`.
- **Loka AI** menggunakan `AI_PROVIDER`, `AI_MODEL`, dan `AI_API_KEY`. Aktifkan kemampuan melalui `AI_RECORD_ENABLED` dan `AI_ANALYZE_ENABLED`.
- **Simulasi ekspansi** diaktifkan melalui `EXPANSION_SANDBOX=true`.

#### 4. Jalankan backend dan frontend

Buka terminal pertama untuk backend:

```sh
go run ./backend
```

Buka terminal kedua untuk frontend:

```sh
npm ci --prefix frontend
npm run dev --prefix frontend
```

Akses **[http://localhost:5173](http://localhost:5173)**. Vite meneruskan request `/api/v1` ke backend lokal pada port `8080`.

Endpoint `/api/v1/health` memeriksa respons API, sedangkan `/api/v1/ready` memeriksa kesiapan koneksi database.

### Pengujian

Jalankan pemeriksaan backend dan build frontend dari direktori utama:

```sh
go test ./...
go vet ./...
npm run build --prefix frontend
```

Pengujian integrasi alur bisnis menggunakan PostgreSQL tertanam serta layanan Auth dan Storage tiruan:

```sh
npm ci --prefix tests/integration
go build -o ./lokama-integration.exe ./backend
node tests/integration/business-flow.mjs ./lokama-integration.exe
```

Pengujian tersebut memakai port lokal `44071` dan `44072`.

Untuk menyiapkan data pengujian pada database khusus pengembangan, tinjau perintah di [backend/cmd](backend/cmd/) dan dataset di [database/seeds](database/seeds/). Perintah seed memerlukan akun Auth yang sesuai dan mengubah isi database ketika dijalankan dengan opsi penerapan.

### Deployment Vercel

1. Gunakan direktori utama repositori sebagai **Root Directory** proyek.
2. Ikuti konfigurasi build, direktori output, dan rewrite pada [vercel.json](vercel.json).
3. Isi environment variables backend dan frontend pada Vercel. Variabel `VITE_*` digunakan saat build sehingga pembaruannya memerlukan redeploy.
4. Terapkan migrasi pada proyek Supabase tujuan.
5. Atur Site URL serta redirect `/app` dan `/atur-kata-sandi` sesuai domain deployment.
6. Uji akses langsung ke halaman aplikasi, kesiapan API, pendaftaran, pemulihan kata sandi, dan pencarian alamat pada deployment.

### Struktur Repositori

```text
Lokama/
├── frontend/                 # Halaman publik dan dashboard setiap peran
├── backend/
│   ├── internal/server/      # Rute API, otorisasi, dan aturan bisnis
│   └── cmd/                  # Perintah migrasi dan pengisian data pengujian
├── api/                      # Entry point Go untuk Vercel
├── database/
│   ├── migrations/           # Migrasi PostgreSQL berurutan
│   └── seeds/                # Dataset dan catatan media pengujian
├── tests/                    # Pengujian unit dan integrasi
└── vercel.json               # Konfigurasi deployment
```


</details>

---

<div align="center">

**Lokama — SWE Ball Knowledge**

Web Application Competition · TECHCOMFEST 2027

</div>
