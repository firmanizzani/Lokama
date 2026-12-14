import { publicImages } from '../../shared/lib/public-visuals';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  CircleHelp,
  FileText,
  Flag,
  Handshake,
  Headphones,
  HeartHandshake,
  KeyRound,
  MapPin,
  Package,
  ShieldAlert,
  ShieldCheck,
  Store,
  Target,
} from 'lucide-react';
import { lazy, Suspense, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useSession } from '../auth/session';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '../../shared/components/Accordion';
import { Notice } from '../../shared/components/Notice';
import { useDiscoveryStats } from './useDiscoveryStats';
import '../support/support-center.css';
import './information-pages.css';

const SupportCenter = lazy(() =>
  import('../support/SupportCenter').then((m) => ({ default: m.SupportCenter })),
);

const consignmentSteps = [
  ['Temukan mitra', 'Cari produsen atau toko yang cocok dengan produk dan wilayahmu.'],
  ['Sepakati ketentuan', 'Tetapkan harga, bagian toko, jadwal setoran, dan ketentuan retur.'],
  ['Kirim barang', 'Produsen mencatat pengiriman. Toko mencatat jumlah yang benar-benar diterima.'],
  ['Catat penjualan', 'Jual produk sendiri dan titipan dalam satu kasir.'],
  ['Kelola setoran', 'Catat pembayaran dan konfirmasi penerimaan di Lokama.'],
  ['Evaluasi kemitraan', 'Tinjau kinerja, retur, selisih stok, dan kebutuhan pasokan berikutnya.'],
];

export function ConsignmentGuide() {
  return (
    <section className="container section lokama-editorial">
      <div className="page-intro">
        <h1>Cara Kerja Konsinyasi</h1>
        <p>
          Produsen menitipkan barang kepada toko mitra dan menerima bagian penjualan sesuai
          kesepakatan.
        </p>
      </div>
      <ol className="consignment-process">
        {consignmentSteps.map(([title, description], index) => (
          <li key={title}>
            <span aria-hidden="true">{index + 1}</span>
            <h2>{title}</h2>
            <p>{description}</p>
          </li>
        ))}
      </ol>
      <div className="lokama-editorial-feature">
        <img
          src={publicImages.consignment}
          width={760}
          height={504}
          alt="Ilustrasi penyerahan paket barang titipan di toko."
        />
        <div>
          <h2>Kelola barang titipan dari pengiriman sampai setoran</h2>
          <p>
            Produsen dan toko dapat melihat status barang, penjualan, serta hak masing-masing dari
            satu pencatatan.
          </p>
          <ul className="consignment-checks">
            <li>
              <Check
                size={16}
                aria-hidden="true"
              />{' '}
              Catat produk sendiri dan titipan dalam satu kasir
            </li>
            <li>
              <Check
                size={16}
                aria-hidden="true"
              />{' '}
              Pantau stok per batch
            </li>
            <li>
              <Check
                size={16}
                aria-hidden="true"
              />{' '}
              Lihat bagian produsen dan toko
            </li>
          </ul>
          <Link
            className="button primary"
            to="/kemitraan/peluang"
          >
            Lihat peluang kemitraan{' '}
            <ArrowRight
              size={16}
              aria-hidden="true"
            />
          </Link>
        </div>
      </div>
    </section>
  );
}

const aboutStats = [
  { key: 'businesses', label: 'UMKM publik', href: '/umkm', icon: Store },
  { key: 'products', label: 'Produk lokal', href: '/produk', icon: Package },
  { key: 'partnerships', label: 'Kemitraan aktif', href: '/kemitraan/peluang', icon: Handshake },
  { key: 'cities', label: 'Kota terjangkau', href: '/peta', icon: MapPin },
] as const;

const lokamaTeam = [
  { name: 'Muhammad Firman Izzani', initials: 'FI', role: 'Fullstack Engineer' },
  { name: 'Ibnu Ahmad Fauzan', initials: 'IF', role: 'Product Analyst' },
  { name: 'Muhammad Syarif Hidayah', initials: 'SH', role: 'QA & Research Analyst' },
];

export function AboutLokama() {
  const stats = useDiscoveryStats();
  return (
    <section
      className="container section lokama-about"
      aria-labelledby="lokama-about-title"
    >
      <header className="page-intro lokama-about-intro">
        <h1 id="lokama-about-title">Tentang Kami</h1>
        <p>
          Lokama menghubungkan produsen lokal, toko mitra, dan calon mitra modal untuk kemitraan
          titip jual, pengelolaan stok dan setoran, hingga penjajakan ekspansi UMKM.
        </p>
      </header>
      <div className="lokama-about-principles">
        <img
          className="lokama-about-photo"
          src={publicImages.consignment}
          width={760}
          height={504}
          alt="Produsen menyerahkan paket produk titipan kepada mitra toko."
          fetchPriority="high"
        />
        <article className="lokama-about-panel lokama-about-principle">
          <h2>
            <Handshake
              size={20}
              aria-hidden="true"
            />{' '}
            Visi
          </h2>
          <p>
            Membuka akses kemitraan, pasar, dan peluang ekspansi yang lebih luas bagi UMKM
            Indonesia.
          </p>
        </article>
        <article className="lokama-about-panel lokama-about-principle">
          <h2>
            <Target
              size={20}
              aria-hidden="true"
            />{' '}
            Misi
          </h2>
          <ul>
            <li>Menghubungkan produsen dan toko lokal.</li>
            <li>Memudahkan kelola stok, kasir, dan setoran.</li>
            <li>Membuka ruang penjajakan ekspansi UMKM.</li>
          </ul>
        </article>
        <article className="lokama-about-panel lokama-about-principle">
          <h2>
            <HeartHandshake
              size={20}
              aria-hidden="true"
            />{' '}
            Nilai Kami
          </h2>
          <ul>
            <li>Kolaborasi antar pelaku UMKM.</li>
            <li>Kepercayaan lewat pencatatan jelas.</li>
            <li>Transparansi bagi hasil dan diskusi.</li>
          </ul>
        </article>
      </div>
      <div className="lokama-about-details">
        <section
          className="lokama-about-panel"
          aria-labelledby="lokama-about-impact"
        >
          <h2 id="lokama-about-impact">Dampak untuk UMKM</h2>
          <ul className="lokama-about-stats">
            {aboutStats.map(({ key, label, href, icon: Icon }) => (
              <li key={key}>
                <Link to={href}>
                  <Icon
                    size={23}
                    aria-hidden="true"
                  />
                  <strong>{stats.data?.[key].toLocaleString('id-ID') ?? '—'}</strong>
                  <span>{label}</span>
                  <ArrowUpRight
                    className="lokama-about-stat-arrow"
                    size={14}
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <section
          className="lokama-about-panel"
          aria-labelledby="lokama-about-team"
        >
          <h2 id="lokama-about-team">Tim Kami</h2>
          <ul className="lokama-about-people">
            {lokamaTeam.map(({ name, initials, role }) => (
              <li key={name}>
                <span
                  className="lokama-about-avatar"
                  aria-hidden="true"
                >
                  {initials}
                </span>
                <div className="lokama-about-person-name">
                  <strong>{name}</strong>
                  {role && <span className="lokama-about-role">{role}</span>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </section>
  );
}

type InfoSection = {
  id: string;
  title: string;
  paragraphs: string[];
  bullets?: Array<{ label: string; detail: string }>;
};

type InfoDocument = {
  title: string;
  text: string;
  meta: string[];
  sections: InfoSection[];
};

export const info: Record<'privasi' | 'ketentuan', InfoDocument> = {
  privasi: {
    title: 'Kebijakan Privasi',
    text: 'Ringkasan data yang diproses Lokama, pengaturan privasi profil, dan cara mengelola data Anda.',
    meta: ['Berlaku untuk seluruh pengguna Lokama', 'Akun UMKM & Investor simulasi'],
    sections: [
      {
        id: 'data-dikumpulkan',
        title: '1. Data yang Dikumpulkan',
        paragraphs: ['Data yang diproses mengikuti peran akun dan fitur yang Anda gunakan:'],
        bullets: [
          {
            label: 'Akun & verifikasi',
            detail:
              'Nama, email, peran akun (UMKM/Investor), nomor WhatsApp pendaftaran, dan status verifikasi.',
          },
          {
            label: 'Profil & produk',
            detail:
              'Info usaha, kontak, foto, katalog produk, serta alamat dan titik peta yang Anda atur.',
          },
          {
            label: 'Operasional & ekspansi',
            detail:
              'Catatan stok, kasir, konsinyasi, setoran, serta minat dan diskusi penjajakan investor.',
          },
          {
            label: 'Komunikasi',
            detail: 'Chat mitra, tiket bantuan ke admin, dan laporan profil UMKM.',
          },
        ],
      },
      {
        id: 'visibilitas-profil',
        title: '2. Visibilitas Profil',
        paragraphs: [
          'Profil usaha baru disimpan privat sampai Anda menerbitkannya di Pengaturan → Profil Usaha.',
          'Saat publik, info usaha, alamat, dan titik peta (jika diatur) tampil di Direktori dan Peta UMKM. Anda tetap bisa membatasi nomor telepon hanya untuk mitra aktif.',
        ],
      },
      {
        id: 'transaksi-investor',
        title: '3. Data Transaksi, Chat & Laporan Investor',
        paragraphs: [
          'Catatan usaha dan chat dibatasi sesuai peran dan keterlibatan akun. Isi tiket bantuan atau laporan UMKM dapat ditinjau oleh admin.',
          'Ringkasan laporan simulasi hanya dapat dilihat investor setelah Anda memberi izin, dan dapat dicabut kapan saja di halaman diskusi ekspansi.',
        ],
      },
      {
        id: 'layanan-pendukung',
        title: '4. Layanan Pihak Ketiga & Sesi Browser',
        paragraphs: [
          'Lokama menggunakan Supabase (akun & berkas), penyedia pencarian lokasi (peta & alamat), serta penyedia AI saat Anda memakai Asisten AI.',
          'Sesi login dan preferensi tampilan disimpan secara lokal di browser agar aplikasi tetap lancar digunakan.',
        ],
      },
      {
        id: 'hak-pengguna',
        title: '5. Perubahan & Permintaan Data',
        paragraphs: [
          'Anda dapat memperbarui data profil langsung dari dashboard. Untuk permintaan akses, penghapusan data, atau penonaktifan akun, kirim tiket melalui Pusat Bantuan.',
          'Jika lupa akses akun, gunakan halaman Lupa kata sandi. Hindari mencantumkan kata sandi atau kode verifikasi di dalam tiket.',
        ],
      },
    ],
  },
  ketentuan: {
    title: 'Syarat dan Ketentuan',
    text: 'Aturan ringkas penggunaan Lokama untuk kemitraan UMKM, direktori publik, Asisten AI, dan simulasi ekspansi.',
    meta: ['Berlaku untuk seluruh pengguna Lokama', 'Akun UMKM & Investor simulasi'],
    sections: [
      {
        id: 'cakupan-layanan',
        title: '1. Layanan Lokama',
        paragraphs: [
          'Lokama menyediakan direktori UMKM, katalog produk, peta usaha, pencatatan konsinyasi (stok, kasir, retur, setoran), Asisten AI, dan ruang simulasi ekspansi investor.',
        ],
      },
      {
        id: 'akun-keamanan',
        title: '2. Akun & Keamanan',
        paragraphs: ['Berlaku bagi pengguna akun UMKM maupun Investor:'],
        bullets: [
          {
            label: 'Data & materi akurat',
            detail:
              'Gunakan info usaha dan harga yang benar, unggah foto/materi yang sah Anda miliki, dan jangan meniru identitas usaha lain.',
          },
          {
            label: 'Keamanan login',
            detail:
              'Jaga kerahasiaan kata sandi. Jika mencurigai akses tanpa izin, ubah kata sandi di Pengaturan atau pulihkan lewat Lupa kata sandi.',
          },
        ],
      },
      {
        id: 'kemitraan-konsinyasi',
        title: '3. Kemitraan Konsinyasi',
        paragraphs: [
          'Produsen dan toko menyepakati sendiri harga jual, bagi hasil, pengiriman fisik, retur, dan jadwal setoran.',
          'Lokama hanya menyediakan sarana direktori dan pencatatan, bukan pihak dalam perjanjian dagang, kualitas barang, maupun pembayaran langsung antar mitra.',
        ],
      },
      {
        id: 'simulasi-ai',
        title: '4. Simulasi Ekspansi & Asisten AI',
        paragraphs: ['Ketentuan khusus untuk fitur simulasi dan kecerdasan buatan:'],
        bullets: [
          {
            label: 'Simulasi investor',
            detail:
              'Diskusi ekspansi dan akses laporan investor berjalan dalam mode simulasi tanpa transaksi dana atau investasi nyata.',
          },
          {
            label: 'Asisten AI',
            detail:
              'Keluaran Asisten AI bersifat referensi bantu operasional, bukan nasihat hukum, pajak, atau keuangan yang mengikat.',
          },
        ],
      },
      {
        id: 'larangan-moderasi',
        title: '5. Moderasi & Pembatasan Akun',
        paragraphs: [
          'Dilarang mengunggah konten menyesatkan, spam, atau menyalahgunakan fitur. Pelanggaran dapat dilaporkan lewat Pusat Bantuan dan ditindak hingga penangguhan akun.',
          'Jika masih dapat masuk dan ingin meminta peninjauan atas pembatasan akun, hubungi admin melalui tiket bantuan.',
        ],
      },
      {
        id: 'perubahan-ketentuan',
        title: '6. Perubahan Ketentuan',
        paragraphs: [
          'Ketentuan ini dapat diperbarui sewaktu-waktu mengikuti perkembangan layanan Lokama dan berlaku sejak ditampilkan di halaman ini.',
        ],
      },
    ],
  },
};

const quickHelpLinks = [
  { label: 'Cara kerja konsinyasi', to: '/cara-kerja', icon: BookOpen },
  { label: 'Lupa kata sandi', to: '/lupa-kata-sandi', icon: KeyRound },
] as const;

const supportFaqs: Array<{ question: string; answer: ReactNode }> = [
  {
    question: 'Bagaimana cara agar profil UMKM saya tampil di Direktori dan Peta UMKM?',
    answer: (
      <>
        Profil usaha baru otomatis disimpan secara privat. Setelah masuk ke dashboard UMKM, buka{' '}
        <strong>Pengaturan → Profil Usaha</strong>, lengkapi alamat dan titik lokasi bila perlu,
        lalu ubah visibilitas profil menjadi publik.
      </>
    ),
  },
  {
    question: 'Bagaimana alur memulai kemitraan konsinyasi di Lokama?',
    answer: (
      <>
        Jelajahi <Link to="/umkm">Direktori UMKM</Link> atau{' '}
        <Link to="/kemitraan/peluang">Peluang Kemitraan</Link>, ajukan kemitraan ke mitra yang
        cocok, lalu sepakati harga, bagi hasil, dan retur. Setelah aktif, pengiriman, kasir, dan
        setoran dicatat dari satu dashboard. Lihat ringkasannya di{' '}
        <Link to="/cara-kerja">Cara Kerja Konsinyasi</Link>.
      </>
    ),
  },
  {
    question: 'Saya lupa kata sandi atau tidak bisa masuk ke akun, bagaimana solusinya?',
    answer: (
      <>
        Gunakan halaman <Link to="/lupa-kata-sandi">Lupa kata sandi</Link> dan masukkan email akun
        Lokama Anda untuk menerima tautan pengaturan ulang kata sandi.
      </>
    ),
  },
  {
    question: 'Apakah fitur Peluang Ekspansi dan Investor melibatkan transaksi dana nyata?',
    answer: (
      <>
        Tidak. Penjajakan investor di Lokama berjalan dalam mode simulasi untuk diskusi dan
        pratinjau ringkasan laporan usaha. Pemilik UMKM memegang kendali penuh untuk memberi atau
        mencabut izin akses laporan kapan saja.
      </>
    ),
  },
  {
    question: 'Bagaimana cara meminta penghapusan data atau melaporkan profil UMKM bermasalah?',
    answer: (
      <>
        Masuk ke akun Lokama Anda lalu buka halaman ini untuk mengirim{' '}
        <strong>Tiket Bantuan</strong> (untuk permintaan data, kendala akun, atau verifikasi) atau
        gunakan tab <strong>Laporkan UMKM</strong> untuk melaporkan profil yang melanggar ketentuan.
        Detail pengelolaan data tersedia di <Link to="/privasi">Kebijakan Privasi</Link>.
      </>
    ),
  },
];

export function InfoPage({ name }: { name: keyof typeof info }) {
  const page = info[name];
  const MetaIcon = name === 'privasi' ? ShieldCheck : FileText;

  return (
    <section className="container section info-page">
      <div className="page-intro">
        <h1>{page.title}</h1>
        <p>{page.text}</p>
      </div>
      <article className="info-doc-body">
        <div className="info-doc-meta">
          <MetaIcon
            size={15}
            aria-hidden="true"
          />
          {page.meta.map((item) => (
            <span key={item}>{item}</span>
          ))}
        </div>
        {page.sections.map((section) => (
          <section
            key={section.id}
            id={section.id}
            className="info-doc-section"
          >
            <h2>{section.title}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            {section.bullets && (
              <ul>
                {section.bullets.map((bullet) => (
                  <li key={bullet.label}>
                    <strong>{bullet.label}:</strong> {bullet.detail}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
        <div className="info-doc-footer">
          <div>
            <p>Masih ada pertanyaan terkait {page.title.toLowerCase()}?</p>
            <span>Kirim tiket ke tim admin atau baca panduan di Pusat Bantuan.</span>
          </div>
          <Link
            className="button primary"
            to="/bantuan"
          >
            Buka Pusat Bantuan{' '}
            <ArrowRight
              size={15}
              aria-hidden="true"
            />
          </Link>
        </div>
      </article>
    </section>
  );
}

export function PublicSupportPage() {
  const { session, loading } = useSession();

  return (
    <section className="container section info-page support-public-page">
      <div className="page-intro">
        <h1>Pusat Bantuan</h1>
        <p>
          Temukan panduan singkat penggunaan Lokama, kirim tiket bantuan ke admin, atau laporkan
          profil UMKM yang bermasalah.
        </p>
      </div>
      <nav
        className="support-quick-links"
        aria-label="Tautan bantuan cepat"
      >
        {quickHelpLinks.map(({ label, to, icon: Icon }) => (
          <Link
            key={to}
            to={to}
          >
            <Icon
              size={15}
              aria-hidden="true"
            />
            <span>{label}</span>
            <ArrowRight
              size={14}
              aria-hidden="true"
            />
          </Link>
        ))}
      </nav>

      {loading ? (
        <Notice>Memeriksa sesi akun…</Notice>
      ) : session ? (
        <Suspense fallback={<Notice>Memuat layanan bantuan…</Notice>}>
          <SupportCenter
            token={session.access_token}
            accountID={session.user.id}
          />
        </Suspense>
      ) : (
        <>
          <div className="support-auth-gate">
            <span
              className="support-auth-icon"
              aria-hidden="true"
            >
              <ShieldAlert size={20} />
            </span>
            <div className="support-auth-copy">
              <h2>Butuh bantuan langsung atau ingin melaporkan UMKM?</h2>
              <p>
                Masuk ke akun Lokama untuk mengirim tiket bantuan ke admin, memantau balasan, atau
                melaporkan profil UMKM yang bermasalah.
              </p>
            </div>
            <div className="support-auth-actions">
              <Link
                className="button primary"
                to="/masuk?next=/bantuan"
              >
                Masuk untuk Kirim Tiket
              </Link>
              <Link
                className="button outline"
                to="/daftar"
              >
                Daftar Akun
              </Link>
            </div>
          </div>
          <div
            className="support-overview-grid"
            aria-label="Layanan yang tersedia setelah masuk"
          >
            <article className="support-overview-card">
              <div className="support-overview-head">
                <span
                  className="support-overview-icon"
                  aria-hidden="true"
                >
                  <Headphones size={19} />
                </span>
                <h2>Tiket Bantuan Admin</h2>
              </div>
              <p>Kirim pertanyaan atau kendala akun langsung ke tim admin dan pantau balasannya.</p>
              <ul>
                <li>
                  <strong>Kategori:</strong> Akun &amp; Profil, Verifikasi, Fitur &amp; Layanan,
                  Peluang Ekspansi.
                </li>
                <li>
                  <strong>Alur status:</strong> Menunggu balasan → Diproses → Menunggu respons →
                  Selesai.
                </li>
              </ul>
            </article>
            <article className="support-overview-card">
              <div className="support-overview-head">
                <span
                  className="support-overview-icon"
                  aria-hidden="true"
                >
                  <Flag size={19} />
                </span>
                <h2>Pelaporan Profil UMKM</h2>
              </div>
              <p>
                Bantu jaga direktori tetap aman dengan melaporkan profil yang melanggar ketentuan.
              </p>
              <ul>
                <li>
                  <strong>Kategori:</strong> Konten Menyesatkan, Spam, Penyalahgunaan Akun, Lainnya.
                </li>
                <li>
                  <strong>Alur status:</strong> Diterima → Ditinjau → Selesai / Ditolak.
                </li>
              </ul>
            </article>
          </div>
          <section
            className="support-faq-panel"
            aria-labelledby="support-faq-title"
          >
            <div className="support-faq-head">
              <span
                className="support-overview-icon"
                aria-hidden="true"
              >
                <CircleHelp size={19} />
              </span>
              <div>
                <h2 id="support-faq-title">Pertanyaan Umum</h2>
                <p>Jawaban cepat untuk kendala yang paling sering ditanyakan pengguna Lokama.</p>
              </div>
            </div>
            <Accordion
              className="support-faq-list"
              type="single"
              collapsible
            >
              {supportFaqs.map(({ question, answer }) => (
                <AccordionItem
                  key={question}
                  className="support-faq-item"
                  value={question}
                >
                  <AccordionTrigger className="support-faq-trigger">{question}</AccordionTrigger>
                  <AccordionContent className="support-faq-content">
                    <p>{answer}</p>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </section>
        </>
      )}
    </section>
  );
}
