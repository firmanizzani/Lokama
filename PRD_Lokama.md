# PRD Lokama v2.0 — Product & Technical Specification

Dokumen kebutuhan produk untuk pembangunan aplikasi web kompetisi Techcomfest 2027, subtema Economy and Digital Empowerment.

| Informasi | Nilai |
| --- | --- |
| Nama produk | Lokama; menggantikan nama kerja TemuLapak |
| Versi | 2.0 (usulan pengembangan dari v1.0) |
| Tanggal | 30 November 2026 |
| Status | Draft siap review teknis; belum diuji atau disetujui sebagai skema final |
| Cakupan | Seluruh kebutuhan v1.0, desain data logis, API, transaksi, UI, pengujian, dan deployment |
| Pengguna dokumen | Tim produk, desain, frontend, backend, dan penguji |
| Format | Markdown; tidak dibuatkan PDF |

Lokama membantu UMKM menemukan mitra penjualan, menjalankan konsinyasi, serta mencatat penjualan produk sendiri dan titipan dalam satu aplikasi. Rekam usaha digunakan untuk analisis AI, evaluasi kemitraan, dan penyusunan rencana ekspansi. Penjajakan pendanaan pada versi lomba menggunakan simulasi dan belum memproses investasi nyata.

Dokumen ini menggantikan acuan nama dan cakupan pada PDF TemuLapak versi 1.0. PDF dan mockup lama tidak diubah. Perubahan paling baru yang harus dibawa ke implementasi adalah kasir campuran, penyederhanaan role, penambahan rekomendasi mitra, monitor kemitraan, peringatan kedaluwarsa, serta nama Lokama.

**Panduan baca:** bagian 1-9 menjelaskan produk dan pengalaman pengguna; bagian 10-12 memuat kebutuhan serta aturan bisnis; bagian 13-19 menjadi acuan data dan teknis; bagian 20-27 menjelaskan evaluasi, pengujian, pembangunan, risiko, dan keputusan terbuka.

**Navigasi cepat:**

- [Konsep dan fokus pengguna](#2-ringkasan-konsep).
- [Role dan akses](#5-role-dan-hak-akses).
- [Prioritas rilis](#6-ruang-lingkup-dan-urutan-rilis).
- [Halaman dan navbar](#7-arsitektur-informasi-dan-navigasi).
- [Arah desain](#8-landing-page-dan-sistem-visual).
- [24 kebutuhan fungsional](#10-kebutuhan-fungsional).
- [Status proses](#11-status-dan-perpindahan-utama).
- [Aturan uang dan kepemilikan](#12-aturan-keuangan-dan-kepemilikan).
- [AI dan evaluasi](#14-ai-dan-kualitas-data).
- [Keamanan dan batas pendanaan](#16-privasi-keamanan-dan-batas-pendanaan).
- [Stack dan deployment](#17-arsitektur-teknis).
- [22 skenario penerimaan](#21-skenario-penerimaan-lintas-modul).
- [Demo lomba](#22-data-dan-skenario-demo-lomba).
- [Urutan pembangunan](#23-tahapan-pelaksanaan-dan-gerbang-kualitas).
- [Keputusan yang masih terbuka](#25-keputusan-yang-masih-terbuka).

### Tambahan v2.0 — panduan implementasi

Bagian 1–27 dipertahankan dari PRD v1.0 sebagai baseline kebutuhan. Bagian 28–39 memperinci desain teknis sebagai **usulan implementasi**, bukan keputusan baru yang sudah disetujui. Nama brand resmi adalah **Lokama** (L kapital, tanpa titik). Nama tabel, rute dan identifier kode boleh memakai huruf kecil sesuai konvensi. AI Pencatatan dan AI Analis tetap dua fungsi terpisah. Jika tambahan teknis bertentangan dengan baseline, ikuti FR dan aturan bisnis v1.0 sampai tim menyetujui perubahan.

- [28. Arsitektur implementasi](#28-arsitektur-implementasi)
- [29. ERD dan kamus data](#29-erd-dan-kamus-data)
- [30. Integritas dan transaksi](#30-integritas-dan-transaksi)
- [31. Kontrak REST API](#31-kontrak-rest-api)
- [32. Spesifikasi halaman](#32-spesifikasi-halaman)
- [33. AI dan algoritma](#33-ai-dan-algoritma)
- [34. Otorisasi dan keamanan](#34-otorisasi-dan-keamanan)
- [35. Pengujian dan data demo](#35-pengujian-dan-data-demo)
- [36. Infrastruktur dan deployment](#36-infrastruktur-dan-deployment)
- [37. Backlog implementasi](#37-backlog-implementasi)
- [38. Matriks keterlacakan](#38-matriks-keterlacakan)
- [39. Keputusan teknis dan checklist rilis](#39-keputusan-teknis-dan-checklist-rilis)

## 1. Cara membaca keputusan

- **Disepakati:** keputusan eksplisit selama diskusi dan menjadi acuan produk.
- **Usulan implementasi:** detail yang diperlukan agar fitur dapat dibangun, tetapi belum diputuskan langsung oleh pemilik produk. Gunakan sebagai default yang dapat direvisi.
- **Ditunda:** tidak menjadi kewajiban rilis lomba.
- **Gerbang peluncuran:** syarat sebelum fitur tertentu digunakan oleh pengguna nyata.

Ketentuan stok, harga, pembayaran, akses data, dan hasil perhitungan wajib konsisten meskipun tampilan berubah. Pilihan desain dari gambar referensi merupakan arahan visual, bukan izin menyalin template, identitas, konten, atau klaim pencapaian pihak lain.

## 2. Ringkasan konsep

### 2.1 Pernyataan produk

**Lokama adalah platform kemitraan penjualan antar-UMKM dengan pengelolaan konsinyasi, kasir sederhana, AI pencatatan dan analisis, serta kesiapan ekspansi berbasis rekam usaha.**

Produsen mencari toko penerima titipan. Toko mencari produk untuk melengkapi dagangannya. Keduanya menyepakati harga dan aturan kerja sama, lalu mencatat penerimaan, penjualan, retur, selisih, dan setoran pada data kemitraan yang sama.

Toko tidak perlu memakai pencatat penjualan lain hanya untuk produk miliknya sendiri. Kasir mendukung produk sendiri dan produk titipan dalam satu transaksi, dengan pemisahan stok, hak produsen, dan bagian toko.

### 2.2 Fokus awal

- Produsen makanan kemasan dan toko lokal dalam satu wilayah.
- Barang titipan sudah berada secara fisik di toko sebelum dijual.
- Satu usaha dapat memproduksi barang sekaligus menerima titipan dari usaha lain.
- Satu akun pengelola per usaha untuk rilis awal.
- Aplikasi berbasis web yang responsif di ponsel, tablet, dan desktop.
- Penjualan konsumen dicatat di kasir; tidak ada marketplace konsumen atau checkout publik.

### 2.3 Alasan perluasan kasir

Pencatatan hanya untuk konsinyasi membuat toko harus memisahkan pekerjaan hariannya ke aplikasi lain. Kasir sederhana menyatukan pencatatan tanpa menjadikan Lokama sistem ERP atau akuntansi lengkap. Identitas utama produk tetap kemitraan konsinyasi.

## 3. Masalah dan hipotesis

| Masalah yang dituju | Perilaku produk | Bukti yang perlu dikumpulkan |
| --- | --- | --- |
| Produsen sulit mencari tempat menjual produk | Direktori, peta, peluang, dan rekomendasi mitra | Pengguna dapat menemukan kandidat yang memenuhi kebutuhannya |
| Toko tidak tahu produsen dan produk yang tersedia | Katalog kemitraan dan profil usaha | Toko memahami produk, wilayah layanan, dan ketentuan awal |
| Kesepakatan hanya melalui komunikasi terpisah | Kesepakatan dengan versi dan persetujuan dua pihak | Pengguna dapat menemukan harga, aturan retur, serta jadwal setor yang berlaku |
| Catatan barang dan setoran berbeda | Buku stok bersama, rekonsiliasi, koreksi, dan bukti | Selisih dapat ditelusuri dan ditutup tanpa menghapus riwayat |
| Produk sendiri dan titipan dicatat terpisah | Kasir campuran | Satu transaksi menghasilkan catatan stok serta kewajiban yang benar |
| Barang mendekati kedaluwarsa terlambat diketahui | Peringatan per batch bagi produsen dan toko | Barang relevan muncul pada daftar tindak lanjut |
| Pemilik sulit membaca kondisi usaha | Laporan dan AI analis dengan sumber data | Temuan sesuai angka sistem dan tidak membuka data usaha lain |
| Rencana ekspansi tidak mempunyai bukti terstruktur | Permintaan pasokan dan rencana ekspansi | Data aktual dan proyeksi dipisahkan serta asumsi mudah diperiksa |

Kebutuhan tersebut belum tervalidasi melalui wawancara. Penelitian sumber publik dan uji kegunaan dapat dilakukan sebagai langkah awal. Uji dengan teman tidak boleh diklaim membuktikan kebutuhan pasar. Tidak ada klaim peningkatan penjualan, pengurangan kerugian, atau keberhasilan pendanaan sebelum ada bukti yang sesuai.

## 4. Tujuan dan batas produk

### 4.1 Tujuan

1. Mengubah pencarian mitra menjadi kerja sama yang dapat dijalankan sampai setoran selesai.
2. Menyediakan catatan konsinyasi yang dipakai bersama dan dapat ditelusuri kedua pihak.
3. Menyatukan pencatatan penjualan produk sendiri dan titipan melalui satu kasir.
4. Menunjukkan risiko operasional melalui indikator kemitraan dan kedaluwarsa.
5. Mengurangi input manual dan membantu interpretasi data melalui AI yang terkendali.
6. Menghubungkan hasil operasional dengan permintaan tambahan serta rencana ekspansi.

### 4.2 Bukan tujuan rilis awal

- Marketplace B2C, keranjang publik, checkout pelanggan, dan pengelolaan ekspedisi.
- ERP, pembukuan penuh, perpajakan, payroll, pembelian pemasok, dan produksi berbasis resep.
- Forum, feed sosial, chat grup, serta komunitas lengkap.
- Paket hampers multi-UMKM atau pemenuhan dropship dari produsen.
- Prediksi laba pasti, penilaian kelayakan investasi, dan keputusan kredit otomatis.
- Penghimpunan modal, pembelian saham, kontrak investasi, escrow, pencairan modal, atau distribusi hasil investasi.
- Integrasi payment gateway, rekening bank, QRIS otomatis, dan POS perangkat keras.
- Mode offline dengan sinkronisasi transaksi.
- Akun staf terpisah, multi-cabang, dan satu pengguna mengelola banyak usaha.

## 5. Role dan hak akses

### 5.1 Role rilis awal

| Role | Kewenangan | Batas |
| --- | --- | --- |
| Pengelola UMKM | Mengelola satu usaha, produk, kemitraan, kasir, stok, setoran, AI, dan ekspansi | Tidak melihat data internal usaha lain |
| Calon mitra modal | Meninjau ringkasan ekspansi simulasi, meminta diskusi dan akses laporan | Tidak otomatis melihat transaksi atau data pribadi UMKM |
| Admin internal | Moderasi, laporan penyalahgunaan, pembatasan akun, bantuan | Bukan hakim sengketa atau pemberi persetujuan investasi |

Produsen dan toko adalah **posisi usaha dalam sebuah kemitraan**, bukan role login terpisah. Usaha A dapat menerima titipan dari B dan menitipkan produk sendiri ke C.

Pemilik dan staf digabung menjadi satu role Pengelola UMKM. Implementasinya adalah satu akun penanggung jawab per usaha, bukan anjuran berbagi kata sandi. Pendelegasian staf ditunda.

### 5.2 Matriks akses

| Data atau aksi | Pengelola usaha pemilik | Mitra terkait | Calon mitra modal | Admin |
| --- | --- | --- | --- | --- |
| Profil dan katalog publik | Kelola | Baca | Baca | Moderasi |
| Penjualan produk sendiri | Baca dan catat | Tidak | Tidak secara default | Akses bantuan terbatas bila diperlukan dan tercatat |
| Item konsinyasi pada transaksi campuran | Baca dan catat sebagai toko | Hanya item milik mitra tersebut | Tidak | Akses bantuan terbatas |
| Kesepakatan dan koreksi bersama | Ajukan dan setujui | Ajukan dan setujui sesuai pihak | Tidak | Tidak menyetujui atas nama pengguna |
| Tagihan dan setoran kemitraan | Sesuai pihak | Sesuai pihak | Hanya ringkasan yang secara khusus dibagikan | Akses bantuan terbatas |
| Analisis internal usaha | Baca | Tidak | Tidak secara default | Tidak sebagai akses rutin |
| Laporan ekspansi privat | Atur akses | Tidak otomatis | Hanya grant aktif yang disetujui | Akses bantuan terbatas |
| Akun atau konten bermasalah | Laporkan | Laporkan | Laporkan | Moderasi dengan alasan dan audit |

Semua pemeriksaan akses dilakukan backend, bukan hanya menyembunyikan tombol di frontend.

## 6. Ruang lingkup dan urutan rilis

Semua fitur inti yang disepakati tetap dalam target produk. Prioritas menentukan urutan pembangunan dan gerbang kualitas, bukan pembatalan diam-diam.

| Prioritas | Modul |
| --- | --- |
| P0 | Auth dan usaha; produk dan stok; direktori serta peta; peluang; pengajuan dan kesepakatan; pengiriman dan penerimaan; kasir campuran; retur, selisih, dan setoran; laporan dasar serta isolasi data |
| P1 | Rekomendasi mitra; monitor kemitraan; peringatan kedaluwarsa; AI teks dan AI analis; permintaan pasokan; notifikasi; impor produk; admin minimum |
| P2 | Rencana ekspansi, akses laporan, ruang diskusi, dan hasil diskusi simulasi |

Jika waktu tidak cukup, kurangi keluasan demo dan laporkan fitur yang belum selesai. Jangan menampilkan tombol seolah berfungsi jika belum diimplementasikan. Ekspansi menunggu operasional dan laporan stabil.

## 7. Arsitektur informasi dan navigasi

### 7.1 Navigasi publik

**Lokama | Beranda | Jelajahi | Kemitraan | Peta UMKM | Peluang Ekspansi | Tentang Kami | Masuk | Daftar UMKM**

| Menu | Isi |
| --- | --- |
| Beranda | Landing page |
| Jelajahi, dropdown | Direktori UMKM; katalog produk untuk kemitraan |
| Kemitraan, dropdown | Peluang kerja sama; cara kerja konsinyasi |
| Peta UMKM | Halaman peta tersendiri, bukan hero landing |
| Peluang Ekspansi | Ringkasan rencana simulasi yang disetujui untuk dibagikan |
| Tentang Kami | Tujuan, alur, dan batas layanan |
| Masuk atau Daftar UMKM | Auth serta onboarding |

Pada layar kecil, menu masuk ke drawer yang dapat diakses keyboard. Setelah login, tampilkan Dashboard dan menu akun. Pengguna yang sudah memiliki usaha tidak perlu melihat CTA pendaftaran usaha sebagai aksi utama.

### 7.2 Navigasi dashboard UMKM

- Ringkasan.
- Kasir.
- Produk dan Stok: produk sendiri, titipan masuk, titipan keluar, batch, impor.
- Kemitraan: pengajuan, mitra aktif, kesepakatan, kondisi kemitraan.
- Konsinyasi: pengiriman, penerimaan, penjualan, retur, rekonsiliasi.
- Setoran: kewajiban sebagai toko dan tagihan sebagai produsen.
- Laporan.
- AI Analis dan Catat dengan AI.
- Permintaan Pasokan.
- Ekspansi.
- Notifikasi dan Pengaturan.

Kasir adalah halaman untuk mencatat transaksi. Dashboard adalah ringkasan hasil dan tindak lanjut. Keduanya memakai data yang sama tanpa input ulang.

### 7.3 Daftar halaman dan usulan rute

| Halaman | Usulan rute |
| --- | --- |
| Beranda | `/` |
| Direktori, katalog, detail usaha | `/umkm`, `/produk`, `/umkm/:slug` |
| Peta | `/peta` |
| Peluang dan detail | `/kemitraan/peluang`, `/kemitraan/peluang/:id` |
| Cara kerja dan tentang | `/cara-kerja`, `/tentang` |
| Peluang ekspansi dan detail | `/ekspansi`, `/ekspansi/:id` |
| Auth | `/masuk`, `/daftar`, `/lupa-kata-sandi` |
| Onboarding | `/onboarding` |
| Ringkasan dan kasir | `/app`, `/app/kasir` |
| Produk, stok, dan impor | `/app/produk`, `/app/stok`, `/app/produk/impor` |
| Kemitraan dan detail | `/app/kemitraan`, `/app/kemitraan/:id` |
| Pengiriman, retur, rekonsiliasi | `/app/konsinyasi/pengiriman`, `/app/konsinyasi/retur`, `/app/konsinyasi/rekonsiliasi` |
| Setoran dan laporan | `/app/setoran`, `/app/laporan` |
| AI | `/app/ai` |
| Pasokan dan ekspansi | `/app/pasokan`, `/app/ekspansi` |
| Diskusi | `/app/diskusi/:id` |
| Pengaturan dan notifikasi | `/app/pengaturan`, `/app/notifikasi` |
| Area calon mitra modal | `/mitra-modal`, `/mitra-modal/diskusi` |
| Admin | `/admin` |

Rute adalah usulan implementasi. Dropdown tidak boleh berisi menu buntu. Semua aksi privat membawa pengguna ke login dan mengembalikannya ke tujuan awal setelah login berhasil.

## 8. Landing page dan sistem visual

### 8.1 Arah desain yang disepakati

Referensi terakhir memakai biru elektrik, indigo, lavender, sudut membulat, foto UMKM, dan gradasi lembut. Gunakan identitas **Lokama**, bukan TemuLapak atau nama produk referensi. Jangan kembali ke rancangan serif dan teal pertama.

Usulan token warna untuk implementasi:

| Peran | Warna |
| --- | --- |
| Primary | `#2454F5` |
| Indigo pendukung | `#4338DC` |
| Lavender | `#B7B5F5` |
| Teks utama | `#172B4D` |
| Latar | `#FFFFFF` dan `#F3F6FB` |
| Sukses | Hijau dengan kontras memadai |
| Peringatan dan kesalahan | Warna semantik disertai teks dan ikon, tidak hanya warna |

Hex biru, indigo, dan lavender adalah perkiraan arah visual dari referensi, bukan hasil sampel piksel. Gradasi boleh dipakai sebagai aksen hero dan CTA sesuai preferensi pengguna; area tabel serta formulir tetap tenang dan terbaca. Usulan font: Plus Jakarta Sans. Pilihan font final harus memeriksa lisensi dan keterbacaan.

### 8.2 Susunan landing

1. Navbar berfungsi.
2. Hero dua kolom, copy kiri dan foto atau ilustrasi UMKM kanan.
3. Pencarian usaha, produk, atau kota.
4. Dua jalur: Punya produk dan Punya toko. Keduanya mengarah ke kebutuhan awal, bukan memisahkan role akun permanen.
5. Contoh peluang kemitraan.
6. Cuplikan kasir campuran, konsinyasi, stok, dan setoran.
7. Rekomendasi mitra, kondisi kemitraan, dan kedaluwarsa.
8. Contoh AI pencatatan dan analis.
9. Penjelasan singkat rencana ekspansi simulasi.
10. CTA pendaftaran dan footer tentang, privasi, ketentuan, bantuan.

Usulan copy hero: **Perluas pasar, kelola toko, tumbuh bersama mitra.** Pendukung: **Temukan mitra titip jual, catat penjualan produk sendiri dan titipan, serta pahami perkembangan usahamu melalui Lokama.** CTA: Daftar UMKM dan Lihat Demo.

Tidak ada angka adopsi, testimoni, badge verifikasi, peningkatan penjualan, atau janji hasil tanpa dasar. Contoh UI diberi label Data contoh. Peta ada di halaman terpisah. Data fiktif tidak otomatis menjawab interpretasi panitia tentang larangan promosi; jangan mengklaim kepatuhan lomba yang belum dikonfirmasi.

## 9. Alur pengguna menyeluruh

### 9.1 Produsen membangun saluran penjualan

Daftar → lengkapi usaha → buat produk → cari toko/direktori/peta/rekomendasi → ajukan kemitraan → sepakati ketentuan → kirim batch → toko konfirmasi → pantau penjualan/retur → cocokkan selisih → konfirmasi setoran → tinjau analisis → tanggapi kebutuhan tambahan → susun rencana ekspansi jika diperlukan.

### 9.2 Toko menjalankan penjualan

Daftar → masukkan produk sendiri atau impor → pasang peluang mencari produk → sepakati kemitraan → terima titipan → lakukan satu transaksi kasir campuran → stok dan kewajiban terbarui → tangani kedaluwarsa/retur/selisih → bayar setoran di luar aplikasi dan catat → produsen konfirmasi → ajukan tambahan pasokan.

### 9.3 Penjajakan ekspansi simulasi

UMKM membuat rencana → memilih ringkasan yang dibagikan → calon mitra modal meminta diskusi → UMKM menerima atau menolak → memberi izin laporan tertentu → pesan, dokumen, dan jadwal pertemuan → hasil diskusi: perlu perbaikan, ditutup, atau lanjut pemeriksaan usaha. Tidak ada komitmen investasi, kontrak, atau pencairan.

## 10. Kebutuhan fungsional

Setiap ID di bagian ini adalah kebutuhan yang harus dapat diuji. Kriteria penerimaan menggunakan data contoh yang konsisten dan pemeriksaan dari sisi server.

### FR-01 Akun dan onboarding

- Login, pendaftaran email dan kata sandi, keluar, pemulihan kata sandi, serta verifikasi email menggunakan Supabase Auth.
- Pilihan Pengelola UMKM atau Calon Mitra Modal. Admin hanya ditetapkan melalui mekanisme internal.
- Pengelola melengkapi satu usaha; draft profil dapat disimpan sebelum dipublikasikan.
- Detail wajib usulan: nama usaha, kategori, kota/wilayah, penanggung jawab, dan kontak bisnis. Alamat lengkap tidak otomatis publik.
- Sesi kedaluwarsa menampilkan permintaan login tanpa membuat transaksi tersimpan dua kali.

**Penerimaan:** akun baru mencapai dashboard; email pemulihan tidak membocorkan keberadaan akun; pengguna tidak dapat menjadikan dirinya admin; satu pemilik tidak membuat duplikat usaha akibat klik ulang.

### FR-02 Profil usaha dan katalog

- Profil memuat nama, slug, deskripsi, kategori, area layanan, foto, kontak yang disetujui untuk publik, jam operasional opsional, dan status terbuka untuk kerja sama.
- Produk memuat pemilik asal, SKU internal, nama, foto, kategori, satuan, harga jual sendiri bila ada, status aktif, serta atribut masa simpan.
- Produk sendiri dapat privat atau ditawarkan ke mitra. Produk titipan tidak boleh diklaim sebagai produk milik toko.
- Katalog publik hanya berisi produk yang diizinkan pemilik untuk ditampilkan. Harga mitra terperinci dapat dibatasi ke pihak yang sedang bernegosiasi.
- Arsip produk tidak menghapus riwayat transaksi atau kewajiban.

**Penerimaan:** toko dapat mengelola produk sendiri dan melihat titipan tanpa mengubah identitas produsen; pengarsipan menutup penjualan baru sesuai stok dan aturan tetapi mempertahankan histori.

### FR-03 Impor banyak produk

- Usulan format awal: CSV dan XLSX satu sheet dengan kolom SKU, nama, kategori, satuan, harga, dan stok awal. Gambar ditambahkan terpisah.
- Sediakan file contoh kolom, pratinjau, validasi per baris, dan ringkasan sebelum konfirmasi.
- SKU dibandingkan dalam usaha yang sama; default tidak menimpa produk yang sudah ada. Baris duplikat ditolak dengan penjelasan.
- Impor hanya produk sendiri. Stok titipan masuk harus berasal dari penerimaan yang disepakati.
- Usulan batas awal 500 baris dan 5 MB; dapat disesuaikan setelah pengujian.
- Gagal validasi tidak menulis sebagian data tanpa penjelasan; usulan default satu konfirmasi bersifat atomik.

**Penerimaan:** dua usaha boleh memakai SKU sama; SKU ganda dalam satu usaha ditandai; mengirim konfirmasi impor ulang tidak menggandakan stok awal.

### FR-04 Direktori, pencarian, dan peta

- Direktori mencari nama usaha, produk, dan wilayah; filter kategori, posisi kemitraan, area, serta status menerima mitra.
- Pagination dan pencarian memiliki empty, loading, error, serta reset filter.
- Peta adalah halaman tersendiri dengan marker, daftar hasil, filter, popup profil, dan tombol membuka detail.
- Lokasi dipilih manual; izin lokasi perangkat opsional. Penolakan izin tidak menghalangi penelusuran wilayah.
- Usaha rumahan dapat memakai titik perkiraan area. Jarak ke titik perkiraan diberi label perkiraan, bukan alamat atau jarak rute pasti.
- Aturan public location dihormati di API, bukan hanya pada marker.
- Jika tile gagal, daftar usaha dan pencarian tetap dapat dipakai. Attribution penyedia peta ditampilkan.

**Penerimaan:** hasil filter konsisten antara daftar dan peta; usaha tersembunyi tidak bocor lewat koordinat; marker membuka profil yang sesuai; peta tidak memblokir dashboard.

### FR-05 Peluang kemitraan

- Pengelola memasang peluang Mencari produk atau Mencari toko.
- Isi: judul, kategori, wilayah, kapasitas/rentang kuantitas penerimaan, satuan, jadwal, dan persyaratan.
- Draft, terbit, ditutup, dan diarsipkan. Peluang tertutup tidak menerima pengajuan baru.
- Permintaan bisa dibuka dari peluang atau profil usaha.
- Penerbit tidak dapat mengajukan kemitraan ke usahanya sendiri.

**Penerimaan:** peluang yang sesuai ditemukan melalui filter; jumlah dan satuan jelas; perubahan peluang tidak otomatis mengubah kesepakatan yang sudah disetujui.

### FR-06 Rekomendasi mitra yang dapat dijelaskan

- Rekomendasi mempertimbangkan kategori produk, jarak/area layanan, kapasitas penerimaan, dan ketentuan awal yang dapat dibandingkan.
- Usulan awal memakai aturan deterministik, bukan model AI atau klaim peluang keberhasilan.
- Filter kelayakan lebih dahulu: usaha aktif, membuka kemitraan, bukan usaha sendiri, dan kategori relevan.
- Usulan ranking awal: kategori cocok, area layanan beririsan, kapasitas sesuai kuantitas yang diminta, lalu kedekatan geografis sebagai pembeda. Ketentuan belum terstruktur ditandai Perlu konfirmasi.
- Setiap rekomendasi menunjukkan alasan seperti Kategori sesuai, Menerima 30 pcs per minggu, atau Wilayah layanan beririsan.
- Data kapasitas atau lokasi yang kosong tidak boleh ditebak dan tidak menghasilkan label pasti cocok. Tidak perlu skor numerik semu.

**Penerimaan:** perubahan kategori/kapasitas memengaruhi hasil secara masuk akal; rekomendasi tidak menyertakan data privat atau usaha diblokir; alasan berasal dari atribut nyata dan dapat dibuka.

### FR-07 Pengajuan dan kesepakatan kemitraan

- Dua pihak memiliki identitas produsen dan toko untuk setiap kemitraan, meskipun usaha dapat berperan berbeda pada kemitraan lain.
- Pengajuan berisi produk, usulan jumlah, jadwal, dan catatan; tersedia komentar terarah dalam detail pengajuan.
- Kesepakatan per produk memuat harga setor, harga jual yang disetujui, bagian toko, satuan, jadwal setor, minimum titipan, ketentuan pengiriman, retur, rusak, hilang, dan penghentian.
- Usulan rilis awal: harga tetap dalam rupiah per unit; bagian toko = harga jual - harga setor dan harus tidak negatif. Skema persentase ditunda untuk menghindari ambiguitas pembulatan.
- Kedua pihak menyetujui versi yang sama. Jika isi berubah, persetujuan yang terdampak perlu diulang.
- Versi baru berlaku untuk batch/penerimaan baru. Batch lama tetap memakai versi lama, kecuali ada perubahan eksplisit yang disetujui dengan audit; perubahan retroaktif otomatis dilarang.
- Pengakhiran menutup titipan baru, tetapi sisa stok, retur, dan tagihan tetap wajib dapat diselesaikan.

**Penerimaan:** satu pihak tidak dapat mengaktifkan kesepakatan sendirian; harga baru tidak mengubah nilai penjualan lama; dua pengajuan tidak membuat kemitraan/produk aktif ganda tanpa penanganan eksplisit.

### FR-08 Pengiriman, penerimaan, dan batch

- Produsen memilih stok produk sendiri yang dialokasikan untuk dikirim dan mencatat batch serta kedaluwarsa bila relevan.
- Draft tidak mengurangi stok; konfirmasi pengiriman memindahkan kuantitas dari stok siap jual produsen ke dalam perjalanan.
- Toko mengonfirmasi jumlah fisik per item. Perbedaan kirim-terima tidak otomatis dihapus atau dianggap penjualan.
- Jumlah yang diterima menjadi stok titipan masuk toko, tetap milik produsen sampai terjual/penyelesaian lain sesuai kesepakatan.
- Kuantitas yang belum diterima tetap berstatus dalam perjalanan atau selisih, sampai diselesaikan dengan alasan dan persetujuan.
- Semua batch mempunyai asal, produk, pemilik, lokasi, versi kesepakatan, dan buku mutasi.
- Tampilan titipan keluar produsen adalah tampilan kepemilikan atas stok di lokasi mitra, bukan stok fisik tambahan.

**Penerimaan:** mengirim 30 dan menerima 28 menghasilkan stok toko 28 dan selisih 2 yang terlihat; konfirmasi ulang tidak menambah 28 lagi; stok terkunci tidak bisa dijual produsen pada saat sama.

### FR-09 Produk dan stok

- Tab Produk sendiri, Titipan masuk, dan Titipan keluar.
- Usulan satuan awal hanya hitungan bulat seperti pcs, botol, kotak, atau bungkus; konversi berat/volume dan satuan pecahan ditunda.
- Setiap mutasi mempunyai sumber, aktor, waktu, batch, perubahan jumlah, dan alasan.
- Produk tampilan boleh mengelompokkan beberapa sumber, tetapi tiap item transaksi wajib menunjuk stok milik siapa, dari batch mana, dan kesepakatan mana.
- Barang retur menunggu konfirmasi, rusak, kedaluwarsa, atau dalam perjalanan tidak menjadi stok siap jual.
- Koreksi stok sendiri boleh dilakukan pengelola dengan alasan; koreksi stok titipan memerlukan proses bersama bila memengaruhi hak pihak lain.
- Usulan pemilihan batch FEFO: kedaluwarsa paling dekat lebih dahulu. Batch kedaluwarsa diblokir dari penjualan. Jika tanpa tanggal, tampilkan Tidak dicatat dan jangan mengarang tanggal.

**Penerimaan:** barang yang sama dari dua produsen tidak tercampur kepemilikannya; saldo tidak negatif; stok dimiliki/ditempatkan dihitung sekali; pengguna melihat riwayat setiap perubahan.

### FR-10 Kasir dan transaksi campuran

- Kasir terpisah dari dashboard, dalam akun yang sama.
- Cari produk, kategori, tambah item, ubah jumlah, lihat ketersediaan, total, nominal diterima, dan kembalian tunai.
- Satu keranjang dapat memuat produk sendiri dan titipan beberapa produsen. Setiap baris diberi penanda kepemilikan yang jelas.
- Penjualan dicatat setelah pengguna mengonfirmasi pembayaran diterima. Transfer/QRIS awal hanya label metode yang dipilih dan konfirmasi manual; tidak ada pemeriksaan bank otomatis.
- Usulan awal tanpa utang pelanggan, diskon transaksi, pajak otomatis, atau pembayaran campuran untuk menyederhanakan pembagian hak. Harga titipan mengikuti kesepakatan.
- Simpan harga, harga setor, dan bagian toko sebagai snapshot per item, termasuk alokasi batch. Tidak menghitung ulang transaksi historis dari harga produk terbaru.
- Posting atomik mencakup sale, item, mutasi stok, peristiwa kewajiban setoran, dan audit. Posting ulang dengan idempotency key sama mengembalikan transaksi yang sama.
- Stok diperiksa lagi di server pada konfirmasi; dua kasir/browser tidak boleh menjual unit terakhir dua kali.
- Setelah berhasil, sediakan ringkasan/struk sederhana dan akses riwayat. Produk serta harga tidak hilang ketika jaringan gagal.
- Mitra produsen hanya melihat proyeksi item miliknya, bukan total keranjang, nama pembeli, atau produk usaha lain.

**Penerimaan:** transaksi minuman sendiri Rp10.000 dan brownies titipan Rp12.000 dengan harga setor Rp9.000 menghasilkan penerimaan Rp22.000, penjualan sendiri Rp10.000, kewajiban produsen Rp9.000, bagian toko Rp3.000. Semua stok dan laporan konsisten; klik ulang tidak membuat transaksi kedua.

### FR-11 Pembatalan dan koreksi penjualan

- Keranjang belum diposting boleh dibuang tanpa mutasi.
- Penjualan yang sudah diposting tidak diedit atau dihapus keras. Gunakan pembalikan atau nota koreksi yang mengacu transaksi asal.
- Usulan awal pengembalian pelanggan hanya ditangani sebagai koreksi terkontrol, bukan modul refund otomatis. Catat jumlah, kondisi barang, alasan, dan pengembalian uang manual bila terjadi.
- Barang tidak layak jual masuk karantina/rusak, bukan otomatis stok jual.
- Koreksi penjualan titipan yang mengurangi hak produsen memerlukan persetujuan produsen sebelum kewajiban dikurangi. Pembayaran yang sudah terkonfirmasi tidak dihapus; catat saldo penyesuaian bersama.
- Koreksi tagihan lunas membentuk penyesuaian ke periode berikut atau catatan pengembalian terpisah yang disepakati, bukan nominal tagihan negatif diam-diam.

**Penerimaan:** membalik transaksi mengembalikan stok yang layak dan nilai yang benar satu kali; tagihan historis tetap dapat direkonsiliasi; koreksi pending terlihat tetapi tidak diam-diam menurunkan hak mitra.

### FR-12 Retur, rusak, dan hilang

- Pisahkan retur barang tidak terjual, barang rusak, barang kedaluwarsa, kehilangan, serta pengembalian pelanggan.
- Toko mengajukan jumlah dan bukti sesuai aturan. Jumlah yang diajukan dipindahkan ke status ditahan, sehingga tidak dapat dijual serentak.
- Retur disetujui belum berarti produsen telah menerima fisik. Status dikirim dan diterima terpisah.
- Retur diterima mengurangi stok titipan toko dan menambah lokasi retur produsen. Barang tidak layak tidak menambah stok siap jual.
- Penolakan merilis barang kembali hanya jika kondisinya layak; jika tidak, tetap karantina sampai ada penyelesaian.
- Biaya/kerugian rusak atau hilang mengikuti kesepakatan dan persetujuan penyelesaian. Tidak otomatis dianggap terjual atau dikenakan ke toko.

**Penerimaan:** retur tidak terjual tidak menghapus penjualan yang sudah terjadi; kuantitas retur tidak melebihi saldo batch terkait; status fisik dan nilai kewajiban tidak tertukar.

### FR-13 Rekonsiliasi dan penyelesaian selisih

- Toko membuat sesi hitung fisik dengan waktu cut-off. Saldo pembanding adalah snapshot pada cut-off, bukan saldo yang terus berubah.
- Sistem menunjukkan saldo, hitung fisik, dan selisih per batch. Peristiwa setelah cut-off ditampilkan terpisah.
- Ajukan bukti dan penjelasan; mitra menyetujui, menolak dengan alasan, atau meminta perbaikan.
- Koreksi final membuat mutasi yang mengacu sesi tersebut. Riwayat awal tidak dihapus.
- Usulan locking: sesi final ditolak bila stok berubah tanpa rekonsiliasi versi; pengguna meninjau ulang agar koreksi tidak memakai saldo usang.
- Admin membantu laporan penyalahgunaan dan akses, tidak memutuskan pembagian kerugian atas nama kedua pihak.

**Penerimaan:** 30 diterima - 18 terjual - 2 retur selesai = 10; hitung fisik 8 memunculkan selisih -2. Koreksi final hanya diposting sekali dan punya persetujuan serta alasan.

### FR-14 Tagihan dan pencatatan setoran

- Sistem membentuk kewajiban dari item konsinyasi terjual dan penyesuaian yang sudah disetujui.
- Tagihan mengelompokkan kewajiban per kemitraan/periode. Satu peristiwa hanya boleh masuk satu tagihan aktif; pengecekan berbasis relasi unik, bukan rentang tanggal saja.
- Tagihan draft boleh ditinjau. Setelah diterbitkan, item dan harga dibekukan; perubahan menjadi penyesuaian yang dapat ditelusuri.
- Toko mencatat pembayaran tunai/transfer/QRIS secara manual, jumlah, waktu, referensi, dan bukti opsional. Ini bukan transfer oleh platform.
- Produsen mengonfirmasi jumlah diterima atau menolak dengan alasan. Saldo lunas hanya berkurang dari pembayaran yang dikonfirmasi.
- Pembayaran sebagian didukung. Total pembayaran terkonfirmasi tidak boleh melebihi sisa tagihan; pembayaran pending diperhitungkan agar tidak mengajukan nilai melebihi saldo tersedia.
- Pembayaran pending tidak menghapus penanda jatuh tempo. Pembayaran ditolak dapat diajukan ulang sebagai catatan baru.
- Dua tab Kewajiban saya sebagai toko dan Tagihan saya sebagai produsen.

**Penerimaan:** tagihan Rp144.000, pembayaran terkonfirmasi Rp100.000 menghasilkan sisa Rp44.000; unggah bukti tanpa konfirmasi tidak melunasi; dua konfirmasi bersamaan tidak menggandakan penerimaan.

### FR-15 Monitor kesehatan kemitraan

- Tampilkan kondisi dan tindakan, bukan label usaha buruk atau skor reputasi publik.
- Indikator: ketepatan setoran, frekuensi selisih, tingkat retur, dan konsistensi penjualan.
- Setiap indikator punya periode, pembilang, penyebut, sumber, dan status Data belum cukup bila relevan.
- Kedua pihak melihat indikator bersama untuk kemitraan mereka. Analisis usaha menyeluruh tetap privat.
- Penanda usulan: Perlu ditinjau jika ada tagihan lewat jatuh tempo, selisih terbuka, atau retur meningkat terhadap periode pembanding yang setara.
- Tidak menyebut fraud, tidak jujur, atau risiko kredit sebagai kesimpulan dari indikator.

**Penerimaan:** tidak ada tagihan jatuh tempo menghasilkan Tidak ada tagihan yang dinilai, bukan 100% tepat waktu; satu selisih yang dibuka ulang tidak dihitung sebagai beberapa kejadian baru; periode pembanding terlihat.

### FR-16 Peringatan kedaluwarsa

- Peringatan per batch untuk stok yang masih berada di toko dan belum selesai dijual/retur/dimusnahkan.
- Usulan ambang H-7, H-3, H-1, dan hari kedaluwarsa; dapat diatur per kategori/masa simpan setelah pengujian.
- Produsen dan toko terkait menerima informasi jumlah, lokasi, tanggal, serta aksi Lihat stok atau Ajukan retur.
- Barang yang tanggalnya sudah lewat diberi status Kedaluwarsa dan diblokir dari kasir.
- Tanggal adalah tanggal lokal usaha; usulan penjualan diperbolehkan sampai akhir tanggal kedaluwarsa jika kebijakan produk mengizinkan. Produk yang butuh cutoff jam belum didukung.
- Peringatan tidak otomatis memindahkan stok atau menyetujui retur. Tanggal hanya dapat dikoreksi dengan jejak bukti dan persetujuan pihak terkait untuk batch titipan.
- Kondisi dashboard dihitung dari data terkini, sehingga tetap benar ketika pengiriman notifikasi terjadwal terlambat.

**Penerimaan:** batch sisa nol tidak mendapat peringatan; penerima lain tidak melihat notifikasi; job yang dijalankan ulang tidak mengirim duplikat ambang yang sama.

### FR-17 Laporan dan dashboard

- Pisahkan penjualan produk sendiri, penjualan titipan bruto, bagian toko, kewajiban setoran, pembayaran terkonfirmasi, retur, dan selisih.
- Pendapatan kotor atau bagian usaha tidak diberi label laba bersih tanpa data biaya yang memadai.
- Produsen melihat penjualan produknya di mitra, stok keluar, dan tagihan; toko melihat penjualan kasir dan kewajibannya.
- Filter tanggal, produk, mitra, dan jenis kepemilikan. Klik metrik membuka daftar sumber dengan filter sama.
- Tampilkan data terkini atau waktu pembaruan. Transaksi batal dan koreksi diperlakukan sesuai waktu/peristiwa agar jumlah dapat direkonsiliasi.
- Usulan ekspor awal CSV untuk laporan dan ringkasan setoran; tautan ekspor privat memerlukan akses yang masih aktif.

**Penerimaan:** angka penjualan campuran sesuai FR-10; produk mitra tidak terbuka ke mitra lain; transaksi di batas hari memakai zona waktu usaha; total filter cocok dengan item sumber.

### FR-18 AI pencatatan teks

- Input bahasa Indonesia seperti Brownies di Kedai Sore terjual 18, mau retur 2.
- Model mengembalikan objek terstruktur: intent, referensi produk/mitra kandidat, jumlah, tanggal, dan field yang belum jelas.
- Nama ambigu, satuan tidak didukung, tanggal tidak jelas, atau beberapa kandidat meminta klarifikasi. Model tidak mengarang ID produk.
- Penjualan dan pengajuan retur pada kalimat yang sama ditampilkan sebagai dua draf dengan konsekuensi berbeda, bukan satu transaksi otomatis.
- Backend menyelesaikan ID dan memvalidasi stok, kesepakatan, harga, serta akses. Harga/komisi tidak ditentukan model.
- Konfirmasi pengguna memanggil endpoint bisnis yang sama dengan form manual, dengan idempotency dan pemeriksaan ulang kondisi terbaru.
- Jika AI tidak tersedia, form manual tetap berfungsi. Draft belum dikonfirmasi tidak mengubah data.
- Foto nota/OCR ditunda setelah teks stabil; tidak dianggap wajib rilis ini.

**Penerimaan:** kalimat contoh menghasilkan penjualan 18 dan pengajuan retur 2 yang terpisah; stok 10 tidak dapat dijual 18; retry AI tidak membuat transaksi; instruksi dalam teks tidak dapat memperluas akses.

### FR-19 AI analis

- Tiga fokus: performa produk, performa mitra, dan dasar ekspansi.
- Backend menyiapkan metrik terotorisasi dengan filter, periode, dan referensi sumber. Model menjelaskan kumpulan fakta tersebut melalui operasi baca yang diizinkan.
- Tidak ada arbitrary SQL, akses seluruh tabel, atau fungsi AI yang langsung mengubah hak/keuangan.
- Jawaban: temuan, angka pendukung, periode, keterbatasan, saran tindakan, dan tautan laporan.
- Bedakan korelasi dan dugaan penyebab. Naiknya retur bukan bukti toko berbuat curang.
- Data kosong, data singkat, atau denominasi tidak sesuai menghasilkan penjelasan keterbatasan, bukan angka rekaan.
- Analisis ekspansi membedakan permintaan awal, pasokan disepakati, dan penjualan selesai. Tidak mengeluarkan skor kelayakan investasi, jaminan return, atau rekomendasi keputusan keuangan personal.
- Usulan batas awal 20 permintaan per usaha per hari, prompt ringkas, timeout, dan log biaya agregat; kuota dapat direvisi setelah uji. Provider/model belum dipilih.

**Penerimaan:** setiap angka pada jawaban dapat dipetakan ke fakta sistem; prompt meminta laporan usaha lain ditolak; output manipulatif tidak dapat memanggil aksi; timeout menampilkan pilihan Lihat laporan tanpa merusak navigasi.

### FR-20 Permintaan tambahan pasokan

- Toko meminta produk, jumlah, tanggal kebutuhan, dan catatan kepada mitra aktif.
- Produsen menerima, menolak, atau mengajukan jumlah/jadwal alternatif. Perubahan alternatif memerlukan konfirmasi toko.
- Status disepakati tidak langsung mengurangi stok atau mencatat omzet. Pemenuhan menggunakan alur pengiriman yang sama, dengan referensi ke permintaan.
- Mendukung pemenuhan sebagian yang dapat dilacak; jumlah terkirim tidak melebihi jumlah disepakati tanpa revisi.
- Digunakan sebagai bukti kebutuhan dalam ekspansi dengan label status dan tanggal yang jelas.

**Penerimaan:** permintaan 50, disepakati 40, diterima 30 menunjukkan sisa 10 dan tidak menghitung 50 sebagai penjualan; pembatalan sisa tidak menghapus pengiriman sebelumnya.

### FR-21 Rencana ekspansi

- Pengelola menyusun tujuan, kebutuhan biaya, rincian penggunaan, kapasitas saat ini, target kapasitas, periode, asumsi, dan risiko.
- Lampiran data dipilih pemilik: snapshot agregat penjualan, retur, setoran, serta permintaan tambahan.
- Sumber angka actual/projection/simulation diberi penanda, periode, waktu snapshot, dan definisi. Snapshot historis tidak diam-diam berubah mengikuti transaksi baru.
- Total kebutuhan harus cocok dengan rincian atau menampilkan selisih yang perlu diperbaiki.
- AI dapat merapikan narasi dari fakta serta input pemilik, bukan menjamin dampak atau menilai kelayakan.
- Draft, dibagikan, ditarik, dan diarsipkan. Isi dibagikan dapat direvisi dengan versi; pembaca tahu jika rencana sudah berubah.
- Halaman publik hanya menampilkan ringkasan yang disetujui. Seluruh modul ditandai Simulasi penjajakan pendanaan untuk versi lomba.

**Penerimaan:** permintaan pasokan pending tidak disebut kontrak penjualan; laporan yang dibagikan tidak menampilkan identitas pembeli/mitra tanpa alasan dan izin; menarik rencana menutup permintaan baru.

### FR-22 Minat, akses laporan, dan ruang diskusi

- Calon mitra modal menekan Minat Berdiskusi, mengisi perkenalan dan pertanyaan. Ini bukan komitmen modal.
- Pengelola menerima atau menolak. Penerimaan membuka ruang privat dan tidak sekaligus membuka semua laporan.
- Akses laporan berupa grant spesifik: penerima, dokumen/versi, tujuan, tanggal pemberian, kedaluwarsa usulan 7 hari, serta pencabutan.
- Setiap unduhan baru memeriksa grant. URL lampiran privat berumur pendek; pencabutan tidak dapat menarik salinan yang telah diunduh dan hal tersebut dijelaskan saat berbagi.
- Ruang diskusi berisi pesan, permintaan dokumen, catatan perbaikan, dan usulan jadwal pertemuan. Penjadwalan adalah catatan, belum integrasi kalender.
- Hasil: Perlu perbaikan rencana, Tidak dilanjutkan, atau Lanjut pemeriksaan usaha. Hasil terakhir belum persetujuan investasi.
- Tidak ada tombol Investasi sekarang, pembelian unit, persetujuan pendanaan, kontrak investasi, pencairan, atau pembagian hasil investasi.
- Tidak menyediakan alur pengalihan ke WhatsApp untuk menyelesaikan investasi dengan klaim bebas tanggung jawab. Kontak bisnis publik untuk kemitraan tidak berarti jalur investasi sah.

**Penerimaan:** calon mitra modal lain tidak membuka ruang yang bukan miliknya; grant ditolak/kedaluwarsa tidak mengakses file; menekan minat dua kali tidak membuat dua ruang; status terakhir tidak menyatakan berhasil didanai.

### FR-23 Notifikasi

- In-app notification untuk pengajuan, persetujuan, penerimaan, retur, selisih, tagihan, pembayaran, expiry, pasokan, dan diskusi.
- Setiap notifikasi mengarah ke data yang relevan; akses diperiksa kembali saat dibuka.
- Baca/belum baca dan pagination. Tidak ada angka notifikasi palsu.
- Notifikasi peristiwa dibuat dalam transaksi atau outbox yang dapat diulang, bukan goroutine setelah HTTP selesai.
- Email operasional selain Auth ditunda. Diskusi memakai refresh/polling ringan awal; WebSocket backend persisten bukan kebutuhan.

**Penerimaan:** notifikasi tidak bocor lintas usaha dan tidak duplikat ketika job diulang; tidak ada janji pengiriman tepat menit bila scheduler tidak menjaminnya.

### FR-24 Admin minimum dan bantuan

- Daftar akun/usaha, konten yang dilaporkan, alasan laporan, tindakan, dan audit.
- Sembunyikan listing atau suspend akun dengan alasan. Suspend menutup aksi baru sesuai kebijakan tanpa menghapus bukti atau kewajiban berjalan.
- Pengguna tetap dapat mengajukan bantuan terkait penyelesaian kewajiban; akses read-only atau bantuan pemulihan ditentukan admin secara tercatat.
- Admin tidak mengubah tagihan, menyetujui selisih, atau memindahkan dana atas nama kedua pihak.
- Tidak ada badge Verifikasi usaha atau investasi tanpa proses verifikasi yang didefinisikan dan dibuktikan.

**Penerimaan:** non-admin ditolak server; setiap tindakan mencatat aktor, alasan, dan waktu; data privat tidak menjadi akses umum seluruh admin tanpa kebutuhan.

## 11. Status dan perpindahan utama

Tabel ini adalah usulan perilaku implementasi yang melengkapi alur yang disepakati.

| Objek | Transisi dan gerbang |
| --- | --- |
| Profil usaha | Draft → Terbit → Disembunyikan/Diarsipkan; hanya profil layak publik masuk pencarian |
| Peluang | Draft → Terbit → Ditutup; publikasi baru tidak mengubah kesepakatan lama |
| Pengajuan kemitraan | Diajukan → Dibahas → Disetujui/Ditolak/Ditarik |
| Kesepakatan | Draft versi → Menunggu dua persetujuan → Aktif → Digantikan/Diakhiri; histori tidak ditimpa |
| Pengiriman | Draft → Dikirim → Diterima sebagian/Diterima; selisih harus punya penyelesaian; batal hanya sebelum dikirim |
| Penjualan | Draft lokal → Diposting → Dikoreksi/dibalik melalui peristiwa terpisah |
| Retur | Diajukan → Disetujui/Ditolak → Dikirim → Diterima; jumlah ditahan sejak pengajuan |
| Rekonsiliasi | Draft hitung → Diajukan → Perlu perbaikan/Disetujui/Ditolak → Koreksi diposting |
| Tagihan | Draft → Terbit → Dibayar sebagian/Lunas; Lewat jatuh tempo adalah kondisi berdasarkan tanggal dan saldo |
| Pembayaran | Dilaporkan → Dikonfirmasi/Ditolak; tidak ditimpa setelah final |
| Pasokan | Diajukan → Alternatif/Disepakati/Ditolak/Ditarik → Dipenuhi sebagian/Dipenuhi; referensi ke pengiriman |
| Ekspansi | Draft → Dibagikan → Ditarik/Diarsipkan; revisi menyimpan versi |
| Diskusi | Diminta → Diterima/Ditolak → Aktif → Hasil diskusi; hasil dapat diperbarui dengan riwayat |
| Akses laporan | Diminta → Disetujui/Ditolak → Kedaluwarsa/Dicabut |

Setiap transisi memeriksa aktor, versi terakhir, status awal, dan data wajib. Request terhadap versi usang mengembalikan konflik yang dapat dipahami dan meminta refresh.

## 12. Aturan keuangan dan kepemilikan

### 12.1 Contoh transaksi campuran

| Item | Kepemilikan | Harga jual | Harga setor | Bagian toko |
| --- | --- | ---: | ---: | ---: |
| Minuman | Milik Toko B | Rp10.000 | Tidak berlaku | Bukan margin konsinyasi |
| Brownies | Milik Produsen A | Rp12.000 | Rp9.000 | Rp3.000 |

Hasil satu transaksi adalah penerimaan Rp22.000, penjualan sendiri Rp10.000, penjualan konsinyasi bruto Rp12.000, kewajiban produsen Rp9.000, dan bagian toko konsinyasi Rp3.000. Hak ekonomi toko sebelum biaya lain Rp13.000; tidak diberi label laba bersih.

Penjualan bukan konfirmasi uang yang disetor ke produsen. Pembayaran ke produsen adalah peristiwa terpisah. Total seluruh tagihan tidak boleh menjumlahkan lagi penjualan bruto sebagai pendapatan tambahan.

### 12.2 Aturan wajib

1. Simpan uang sebagai bilangan bulat rupiah; jangan memakai floating point untuk nominal.
2. Kuantitas rilis awal bilangan bulat positif dalam satuan dasar produk.
3. Satu produk punya pemilik asal. Stok juga punya lokasi dan batch; berpindah lokasi tidak memindahkan kepemilikan otomatis.
4. Satu item sale dapat teralokasi ke beberapa batch. Jika harga setor berbeda, pisahkan alokasi keuangan agar tetap sesuai snapshot.
5. Catat transaksi lengkap atau batalkan semuanya jika gagal. Idempotency wajib untuk semua aksi pemostingan penting.
6. Item yang sudah ditagihkan tidak ditagihkan ulang. Penyesuaian mengacu peristiwa asal.
7. Mutasi stok, kewajiban, pembayaran, dan audit bersifat append-only setelah final; koreksi melalui reversal atau adjustment.
8. Selisih fisik tidak otomatis menjadi penjualan atau kewajiban keuangan.
9. Harga, ownership, tenant, dan status tidak diterima mentah dari client; backend memuat sumber yang berwenang.
10. Jumlah barang layak jual tidak mencakup karantina, pengajuan retur, expired, atau dalam perjalanan.

### 12.3 Definisi indikator usulan

| Indikator | Definisi operasional |
| --- | --- |
| Setoran tepat waktu | Tagihan yang telah jatuh tempo pada periode dan seluruh pembayaran terkonfirmasinya lengkap sebelum/tepat jatuh tempo, dibagi semua tagihan yang jatuh tempo pada periode tersebut |
| Retur | Jumlah retur fisik yang telah diterima per batch dibagi jumlah penerimaan batch tersebut; laporkan cohort batch agar periode tidak mencampur pembilang/penyebut |
| Frekuensi selisih | Jumlah sesi rekonsiliasi unik dengan selisih nonnol; tampilkan juga jumlah sesi total dan selisih terbuka |
| Konsistensi penjualan | Deret unit terjual per interval setara; bedakan nol transaksi, stok kosong, dan periode di luar rentang data |
| Ketersediaan | Saldo stok dikurangi kuantitas ditahan/terkunci/tidak layak; hanya mutasi final memengaruhi ledger terkait |

Tidak ada denominator berarti Tidak ada data yang dapat dinilai, bukan nol atau 100%. Ambang peringatan retur belum ditetapkan sebagai fakta; gunakan tren dengan angka dan periode pembanding sampai diuji.

## 13. Data inti dan hubungan

Model berikut adalah usulan konseptual. Skema SQL final dibuat melalui desain teknis, dengan foreign key, unique constraint, dan indeks yang sesuai.

| Kelompok | Entitas dan informasi penting |
| --- | --- |
| Identitas | auth user, profile, role internal; business dengan owner user, kategori, zona waktu, privacy lokasi |
| Penawaran | product dengan owner business; product image; public listing; partnership opportunity |
| Kemitraan | application; partnership dengan producer dan retailer; agreement version; product terms; dua acceptance terhadap versi |
| Persediaan | warehouse/location logis; batch/lot; shipment dan receipt item; stock movement; stock reservation/hold |
| Penjualan | sale dengan retailer; sale item dan allocation batch; price snapshot; idempotency key; reversal/adjustment |
| Pengecualian | return request/item/receipt; loss or damage claim; reconciliation session/item; approval dan evidence |
| Keuangan | payable event; invoice dan invoice item; payment record; payment confirmation; adjustment |
| Pertumbuhan | supply request/item, agreed version, shipment link; expansion plan/version, line budget, source snapshot |
| Diskusi | interest request; discussion; message; document request; access grant; outcome history |
| Operasional platform | notification; outbox event; moderation report/action; audit log; AI request/evaluation metadata |

Business ID pemilik/lokasi tidak boleh disimpulkan hanya dari ID pada URL. Hubungan kemitraan mengontrol proyeksi data yang dibagikan. Produk sendiri yang ikut di sale campuran bukan bagian dari akses mitra.

Stok saat ini boleh memakai saldo materialized untuk performa, tetapi wajib dapat direkonsiliasi ke stock movement. Ringkasan dashboard adalah turunan, bukan sumber kewajiban baru.

## 14. AI dan kualitas data

### 14.1 Arsitektur AI

Pencatatan: input pengguna → backend memeriksa akses dan membatasi konteks → model mengisi schema → backend resolves ID dan memvalidasi → UI menampilkan draft → pengguna mengonfirmasi → layanan bisnis normal memosting.

Analisis: pertanyaan → pilih jenis laporan yang diizinkan → backend menghitung metrik → kirim kumpulan fakta minimal → model menulis jawaban → validasi format/angka → tampilkan jawaban dan tautan sumber.

### 14.2 Kontrol

- Provider/model belum disepakati. Gunakan antarmuka provider pada backend; perubahan provider tidak mengubah aturan stok atau hak akses.
- Jangan mengirim seluruh database, password, token, KTP, nama pelanggan, atau bukti bayar mentah kepada model.
- Instruksi pada pesan, deskripsi produk, dan dokumen diperlakukan sebagai data, tidak sebagai izin sistem.
- Output model tidak dieksekusi sebagai kode atau SQL. Operasi baca hanya melalui fungsi yang diizinkan.
- Setiap angka jawaban harus berasal dari fakta terhitung atau asumsi yang secara eksplisit disuplai pengguna.
- Jika validasi output gagal, tampilkan jawaban terbatas atau laporan deterministik, jangan meneruskan angka yang tidak cocok.
- Nonaktifkan AI melalui feature flag ketika biaya, availability, atau kualitas bermasalah tanpa mematikan kasir.

### 14.3 Evaluasi sebelum demo

Usulan dataset minimal 40 kasus teks: intent penjualan, retur, produk ambigu, beberapa mitra, angka tidak valid, stok tidak cukup, tanggal, dan permintaan di luar cakupan. Target usulan intent benar minimal 95% dan field wajib benar minimal 90% pada dataset tersebut, dengan semua pelanggaran hak akses ditolak. Ini target penerimaan, bukan hasil yang telah dicapai.

Untuk analis, gunakan kasus metrik kosong, retur meningkat, pembayaran tertunda, transaksi koreksi, dan upaya akses lintas usaha. Semua angka yang ditampilkan harus cocok dengan sumber; jumlah tes atau akurasi tidak diklaim sebelum benar-benar diukur.

## 15. Notifikasi dan pekerjaan terjadwal

- HTTP Functions tidak mengandalkan server Go yang hidup permanen, worker dalam memori, atau goroutine yang harus selesai setelah response.
- Pembuatan tagihan, peringatan kedaluwarsa, serta reminder memakai job yang dapat dipanggil ulang dan menyimpan progres/cursor di database.
- Usulan scheduler satu sumber: Vercel Cron memanggil endpoint job terlindungi. Jadwal mengikuti kemampuan paket hosting yang dipilih; alternatif scheduler harus menggantikan, bukan menggandakan job yang sama.
- Gunakan dedupe key untuk pasangan event-penerima, atau batch-tanggal-ambang. Proses parsial dapat dilanjutkan tanpa notifikasi ganda.
- Tagihan otomatis usulan harian tetap membentuk periode mingguan yang ditentukan kesepakatan; on-demand untuk demo memakai layanan pembentuk yang sama.
- Dashboard selalu menghitung overdue/expiry dari data dan tanggal, tidak menunggu notifikasi.
- Chat awal memakai polling saat halaman aktif; interval usulan 15-30 detik dan berhenti di tab tersembunyi. Tidak menampilkan klaim real-time instan.

## 16. Privasi, keamanan, dan batas pendanaan

### 16.1 Keamanan aplikasi

- Verifikasi Supabase access token di Fiber: signature, issuer, audience yang berlaku, expiry, serta status akses pada data. Role admin tidak boleh berasal dari metadata yang dapat diedit pengguna.
- Semua operasi memakai authorization terhadap business dan partnership. Menebak ID harus gagal tanpa membuka nama/data privat.
- Backend memakai database role dengan privilege minimum. RLS tetap diaktifkan untuk jalur Supabase Data API yang diekspos; koneksi SQL backend tidak diasumsikan otomatis membawa konteks user Supabase.
- Jika backend memakai role yang melewati RLS, isolasi wajib dilaksanakan pada query/service dan diuji eksplisit. Lebih baik membatasi akses role dan tidak mengekspos tabel bisnis langsung ke browser.
- Frontend boleh memakai Supabase Auth dan upload yang dikontrol, tetapi mutation stok, kasir, setoran, koreksi, serta kesepakatan melalui Fiber.
- Gunakan HTTPS, CORS allowlist, rate limit untuk auth/API/AI, sanitasi output dan upload, limit ukuran, serta validasi di server.
- Bukti bayar dan dokumen ekspansi memakai bucket privat; foto katalog yang dipublikasikan dapat memakai bucket publik. Nama path file tidak menjadi satu-satunya pengaman.
- Log tidak memuat password, token, connection string, atau isi laporan privat. Audit sensitif mencatat siapa, apa, kapan, sebelum/sesudah yang diperlukan, dan referensi objek.
- Usulan file awal: JPEG/PNG/WebP maksimal 5 MB untuk gambar, PDF maksimal 10 MB untuk lampiran. Konten file diperiksa, bukan ekstensi saja; tolak tipe aktif/executable.
- Backup dan uji pemulihan minimal sebelum demo; produksi memerlukan kebijakan retensi serta penghapusan yang memadai.

### 16.2 Transparansi pengguna

- Pemilik mengatur data yang dipublikasikan dan grant laporan; kontak pribadi tidak otomatis menjadi kontak bisnis publik.
- Label Ketersediaan berdasarkan catatan, Data contoh, Permintaan belum disepakati, dan Proyeksi ditampilkan dekat konteksnya.
- Penghapusan akun tidak menghapus sepihak bukti dan kewajiban dua pihak. Usulan akun dinonaktifkan, data publik disembunyikan, dan permintaan penghapusan/retensi ditangani sesuai kebijakan yang perlu ditelaah.
- UI tidak menjanjikan penyelesaian sengketa oleh admin atau jaminan kebenaran seluruh data usaha.

### 16.3 Gerbang modul ekspansi

Untuk rilis lomba, rencana modal dan role calon investor dibatasi pada sandbox/demo dengan data fiktif. Modul investor tidak menerima pengguna nyata untuk penawaran atau komitmen pendanaan sebelum penelaahan hukum.

Pengajuan rencana dan hasil diskusi tidak sama dengan persetujuan investasi. Aplikasi belum menentukan instrumen, hak kepemilikan, kontrak, penerimaan dana, atau distribusi keuntungan. Mengganti nama tombol dan memindahkan transaksi ke WhatsApp tidak menjamin bebas kewajiban hukum.

Pengembangan layanan nyata memerlukan penilaian bentuk kegiatan dan model pendapatan, termasuk apakah terkait penawaran efek, pendanaan bersama, atau kegiatan lain yang diatur. Jika diperlukan, evaluasi kerja sama penyelenggara berizin sesuai aktivitasnya. Jangan menampilkan logo mitra, izin, atau integrasi yang belum benar-benar ada.

Rujukan konteks, bukan kesimpulan bahwa Lokama telah patuh: [POJK 17/2025](https://ojk.go.id/id/regulasi/Pages/POJK-17-Tahun-2025-Penawaran-Efek-Melalui-Layanan-Urun-Dana-Berbasis-Teknologi-Informasi.aspx), [POJK 40/2024](https://ojk.go.id/id/regulasi/Pages/POJK-40-Tahun-2024-Layanan-Pendanaan-Bersama-Berbasis-Teknologi-Informasi.aspx), dan [UU Pelindungan Data Pribadi](https://jdih.komdigi.go.id/produk_hukum/view/id/832/t/undangundang%2Bnomor%2B27%2Btahun%2B2022).

## 17. Arsitektur teknis

### 17.1 Stack yang disepakati

| Lapisan | Pilihan |
| --- | --- |
| Frontend | React, TypeScript, Vite |
| Styling | Tailwind CSS dengan komponen dan desain Lokama sendiri |
| Backend | Go dan Fiber; tanpa Laravel |
| Data | PostgreSQL di Supabase |
| Akun | Supabase Auth |
| Media | Supabase Storage |
| Hosting | Vercel untuk frontend dan Go Functions |
| Repository | Satu monorepo frontend dan backend |

Pendukung usulan: React Router, TanStack Query, pgx, sqlc, migrasi SQL, Leaflet, dan provider AI yang belum dipilih. Gunakan versi stabil yang kompatibel setelah spike deployment; jangan memakai API beta hanya karena paling baru.

### 17.2 Alur koneksi

```text
Browser React
  |-- Supabase Auth untuk sesi
  |-- API Fiber melalui /api untuk data dan aturan bisnis
  |     |-- Supabase PostgreSQL melalui pooler
  |     |-- Supabase Storage untuk otorisasi file
  |     |-- Provider AI melalui backend
  |     `-- Job/notifikasi berbasis database
  `-- Peta dari penyedia tile yang dipilih, dengan attribution
```

Usulan deployment satu origin agar auth/API dan navigasi lebih sederhana. Scope rewrite `/api/*` hanya ke handler Go; jangan menulis rewrite semua path yang menimpa aset Vite dan rute SPA. Rute frontend non-API diarahkan ke entry SPA.

### 17.3 Fiber di Vercel

- Handler Go menyesuaikan signature HTTP Vercel melalui adaptor Fiber; `app.Listen()` hanya untuk pengembangan lokal.
- Pisahkan bootstrap aplikasi, routing, dan adapter deployment dari service bisnis.
- Init yang dapat dipakai ulang boleh memanfaatkan instance hangat, tetapi kebenaran tidak bergantung padanya.
- Transaksi memakai Postgres dan koneksi yang sesuai serverless. Gunakan transaction pooler Supabase; batasi ukuran pool setiap instance dan sesuaikan prepared statement/cache pgx dengan kemampuan pooling.
- Migration memakai jalur koneksi administrasi yang sesuai dan tidak dijalankan pada setiap request.
- Jangan menyimpan file permanen pada filesystem function; gunakan Storage. Jangan mengandalkan WebSocket persisten atau job in-process.
- Timeout AI harus berada di bawah batas eksekusi yang berlaku. Proses terlalu panjang dipecah atau ditunda dengan status, bukan response tanpa batas.
- Pilih region function dan database berdekatan jika tersedia. Periksa kuota dan biaya hosting sebelum rilis, tanpa menjanjikan hosting gratis permanen.

Rujukan teknis: [Fiber di Vercel](https://docs.gofiber.io/recipes/vercel/), [koneksi Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres), [JWT Supabase](https://supabase.com/docs/guides/auth/jwts), [Vercel Cron](https://vercel.com/docs/cron-jobs), [RLS Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security), [Leaflet](https://leafletjs.com/). Ketentuan tile provider, geocoding, dan batas job harus diperiksa saat implementasi.

### 17.4 Struktur monorepo usulan

```text
lokama/
  frontend/       React, desain, rute, dan state UI
  backend/        Go module, Fiber, service, repository, adapter Vercel
  database/       Migration, query SQL, dan seed simulasi
  docs/           PRD, desain API, arsitektur, panduan demo
  api/            Entry Go sesuai konfigurasi deployment yang divalidasi
  vercel.json     Build dan rewrite yang diuji
```

Lokasi final entry dan module Go dikunci setelah uji deployment minimum. Struktur awal ini bukan jaminan konfigurasi dapat dideploy tanpa verifikasi.

Backend berupa satu aplikasi modular. Modul: identity, business, catalog, discovery, partnership, inventory, sales, settlement, reporting, AI, supply, expansion, notification, moderation. Tidak perlu microservices.

## 18. Kontrak API dan ketahanan transaksi

Desain OpenAPI dibuat pada tahap teknis. PRD menetapkan perilaku berikut:

- Gunakan endpoint berversi, JSON tervalidasi, pagination, filter periode, dan request ID.
- Auth dan actor diambil dari sesi valid, bukan business ID yang dikirim client tanpa pemeriksaan.
- Endpoint posting sale, penerimaan, retur, koreksi, pembayaran, konfirmasi, dan pembentukan tagihan menerima idempotency key.
- Key sama dengan payload sama mengembalikan hasil lama; key sama dengan payload berbeda menghasilkan konflik.
- Lock saldo/batch atau gunakan update kondisional yang atomik; periksa versi untuk kesepakatan dan approval.
- Timestamp tersimpan UTC; tanggal operasional berdasarkan zona waktu usaha. Usulan awal Asia/Jakarta dan rupiah, ditampilkan jelas.
- Error membedakan belum login, tidak berwenang, validasi, stok tidak cukup, status berubah, dan kegagalan layanan.
- Response sukses hanya setelah commit. Event notifikasi/outbox ditulis bersama perubahan bisnis atau memiliki mekanisme pemulihan yang tidak kehilangan peristiwa.

| Kelompok API | Perilaku minimum |
| --- | --- |
| Discovery | Cari usaha/produk/peluang, bbox peta, detail publik dengan privacy filter |
| Partnership | Ajukan, revisi terms, setujui versi, akhiri dengan kewajiban tersisa |
| Inventory | Buat pengiriman, konfirmasi penerimaan, ledger, return, recon approval |
| Sales | Preview server bila diperlukan, post campuran, detail privat, koreksi/reversal |
| Settlement | Bentuk invoice, laporkan pembayaran, konfirmasi/tolak, daftar outstanding |
| Reporting | Metrik terdefinisi, drilldown, export sesuai izin |
| AI | Parse draft dan analyze fakta, quota, manual fallback |
| Expansion | Plan/version, interest, grant, dokumen privat, diskusi, outcome |
| Internal | Job auth, dedupe notification, moderasi dan audit |

## 19. Kebutuhan nonfungsional

Angka berikut adalah target usulan yang harus diukur, bukan performa yang telah dicapai.

| Aspek | Target penerimaan |
| --- | --- |
| Konsistensi | Tidak ada stok negatif, transaksi ganda, kewajiban ganda, atau pelunasan dari pembayaran belum terkonfirmasi pada pengujian inti |
| Privasi | Semua kasus akses lintas usaha/ruang/grant yang tidak sah ditolak |
| API biasa | p95 maksimal 1,5 detik untuk baca dan 2 detik untuk posting pada seed demo, region dan kondisi uji dicatat; cold start diukur terpisah |
| AI | Target respons lazim maksimal 10 detik; hard timeout usulan 20 detik jika batas function memungkinkan; fallback manual tersedia |
| Frontend | Target LCP maksimal 2,5 detik dan CLS maksimal 0,1 pada halaman landing dengan kondisi pengujian yang dicatat |
| Responsif | Tidak ada scroll horizontal yang tidak diperlukan pada 360, 768, dan 1440 px; tabel boleh area scroll terlabel |
| Aksesibilitas | Keyboard, fokus terlihat, label form, status selain warna, pesan error terkait input; target praktik WCAG AA, bukan klaim sertifikasi |
| Keandalan | Refresh/retry setelah putus jaringan tidak memosting ulang transaksi; user dapat melihat hasil melalui riwayat |
| File | Ukuran dibatasi, tipe diperiksa, private file memerlukan akses, tidak ada public URL bukti bayar |
| Observabilitas | Request ID, log terstruktur yang disunting, error monitoring, job status dan catatan eksekusi |
| Pemulihan | Backup sebelum demo dan simulasi restore ke lingkungan terpisah, tanpa menimpa data aktif |

Jika target tidak tercapai, dokumentasikan hasil dan perbaikan; jangan mengganti hasil uji dengan target di proposal.

## 20. Metrik produk dan definisi keberhasilan

- Aktivasi: usaha melengkapi profil, membuat produk, dan mencapai satu kemitraan aktif.
- Penyelesaian alur: pengiriman diterima → sale terposting → tagihan → pembayaran dikonfirmasi.
- Kejelasan stok: jumlah sesi selisih yang dapat ditelusuri dan diselesaikan, bukan klaim semua selisih adalah fraud.
- Kegunaan: keberhasilan tugas dan waktu penyelesaian saat uji prototipe; catat jumlah peserta dan apakah mereka pelaku usaha.
- Kualitas rekomendasi: pengguna memahami alasan dan dapat menyaring kandidat; tidak mengklaim keberhasilan kemitraan dari skor.
- AI: akurasi draf dan ketepatan angka jawaban terhadap fakta, plus biaya dan waktu respons.
- Ekspansi: kelengkapan rencana dan hasil diskusi simulasi; tidak memakai Nilai pendanaan tersalurkan karena tidak ada layanan tersebut.

Analitik mengumpulkan event minimal tanpa isi dokumen atau detail keuangan mentah. Dataset demo dan aktivitas penguji dikecualikan dari klaim adopsi aktual.

## 21. Skenario penerimaan lintas modul

| ID | Skenario | Hasil yang diwajibkan |
| --- | --- | --- |
| AT-01 | Dua usaha menyetujui versi kesepakatan berbeda | Tidak aktif sampai versi sama disetujui |
| AT-02 | Pengiriman 30, penerimaan 28 | Stok toko 28, selisih 2 terlihat dan tidak dianggap terjual |
| AT-03 | Penjualan campuran produk sendiri dan titipan dua produsen | Saldo dan hak tiap pihak benar; produsen hanya melihat item miliknya |
| AT-04 | Dua request membeli unit terakhir | Hanya satu berhasil; yang lain mendapat konflik stok |
| AT-05 | Timeout client setelah server commit lalu retry | Transaksi lama dikembalikan, bukan sale baru |
| AT-06 | AI membaca terjual 18 dan retur 2 | Dua draf terpisah, tidak tersimpan sebelum konfirmasi |
| AT-07 | Harga kesepakatan berubah | Sale dan batch lama tetap memakai snapshot sesuai aturan |
| AT-08 | Retur pending lalu kasir mencoba menjual stok yang ditahan | Ditolak jika saldo jual tidak cukup |
| AT-09 | Sale terjadi setelah cut-off hitung fisik | Ditampilkan terpisah; koreksi tidak memakai saldo bergerak tanpa pemeriksaan |
| AT-10 | Tagihan Rp144.000, bayar Rp100.000 | Sisa Rp44.000 hanya setelah konfirmasi produsen |
| AT-11 | Pembentukan tagihan atau konfirmasi dipanggil ulang | Tidak ada invoice item/penerimaan pembayaran ganda |
| AT-12 | Pembayaran ditolak | Outstanding tetap; alasan dan histori tersedia |
| AT-13 | Batch kedaluwarsa atau kuantitas nol | Expired tidak dijual; batch nol tidak mendapat alarm stok tersisa |
| AT-14 | Mitra mencoba membaca total keranjang toko | Ditolak atau disajikan proyeksi item miliknya saja |
| AT-15 | Tidak ada data monitor | Tidak menampilkan 100% sehat atau angka rekaan |
| AT-16 | Provider AI gagal | Form manual dan laporan tetap berfungsi |
| AT-17 | Prompt meminta data usaha lain | Ditolak, tanpa fakta privat terkirim ke model |
| AT-18 | Grant dokumen dicabut/kedaluwarsa | Akses baru ditolak; link singkat kedaluwarsa sesuai kebijakan |
| AT-19 | Investor tertarik lalu diskusi ditutup | Status outcome terlihat; tidak terbentuk kontrak atau investasi |
| AT-20 | Scheduler dipanggil ulang | Tidak ada reminder/tagihan duplikat |
| AT-21 | Pembalikan penjualan titipan setelah tagihan lunas | Peristiwa penyesuaian tercatat; histori pembayaran tidak dihapus |
| AT-22 | Usaha disuspend | Listing tersembunyi dan aksi baru dibatasi; bukti serta kewajiban tetap tersedia melalui kebijakan penyelesaian |

Tes backend terutama memverifikasi transaksi, otorisasi, state transition, serta angka lintas tabel. Pengujian E2E mencakup jalur kritis, bukan sekadar tombol tampil. Uji UI memeriksa mobile, error, empty, loading, dan keyboard. Gunakan database uji terisolasi.

## 22. Data dan skenario demo lomba

### 22.1 Seed yang disarankan

- Empat sampai enam UMKM fiktif di satu wilayah: produsen brownies, produsen keripik, dua toko, dan satu usaha yang berperan ganda.
- Produk sendiri dan titipan dari minimal dua produsen di satu toko.
- Batch stok normal, hampir kedaluwarsa, expired, dan nol.
- Transaksi normal, partial payment, overdue, retur pending, serta selisih yang dapat diselesaikan.
- Data historis beberapa minggu untuk grafik, seluruhnya dilabeli Data simulasi.
- Satu akun calon mitra modal fiktif dan satu rencana ekspansi fiktif.

### 22.2 Cerita demo utama

1. Landing Lokama menunjukkan manfaat, pengguna membuka direktori dan peta terpisah.
2. Produsen menemukan toko melalui rekomendasi dengan alasan kategori, wilayah, dan kapasitas.
3. Kedua pihak menyetujui kesepakatan dan mengirim/ menerima titipan.
4. Toko melakukan satu transaksi berisi produk sendiri dan titipan.
5. Tampilkan pembaruan dashboard, stok, serta kewajiban tanpa input ulang.
6. Catat penjualan tambahan menggunakan teks dan periksa draft AI.
7. Buka peringatan kedaluwarsa, ajukan retur, dan perlihatkan batas tindakan.
8. Temukan selisih, koreksi bersama, serta tunjukkan audit.
9. Catat pembayaran sebagian lalu konfirmasi dan lunasi setoran.
10. Buka monitor kemitraan dan AI analis dengan sumber angka.
11. Toko mengajukan tambahan pasokan, produsen merespons.
12. Buat rencana ekspansi simulasi, calon mitra meminta diskusi dan akses terbatas, lalu catat hasil Perlu dokumen tambahan atau Lanjut pemeriksaan usaha.

Untuk video pendek, pilih satu alur paling jelas dan gunakan scene tambahan singkat untuk fitur lain. Durasi video mengikuti ketentuan panitia yang berlaku, bukan asumsi pada PRD. Sediakan akun demo tiap peran dan langkah mencoba tanpa akun pribadi penguji.

### 22.3 Hubungan dengan rubrik yang telah dibaca

| Kriteria penyisihan | Bobot dari rulebook yang dibahas | Bukti pada karya |
| --- | ---: | --- |
| Tema dan solusi | 25% | Pengguna dan masalah jelas, hubungan konsinyasi dengan efisiensi serta akses pasar |
| Fungsionalitas dan kinerja | 30% | Satu alur lengkap, angka benar, hosting dan akses lancar |
| UI/UX dan estetika | 25% | Desain Lokama sendiri, navigasi jelas, mobile dan status dipahami |
| Kualitas video demo | 20% | Cerita konkret, demo fungsi nyata, batas simulasi dijelaskan |

Bobot tersebut hanya acuan penyisihan dari rulebook yang dibaca dalam diskusi. Tidak menjamin hasil juara atau menjadi rubrik final. Ikuti pembaruan resmi dan ketentuan final jika diterbitkan.

## 23. Tahapan pelaksanaan dan gerbang kualitas

### Tahap A Fondasi dan spike deployment

- Deploy React, satu endpoint Fiber, auth, dan satu query Supabase pada Vercel.
- Verifikasi rewrite SPA/API, pooler, token, private file, dan environment preview.
- Bekukan versi dependensi stabil yang kompatibel.
- Buat desain halaman dan komponen asli Lokama.

**Keluar tahap:** login dan akses data terotorisasi bekerja pada URL hosting, bukan lokal saja.

### Tahap B Kemitraan dan persediaan

- Profil, katalog/impor, peluang, direktori/peta, pengajuan/terms.
- Ledger, batch, pengiriman, penerimaan, dan aturan ownership.

**Keluar tahap:** dua akun dapat membentuk kerja sama dan memindahkan barang tanpa duplikasi stok.

### Tahap C Kasir dan penyelesaian kewajiban

- Kasir campuran, transaksi atomik, price snapshot, reversal.
- Retur, rekonsiliasi, invoice, partial payment, dan konfirmasi.
- Dashboard dan laporan drilldown.

**Keluar tahap:** skenario AT-01 sampai AT-14 yang relevan lolos; nominal dan stok dapat direkonsiliasi.

### Tahap D Tiga penguatan dan AI

- Rekomendasi mitra, monitor kemitraan, expiry, notifikasi.
- AI pencatatan serta analis, evaluasi dan fallback.
- Admin minimum dan uji responsif.

**Keluar tahap:** alasan indikator dapat ditelusuri; AI tidak mengubah data tanpa konfirmasi dan tidak membocorkan tenant.

### Tahap E Ekspansi simulasi dan persiapan pengumpulan

- Permintaan pasokan, rencana ekspansi, grant laporan, diskusi, outcome.
- Uji role calon mitra modal, batas layanan, seed data, dan reset demo.
- README, panduan demo, video, akses repository/hosting, dan freeze perubahan.

**Keluar tahap:** seluruh fitur yang ditampilkan bekerja; keterbatasan terdokumentasi; link pengumpulan dapat dibuka dari sesi baru.

Tanggal dan pembagian orang belum disepakati. Susun jadwal mundur dari tenggat resmi dengan cadangan untuk hosting dan video; jangan menunggu hari terakhir untuk verifikasi administrasi atau deployment.

## 24. Risiko dan mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Cakupan terlalu luas | Bangun urutan P0-P2; ekspansi tidak menghambat kasir/konsinyasi |
| Kemiripan dengan Trustip | Jangan klaim unik tanpa bukti; perkuat integrasi kasir campuran, transparansi koreksi, analisis, dan hubungan permintaan-ekspansi |
| Belum ada wawancara | Gunakan sumber publik dan uji kegunaan, pisahkan hipotesis dari hasil terukur |
| Selisih fisik dan kecurangan input | Audit, konfirmasi kedua pihak, bukti, dan peringatan; sistem tidak menjamin kebenaran fisik |
| Double submit atau transaksi serentak | Idempotency, constraint, row lock/update kondisional, database transaction |
| Salah menganggap saldo kas sebagai pendapatan | Pisahkan bruto, hak produsen, bagian toko, dan pembayaran setoran |
| AI keliru atau biaya tinggi | Fakta deterministik, validasi output, quota, timeout, fallback, dan flag disable |
| Kebocoran laporan/penjualan toko | Tenant authorization, proyeksi per item, private bucket, grant terperinci |
| Serverless/pooler bermasalah | Spike deployment awal, konfigurasi driver, pool terbatas, transaksi singkat, job persisten |
| Salah tafsir fitur investor | Sandbox simulasi dan gerbang penelaahan hukum sebelum layanan nyata |
| Klaim visual palsu | Tidak memakai testimoni, angka adopsi, proyeksi hasil, atau badge tanpa dasar |
| Interpretasi aturan kompetisi | Periksa ketentuan resmi yang relevan; jangan menyatakan izin template atau promosi tanpa dasar |

## 25. Keputusan yang masih terbuka

Semua item berikut mempunyai default usulan pada bagian terkait; belum menjadi keputusan eksplisit pengguna.

| Topik | Default usulan / keputusan yang diperlukan |
| --- | --- |
| Harga kemitraan | Harga setor dan harga jual tetap; skema persentase belum masuk awal |
| Diskon, kredit, pajak, refund pelanggan | Ditunda atau melalui koreksi terkontrol; perlu persetujuan jika diperluas |
| Kualitas stok awal | Pengelola memasukkan saldo, tidak dianggap sudah diverifikasi pihak luar |
| Kedaluwarsa | Ambang H-7/H-3/H-1 dan kebijakan akhir tanggal perlu dicocokkan dengan jenis produk |
| Kapasitas mitra | Satuan dan rentang waktu harus cocok; data yang belum terstruktur tidak ditebak |
| Provider AI | Belum dipilih; ukur kualitas, biaya, dan privasi dengan dataset yang sama |
| Map dan geocoding | Leaflet usulan; tile/geocoding provider, kuota, dan lisensi ditetapkan saat implementasi |
| Hosting | Paket Vercel/Supabase dan region belum dipilih; uji resource serta cron sebelum menetapkan SLA |
| Retensi | Kebijakan audit, dokumen, AI log, akun tutup, serta permintaan penghapusan perlu ditetapkan |
| Admin | Metode akses internal dan prosedur suspend/penyelesaian kewajiban perlu ditetapkan |
| Produksi investor | Tetap nonaktif untuk pendanaan nyata sampai penelaahan hukum dan keputusan layanan |
| Jadwal tim | Jumlah anggota, pembagian kerja, dan kapasitas pengembangan belum diberikan |

## 26. Daftar keputusan akhir agar tidak kembali ke versi lama

- Nama: **Lokama**.
- Fokus: kerja sama konsinyasi antar-UMKM; stok fisik berada di toko penerima titipan.
- Produk sendiri dan titipan dicatat melalui kasir sederhana, bisa dalam satu transaksi.
- Kasir dan dashboard adalah halaman berbeda dalam satu akun dengan data yang terhubung.
- Katalog membantu kemitraan, bukan marketplace B2C.
- Dua role utama: Pengelola UMKM dan Calon Mitra Modal; admin internal minimum tetap ada.
- Tidak ada role staf terpisah pada rilis awal. Produsen/toko adalah posisi usaha.
- Peta berada pada halaman khusus, tidak mendominasi hero landing.
- Tambahan yang wajib dibawa: rekomendasi mitra dengan alasan, monitor kemitraan berbasis indikator, dan alarm kedaluwarsa per batch.
- AI analis adalah fitur AI unggulan; pencatatan teks adalah pendukung, dengan konfirmasi sebelum simpan.
- Permintaan pasokan dan data aktual mendasari rencana ekspansi; proyeksi tidak disebut hasil nyata.
- Modul calon investor berhenti pada hasil diskusi/pemeriksaan simulasi, bukan kontrak atau transfer.
- Forum, komunitas/grup lengkap, dropship, hampers gabungan, marketplace, dan investasi transaksional tidak termasuk rilis awal.
- Desain mengikuti arah biru elektrik-indigo-lavender dari referensi terakhir, tetapi desain, kode, dan konten dibuat sendiri.
- Stack: React + TypeScript + Vite, Go Fiber, Supabase, Vercel, satu repository.
- PRD ini adalah acuan implementasi dan review, bukan bukti aplikasi telah dibangun, tervalidasi pasar, patuh hukum, atau pasti juara.

## 27. Definisi selesai rilis lomba

Rilis siap diperlihatkan jika alur yang dipublikasikan dapat dijalankan end to end, kasus transaksi dan izin akses kritis lolos, data contoh konsisten, UI responsif serta status jelas, AI memiliki fallback, dan ekspansi ditandai simulasi. Repository harus mempunyai petunjuk menjalankan, konfigurasi contoh tanpa secret, migrasi, seed, arsitektur, akun demo, keterbatasan, serta cara menguji.

Sebelum pengumpulan, periksa URL hosting, akses repository dan video dari sesi baru; pastikan tidak ada template aplikasi siap pakai yang dilarang, secret, data pribadi asli tanpa izin, atau klaim keberhasilan yang tidak didukung. Siapkan tim menjelaskan aliran data, aturan uang/stok, bantuan AI, dan batas layanan. Semua pekerjaan yang belum selesai harus disebutkan secara jujur, bukan disembunyikan di balik mockup.

---

# BAGIAN II — Spesifikasi implementasi teknis v2.0

Seluruh bagian berikut adalah rancangan teknis yang perlu direview tim. Tidak ada fitur v1.0 yang dihapus. Skema merupakan desain logis PostgreSQL, bukan migration SQL yang telah dieksekusi. Semua nilai contoh adalah simulasi. Tidak ada klaim keberhasilan deployment, kepatuhan hukum, atau pengujian yang belum dilakukan.

## 28. Arsitektur implementasi

### 28.1 Prinsip dan batas layanan

- React + TypeScript + Vite menyediakan UI; Go Fiber merupakan satu-satunya penulis transaksi bisnis. Supabase Auth menangani identitas; PostgreSQL merupakan sumber kebenaran; Storage menyimpan media; Vercel menampung frontend dan entry HTTP Go setelah spike berhasil.
- Modular monolith: modul berkomunikasi melalui service interface dalam satu proses request dan satu transaksi database bila diperlukan. Tidak ada microservices, broker eksternal, Redis, atau worker permanen yang diwajibkan.
- Query publik hanya mengembalikan proyeksi publik; query privat selalu menggunakan actor yang diturunkan dari token dan hubungan usaha. Jangan mengandalkan filter React.
- Gunakan read model untuk ringkasan; saldo materialized dapat dibangun kembali dari ledger. API tidak membuat angka finansial dari state frontend.

```mermaid
flowchart TD
  UI[React Vite] -->|JWT| API[Go Fiber HTTP API]
  UI --> AUTH[Supabase Auth]
  API --> AZ[Authorization and validation]
  AZ --> S[Domain services]
  S --> DB[(PostgreSQL via pooler)]
  S --> ST[Supabase Storage]
  S --> AI[AI provider adapter]
  CRON[Authenticated scheduler] --> API
  DB --> OUT[Outbox and job state]
  UI --> MAP[Map tile provider]
```

### 28.2 Struktur repository usulan

```text
lokama/
  frontend/src/
    app/              # router, providers, layout, session
    features/         # discovery, partnership, inventory, sales, settlement,
                      # reporting, ai, supply, expansion, moderation
    components/       # komponen UI orisinal, aksesibel
    lib/              # api client, auth, format rupiah, query keys
    styles/           # design tokens, typography
    test/
  backend/
    cmd/local/        # app.Listen hanya lokal
    internal/
      bootstrap/      # config dan dependency injection
      platform/       # db, auth, storage, logging, ai adapter
      domain/         # tiap modul: handler, service, repository, types, tests
      middleware/     # authn/authz helpers, request ID, recover, limits
      jobs/           # invoice, expiry, outbox
    go.mod
  api/                # entry Vercel, lokasi final setelah spike
  database/
    migrations/
    queries/
    seeds/
    tests/
  docs/
    PRD.md
    openapi.yaml      # dibuat dari kontrak section 31
    architecture.md
    demo.md
  .env.example
  vercel.json
  README.md
```

Service menerima `context.Context`, actor dan command tervalidasi. Repository menerima executor database yang bisa berupa transaksi; handler tidak menyusun SQL bisnis. Hindari circular import: service lintas modul memakai interface, atau orchestrator penjualan mengendalikan transaksi inventory + settlement + outbox. UI memakai TanStack Query (usulan) untuk server state; state keranjang tetap lokal sampai posting; cache query key memuat identitas usaha dan filter. Saat logout bersihkan cache privat.

## 29. ERD dan kamus data

### 29.1 Konvensi skema

- PK default `id uuid` generated server/database; `created_at timestamptz NOT NULL DEFAULT now()` pada setiap tabel kecuali dijelaskan; tabel mutable memiliki `updated_at` serta `version int NOT NULL DEFAULT 1` bila dipakai optimistic concurrency. Semua waktu UTC; tanggal operasional memakai `date` dalam zona usaha.
- Notasi kamus: `!` wajib/NOT NULL, `?` nullable, `UQ` unique, `FK` foreign key. `uuid` FK ditulis `→ tabel`; `text`, `int`, `bigint`, `bool`, `date`, `ts` (timestamptz), `jsonb`, `numeric` (koordinat saja). Kolom tanpa tanda `?` wajib. Rupiah menggunakan bigint, kuantitas integer positif kecuali delta bertanda; saldo integer nonnegatif. Batas atas wajar divalidasi server agar tidak overflow. Enum status memakai text + CHECK atau enum PostgreSQL yang disepakati dalam migration.
- Default FK ON DELETE RESTRICT/NO ACTION untuk histori, tidak cascade menghapus ledger atau settlement. Akun ditutup melalui deaktivasi; penghapusan data pribadi memerlukan kebijakan terpisah. Child murni draft boleh dihapus melalui service yang memeriksa status; default tidak menghapus histori. Tabel di schema bisnis privat (usulan `app`); `auth.users` dikelola Supabase. Jangan menyalin password/hash/token.
- `version` dipakai untuk terms, status workflow dan rekonsiliasi, bukan untuk mengganti append-only ledger. Semua `business_id` berarti tenant atau pihak yang berhak, bukan input terpercaya. Composite FK atau verifikasi transaksi memastikan foreign key berada pada tenant dan konteks yang tepat.
- Foto publik dan dokumen privat dipisah; `file_assets` menyimpan storage key dan metadata, bukan isi file. ID simulasi dan mode sandbox tidak boleh bercampur data produksi.

### 29.2 ERD inti (ringkas)

```mermaid
erDiagram
  profiles ||--o| businesses : manages
  businesses ||--o{ products : owns
  businesses ||--o{ stock_locations : operates
  products ||--o{ batches : identifies
  batches ||--o{ stock_balances : located_at
  stock_locations ||--o{ stock_balances : holds
  batches ||--o{ stock_movements : tracks
  businesses ||--o{ partnerships : producer
  businesses ||--o{ partnerships : retailer
  partnerships ||--o{ agreement_versions : versions
  agreement_versions ||--o{ agreement_terms : contains
  agreement_versions ||--o{ agreement_acceptances : approves
  partnerships ||--o{ shipments : sends
  shipments ||--o{ shipment_items : contains
  shipment_items ||--o{ receipt_items : received_as
  businesses ||--o{ sales : records
  sales ||--o{ sale_items : contains
  sale_items ||--o{ sale_allocations : allocates
  batches ||--o{ sale_allocations : supplies
  sale_allocations ||--o| payable_events : creates
  partnerships ||--o{ invoices : bills
  invoices ||--o{ invoice_items : contains
  payable_events ||--o| invoice_items : allocated_to
  invoices ||--o{ payments : receives
  partnerships ||--o{ supply_requests : requests
  businesses ||--o{ expansion_plans : creates
  expansion_plans ||--o{ expansion_versions : versions
  expansion_versions ||--o{ interest_requests : attracts
  interest_requests ||--o| discussions : opens
  discussions ||--o{ access_grants : authorizes
```

Diagram hanya menampilkan hubungan utama; tabel lengkap di bawah adalah acuan desain. Satu allocation dapat melahirkan satu payable positif; adjustment tambahan mengacu peristiwa asal, tidak memakai unique yang sama.

### 29.3 Identitas, profil, katalog dan pencarian

| Tabel | Kolom selain PK dan timestamp standar | Constraint dan tujuan |
|---|---|---|
| `profiles` | `id uuid → auth.users` (PK); `role text`; `display_name text`; `status text` | role `manager/capital_partner/admin`; role admin hanya internal; status active/suspended/closed |
| `businesses` | `owner_user_id → profiles`; `slug text`; `name text`; `category_id → categories`; `description text?`; `city text`; `service_area text?`; `timezone text`; `business_contact text?`; `contact_public bool`; `status text`; `is_open_to_partnership bool`; `demo_mode bool` | UQ owner, slug; profil terbit hanya bila field wajib lengkap; satu usaha per akun |
| `business_locations` | `business_id → businesses`; `latitude numeric?`; `longitude numeric?`; `public_latitude numeric?`; `public_longitude numeric?`; `address_private text?`; `visibility text` | UQ business; lat -90..90, lon -180..180, pasangan koordinat wajib berpasangan; publik hanya titik yang disetujui |
| `categories` | `name text`; `slug text`; `active bool` | UQ slug; master kategori seed |
| `file_assets` | `owner_user_id → profiles`; `business_id → businesses?`; `bucket text`; `object_key text`; `mime_type text`; `size_bytes bigint`; `visibility text`; `status text` | UQ bucket+object_key; size > 0; upload pending/ready/rejected; akses berdasarkan objek domain |
| `products` | `owner_business_id → businesses`; `category_id → categories`; `sku text`; `name text`; `description text?`; `unit text`; `own_sale_price bigint?`; `expiry_required bool`; `status text`; `is_listed bool` | UQ owner+normalized sku; harga >=0 bila ada; unit hitungan; produk arsip tidak dijual baru |
| `product_images` | `product_id → products`; `file_id → file_assets`; `sort_order int` | UQ product+sort_order; hanya asset publik yang disetujui pemilik |
| `business_images` | `business_id → businesses`; `file_id → file_assets`; `sort_order int` | UQ business+sort_order |
| `partnership_opportunities` | `business_id → businesses`; `kind text`; `title text`; `category_id → categories`; `area text`; `min_qty int?`; `max_qty int?`; `unit text?`; `capacity_period text?`; `requirements text?`; `status text`; `published_at ts?` | kind seeking_product/seeking_store; min<=max; kapasitas tanpa unit/periode tidak dipakai sebagai pasti cocok |
| `product_imports` | `business_id → businesses`; `file_id → file_assets?`; `state text`; `row_count int`; `validation_result jsonb`; `payload_hash text`; `confirmed_at ts?` | validasi seluruh file, posting sekali; hapus/retensi file sesuai kebijakan |

Usulan SKU normalisasi: trim dan uppercase saat penyimpanan; slug unik global lowercase. Produk arsip tetap dapat tampil di transaksi lama. Status draft/hidden/archived tidak ikut search. `demo_mode` digunakan bersama pemisahan lingkungan; flag bukan satu-satunya isolasi sandbox.

### 29.4 Kemitraan dan kesepakatan

| Tabel | Kolom | Constraint dan tujuan |
|---|---|---|
| `partnership_applications` | `applicant_business_id → businesses`; `target_business_id → businesses`; `producer_id → businesses`; `retailer_id → businesses`; `opportunity_id → partnership_opportunities?`; `status text`; `note text?`; `proposed_schedule text?` | applicant != target; producer/retailer tepat dua pihak; status FR-07 |
| `application_items` | `application_id → partnership_applications`; `product_id → products`; `proposed_qty int`; `note text?` | UQ application+product; produk milik producer; qty >0 |
| `application_comments` | `application_id → partnership_applications`; `author_user_id → profiles`; `body text` | hanya dua pihak; append-only |
| `partnerships` | `producer_id → businesses`; `retailer_id → businesses`; `application_id → partnership_applications`; `status text`; `ended_at ts?` | UQ application; producer != retailer; usulan satu hubungan aktif per pasangan terarah, beberapa produk per hubungan; pengakhiran tidak menutup kewajiban lama |
| `agreement_versions` | `partnership_id → partnerships`; `revision int`; `status text`; `created_by → profiles`; `effective_at ts?`; `settlement_schedule jsonb`; `delivery_terms text`; `return_terms text`; `loss_terms text`; `termination_terms text` | UQ partnership+revision; satu versi aktif per partnership (partial unique); isi frozen ketika diajukan untuk persetujuan; revisi baru bukan overwrite |
| `agreement_terms` | `agreement_version_id → agreement_versions`; `product_id → products`; `unit text`; `settlement_price bigint`; `sale_price bigint`; `minimum_qty int?` | UQ version+product; sale>=settlement>=0; bagian toko derived; produk milik producer |
| `agreement_acceptances` | `agreement_version_id → agreement_versions`; `business_id → businesses`; `actor_user_id → profiles`; `accepted_at ts` | UQ version+business; tepat dua pihak berbeda, versi sama; immutable |

`settlement_schedule` harus schema tervalidasi, bukan teks bebas untuk hitungan otomatis (usulan struktur `frequency=weekly, weekday=1..7, timezone, due_days>=0`). Default jadwal perlu ditetapkan tim. Setiap batch konsinyasi baru menunjuk term versi efektif, bukan lookup harga terbaru.

### 29.5 Persediaan, batch dan pengiriman

| Tabel | Kolom | Constraint dan tujuan |
|---|---|---|
| `stock_locations` | `business_id → businesses`; `kind text`; `name text` | lokasi logis store/own_stock/transit/return_quarantine/loss; satu lokasi per kind untuk awal kecuali transit dimodelkan per shipment; bukan fitur multi-cabang |
| `batches` | `product_id → products`; `owner_business_id → businesses`; `origin_batch_id → batches?`; `batch_code text`; `expires_on date?`; `agreement_term_id → agreement_terms?` | batch anak dibuat saat alokasi titipan, mempertahankan lineage fisik; owner sama dengan product; term konsinyasi tidak berubah; batch code bukan global unique |
| `stock_balances` | `batch_id → batches`; `location_id → stock_locations`; `quantity int`; `version int` | UQ batch+location; quantity >=0; materialized dari ledger; saldo termasuk stok tertahan sampai pindah lokasi |
| `stock_movements` | `batch_id → batches`; `location_id → stock_locations`; `quantity_delta int`; `movement_kind text`; `source_type text`; `source_id uuid`; `source_line_id uuid`; `actor_user_id → profiles?`; `operation_id uuid`; `reason text?`; `occurred_at ts` | delta !=0; UQ operation+source_line+batch+location+movement_kind (atau sequence eksplisit bila beberapa kaki serupa); append-only; sumber polymorphic diverifikasi service |
| `stock_holds` | `batch_id → batches`; `location_id → stock_locations`; `quantity int`; `source_type text`; `source_id uuid`; `status text`; `released_at ts?` | qty>0; active/released/consumed; total active hold <= saldo, di bawah lock; tidak memutasi ledger sampai barang pindah |
| `shipments` | `partnership_id → partnerships`; `agreement_version_id → agreement_versions`; `status text`; `sent_at ts?`; `note text?` | versi efektif saat posting; producer sebagai pengirim; tidak batal setelah dikirim tanpa proses penyelesaian |
| `shipment_items` | `shipment_id → shipments`; `source_batch_id → batches`; `consignment_batch_id → batches`; `agreement_term_id → agreement_terms`; `quantity int` | qty>0; batch anak dan asal produk/owner sama; stok anak transit dibuat secara atomik |
| `receipts` | `shipment_id → shipments`; `receiver_user_id → profiles`; `received_at ts`; `note text?` | immutable setelah posting; satu shipment dapat diterima beberapa kali |
| `receipt_items` | `receipt_id → receipts`; `shipment_item_id → shipment_items`; `quantity int` | qty>0; total diterima <= terkirim; setiap item receipt mengacu shipment sama |
| `shipment_discrepancies` | `shipment_item_id → shipment_items`; `reported_qty int`; `reason text`; `status text`; `resolution_kind text?`; `resolved_at ts?` | qty>0; saldo belum diterima tetap transit sampai diterima/ditarik/diselesaikan; penyelesaian dua pihak |
| `shipment_discrepancy_approvals` | `discrepancy_id → shipment_discrepancies`; `business_id → businesses`; `actor_user_id → profiles`; `decision text` | UQ discrepancy+business untuk satu versi keputusan; revisi baru memerlukan keputusan baru |

**Model stok:** satu unit hanya berada pada satu lokasi logis. Ketika 30 unit batch asal dialokasikan untuk dikirim, mutasi -30 di lokasi asal dan +30 pada batch anak transit. Penerimaan 28 mengurangi transit 28, menambah stok toko 28. Dua unit tersisa tidak dianggap hilang sebelum diselesaikan. Perpindahan dari batch induk ke anak harus konservatif dalam satu transaksi; agregasi kepemilikan menjumlah saldo semua batch/lokasi satu kali. Produk expired/karantina dan hold dikeluarkan dari stok jual, bukan dikurangi dua kali. Stok keluar adalah view saldo milik produsen di toko/transit, bukan baris stok ekstra.

### 29.6 Kasir, pembatalan dan kewajiban

| Tabel | Kolom | Constraint dan tujuan |
|---|---|---|
| `sales` | `retailer_id → businesses`; `actor_user_id → profiles`; `receipt_number text`; `sold_at ts`; `method text`; `total_amount bigint`; `cash_received bigint?`; `change_amount bigint?`; `status text` | UQ retailer+receipt_number; total>=0; cash received>=total jika tunai; posted/reversed/partially_corrected |
| `sale_items` | `sale_id → sales`; `product_id → products`; `owner_business_id → businesses`; `quantity int`; `product_name_snapshot text`; `unit_snapshot text`; `unit_sale_price bigint`; `line_total bigint` | qty>0; line_total=qty*price; satu line tidak mencampur harga jual berbeda |
| `sale_allocations` | `sale_item_id → sale_items`; `batch_id → batches`; `location_id → stock_locations`; `agreement_term_id → agreement_terms?`; `quantity int`; `unit_sale_price bigint`; `unit_settlement_price bigint?`; `retailer_share bigint?` | sum qty=line qty; term null untuk produk sendiri; titipan share=qty*(sale-settlement); snapshot harga termasuk versi lama |
| `sale_corrections` | `sale_id → sales`; `actor_user_id → profiles`; `reason text`; `status text`; `refund_amount bigint?`; `posted_at ts?` | pending/approved/rejected/posted; sale asli tetap immutable; tidak lebih dari nilai asal yang belum dikoreksi |
| `sale_correction_items` | `correction_id → sale_corrections`; `allocation_id → sale_allocations`; `quantity int`; `condition text`; `refund_amount bigint` | cumulative qty <= allocation qty; layak jual vs karantina |
| `sale_correction_approvals` | `correction_id → sale_corrections`; `business_id → businesses`; `actor_user_id → profiles`; `decision text` | UQ correction+business; semua produsen terdampak menyetujui sebelum hak dikurangi |
| `payable_events` | `partnership_id → partnerships`; `sale_allocation_id → sale_allocations?`; `correction_item_id → sale_correction_items?`; `source_event_id → payable_events?`; `event_kind text`; `amount_delta bigint`; `effective_at ts`; `reason text?` | sale positif unik per allocation; adjustment signed nonzero dan sumber wajib; adjustment lain memakai source operation unique; append-only |

Nomor struk unik tenant dibuat sequence/counter database atau ID terformat yang bebas bentrok; bukan `count+1`. Penjualan titipan tidak mencatat transaksi kedua bagi produsen; proyeksi item dan payable berasal dari data yang sama. Untuk pembalikan dengan banyak produsen, approval semua yang terdampak diperlukan; produk sendiri dapat dibuat koreksi terpisah agar tidak ikut menunggu jika dipilih tim.

### 29.7 Retur, rekonsiliasi dan penyelesaian

| Tabel | Kolom | Constraint dan tujuan |
|---|---|---|
| `return_requests` | `partnership_id → partnerships`; `requested_by → profiles`; `kind text`; `status text`; `reason text`; `sent_at ts?`; `received_at ts?` | kind unsold/damaged/expired/lost; customer return ditangani sale correction, bukan retur ini; lost memakai penyelesaian bukan penerimaan fisik |
| `return_items` | `return_id → return_requests`; `batch_id → batches`; `source_location_id → stock_locations`; `quantity int`; `condition text`; `hold_id → stock_holds?` | qty>0; hold aktif sejak diajukan jika barang fisik ada; tidak menjual unit tertahan |
| `return_approvals` | `return_id → return_requests`; `business_id → businesses`; `actor_user_id → profiles`; `decision text`; `note text?` | UQ return+business per versi; kedua pihak untuk kerugian; penolakan tidak melepaskan barang tak layak ke stok jual |
| `return_receipts` | `return_item_id → return_items`; `quantity int`; `condition text`; `received_by → profiles`; `received_at ts` | cumulative diterima<=dikirim; posting mutasi transit→lokasi retur/karantina |
| `reconciliation_sessions` | `partnership_id → partnerships`; `location_id → stock_locations`; `cutoff_at ts`; `status text`; `created_by → profiles`; `revision int` | draft/submitted/revision_required/approved/rejected/posted; freeze snapshot pada cut-off |
| `reconciliation_items` | `session_id → reconciliation_sessions`; `batch_id → batches`; `expected_qty int`; `actual_qty int`; `balance_version int`; `reason text?` | UQ session+batch; qty>=0; selisih derived; final check saldo versi |
| `reconciliation_approvals` | `session_id → reconciliation_sessions`; `revision int`; `business_id → businesses`; `actor_user_id → profiles`; `decision text`; `note text?` | UQ session+revision+business; final hanya versi sama |
| `evidence_links` | `file_id → file_assets`; `business_id → businesses`; `object_type text`; `object_id uuid`; `purpose text` | target diverifikasi terhadap allowlist dan akses; bukti privat, no public URL |
| `loss_resolutions` | `partnership_id → partnerships`; `return_item_id → return_items?`; `reconciliation_item_id → reconciliation_items?`; `discrepancy_id → shipment_discrepancies?`; `quantity int`; `settlement_delta bigint`; `reason text`; `status text` | tepat satu referensi asal; dua persetujuan sebelum adjustment; tidak otomatis penjualan |
| `loss_resolution_approvals` | `resolution_id → loss_resolutions`; `business_id → businesses`; `actor_user_id → profiles`; `decision text` | UQ resolution+business per versi |

Penyederhanaan yang diusulkan: satu request retur dapat berisi banyak batch, tetapi posting pengiriman seluruh jumlah yang disetujui sekaligus; penerimaan boleh parsial dan status mengikuti jumlah. Kehilangan tanpa barang fisik tidak membuat hold yang tidak mungkin; penyelesaiannya melalui koreksi stok dan persetujuan kerugian. Keputusan ini memerlukan review karena PRD v1.0 belum menentukan detail retur parsial.

### 29.8 Tagihan dan pembayaran

| Tabel | Kolom | Constraint dan tujuan |
|---|---|---|
| `invoices` | `partnership_id → partnerships`; `period_start date`; `period_end date`; `due_date date`; `status text`; `number text`; `issued_at ts?`; `total_amount bigint` | period_start<=end; UQ partnership+period range+number atau satu invoice per periode jika disepakati; nominal final>=0 |
| `invoice_items` | `invoice_id → invoices`; `payable_event_id → payable_events`; `amount_delta bigint` | UQ payable_event_id untuk alokasi aktif (usulan: draft juga reservasi; melepas hanya draft batal secara atomik); snapshot event |
| `payments` | `invoice_id → invoices`; `reported_by → profiles`; `amount bigint`; `method text`; `reference text?`; `proof_file_id → file_assets?`; `reported_at ts`; `status text`; `confirmed_at ts?`; `confirmed_by → profiles?`; `reject_reason text?` | amount>0; reported/confirmed/rejected; konfirmasi oleh producer; status final tidak ditimpa |
| `settlement_credits` | `partnership_id → partnerships`; `source_event_id → payable_events`; `original_amount bigint`; `remaining_amount bigint`; `status text` | UQ source event; remaining>=0 <= original; usulan carry-forward bila adjustment negatif tidak dapat dimasukkan invoice nonnegatif |
| `credit_applications` | `credit_id → settlement_credits`; `invoice_id → invoices`; `amount bigint` | qty uang>0; sum<=credit; UQ credit+invoice untuk satu penerapan; tidak menghitung event sumber dua kali |

`total_amount` adalah jumlah item saat penerbitan setelah kredit yang sah. Outstanding = total_amount - sum(confirmed payments), tidak termasuk pending. Saldo tersedia untuk pengajuan = outstanding - sum(reported payments). Semua perhitungan di bawah lock invoice. Jika adjustment setelah invoice lunas menghasilkan kredit, pilih satu representasi: event adjustment dialokasikan menjadi kredit, lalu credit application mengurangi invoice berikutnya; event yang sama tidak boleh sekaligus menjadi invoice item. Jika tidak ada invoice berikutnya, penyelesaian terpisah dicatat dengan persetujuan; jangan membuat invoice negatif. Mekanisme kredit adalah usulan teknis untuk FR-11/14, perlu keputusan tim sebelum DDL final.

### 29.9 Pasokan, ekspansi dan diskusi sandbox

| Tabel | Kolom | Constraint dan tujuan |
|---|---|---|
| `supply_requests` | `partnership_id → partnerships`; `requested_by → profiles`; `status text`; `needed_on date`; `note text?` | toko mengajukan, produsen menanggapi; versi aktif eksplisit |
| `supply_request_versions` | `request_id → supply_requests`; `revision int`; `proposed_by → profiles`; `status text`; `needed_on date` | UQ request+revision; alternatif tidak otomatis disetujui |
| `supply_request_items` | `request_version_id → supply_request_versions`; `product_id → products`; `quantity int` | UQ version+product; qty>0; produk sesuai partnership |
| `supply_acceptances` | `request_version_id → supply_request_versions`; `business_id → businesses`; `actor_user_id → profiles`; `accepted_at ts` | UQ version+business; versi disepakati dua pihak |
| `supply_fulfillments` | `request_item_id → supply_request_items`; `shipment_item_id → shipment_items`; `quantity int` | qty>0; total terkirim tidak lebih dari disepakati; jumlah diterima dari receipt; UQ shipment_item+request_item |
| `expansion_plans` | `business_id → businesses`; `status text`; `published_version_id → expansion_versions?`; `demo_mode bool` | CHECK demo_mode=true pada rilis lomba; published_version milik plan yang sama |
| `expansion_versions` | `plan_id → expansion_plans`; `revision int`; `title text`; `objective text`; `funding_need bigint`; `current_capacity int?`; `target_capacity int?`; `capacity_unit text?`; `capacity_period text?`; `assumptions text`; `risks text`; `public_summary text?`; `status text` | UQ plan+revision; snapshot frozen setelah publish; kebutuhan bukan target penghimpunan dana |
| `expansion_budget_lines` | `expansion_version_id → expansion_versions`; `label text`; `amount bigint` | amount>=0; jumlah sesuai funding_need sebelum publish |
| `expansion_snapshots` | `expansion_version_id → expansion_versions`; `metric_key text`; `value jsonb`; `kind text`; `period_start date?`; `period_end date?`; `captured_at ts`; `source_ref jsonb`; `public_approved bool` | kind actual/projection/simulation; untuk lomba semua sumber fiktif diberi label; tidak membawa identitas pihak lain |
| `expansion_documents` | `expansion_version_id → expansion_versions`; `file_id → file_assets`; `title text` | privat; dokumen versi tertentu |
| `interest_requests` | `expansion_version_id → expansion_versions`; `partner_user_id → profiles`; `intro text`; `question text?`; `status text` | UQ version+partner untuk request aktif; role sandbox; bukan komitmen |
| `discussions` | `interest_id → interest_requests`; `status text`; `closed_at ts?` | UQ interest; peserta terbatas owner plan dan partner terkait |
| `discussion_messages` | `discussion_id → discussions`; `author_user_id → profiles`; `body text`; `kind text`; `meeting_at ts?` | append-only; meeting usulan, bukan kalender; tidak ada nominal investasi yang diproses |
| `document_requests` | `discussion_id → discussions`; `requested_by → profiles`; `document_id → expansion_documents?`; `description text`; `status text` | dokumen harus milik plan yang dibahas |
| `access_grants` | `discussion_id → discussions`; `document_id → expansion_documents`; `recipient_user_id → profiles`; `granted_by → profiles`; `purpose text`; `starts_at ts`; `expires_at ts`; `revoked_at ts?` | expires>starts; recipient peserta terkait; grant terikat dokumen/versi; signed URL pendek |
| `discussion_outcomes` | `discussion_id → discussions`; `actor_user_id → profiles`; `outcome text`; `note text?` | append-only; enum needs_revision/closed/further_review; tidak ada funded |

Sandbox lebih aman memakai environment/data terpisah dan akun calon mitra modal yang disediakan tim. Endpoint signup publik tidak dapat membuat role calon mitra modal nyata; pilihan role FR-01 pada versi demo hanya mengarah akun sandbox atau onboarding terisolasi. Ini usulan implementasi untuk memenuhi gerbang FR-21/22 dan bagian 16.3; tidak menghapus fitur demo.

### 29.10 Infrastruktur data

| Tabel | Kolom | Constraint dan tujuan |
|---|---|---|
| `idempotency_keys` | `actor_user_id → profiles`; `operation text`; `key text`; `payload_hash text`; `status text`; `resource_id uuid?`; `response_code int?`; `response_body jsonb?`; `expires_at ts?` | UQ actor+operation+key; hash payload canonical; simpan response minimum tanpa data sensitif; retry otorisasi ulang |
| `audit_logs` | `actor_user_id → profiles?`; `business_id → businesses?`; `action text`; `resource_type text`; `resource_id uuid`; `request_id text`; `details jsonb`; `occurred_at ts` | append-only; redaksi PII; before/after minimal; bukan audit seluruh secret |
| `outbox_events` | `event_type text`; `aggregate_id uuid`; `dedupe_key text`; `payload jsonb`; `status text`; `attempts int`; `next_attempt_at ts`; `processed_at ts?` | UQ dedupe; retry backoff; payload referensi minimal; claim melalui SKIP LOCKED/lease |
| `notifications` | `recipient_user_id → profiles`; `event_key text`; `kind text`; `resource_type text`; `resource_id uuid`; `read_at ts?` | UQ recipient+event_key; akses resource rechecked saat dibuka |
| `job_runs` | `job_name text`; `run_key text`; `status text`; `cursor jsonb?`; `lease_until ts?`; `attempts int`; `error_code text?` | UQ job+run_key; lease/retry; job dapat diulang |
| `ai_requests` | `business_id → businesses`; `actor_user_id → profiles`; `kind text`; `provider text`; `model text`; `status text`; `latency_ms int?`; `input_tokens int?`; `output_tokens int?`; `error_code text?` | tanpa raw prompt sensitif default; agregasi kuota; retensi ditetapkan |
| `ai_drafts` | `business_id → businesses`; `actor_user_id → profiles`; `request_id → ai_requests`; `intent text`; `normalized_payload jsonb`; `status text`; `expires_at ts`; `confirmed_resource_id uuid?` | satu draft per intent; validasi ulang saat konfirmasi; input ambiguity tidak diposting; data minimal |
| `moderation_reports` | `reporter_user_id → profiles`; `target_type text`; `target_id uuid`; `reason text`; `status text` | target allowlist; reporter hanya laporan sendiri |
| `moderation_actions` | `report_id → moderation_reports?`; `admin_user_id → profiles`; `target_type text`; `target_id uuid`; `action text`; `reason text` | append-only; semua tindakan disertai audit |

### 29.11 Indeks, views dan migration

Indeks yang direncanakan (seluruh FK yang sering di-join diberi indeks; verifikasi EXPLAIN pada data uji):

- `businesses(status, category_id, city)`; `products(owner_business_id,status)`; `partnership_opportunities(status,category_id,area)`; normalized search `lower(name)`/trigram bila extension diizinkan. Untuk demo peta gunakan bounding box lat/lon publik dan limit; PostGIS bukan syarat.
- `partnerships(producer_id,status)` dan `(retailer_id,status)`; partial unique pasangan aktif sesuai keputusan; `agreement_versions(partnership_id,revision)` unique; partial unique satu active.
- `stock_balances(batch_id,location_id)` unique, `(location_id,batch_id)`; `batches(product_id,expires_on)`; `stock_movements(batch_id,location_id,occurred_at,id)`; active holds `(batch_id,location_id)`.
- `sales(retailer_id,sold_at DESC,id)`; `sale_items(owner_business_id,sale_id)`; `sale_allocations(batch_id)`; `payable_events(partnership_id,effective_at,id)`; `invoices(partnership_id,due_date,status)`; `payments(invoice_id,status)`.
- `notifications(recipient_user_id,created_at DESC,id)`; `outbox_events(status,next_attempt_at)`; `access_grants(recipient_user_id,document_id,expires_at)`; `ai_requests(business_id,created_at)`; `audit_logs(resource_type,resource_id,occurred_at)`.

Read models (internal SQL views/query, bukan public Data API): `v_sellable_stock` saldo dikurangi hold aktif, exclude expired/non-sellable location; `v_outstanding_invoices` total final minus confirmed; `v_producer_sale_projection` hanya allocation milik producer; `v_retailer_sales_summary` memisahkan bruto dan hak; `v_partner_health_facts` metrik dengan denominator; `v_expiry_candidates` saldo fisik relevan per batch. Hak view ditentukan query actor; view tidak otomatis membuat isolasi tenant.

Urutan migration: 001 schema/roles/extensions; 002 identity/catalog/assets; 003 partnership; 004 inventory/shipment; 005 sales/payables; 006 returns/reconciliation; 007 invoice/payment/credit; 008 supply/expansion; 009 audit/idempotency/jobs/AI/admin; 010 constraints/indexes/views/security grants. Atasi FK siklik (plan published_version, shipment batch/term) dengan menambahkan constraint setelah kedua tabel ada. Seed hanya setelah migration dan di environment demo. DDL final perlu check constraints, partial indexes, privilege dan pengujian nyata; jangan menjalankan DDL ilustratif pada production.

## 30. Integritas dan transaksi

### 30.1 Invarian yang tidak boleh dilanggar

| ID | Invarian | Enforcement yang diusulkan |
|---|---|---|
| INV-01 | Produk, batch dan term memiliki pemilik asal konsisten | FK, composite constraint atau validasi service dalam transaksi |
| INV-02 | Saldo fisik nonnegatif; stok jual tidak melebihi saldo dikurangi hold | Row lock, conditional update, CHECK quantity >= 0; lock saldo sebelum membaca hold |
| INV-03 | Perpindahan internal konservatif | Kaki keluar dan masuk dalam transaksi sama, kecuali sale/loss/stock adjustment yang memiliki sumber |
| INV-04 | Harga historis tidak berubah | Snapshot, term frozen dan append-only allocation |
| INV-05 | Kesepakatan hanya aktif setelah dua pihak menyetujui versi sama | Lock partnership, unique acceptance, state machine |
| INV-06 | Satu sale allocation titipan menghasilkan satu payable positif | Partial unique index, transaksi atomik |
| INV-07 | Payable event hanya dialokasikan satu kali | Unique allocation dan pengecekan lintas credit/invoice di bawah lock partnership |
| INV-08 | Pembayaran confirmed + pending tidak melampaui invoice | Lock invoice; status dan saldo dihitung ulang sebelum laporan/konfirmasi |
| INV-09 | Tidak ada transaksi ganda ketika retry | Unique idempotency scope dan hash payload; commit hasil bersama transaksi |
| INV-10 | Semua akses privat berasal dari actor dan relasi otorisasi | Service authorization, query scope, integration test |
| INV-11 | AI tidak mengubah data tanpa konfirmasi | Draft terpisah; posting melalui service bisnis normal |
| INV-12 | Penawaran modal nyata tidak dapat diproses | Isolasi sandbox dan tidak ada endpoint transaksi investasi |

### 30.2 Algoritma transaksi kasir

```text
POST sale(actor, input, idempotency_key):
  authenticate actor; resolve retailer; authorize active manager
  begin transaction
  claim idempotency key (actor, operation, key, canonical payload hash)
  if existing committed response: recheck authorization; return stored result
  if same key different hash: conflict
  resolve products, source ownership, sellable locations and valid terms
  lock affected balance rows in stable order (batch_id, location_id)
  recheck batch eligibility, holds, quantity and current allowed price
  allocate FEFO by eligible batch; no expiry => after dated batches
  if different sale prices across allocations: separate sale lines and re-preview
  if expected client total differs: rollback; require user confirmation of new total
  verify payment method and manual received confirmation
  insert sale, sale_items, allocations with snapshots
  decrement stock via paired ledger + materialized balance updates
  create positive payable for each consignment allocation
  write audit + outbox events + minimal committed idempotency result
  commit; return receipt and current totals
```

Harga dari request hanya `expected_total` atau quote untuk mendeteksi perubahan, bukan otoritas. Untuk tunai kembalian dihitung backend. Produk dengan batch berbeda harga setor tetapi harga jual sama dapat berada dalam satu line; jika harga jual berbeda, UI menampilkan line terpisah sebelum konfirmasi. Ketika konflik stok, jangan mengurangi item secara diam-diam. Retry akibat timeout memakai key yang sama; perubahan keranjang yang dikonfirmasi menghasilkan key baru. Tidak ada pembayaran nyata melalui aplikasi.

### 30.3 Transaksi pengiriman dan penerimaan

1. Posting pengiriman: lock partnership/versi efektif dan source balances; cek produsen, produk, expiry, kuantitas, kapasitas bila menjadi aturan kesepakatan. Buat consignment batch dan dua mutasi konservatif. Catat outbox dan idempotency.
2. Konfirmasi penerimaan: lock shipment/item dan saldo transit; validasi retailer dan cumulative received. Kurangi transit, tambah saldo fisik lokasi toko. Bila diterima sebagian, tampilkan saldo tertunda dan catatan selisih sesuai laporan, bukan penjualan.
3. Penyelesaian selisih pengiriman: kedua pihak menyetujui versi resolusi. Barang ditemukan dapat diterima, kembali dapat dipindah ke produsen, hilang dapat dikoreksi dengan alasan; adjustment uang hanya jika disepakati. Setiap aksi memiliki sumber dan tidak menghapus shipment asli.

### 30.4 Retur dan rekonsiliasi

- Ajukan retur: lock saldo, cek batch/kondisi, buat hold dan request. Barang rusak/expired tidak dihitung stok jual sejak statusnya diketahui. Untuk kehilangan tanpa barang, gunakan jalur selisih, bukan hold barang fisik yang tidak ada.
- Posting pengiriman balik: validasi approval dan hold, konsumsi hold, pindahkan saldo dari toko ke lokasi transit retur. Penerimaan produsen memindahkan saldo ke lokasi retur/karantina; inspeksi layak jual merupakan tindakan eksplisit.
- Rekonsiliasi: snapshot saldo dan versi pada cut-off; bandingkan hitung fisik. Koreksi final setelah dua approval untuk versi sama; lock saldo. Jika terjadi mutasi setelah snapshot yang belum ditangani, kembalikan `VERSION_CONFLICT` dan minta tinjau ulang, bukan menimpa saldo terbaru. Jumlah fisik positif tidak otomatis membuat hak finansial.
- Loss/damage resolution: referensikan peristiwa asli; nominal kompensasi sesuai kesepakatan dua pihak; append payable adjustment bila relevan. Admin tidak mengesahkan atas nama mitra.

### 30.5 Tagihan, pembayaran dan koreksi

- Job invoice mengunci partnership, memilih payable yang belum dialokasikan hingga periode cut-off, menyusun draft dan item unik, menerbitkan setelah aturan terpenuhi. Draft dapat diperiksa sebelum terbit; gunakan kunci periode/idempotency. Event terlambat masuk periode berikut atau penyesuaian terdokumentasi, bukan menambah invoice terbit diam-diam.
- Report payment: lock invoice; pastikan aktor retailer, status terbit, `amount > 0` dan tidak melebihi saldo tersedia termasuk pending. Simpan laporan pembayaran dan bukti opsional privat; tidak mengubah outstanding sebelum confirmed.
- Confirm/reject: hanya producer terkait; lock invoice dan payment; status awal reported; confirm hanya jika outstanding cukup. Jika sudah confirmed dan key sama kembalikan hasil lama. Reject mencatat alasan; pengajuan ulang berupa payment baru.
- Sale correction: lock allocation dan cek kuantitas belum dikoreksi. Jika memengaruhi hak produsen tunggu approval. Posting reversal mengembalikan stok layak ke lokasi fisik yang benar atau karantina; negative payable adjustment mereferensikan sumber. Invoice dan payment terbit tidak diedit. Credit carry-forward perlu keputusan final sebagaimana bagian 29.8.

### 30.6 Konkurensi dan kegagalan

Gunakan PostgreSQL transaction dengan locking eksplisit; READ COMMITTED dapat digunakan bila semua mutasi mengikuti lock protocol yang sama. SERIALIZABLE adalah alternatif jika tim menangani serialization failure. Urutan lock konsisten: idempotency claim → partnership bila diperlukan → dokumen bisnis (shipment/sale/invoice) → saldo batch terurut → child records. Jangan memanggil AI atau Storage network selama transaksi panjang. Retry terbatas untuk deadlock/serialization failure dengan key yang sama; tidak melakukan retry otomatis atas validation error. Constraint violation diubah menjadi domain error yang tidak membocorkan SQL. Integrasi file memakai tahap upload dan attach terotorisasi; cleanup orphan dengan job terpisah.

## 31. Kontrak REST API

### 31.1 Konvensi

Base path `/api/v1`. JSON request/response, UTC RFC 3339 untuk timestamp, ISO date untuk tanggal lokal. ID UUID string; uang rupiah integer (batasi rentang hingga safe integer JavaScript pada DTO atau gunakan string desimal yang disepakati). Pagination cursor berbasis urutan stabil `(created_at,id)` atau `(name,id)`; default 20, maksimum usulan 100. Search peta memakai bbox, limit, dan filter yang sama dengan direktori. Token `Authorization: Bearer <access_token>`, header `Idempotency-Key` untuk posting, `expected_version` untuk aksi dengan concurrency. Actor/tenant tidak berasal dari header buatan client. Public endpoints hanya fields publik.

```json
{"data":{"id":"uuid","status":"posted"},"meta":{"request_id":"req-id"}}
```

```json
{"error":{"code":"INSUFFICIENT_STOCK","message":"Stok berubah. Periksa keranjang kembali.","fields":[{"field":"items[0].quantity","reason":"available_quantity_changed"}]},"meta":{"request_id":"req-id"}}
```

| HTTP | Domain code contoh |
|---|---|
| 400 | INVALID_REQUEST, MALFORMED_JSON |
| 401 | UNAUTHENTICATED, SESSION_EXPIRED |
| 403/404 | FORBIDDEN atau NOT_FOUND untuk objek yang tidak boleh diketahui |
| 409 | VERSION_CONFLICT, INSUFFICIENT_STOCK, IDEMPOTENCY_CONFLICT, INVALID_TRANSITION |
| 422 | VALIDATION_FAILED, PRICE_CHANGED, AMBIGUOUS_REFERENCE |
| 429 | RATE_LIMITED, AI_QUOTA_EXCEEDED |
| 503 | AI_UNAVAILABLE, DEPENDENCY_UNAVAILABLE |

### 31.2 Endpoint discovery dan identitas

Notasi akses: Pub publik, U pengelola UMKM, P pihak kemitraan yang terkait, M calon mitra modal sandbox, A admin, J scheduler internal. POST aksi final berlabel IK membutuhkan idempotency key; EV expected version. Endpoint merupakan usulan nama dan payload minimum, belum OpenAPI executable. Setiap path dengan ID memerlukan ownership/relationship check.

| Method/path relatif | Akses | Input atau fungsi |
|---|---|---|
| GET `/me` | Auth | identitas, role, status dan usaha terkait |
| POST `/businesses` | U, IK | profil awal; satu usaha per akun |
| GET/PATCH `/businesses/me` | U | profil privat; patch whitelist + EV |
| POST `/businesses/me/publish` | U, EV | publikasi setelah validasi |
| GET `/businesses` | Pub | q, city, category, position, cursor |
| GET `/businesses/{slug}` | Pub | proyeksi profil dan katalog publik |
| GET `/products/public` | Pub | filter katalog kemitraan |
| GET `/map/businesses` | Pub | bbox, filter; koordinat publik saja |
| GET `/categories` | Pub | kategori aktif |
| GET/POST `/products` | U | produk sendiri, create name/SKU/unit/price |
| GET/PATCH `/products/{id}` | U | detail sendiri, EV; archive bukan delete histori |
| POST `/products/{id}/archive` | U, EV | arsip produk |
| POST `/imports/preview` | U | file CSV/XLSX, validasi row |
| POST `/imports/{id}/confirm` | U, IK | posting produk dan stok awal atomik |
| POST `/files/upload-intents` | Auth | tipe objek, MIME, ukuran; signed upload terbatas |
| POST `/files/{id}/complete` | Auth, IK | cek metadata/konten dan hak attach |
| GET `/files/{id}/download` | Auth | validasi resource dan grant, signed URL singkat |

Supabase Auth menangani signup/login/logout/password reset; backend tidak membuat endpoint password sendiri. Profile dibuat melalui bootstrap yang idempotent dan role default aman.

### 31.3 Endpoint kemitraan dan inventory

| Method/path | Akses | Input atau fungsi |
|---|---|---|
| GET `/opportunities` | Pub | peluang terbit |
| POST/PATCH `/opportunities` atau `/{id}` | U | draft/edit own; EV |
| POST `/opportunities/{id}/publish` atau `/close` | U, EV | transisi |
| GET `/recommendations/partners` | U | product_id, qty, unit, period; alasan matching |
| GET/POST `/applications` | U | milik pihak; pengajuan target, posisi, items |
| POST `/applications/{id}/comments` | P | body |
| POST `/applications/{id}/decision` | P, EV | accept/reject/withdraw sesuai aktor |
| GET `/partnerships` atau `/{id}` | P | daftar dan detail |
| POST `/partnerships/{id}/agreements` | P, IK | terms draft, jadwal setor |
| POST `/agreements/{id}/submit` | P, EV | freeze versi |
| POST `/agreements/{id}/accept` | P, IK, EV | persetujuan versi |
| POST `/partnerships/{id}/end` | P, EV | tutup titipan baru |
| GET `/inventory/balances` | U | own/incoming/outgoing, batch, lokasi |
| GET `/inventory/ledger` | U/P | proyeksi per hak dan filter |
| POST `/inventory/opening-stock` | U, IK | produk sendiri, batch, qty, expiry |
| POST `/inventory/adjustments` | U, IK | koreksi stok sendiri + alasan |
| GET/POST `/shipments` | P | draft/list |
| GET `/shipments/{id}` | P | detail item dan transit |
| POST `/shipments/{id}/dispatch` | P, IK, EV | produsen posting stok |
| POST `/shipments/{id}/receipts` | P, IK | retailer konfirmasi item qty |
| POST `/shipments/{id}/discrepancies` | P | laporan selisih |
| POST `/shipment-discrepancies/{id}/resolve` | P, IK, EV | resolusi setelah approval |
| GET `/inventory/expiry` | U/P | batch tersisa, tanggal, pihak terkait |

### 31.4 Endpoint kasir, retur, settlement dan laporan

| Method/path | Akses | Input atau fungsi |
|---|---|---|
| GET `/pos/catalog` | U | stok jual sendiri dan titipan, harga sesuai batch |
| POST `/sales/preview` | U | items; quote nonmutating, allocation estimasi |
| GET/POST `/sales` | U | list own retailer; post dengan IK |
| GET `/sales/{id}` | U | retailer detail; produsen tidak mendapat full receipt |
| GET `/consignment/sales` | P | produsen projection item miliknya saja |
| POST `/sales/{id}/corrections` | U, IK | allocation, qty, kondisi, alasan |
| POST `/sale-corrections/{id}/approve` atau `/reject` | P, IK, EV | keputusan pihak terdampak |
| POST `/sale-corrections/{id}/post` | U, IK, EV | posting reversal setelah approval |
| GET/POST `/returns` | P | daftar dan pengajuan hold (IK) |
| POST `/returns/{id}/decision` | P, IK, EV | approve/reject |
| POST `/returns/{id}/dispatch` atau `/receive` | P, IK, EV | peristiwa fisik terpisah |
| GET/POST `/reconciliations` | P | snapshot dan hitung fisik |
| POST `/reconciliations/{id}/submit` | P, EV | freeze proposal |
| POST `/reconciliations/{id}/decision` | P, IK, EV | approve/reject/revise |
| POST `/reconciliations/{id}/post` | P, IK, EV | koreksi final |
| POST `/loss-resolutions` | P | proposal sumber, qty, nominal |
| POST `/loss-resolutions/{id}/decision` atau `/post` | P, IK, EV | resolusi dua pihak |
| GET `/invoices` atau `/{id}` | P | role pihak, period, status, outstanding |
| POST `/invoices/generate` | P/J, IK | periode dan partnership; hak terbatas, bukan arbitrary billing |
| POST `/invoices/{id}/issue` | P/J, IK, EV | freeze item sesuai kebijakan |
| POST `/invoices/{id}/payments` | P, IK | retailer laporan pembayaran |
| POST `/payments/{id}/confirm` atau `/reject` | P, IK, EV | producer keputusan |
| GET `/reports/summary` | U | filter period/product/partner |
| GET `/reports/drilldown` | U | metric_key allowlist, filter dan pagination |
| GET `/reports/export` | U | CSV terotorisasi; escape formula spreadsheet |
| GET `/partnerships/{id}/health` | P | fakta indikator, periode, denominator |

Contoh payload minimal kasir (UUID placeholder hanya contoh):

```json
{"items":[{"product_id":"UUID-MINUMAN","quantity":1},{"product_id":"UUID-BROWNIES","quantity":1}],"expected_total":22000,"method":"cash","cash_received":25000,"payment_received_confirmed":true}
```

Contoh response ringkas untuk toko:

```json
{"data":{"id":"UUID-SALE","status":"posted","total_amount":22000,"cash_received":25000,"change_amount":3000,"own_sales":10000,"consignment_gross":12000,"payables_created":9000,"retailer_consignment_share":3000}}
```

Produsen hanya menerima proyeksi `product, qty, sale_price, settlement_price, sold_at, amount_due, partnership reference` dari allocation miliknya, tanpa total kasir, produk lain, kembalian, atau data pembeli. Untuk payload yang membutuhkan pemilihan price group, preview memberi identifier group dan user mengonfirmasi; server tetap menghitung ulang.

### 31.5 Endpoint AI, pasokan, ekspansi dan platform

| Method/path | Akses | Input atau fungsi |
|---|---|---|
| POST `/ai/record/parse` | U | text, context optional; draf terstruktur |
| GET `/ai/drafts/{id}` | U | draf milik sendiri |
| POST `/ai/drafts/{id}/confirm` | U, IK | field terkonfirmasi; pakai service normal |
| POST `/ai/drafts/{id}/cancel` | U | batal tanpa mutasi |
| POST `/ai/analyze` | U | question dan filter; fakta dan referensi |
| GET/POST `/supply-requests` | P | list/permintaan awal |
| POST `/supply-requests/{id}/proposals` | P, EV | alternatif qty/jadwal |
| POST `/supply-requests/{id}/decision` | P, IK, EV | accept/reject/withdraw |
| POST `/supply-requests/{id}/fulfillments` | P, IK | kaitkan shipment yang sah |
| GET `/expansions/public` atau `/{id}` | Pub | ringkasan simulasi yang disetujui |
| GET/POST `/expansions` | U sandbox | rencana sendiri |
| POST `/expansions/{id}/versions` | U sandbox | versi budget, asumsi, snapshot |
| POST `/expansions/{id}/publish` atau `/withdraw` | U sandbox, EV | publish/withdraw simulasi |
| POST `/expansions/{id}/interests` | M, IK | minat diskusi |
| GET `/interests` | U/M sandbox | peserta terkait |
| POST `/interests/{id}/decision` | U sandbox, EV | accept membuka ruang sekali |
| GET `/discussions/{id}` | U/M terkait | ruang privat |
| GET/POST `/discussions/{id}/messages` | U/M terkait | cursor, body, meeting proposal |
| POST `/discussions/{id}/document-requests` | U/M terkait | dokumen spesifik |
| POST `/discussions/{id}/grants` | U sandbox | penerima, dokumen, masa berlaku |
| POST `/grants/{id}/revoke` | U sandbox | cabut akses baru |
| POST `/discussions/{id}/outcomes` | U sandbox | needs_revision/closed/further_review |
| GET `/notifications` | Auth | notifikasi sendiri |
| POST `/notifications/{id}/read` | Auth | mark read |
| POST `/moderation/reports` | Auth | laporan penyalahgunaan |
| GET `/admin/reports` dan `/admin/businesses` | A | list minimum |
| POST `/admin/actions` | A, IK | moderation target, action, reason |
| POST `/internal/jobs/invoices` | J | periode/run key, batch |
| POST `/internal/jobs/expiry` | J | scan per batch, dedupe |
| POST `/internal/jobs/outbox` | J | proses event, retry |

Aksi seperti dispatch/receive dan decision dipisah agar state machine dapat diaudit. Tidak ada endpoint transfer, investasi, saham, kontrak pendanaan, atau distribusi imbal hasil. Sebelum coding integrasi paralel, tuangkan tabel ini menjadi OpenAPI YAML dengan schema request/response per endpoint, contoh error, security scheme dan contract tests. Nama endpoint yang menggunakan beberapa alternatif di satu sel adalah singkatan dokumentasi, bukan route literal.

## 32. Spesifikasi halaman

### 32.1 Sistem desain

Brand **Lokama**, tanpa titik. Pertahankan navbar publik tepat sesuai bagian 7. Gunakan token usulan PRD: primary #2454F5, indigo #4338DC, lavender #B7B5F5, text #172B4D, background #F3F6FB, surface #FFFFFF. Hero dapat memakai mesh/aurora gradient, CTA biru-indogo, card putih dan shadow lembut; teks/table harus punya kontras memadai. Plus Jakarta Sans adalah usulan font, cek lisensi. Nama fitur publik memakai bahasa Indonesia yang mudah dipahami pelaku UMKM. Hindari angka adopsi, badge verifikasi atau testimonial fiktif yang tidak dilabeli. Peta berada pada halaman mandiri.

Komponen reusable: AppShell, PublicNavbar, Sidebar, PageHeader, SearchFilterBar, DataTable responsif, Pagination, StatusChip dengan teks, EmptyState, Skeleton, ErrorState, ConfirmDialog, CurrencyInput, QuantityInput, DateRange, FileUpload, MetricCard, Chart, AuditTimeline, Drawer. Komponen harus mempunyai focus state, label, disabled/loading state, error state, keyboard dan responsivitas; konfirmasi aksi berisiko menampilkan akibatnya sebelum submit.

### 32.2 Halaman publik dan onboarding

| Halaman/rute | Elemen utama | Aksi dan state wajib |
|---|---|---|
| `/` Beranda | hero, search, dua jalur punya produk/toko, peluang, cuplikan kasir/AI/kemitraan/ekspansi, CTA, footer | search menuju direktori; CTA demo/daftar; data contoh jelas |
| `/umkm` | kartu usaha, search, kategori, wilayah, posisi, pagination | filter reset, empty, detail; tidak membuka alamat privat |
| `/produk` | kartu produk, produsen, satuan, kategori | detail usaha/ajukan kemitraan; tidak ada keranjang B2C |
| `/umkm/:slug` | profil, foto, lokasi publik, katalog, peluang | ajukan kemitraan setelah login; informasi yang disetujui |
| `/kemitraan/peluang` | tab mencari toko/produk, filter | detail, buat peluang setelah login |
| `/kemitraan/peluang/:id` | kebutuhan, wilayah, kuantitas dan jadwal | ajukan; closed tidak dapat diajukan |
| `/cara-kerja` | penjelasan konsinyasi dua pihak, contoh aturan | CTA yang terhubung ke modul terkait |
| `/peta` | marker, filter, panel daftar, popup | fallback daftar saat tile gagal; izin lokasi opsional |
| `/ekspansi` | ringkasan fiktif, badge simulasi, filter | detail, tidak ada investasi sekarang |
| `/ekspansi/:id` | tujuan, kebutuhan biaya, data ringkasan dan asumsi | minat berdiskusi hanya sandbox; dokumen privat tidak terlihat |
| `/tentang` | tujuan, cakupan dan batas layanan | tautan privasi, ketentuan, bantuan (konten review) |
| `/masuk`, `/daftar`, `/lupa-kata-sandi` | auth, validasi, feedback | email verification, recovery, redirect aman; bukan self-assign admin |
| `/onboarding` | isi profil, kategori, wilayah, kontak dan privasi | simpan draft, publish setelah lengkap |

### 32.3 Dashboard UMKM

| Halaman/rute | Konten dan tindakan utama | State dan aturan |
|---|---|---|
| `/app` Ringkasan | kartu penjualan sendiri, bruto titipan, bagian toko, tagihan, stok, expiry, chart, tindak lanjut | tiap KPI drilldown; tidak menganggap penerimaan kas laba bersih |
| `/app/kasir` | search produk, kategori, badge kepemilikan, cart, metode bayar, kembalian, struk | quote, stok berubah, submit/retry, sukses; item beda harga terpisah |
| `/app/kasir/riwayat` (usulan) | daftar sale, detail, pembatalan | reversal terkontrol; hak mitra terbatas |
| `/app/produk` | tab sendiri/titipan masuk/titipan keluar, detail, archive | produk titipan readonly untuk metadata asal |
| `/app/stok` | saldo, lokasi, batch, FEFO, mutasi, expiry | hold, expired, transit dibedakan; koreksi tidak menghapus riwayat |
| `/app/produk/impor` | template, upload, preview, error per row | confirm atomik, idempotent |
| `/app/kemitraan` | tabs pengajuan, aktif, peluang saya, rekomendasi | daftar, alasan matching, approval pending |
| `/app/kemitraan/:id` | summary pihak, versions, term per produk, monitor, aktivitas | persetujuan versi sama, end dengan sisa kewajiban |
| `/app/konsinyasi/pengiriman` | draft kirim, batch, transit, penerimaan | konfirmasi kedua pihak; selisih kirim-terima |
| `/app/konsinyasi/penjualan` (usulan) | penjualan titipan per partner dan produk | proyeksi terotorisasi, link detail yang boleh dilihat |
| `/app/konsinyasi/retur` | jenis, jumlah, bukti, status fisik | hold, approve, dispatch, receive |
| `/app/konsinyasi/rekonsiliasi` | expected vs actual per batch, cut-off, histori | bukti, approval, konflik versi |
| `/app/setoran` | tab kewajiban dan tagihan, status, periode | laporan pembayaran, partial, confirm/reject; proof privat |
| `/app/laporan` | filter, KPI, tabel sumber, ekspor | denominator, zona waktu, zero state, koreksi |
| `/app/ai` | dua tab AI Pencatatan dan AI Analis | draft konfirmasi vs jawaban dengan sumber; timeout/manual fallback |
| `/app/pasokan` | request, alternatif, disepakati, pemenuhan | jumlah diminta/disepakati/diterima terpisah |
| `/app/ekspansi` | form rencana, budget, snapshot, publikasi simulasi | status draft/published/withdrawn; izin akses |
| `/app/diskusi/:id` | pesan, permintaan dokumen, grant, jadwal, outcome | sandbox, peserta terbatas |
| `/app/notifikasi` | read/unread, filter, link | akses resource diperiksa ulang |
| `/app/pengaturan` | profil, privasi, lokasi, akun | perubahan publik eksplisit, tidak membuka secret |

### 32.4 Area calon mitra modal dan admin

`/mitra-modal`: ringkasan peluang simulasi dan minat saya; `/mitra-modal/diskusi`: daftar ruang terkait, detail dokumen berizin, pesan dan outcome. Tidak ada wallet, portfolio investasi, ROI dijamin, atau pencairan. `/admin`: report queue, daftar usaha, status akun, detail tindakan dan audit; tidak ada kasir atau akses rutin seluruh transaksi. Rute internal tidak menjadi menu utama publik. Rute tambahan merupakan usulan untuk mengakomodasi FR yang belum mempunyai rute eksplisit; konfirmasi tim sebelum final router.

### 32.5 UI lintas halaman

Desktop 1440 px, tablet 768 px, mobile 360 px sebagai target uji. Tabel di mobile dapat berubah menjadi kartu/ringkasan atau scroll region berlabel. POS tablet/mobile harus mempertahankan akses cart dan total tanpa menyembunyikan kepemilikan. Jangan optimistically update saldo finansial sebagai sukses sebelum server commit. Saat timeout, tampilkan status belum pasti dan retry key yang sama atau lihat riwayat. Umpan balik approval menunjukkan siapa yang belum menyetujui dan versi. Empty state berbeda antara tidak ada data, filter kosong, dan akses ditolak.

## 33. AI dan algoritma

### 33.1 AI Pencatatan — FR-18

Alur: natural language → intent parsing → candidate resolution → validation → draft review → posting normal. Provider belum dipilih. Gunakan schema terstruktur dan allowlist intent awal `record_sale`, `request_return`, `unknown`; ekspansi intent butuh FR tambahan. Jika kalimat menyebut beberapa aksi, hasil berupa beberapa draft terpisah. Tanggal ambigu harus diminta klarifikasi. Referensi nama dicocokkan hanya dengan kandidat yang boleh diakses actor; jangan menyerahkan SQL atau ID bebas ke model.

```json
{"intents":[{"kind":"record_sale","product_text":"brownies","partner_text":"Kedai Sore","quantity":18,"date_text":"hari ini","missing_fields":[]},{"kind":"request_return","product_text":"brownies","partner_text":"Kedai Sore","quantity":2,"date_text":"hari ini","missing_fields":["return_reason"]}]}
```

Server resolve ID; jika pengelola adalah produsen, instruksi mencatat penjualan di toko mitra tidak boleh secara otomatis mengubah kasir toko. Actor hanya dapat memosting sale sebagai retailer yang berwenang; produsen dapat melihat laporan dan meminta klarifikasi kepada mitra, bukan menyamar sebagai toko. Dalam UI pilih konteks usaha/kemitraan yang relevan. Model tidak menentukan harga, kewajiban, stok, status persetujuan atau izin akses. Draf memiliki TTL usulan 30 menit, dapat dibatalkan, dan konfirmasi mengulang cek seluruh aturan bisnis. Jika satu dari dua draf gagal, tampilkan hasil masing-masing secara eksplisit; tidak klaim keduanya atomik kecuali fitur batch posting baru disetujui.

### 33.2 AI Analis — FR-19

Model bertugas menjelaskan fakta terhitung. Backend menyediakan fungsi baca terbatas `product_performance`, `partner_performance`, `expansion_basis` dengan filter tenant, periode dan pagination. Query intent diidentifikasi melalui allowlist; permintaan di luar scope menghasilkan keterbatasan. Fakta berisi metric key, value, unit, denominator, period, source URL internal dan sample size. Jangan mengambil semua database.

```json
{"findings":[{"statement":"Setoran mitra A perlu ditinjau","fact_ids":["F01"]}],"facts":[{"id":"F01","metric":"overdue_invoice_count","value":2,"unit":"invoice","period":"2026-11","source":"/app/setoran?status=overdue"}],"limitations":["Data terbatas pada transaksi dalam Lokama."],"actions":["Tinjau dua tagihan terkait."]}
```

Usulan kontrol: model merujuk fact_id dan tidak menulis angka baru di teks bebas; angka dapat dirender server dari fakta agar deterministik. Jika output menyebut angka yang tidak didukung atau fact_id tidak valid, fallback ke temuan deterministik. AI tidak memberi keputusan investasi/kredit, tidak mengklaim penyebab tanpa bukti. Context minimal dan tidak mengirim bukti transfer/dokumen privat mentah. Timeout dan quota berlaku per tenant; quota awal 20 request/hari sesuai usulan v1, pending review. Kedua AI independen feature flag sehingga kasir/laporan tetap berfungsi tanpa provider.

### 33.3 Intelligent Partner Matching — FR-06

Deterministik, tidak perlu LLM. Langkah: filter usaha terbit, aktif, bukan diri sendiri, tidak diblokir, membuka kerja sama, kategori relevan. Kandidat dinilai dengan tuple lexicographic `(category_match, service_area_overlap, capacity_fit, distance_known, distance_ascending, stable_id)`. Kapasitas hanya dibandingkan bila unit dan periode setara; `unknown` tidak diberi label cocok pasti. Jarak dapat dihitung Haversine dari titik publik, diberi label perkiraan jika titik tidak presisi; bukan jarak perjalanan. Alasan diturunkan dari atribut yang benar. Tidak ada skor keberhasilan atau rekomendasi investasi. Uji ranking dan alasan dengan fixture yang dapat diprediksi.

### 33.4 Partnership Health Monitor — FR-15

Gunakan definisi bagian 12.3; contoh formula:

- Tepat waktu = jumlah invoice jatuh tempo dalam periode yang dibayar lengkap terkonfirmasi pada/sebelum due date ÷ jumlah invoice jatuh tempo periode. Jika denominator 0, tampilkan tidak ada data.
- Retur cohort = unit retur fisik diterima untuk kelompok batch tertentu ÷ unit penerimaan pada kelompok yang sama. Jangan mencampur penjualan dan retur pelanggan sebagai retur konsinyasi.
- Frekuensi selisih = sesi unik dengan selisih nonnol; tampilkan total sesi dan selisih terbuka.
- Konsistensi penjualan = deret unit terjual per interval setara; label stockout/no data berbeda dari nol penjualan.

Output kondisi per indikator: `needs_review`, `normal_observed`, `insufficient_data` dengan alasan. Tidak ada skor reputasi global atau prediksi fraud. Pengingat jika invoice overdue, selisih terbuka, retur meningkat dibanding cohort/periode setara. Threshold tren belum disetujui; tampilkan data mentah dan perbandingan sebelum threshold ditetapkan.

### 33.5 Smart Expiry Alert dan pasokan

Expiry job menghitung `days_remaining = expires_on - business_local_date`. Kandidat saldo fisik titipan positif pada lokasi toko, exclude stock sold/returned selesai. Ambang H-7, H-3, H-1, H-0 sesuai usulan; key dedupe `batch + location + recipient + expiry_date + threshold`. Jika job terlambat, tampilkan kondisi terbaru dan kirim maksimal reminder relevan yang belum terkirim (kebijakan catch-up perlu review). Kasir memvalidasi expiry pada waktu posting, bukan hanya dari job. Untuk makanan kemasan, default lebih konservatif dapat memblokir pada hari tanggal expired; putuskan sesuai jenis produk dan baseline FR-16 sebelum rilis. Permintaan pasokan memakai agregat qty diminta, disepakati, dikirim dan diterima; tidak masuk omzet hingga sale terposting.

## 34. Otorisasi dan keamanan

### 34.1 Pola authorization

```text
verify JWT signature / issuer / audience / expiry
load profile and active status from server-side DB
resolve business by owner_user_id, never trust client tenant
for resource: authorize role + membership/partnership + object state
query with authorized scope and project allowed fields only
perform mutation via service transaction; audit sensitive actions
```

Actor pengelola hanya satu usaha; produsen/retailer adalah posisi dalam partnership. `authorizePartnership(actor, partnershipID, requiredPosition)` dan `authorizeBusiness(actor, businessID)` merupakan helper yang dipakai service, bukan pengganti validasi status. Query sale produsen harus join sale allocations → product owner/partnership; jangan serialisasi seluruh sale entity lalu sembunyikan di React. Grant dokumen mengecek recipient, document version, masa berlaku, pencabutan dan ruang diskusi yang sah. Admin akses bantuan berdasarkan alasan dan audit, bukan bypass tanpa batas.

### 34.2 Database dan storage privilege

- Schema bisnis tidak diekspos ke anon/authenticated melalui Data API. Cabut grant default pada tabel privat; RLS dan kebijakan untuk setiap tabel yang benar-benar diekspos. Backend gunakan role khusus dengan privilege minimum; jangan gunakan superuser/service-role key pada browser. Jika role backend bypass RLS, tenant enforcement di service wajib diuji. Jika memilih RLS untuk koneksi SQL, gunakan context tenant transaction-local yang diverifikasi, jangan meninggalkan session variable pada pooler. Keputusan teknis RLS backend belum final.
- Auth metadata yang dapat diedit user bukan sumber role admin. Admin dibuat melalui prosedur internal, perubahan role dicatat.
- Bucket usulan `public-catalog` untuk gambar publik dan `private-evidence`, `private-expansion`, `private-imports` untuk file privat. Upload path random UUID, ukuran/MIME tervalidasi, attach setelah otorisasi domain. File yang belum diproses tidak dapat ditampilkan publik. Signed URLs singkat (usulan 60–120 detik untuk dokumen); pencabutan grant menghentikan URL baru, bukan menghapus unduhan sebelumnya. Hindari memasukkan URL privat ke log.
- Batasi body request, rate limit per IP/actor sesuai endpoint, escape rich text, sanitasi filename, validasi query sort/filter allowlist, parameterized SQL, CORS origin allowlist, CSP dan security headers setelah uji. Jangan membuka wildcard credentials. Browser menyimpan sesi melalui SDK Auth sesuai konfigurasi; jangan mencatat JWT. Pertimbangkan XSS dan risiko storage token; tidak menambah cookie auth custom tanpa desain CSRF.
- Server-side export CSV mengutip field dan menetralkan awalan formula `=`, `+`, `-`, `@` pada teks yang berasal dari pengguna. Validasi impor against zip bomb/ukuran dekompresi, sheet count dan jumlah baris; jangan mengeksekusi formula/macro.

### 34.3 Threat model minimum

| Ancaman | Skenario | Kontrol + tes |
|---|---|---|
| IDOR/BOLA | usaha A menebak sale/invoice B | query scoped + AT-14 dan test lintas seluruh endpoint |
| Privilege escalation | ubah role di metadata/token | verify signature, lookup role DB, deny admin |
| Race oversell | dua browser membeli unit terakhir | lock saldo, atomic mutation, AT-04 |
| Replay | request diulang setelah timeout | IK scope/hash/commit, AT-05 |
| Manipulasi harga | client mengirim settlement murah | server resolve term/snapshot, reject price mismatch |
| Leakage file | URL dokumen dibagikan | private bucket, grant, expiry, AT-18 |
| Prompt injection | pesan meminta data tenant lain | minimal authorized facts, schema, allowlist, AT-17 |
| Abuse publik | spam peluang atau profil | rate limit, moderation, suspend tanpa hapus bukti |
| Sandbox escape | pengguna nyata menawarkan dana | environment/role isolation, no funding endpoints |
| Secret exposure | env key tertanam bundle/repo | scan Git history dan build output; rotate jika bocor |

Kebijakan privasi, retensi, penghapusan, lisensi aset dan batas regulasi adalah gerbang yang perlu review; dokumen ini tidak memberi jaminan kepatuhan hukum. Gunakan data fiktif untuk modul ekspansi dan demo.

## 35. Pengujian dan data demo

### 35.1 Strategi pengujian

Unit test Go: state transition, harga dan uang integer, kalkulasi FEFO, denominator nol, ranking, expiry, validasi payload. Integration test menggunakan PostgreSQL terisolasi dengan migration nyata: lock konkurensi, idempotency, constraint, rollback, authorization, credit/settlement, ledger reconciliation. Contract test handler/API: status code, error shape, fields tersembunyi, pagination. Frontend test: input, state machine UI, cart, keyboard. E2E browser usulan Playwright: dua akun/dua session, mobile dan desktop, alur dari discovery sampai setoran, AI fallback dan sandbox. Test provider AI menggunakan mock deterministik di CI; uji provider nyata terpisah dan catat biaya/latensi.

### 35.2 Kasus tambahan v2.0

| ID | Kasus | Expected |
|---|---|---|
| TT-01 | Same idempotency key, payload berbeda | 409, resource asal tidak berubah |
| TT-02 | Harga jual batch lama dan baru berbeda | quote dua line, tidak campur diam-diam |
| TT-03 | Item batch harga jual sama, harga setor berbeda | jumlah allocation benar, payable masing-masing snapshot |
| TT-04 | Produk berasal dari dua produsen dengan nama identik | ownership jelas, tidak tertukar |
| TT-05 | Hold retur dan sale serentak | saldo sellable tidak negatif |
| TT-06 | Penerimaan shipment melebihi kiriman | rollback seluruh posting |
| TT-07 | Toko mencoba menerima shipment retailer lain | 403/404, tidak bocor detail |
| TT-08 | Gagal insert payable setelah update stok | sale dan seluruh mutasi rollback |
| TT-09 | Pembayaran pending kedua melebihi saldo tersedia | ditolak, outstanding tetap benar |
| TT-10 | Dua produsen terdampak koreksi, baru satu setuju | posting ditolak |
| TT-11 | Koreksi setelah invoice lunas | adjustment/credit tercatat sekali, payment tidak dihapus |
| TT-12 | Invoice period job dua instance | event tidak dialokasikan dua kali |
| TT-13 | Profil usaha rumahan menyembunyikan lokasi | API/peta tidak mengeluarkan koordinat privat |
| TT-14 | Produk arsip masih muncul pada struk historis | histori tetap tersedia, penjualan baru dibatasi |
| TT-15 | Import dua kali akibat jaringan | produk dan opening stock tidak ganda |
| TT-16 | AI produsen mencoba mencatat sale toko | draft ditolak untuk posting tidak berwenang |
| TT-17 | AI output fact_id palsu atau angka tak terverifikasi | fallback fakta deterministik |
| TT-18 | Retry job expiry dan stok sudah nol | tidak ada notifikasi duplikat atau alarm tidak relevan |
| TT-19 | Grant sah untuk versi lama, dokumen versi baru | versi baru tidak otomatis terbuka |
| TT-20 | Publik signup mencoba akses modal nyata | ditolak/masuk sandbox sesuai desain |
| TT-21 | URL SPA langsung `/app/kasir` dan refresh | app route benar, API dan assets tidak tertimpa rewrite |
| TT-22 | Job gagal di tengah batch | retry melanjutkan tanpa event ganda |
| TT-23 | Keluar dari akun lalu login akun lain | cache privat lama dibersihkan |
| TT-24 | CSV ekspor nilai teks `=...` | tidak menjadi formula aktif di spreadsheet |

TT-01–24 melengkapi AT-01–22, bukan mengganti. Setiap tes diberi status actual pass/fail/not run, environment, commit dan bukti. Tidak ada klaim lulus sebelum eksekusi.

### 35.3 Fixture konsisten untuk demo dan uji

Gunakan database demo terpisah. Contoh usaha fiktif: Produsen A (brownies), Produsen C (keripik), Toko B (minuman sendiri), Toko D, Usaha E (posisi ganda). Skenario numerik inti:

| Peristiwa | Batch brownies | Kas/settlement |
|---|---|---|
| A menyiapkan 30 kotak, harga jual 12.000, setor 9.000 | A 30, B 0 | belum ada kewajiban |
| A mengirim 30 | transit 30, A siap jual 0 | 0 |
| B menerima 28 | B 28, transit 2 | 0 |
| B menerima 2 susulan | B 30, transit 0 | 0 |
| POS: minuman sendiri 1 (10.000) + brownies 1 (12.000) | B brownies 29 | kas 22.000, payable 9.000, bagian toko 3.000 |
| AI mencatat penjualan brownies tambahan 17 | B 12 | payable tambahan 153.000; total 162.000 |
| Retur belum terjual 2 selesai | B 10 | payable tetap 162.000 |
| Hitung fisik 8; selisih -2 disetujui tanpa kompensasi (contoh asumsi) | B 8 | payable tetap 162.000 |
| Invoice terbit, bayar dilaporkan 100.000 | B 8 | outstanding 162.000, pending 100.000 |
| Produsen konfirmasi pembayaran | B 8 | outstanding 62.000 |
| Bayar 62.000 dan konfirmasi | B 8 | outstanding 0 |

Catatan: fixture ini menggunakan harga terbaru contoh POS FR-10, berbeda dari contoh tagihan Rp144.000 FR-14 yang merupakan fixture independen (18 × Rp8.000). Jangan mencampur kedua harga. Keripik bisa ditambahkan pada fixture terpisah dengan term sendiri. Permintaan tambahan 50, disepakati 40, diterima 30, sisa 10; tidak mencatat omzet sebelum sale. Seed harus resettable secara aman pada DB demo, bukan production. Akun demo diberi role yang sesuai; jangan membagikan kredensial admin nyata atau service key.

### 35.4 Pengujian kualitas

Uji target bagian 19 dengan kondisi tercatat (perangkat, network, region, cold/warm start, dataset). Uji 40 kasus AI seperti baseline, dokumentasikan intent accuracy dan field accuracy dengan rumus jumlah benar/jumlah kasus relevan; seluruh akses ilegal wajib ditolak. Uji minimal dua session berbeda untuk role. Validasi pengguna nyata adalah aktivitas terpisah dari uji fungsi; wawancara produsen/toko dan ukur keberhasilan tugas tanpa mengklaim dampak pasar yang belum terbukti.

## 36. Infrastruktur dan deployment

### 36.1 Lingkungan dan konfigurasi

| Lingkungan | Tujuan |
|---|---|
| Local | Go local listener, Vite, PostgreSQL/Supabase test; mock AI opsional |
| Preview/staging | Vercel preview + DB terisolasi, migration dan E2E |
| Demo lomba | URL publik, seed fiktif, modul modal sandbox, monitoring |
| Production nyata | tidak diaktifkan untuk layanan pendanaan sebelum review; di luar target lomba |

Contoh `.env.example` hanya nama variabel, nilai placeholder:

```dotenv
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_API_BASE_URL=/api/v1
DATABASE_URL=
MIGRATION_DATABASE_URL=
SUPABASE_URL=
SUPABASE_JWT_ISSUER=
SUPABASE_JWT_AUDIENCE=
SUPABASE_STORAGE_SERVER_CREDENTIAL=
AI_PROVIDER=
AI_MODEL=
AI_API_KEY=
CRON_SECRET=
ALLOWED_ORIGINS=
APP_ENV=local
EXPANSION_SANDBOX=true
AI_RECORD_ENABLED=false
AI_ANALYZE_ENABLED=false
```

Nama credential Storage bergantung metode yang dipilih; anon/publishable key sesuai SDK tidak sama dengan secret. Hanya variabel frontend yang aman diberi prefix VITE_. Jangan menyertakan DATABASE_URL, AI_API_KEY, cron secret atau privileged key di bundle React. Pisahkan credentials per environment, batasi DB pool per instance.

### 36.2 Spike deployment wajib

Sebelum pembangunan penuh: deploy React SPA dan satu handler Fiber `/api/v1/health`; cek direct deep link, asset, rewrite API, adapter HTTP, Go module root, cold start. Uji login Supabase, JWT verification, query terotorisasi, transaction pooler dan private upload/download. Cek dukungan versi Fiber/Vercel, batas durasi function, cron, region, prepared statement pgx, koneksi dan biaya berdasarkan paket aktual. PRD tidak memuat vercel.json final karena entry dan rewrite harus diuji. Jika Go Functions tidak stabil, eskalasi ke tim untuk pilihan deployment backend terpisah; tidak diam-diam mengganti stack atau hosting yang disepakati.

### 36.3 CI/CD dan operasi

Pipeline usulan: lint/typecheck/build frontend; `go test ./...`, `go vet`; migration apply pada DB test baru; integration/contract tests; secret scan; preview deploy; smoke E2E; manual approval rilis demo. Migration bersifat versioned dan dijalankan melalui job khusus, bukan startup request. Backup sebelum perubahan data dan uji restore pada environment lain. Rollback aplikasi ke commit stabil hanya jika migration compatible; destructive migration dihindari, dokumentasikan strategi forward-fix/restore. Gunakan request ID, health endpoint tanpa secret, log error terstruktur, metric p95, job last-success, AI latency/error dan budget. Alert untuk error kasir, job gagal, atau DB connection exhaustion tanpa menyertakan data pelanggan.

Scheduler: endpoint internal autentikasi cron; idempotent job lease, chunking, cursor, retry. Satu sumber scheduler; jadwal dan frekuensi mengikuti kemampuan paket aktual. Dashboard menghitung overdue/expiry langsung dari data. Chat sandbox polling ringan saat aktif; tidak menjanjikan realtime. File evidence di Storage, tidak bergantung filesystem Vercel.

## 37. Backlog implementasi

Prioritas dari v1.0 dipertahankan. Urutan di bawah lebih granular; estimasi hari/kapasitas tidak ditetapkan tanpa data anggota tim. Impor tetap P1 dan tidak memblokir kasir (input manual dulu). Permintaan pasokan P1 dapat dibangun terpisah sebelum ekspansi P2. Tanggung jawab adalah peran kerja, bukan penetapan anggota.

| Epic | Prioritas | Task dan output | Dependensi | Exit gate |
|---|---|---|---|---|
| E01 Foundation | P0 | monorepo, CI, auth, DB migration, spike deploy, UI tokens | - | URL hosting + auth + query valid |
| E02 Business & catalog | P0 | onboarding, profile/privacy, products, own opening stock | E01 | satu usaha, SKU unik, data privat aman |
| E03 Discovery | P0 | direktori, katalog, peluang, halaman peta | E02 | search/filter/list fallback berjalan |
| E04 Partnership | P0 | application, terms version, approval, end | E02/E03 | dua akun menyetujui versi sama |
| E05 Inventory | P0 | batch, locations, ledger, shipment, receipt | E04 | 30 kirim/28 terima, saldo 2 transit |
| E06 Mixed POS | P0 | preview, posting, allocation, receipt, idempotency | E05 | AT-03/04/05/14 dan rollback |
| E07 Exceptions | P0 | return/hold, reconciliation, correction, loss | E05/E06 | approval dan histori konsisten |
| E08 Settlement | P0 | payable, invoice, payment, adjustment, reports | E06/E07 | nominal tepat, retry aman |
| E09 Product import | P1 | CSV/XLSX template preview, validation, atomic confirm | E02/E05 | TT-15, tanpa overwrite diam-diam |
| E10 Intelligence | P1 | recommendation, health monitor, expiry | E03/E08 | alasan/fakta terukur, AT-13/15 |
| E11 AI Pencatatan | P1 | provider adapter, parse, resolver, draft, confirm | E06/E07 | AT-06/16/17, TT-16 |
| E12 AI Analis | P1 | authorized metric facts, format, validation, fallback | E08/E10 | angka sesuai laporan sumber |
| E13 Supply | P1 | request, version, fulfillment link | E05 | 50/40/30 case benar |
| E14 Platform ops | P1 | notification, jobs, admin, suspend | E04–E10 | AT-20/22 |
| E15 Expansion sandbox | P2 | plan/version/budget, snapshot, publish | E08/E13 | data/proyeksi jelas, sandbox isolated |
| E16 Discussion sandbox | P2 | interest, messages, grants, outcome | E15 | AT-18/19, TT-19/20 |
| E17 Release | Lintas | QA, usability, accessibility, README, seed, video, deployment | semua fitur yang didemokan | checklist 39 selesai |

Pembagian kerja usulan: product/UI/UX mengawal alur dan evidence; frontend mengerjakan public UI, app shell dan integrasi; backend mengawal domain, DB dan API; seluruh tim ikut testing, video dan code walkthrough. Untuk tim tiga orang, tugas testing tidak menjadi tanggung jawab tunggal satu orang. Tetapkan deadline internal lebih awal dari batas pengumpulan 18 Desember 2026 pukul 23.59 WIB berdasarkan rulebook yang dibahas; konfirmasi pembaruan panitia dan verifikasi administrasi. Jangan mengasumsikan kapasitas tim atau jam kerja yang belum diberikan.

## 38. Matriks keterlacakan

| FR | Epic | Data utama | Bukti penerimaan utama |
|---|---|---|---|
| FR-01 | E01/E02 | profiles, businesses | onboarding, role tidak dapat dinaikkan sendiri |
| FR-02 | E02 | products, images, businesses | ownership dan archive histori |
| FR-03 | E09 | product_imports, products, stock_movements | TT-15 |
| FR-04 | E03 | business_locations, products | TT-13, tile fallback |
| FR-05 | E03 | partnership_opportunities | closed tidak menerima aplikasi |
| FR-06 | E10 | opportunities, businesses | matching alasan deterministik |
| FR-07 | E04 | partnerships, agreement_versions, acceptances | AT-01/07 |
| FR-08 | E05 | shipments, receipts, batches | AT-02, TT-06/07 |
| FR-09 | E05 | balances, movements, holds | AT-04/13 |
| FR-10 | E06 | sales, allocations, payable_events | AT-03/04/05/14, TT-02/03/08 |
| FR-11 | E07 | sale_corrections, approvals, credits | AT-21, TT-10/11 |
| FR-12 | E07 | return_requests, holds, return_receipts | AT-08 |
| FR-13 | E07 | reconciliation_sessions/items/approvals | AT-09 |
| FR-14 | E08 | invoices, invoice_items, payments | AT-10/11/12, TT-09/12 |
| FR-15 | E10 | read models/ledger/invoices | AT-15 |
| FR-16 | E10/E14 | batches, notifications | AT-13, TT-18 |
| FR-17 | E08 | reporting views dan source records | AT-03/14, TT-24 |
| FR-18 | E11 | ai_requests, ai_drafts | AT-06/16/17, TT-16 |
| FR-19 | E12 | ai_requests, authorized facts | AT-15/16/17, TT-17 |
| FR-20 | E13 | supply_requests, versions, fulfillments | 50/40/30 dan tanpa omzet |
| FR-21 | E15 | expansion_versions, snapshots | AT-19/TT-20 |
| FR-22 | E16 | discussions, access_grants | AT-18/19, TT-19 |
| FR-23 | E14 | outbox_events, notifications, job_runs | AT-20, TT-18/22 |
| FR-24 | E14 | moderation_actions, audit_logs | AT-22 |

Matriks ini bukan bukti fitur sudah dibuat; masing-masing Epic membutuhkan PR/commit, hasil tes dan review untuk ditandai selesai.

## 39. Keputusan teknis dan checklist rilis

### 39.1 Decision log tambahan (belum disepakati)

| ID | Keputusan yang dibutuhkan | Default usulan |
|---|---|---|
| DEC-01 | Bentuk batch/lokasi | batch anak saat alokasi shipment, ledger + balance materialized |
| DEC-02 | ID dan constraint | UUID, FK restrict, partial unique, integer rupiah |
| DEC-03 | Locking | row lock konsisten, idempotency dalam transaksi |
| DEC-04 | Term dan period invoice | fixed price, weekly schema; weekday/due_days dipilih tim |
| DEC-05 | Penyesuaian setelah invoice lunas | carry-forward credit atau penyelesaian manual tercatat |
| DEC-06 | Retur parsial/loss | dispatch satu kali, receipt parsial, loss melalui resolution |
| DEC-07 | Expiry cutoff | keputusan menurut jenis produk, jangan menetapkan tanpa review |
| DEC-08 | AI provider/model/TTL | adapter netral, draft TTL 30 menit, quota awal 20/hari |
| DEC-09 | Map tiles/geocoding | Leaflet usulan, pilih provider sah dan cek lisensi/kuota |
| DEC-10 | Database role/RLS | schema privat, role minimum dan enforcement service; final setelah test |
| DEC-11 | Sandbox signup | akun simulasi terisolasi; tidak menerima penawaran modal nyata |
| DEC-12 | Penyimpanan file/retensi | bucket privat, signed URL pendek, retensi disepakati |
| DEC-13 | Harga berbeda dan quote | line terpisah, re-confirm jika total berubah |
| DEC-14 | Hosting dan dependency versions | hasil spike menentukan konfigurasi, bukan dugaan |
| DEC-15 | UI routes tambahan | kasir riwayat, penjualan konsinyasi; review dengan desain |
| DEC-16 | Jadwal/pembagian kerja | estimasi setelah mengetahui anggota dan kapasitas |

### 39.2 Checklist sebelum implementasi dan sebelum pengumpulan

- [ ] Tim menyetujui PRD v2.0 dan decision log yang berpengaruh pada schema.
- [ ] ERD dan kamus data diterjemahkan ke migration SQL lengkap; constraint lintas tenant dan aturan ledger diuji.
- [ ] OpenAPI YAML final disusun, response dan error disepakati frontend/backend.
- [ ] Deployment spike lulus dengan config, region dan kuota aktual.
- [ ] Seluruh alur P0 selesai end-to-end; P1/P2 yang ditampilkan benar-benar bekerja.
- [ ] AT-01–22 dan TT-01–24 dijalankan sesuai relevansi; hasil aktual tercatat.
- [ ] Ledger, saldo, nominal dan ownership dapat direkonsiliasi; data sandbox terisolasi.
- [ ] AI Pencatatan dan AI Analis memiliki guardrails serta fallback yang sudah diuji.
- [ ] UI responsif, navigasi tidak buntu, brand Lokama konsisten, desain/aset orisinal/berlisensi.
- [ ] Uji pengguna dan riset kompetitor terdokumentasi tanpa klaim kebaruan/dampak yang tidak terbukti.
- [ ] Backup, restore test, secret scan, privacy check, moderator/role check selesai.
- [ ] README berisi setup, migration, seed, arsitektur, akun demo, cara uji, keterbatasan.
- [ ] Video demo memperlihatkan alur nyata dan data simulasi; tidak mengklaim investasi sungguhan.
- [ ] Link hosting, GitHub monorepo dan Google Drive video diuji dari sesi baru; cek deadline dan aturan panitia.

### 39.3 Status dokumen

Dokumen v2.0 ini mempertahankan FR-01–24 dan AT-01–22 dari sumber PRD-Lokama.md v1.0 serta menambahkan rancangan teknis. Database, API, algoritma, konfigurasi deployment dan keputusan tambahan belum dieksekusi atau diuji pada source code. Dokumen ini tidak menggantikan migration SQL executable, OpenAPI executable, desain Figma, hasil uji pengguna, atau pemeriksaan hukum. Tahap teknis berikutnya: review keputusan data inti, buat migration dan kontrak API, lakukan spike deploy, kemudian bangun Epic E01–E08 terlebih dahulu.
