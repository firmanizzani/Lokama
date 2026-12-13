# Foto produk demo Lokama

Snapshot pada 13 Desember 2026 mencatat foto untuk 372 produk dari 65 UMKM. Sebanyak 294 foto dibuat menggunakan fitur imagegen bawaan Codex, sedangkan 78 foto sebelumnya dipertahankan.

Foto baru mengikuti contoh fotografi UMKM sehari-hari: cahaya natural, latar sederhana, kemasan yang wajar, serta variasi alas dan penyajian antar toko. Gambar hasil generasi dipakai sebagai ilustrasi katalog demo.

## Penyimpanan dan aplikasi

- Bucket Supabase: `lokama-images`.
- Lokasi objek: `product/<image_id>`.
- Pemetaan produk: kolom `image_id` pada tabel `lokama.products`.
- Endpoint aplikasi: `/api/v1/media/product/<image_id>`.

`product-images.json` menyimpan ID produk, nama toko dan produk, ID gambar, lokasi objek, ukuran file, dan SHA-256. Catatan ini dapat dipakai untuk audit atau pemulihan pemetaan foto. Pemetaan harus dicocokkan dengan ID produk dan keberadaan objek di bucket sebelum diterapkan kembali.

`product-image-prompts.json` menyimpan prompt final, susunan panel, dan produk yang dituju. Dua panel pada kelompok 314 digantikan kelompok 321 setelah pemeriksaan bentuk produk. File sumber dan hasil potongan lokal disimpan di `output/demo/product-photos/`, yang diabaikan Git. File gambar aplikasi tersimpan di bucket Supabase.

## Validasi sinkronisasi

Seluruh 372 objek diunduh kembali dari bucket dan diperiksa: 372 file berhasil dibaca, 372 hash berbeda, serta tidak ada produk yang kehilangan pemetaan foto. Seluruh 78 ID foto yang dipertahankan cocok dengan catatan sebelum perubahan. Endpoint katalog aplikasi mengembalikan 372 pemetaan yang sama; 12 contoh file melalui endpoint media aplikasi juga cocok dengan checksum bucket. Objek foto versi sebelumnya tetap tersimpan untuk penelusuran.
