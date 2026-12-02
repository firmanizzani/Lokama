# Frontend Lokama

React, TypeScript, React Router, TanStack Query, dan Vite.

## Struktur sumber

```text
src/
  main.tsx                    # Entry point dan urutan pemuatan CSS
  app/
    App.tsx                   # Daftar route dan pemuatan halaman lazy
    Providers.tsx             # Query client, sesi akun, dan browser router
    layouts/SiteLayout.tsx    # Kerangka halaman publik dan ruang kerja
  features/
    auth/                     # Masuk, daftar, pemulihan, sesi, dan pesan error
    business/                 # Pengelolaan profil dan produk usaha
    discovery/                # Direktori, katalog publik, dan detail UMKM
    expansion/                # Ekspansi, diskusi, serta dashboard mitra modal
    insights/                 # Laporan, rekomendasi, AI, dan impor
    inventory/                # Retur, rekonsiliasi, dan koreksi stok
    map/                      # Peta, CSS peta, dan data geografis
    marketing/                # Beranda, cara kerja, dan informasi Lokama
    partnerships/             # Peluang, pengajuan, kesepakatan, dan pengiriman
    platform/                 # Notifikasi, moderasi, dan admin
    sales/                    # Kasir, riwayat, struk, dan setoran
    workspace/                # Navigasi usaha, ringkasan, grafik, dan CSS ruang kerja
  shared/
    components/               # Brand, Notice, media, status hasil, pilihan kategori
    hooks/                    # Query privat dan aksi API yang dipakai lintas fitur
    lib/                      # HTTP client, tipe data, kategori, dan aset publik
  styles/
    base.css                  # Fondasi, token, dan gaya dasar
    public.css                # Gaya halaman publik
```

## Menempatkan perubahan

- Simpan halaman, logika, dan aset khusus suatu fitur di folder fitur tersebut.
- Gunakan `shared` hanya untuk kode yang memang dipakai beberapa fitur. Kode di `shared` tidak mengimpor dari `app` atau `features`.
- Routing berada di `app/App.tsx`; halaman fitur tidak mengimpor file routing.
- Pertahankan urutan CSS global di `main.tsx`: `base.css`, `workspace.css`, lalu `public.css`. CSS peta dan investor tetap dimuat bersama fiturnya.
- Gunakan import langsung ke file yang diperlukan. Hindari file re-export yang hanya menyembunyikan lokasi implementasi.
- Aset yang diakses lewat URL `/images/...` tetap berada di `public/images`.

## Pemeriksaan

Jalankan dari akar repositori:

```powershell
npm run typecheck --prefix frontend
npm run build --prefix frontend
node tests/integration/signup-errors.mjs
npm run format:check --prefix frontend
```

Untuk pengembangan: `npm run dev --prefix frontend`. Konfigurasi akun dan URL backend berada di `frontend/.env`; formatnya tersedia di `.env.example`.

## Format kode

Jalankan `npm run format --prefix frontend` untuk merapikan seluruh kode frontend. Prettier menggunakan lebar baris 100 karakter, indentasi dua spasi, serta satu atribut JSX per baris saat elemen memakai beberapa atribut. CSS ditulis dengan setiap deklarasi pada baris tersendiri. Konfigurasi editor yang mendukung EditorConfig mengikuti pengaturan di `.editorconfig`.

`npm run format:check --prefix frontend` memeriksa konsistensi tanpa mengubah file. Hasil build, dependensi, aset publik, dan lockfile tidak diformat ulang.
