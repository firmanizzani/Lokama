// seed-producer-opportunities seeds realistic "Mencari Produk" (seeking='producer')
// partnership opportunities for existing public consignment-accepting businesses.
package main

import (
	"context"
	"crypto/md5"
	"errors"
	"flag"
	"fmt"
	"log"
	"os"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/joho/godotenv"
)

type opportunitySeed struct {
	Slug         string
	Title        string
	Category     string
	Region       string
	Quantity     int
	Unit         string
	Schedule     string
	Requirements string
}

var seeds = []opportunitySeed{
	{
		Slug:         "demo-kopi-sudut-tebet",
		Title:        "Terima titipan pastry & kue pendamping kopi di Tebet",
		Category:     "makanan",
		Region:       "Jakarta Selatan",
		Quantity:     35,
		Unit:         "kotak",
		Schedule:     "Setiap pagi pukul 07.00 WIB, rotasi harian",
		Requirements: "Diutamakan produsen roti/pastry segar sekitar Jakarta Selatan dengan kemasan higienis dan label kedaluwarsa jelas.",
	},
	{
		Slug:         "demo-seduh-dimas-rawamangun",
		Title:        "Buka etalase minuman botol dingin & teh artisan Rawamangun",
		Category:     "minuman",
		Region:       "Jakarta Timur",
		Quantity:     40,
		Unit:         "botol",
		Schedule:     "Dua kali seminggu, Senin dan Kamis pagi",
		Requirements: "Tersedia chiller khusus di kedai. Produk siap minum dalam botol segel 250-350 ml, masa simpan minimal 5 hari.",
	},
	{
		Slug:         "demo-roti-pagi-tebet",
		Title:        "Cari produsen kopi susu literan & jus segar untuk gerai roti",
		Category:     "minuman",
		Region:       "Jakarta Selatan",
		Quantity:     25,
		Unit:         "botol",
		Schedule:     "Tiga kali seminggu, pengiriman sebelum jam 08.00 WIB",
		Requirements: "Cocok untuk bundling sarapan pelanggan gerai roti. Wajib mencantumkan tanggal produksi pada label.",
	},
	{
		Slug:         "demo-camilan-amanda-beji",
		Title:        "Terima titipan keripik, kue kering, dan jajanan lokal Beji",
		Category:     "makanan",
		Region:       "Depok",
		Quantity:     50,
		Unit:         "bungkus",
		Schedule:     "Setiap minggu, pengiriman Jumat sore",
		Requirements: "Kemasan standing pouch rapi dengan segel rapat dan izin PIRT aktif. Bagi hasil 20-25% sesuai kesepakatan.",
	},
	{
		Slug:         "demo-dapur-bagas-pamulang",
		Title:        "Cari pemasok minuman herbal & jamu siap minum kedai Pamulang",
		Category:     "minuman",
		Region:       "Tangerang Selatan",
		Quantity:     30,
		Unit:         "botol",
		Schedule:     "Dua kali seminggu sesuai kebutuhan stok etalase",
		Requirements: "Dicari produk jamu, kunyit asam, atau wedang botolan tanpa pengawet berlebih untuk mendampingi menu makan siang.",
	},
	{
		Slug:         "demo-jamu-salsabila-pekayon",
		Title:        "Buka rak titip jual camilan sehat & madu murni di Pekayon",
		Category:     "makanan",
		Region:       "Bekasi",
		Quantity:     25,
		Unit:         "kemasan",
		Schedule:     "Setiap Jumat pagi, laporan setoran setiap dua minggu",
		Requirements: "Diutamakan granola, kacang panggang, madu lokal, atau camilan rendah gula yang cocok dengan pelanggan jamu.",
	},
	{
		Slug:         "demo-aroma-rumah-reza",
		Title:        "Terima titipan kerajinan keramik, lilin, dan dekorasi meja Bandung",
		Category:     "kerajinan",
		Region:       "Bandung",
		Quantity:     20,
		Unit:         "pcs",
		Schedule:     "Dua minggu sekali, rekonsiliasi stok akhir bulan",
		Requirements: "Dicari pengrajin dekorasi rumah dan hadiah estetik dengan kemasan box rapi siap pajang di showroom Coblong.",
	},
	{
		Slug:         "demo-batik-sekar-solo",
		Title:        "Cari pengrajin tas kain, syal, dan aksesori etnik untuk butik Solo",
		Category:     "fesyen",
		Region:       "Surakarta",
		Quantity:     15,
		Unit:         "pcs",
		Schedule:     "Bulanan, rotasi koleksi tiap awal bulan",
		Requirements: "Produk aksesori fesyen lokal yang serasi dengan busana batik. Kualitas jahitan rapi dan mencantumkan tag harga.",
	},
	{
		Slug:         "demo-bersih-surya-surabaya",
		Title:        "Buka slot titip jual produk perawatan rumah ramah lingkungan Surabaya",
		Category:     "rumah-tangga",
		Region:       "Surabaya",
		Quantity:     40,
		Unit:         "botol",
		Schedule:     "Setiap dua minggu, pengiriman ke gerai Gubeng",
		Requirements: "Sabun cuci, pewangi kain, atau pembersih rumah tangga berbahan alami dengan kemasan tidak mudah bocor.",
	},
	{
		Slug:         "demo-linen-melati-medan",
		Title:        "Terima titipan tekstil meja, sarung bantal, dan perlengkapan rumah Medan",
		Category:     "rumah-tangga",
		Region:       "Medan",
		Quantity:     20,
		Unit:         "set",
		Schedule:     "Dua minggu sekali, setoran otomatis tiap akhir bulan",
		Requirements: "Dicari produsen perlengkapan rumah tangga berbahan katun/linen warna netral untuk melengkapi display toko.",
	},
	{
		Slug:         "demo-kriya-kayu-joko",
		Title:        "Cari produk suvenir anyaman & kriya lokal untuk galeri Laweyan",
		Category:     "kerajinan",
		Region:       "Surakarta",
		Quantity:     25,
		Unit:         "pcs",
		Schedule:     "Bulanan, restok saat persediaan tersisa 5 pcs",
		Requirements: "Suvenir khas daerah ukuran ringkas (gantungan, wadah bambu, kerajinan kulit/kayu) untuk pengunjung galeri wisata.",
	},
	{
		Slug:         "demo-camilan-zainal-lombok",
		Title:        "Buka etalase oleh-oleh khas Nusantara & camilan kemasan Mataram",
		Category:     "makanan",
		Region:       "Mataram",
		Quantity:     60,
		Unit:         "bungkus",
		Schedule:     "Mingguan, pengiriman fleksibel sesuai jadwal toko",
		Requirements: "Produk tahan minimal 2 bulan, cocok untuk oleh-oleh wisatawan. Tersedia rak utama dekat kasir untuk produk terlaris.",
	},
}

func deterministicUUID(key string) string {
	sum := md5.Sum([]byte("lokama-producer-opportunity:" + key))
	return fmt.Sprintf("%x-%x-%x-%x-%x", sum[0:4], sum[4:6], sum[6:8], sum[8:10], sum[10:16])
}

func main() {
	apply := flag.Bool("apply", false, "insert producer-seeking opportunities into database")
	runtimeURL := flag.Bool("use-runtime-url", false, "use DATABASE_URL")
	flag.Parse()
	if err := run(*apply, *runtimeURL); err != nil {
		var dbErr *pgconn.PgError
		if errors.As(err, &dbErr) {
			log.Fatalf("Gagal menyimpan peluang: SQLSTATE %s", dbErr.Code)
		}
		log.Fatal(err)
	}
}

func run(apply, runtimeURL bool) error {
	_ = godotenv.Load("backend/.env")
	dsn := os.Getenv("MIGRATION_DATABASE_URL")
	if runtimeURL || dsn == "" {
		dsn = os.Getenv("DATABASE_URL")
	}
	cfg, err := pgx.ParseConfig(dsn)
	if dsn == "" || err != nil {
		return errors.New("konfigurasi database tidak valid")
	}
	cfg.ConnectTimeout = 8 * time.Second
	cfg.DefaultQueryExecMode = pgx.QueryExecModeExec
	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
	defer cancel()

	conn, err := pgx.ConnectConfig(ctx, cfg)
	if err != nil {
		return errors.New("koneksi database gagal")
	}
	defer conn.Close(ctx)

	tx, err := conn.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	inserted := 0
	skipped := 0
	missing := 0

	for _, item := range seeds {
		var businessID string
		err := tx.QueryRow(ctx, `SELECT b.id::text FROM lokama.businesses b
 JOIN lokama.profiles u ON u.user_id=b.owner_id
 WHERE b.slug=$1 AND b.visibility='public' AND u.status='active'`, item.Slug).Scan(&businessID)
		if errors.Is(err, pgx.ErrNoRows) {
			missing++
			fmt.Printf("LEWAT (usaha tidak ditemukan): %s\n", item.Slug)
			continue
		}
		if err != nil {
			return err
		}
		id := deterministicUUID(item.Slug)
		if !apply {
			fmt.Printf("DRY-RUN: [%s] %s (%s) -> %s\n", item.Category, item.Slug, item.Region, item.Title)
			inserted++
			continue
		}
		tag, err := tx.Exec(ctx, `INSERT INTO lokama.partnership_opportunities
 (id, business_id, seeking, title, category, region, quantity, unit, schedule, requirements, status)
 VALUES ($1::uuid, $2::uuid, 'producer', $3, $4, $5, $6, $7, $8, $9, 'published')
 ON CONFLICT (id) DO NOTHING`,
			id, businessID, item.Title, item.Category, item.Region, item.Quantity, item.Unit, item.Schedule, item.Requirements)
		if err != nil {
			return err
		}
		if tag.RowsAffected() == 1 {
			inserted++
		} else {
			skipped++
		}
	}

	if apply {
		if err := tx.Commit(ctx); err != nil {
			return err
		}
	}
	fmt.Printf("Selesai (apply=%t): ditambahkan=%d, sudah_ada=%d, usaha_tidak_ditemukan=%d\n", apply, inserted, skipped, missing)
	return nil
}
