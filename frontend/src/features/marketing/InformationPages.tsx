import { publicImages } from '../../shared/lib/public-visuals';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Flag,
  Handshake,
  Headphones,
  HeartHandshake,
  MapPin,
  Package,
  ShieldAlert,
  Store,
  Target,
} from 'lucide-react';
import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { useSession } from '../auth/session';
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
        <h1>Cara kerja konsinyasi</h1>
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
  { name: 'Muhammad Syarif Hidayah', initials: 'SH' },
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
          Lokama mempertemukan produsen lokal dengan toko yang ingin menambah pilihan produk.
          Keduanya bisa menjalin kemitraan titip jual dan mengelola stok, penjualan, serta setoran
          dalam satu tempat.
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
              size={24}
              aria-hidden="true"
            />{' '}
            Visi
          </h2>
          <p>Membuka akses kemitraan dan pasar yang lebih luas bagi UMKM Indonesia.</p>
        </article>
        <article className="lokama-about-panel lokama-about-principle">
          <h2>
            <Target
              size={24}
              aria-hidden="true"
            />{' '}
            Misi
          </h2>
          <ul>
            <li>Menghubungkan produsen dan toko.</li>
            <li>Memudahkan pengelolaan stok, penjualan, dan setoran.</li>
            <li>Membantu UMKM menjangkau pelanggan baru.</li>
          </ul>
        </article>
        <article className="lokama-about-panel lokama-about-principle">
          <h2>
            <HeartHandshake
              size={24}
              aria-hidden="true"
            />{' '}
            Nilai Kami
          </h2>
          <p>Kolaborasi, kepercayaan, dan transparansi dalam setiap kemitraan.</p>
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
    text: 'Ringkasan data yang disimpan Lokama dan cara Anda mengatur privasi usaha.',
    meta: ['Privasi profil: privat secara bawaan', 'Kontrol penuh di menu Pengaturan'],
    sections: [
      {
        id: 'data-dikumpulkan',
        title: '1. Data yang Dikumpulkan',
        paragraphs: ['Lokama hanya menyimpan data yang diperlukan untuk akun dan direktori usaha.'],
        bullets: [
          { label: 'Akun', detail: 'Nama, email, kata sandi terenkripsi, dan peran akun.' },
          { label: 'Profil & produk', detail: 'Nama usaha, kota, kategori, foto, dan daftar produk.' },
          { label: 'Lokasi perkiraan', detail: 'Titik peta usaha jika Anda mengisinya.' },
        ],
      },
      {
        id: 'visibilitas-profil',
        title: '2. Visibilitas Profil',
        paragraphs: [
          'Profil usaha tersimpan privat sampai Anda menerbitkannya. Status Publik atau Privat bisa diubah kapan saja di Pengaturan → Profil usaha.',
        ],
      },
      {
        id: 'data-operasional',
        title: '3. Data Transaksi & Chat',
        paragraphs: [
          'Catatan stok, konsinyasi, setoran, dan pesan chat hanya dapat dilihat oleh akun yang terlibat dalam kerja sama tersebut.',
        ],
      },
      {
        id: 'akses-investor',
        title: '4. Akses Laporan Investor',
        paragraphs: [
          'Investor simulasi hanya bisa melihat ringkasan laporan usaha jika Anda menyetujui permintaan aksesnya.',
        ],
      },
      {
        id: 'hak-pengguna',
        title: '5. Perubahan & Bantuan Data',
        paragraphs: [
          'Ubah data profil langsung dari dashboard, atau hubungi admin lewat Pusat Bantuan untuk koreksi maupun penonaktifan akun.',
        ],
      },
    ],
  },
  ketentuan: {
    title: 'Syarat dan Ketentuan',
    text: 'Aturan ringkas penggunaan Lokama untuk kemitraan UMKM dan simulasi ekspansi.',
    meta: ['Berlaku untuk seluruh pengguna Lokama', 'Ekspansi investor bersifat simulasi'],
    sections: [
      {
        id: 'cakupan-layanan',
        title: '1. Layanan Lokama',
        paragraphs: [
          'Lokama menyediakan direktori UMKM, pencatatan konsinyasi, kasir, setoran, dan ruang simulasi ekspansi.',
        ],
      },
      {
        id: 'akun-keamanan',
        title: '2. Akun & Keamanan',
        paragraphs: ['Gunakan data usaha yang benar dan jaga kerahasiaan akses akun Anda.'],
        bullets: [
          { label: 'Informasi akurat', detail: 'Pastikan data usaha, harga, dan foto resmi milik Anda.' },
          { label: 'Keamanan login', detail: 'Gunakan fitur lupa kata sandi jika mencurigai akses tidak sah.' },
        ],
      },
      {
        id: 'kemitraan-konsinyasi',
        title: '3. Kemitraan Konsinyasi',
        paragraphs: [
          'Harga jual, bagi hasil, retur, dan jadwal setoran disepakati langsung oleh produsen dan toko mitra. Lokama hanya menyediakan alat pencatatannya.',
        ],
      },
      {
        id: 'simulasi-investor',
        title: '4. Simulasi Ekspansi Investor',
        paragraphs: [
          'Diskusi dan permintaan laporan investor berjalan dalam mode simulasi tanpa transaksi dana atau investasi nyata.',
        ],
      },
      {
        id: 'larangan-moderasi',
        title: '5. Moderasi Konten',
        paragraphs: [
          'Konten menyesatkan, spam, atau penyalahgunaan fitur dapat dilaporkan lewat Pusat Bantuan dan ditindak oleh tim admin.',
        ],
      },
    ],
  },
};

const quickHelpLinks = [
  { label: 'Lihat FAQ', to: '/#faq' },
  { label: 'Cara kerja konsinyasi', to: '/cara-kerja' },
  { label: 'Lupa kata sandi', to: '/masuk' },
] as const;

export function InfoPage({ name }: { name: keyof typeof info }) {
  const page = info[name];
  return (
    <section className="container section info-page">
      <div className="page-intro">
        <h1>{page.title}</h1>
        <p>{page.text}</p>
      </div>
      <article className="info-doc-body">
        <div className="info-doc-meta">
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
          <p>Masih ada pertanyaan terkait {page.title.toLowerCase()}?</p>
          <Link
            className="button outline"
            to="/bantuan"
          >
            Buka Pusat Bantuan <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </article>
    </section>
  );
}

export function PublicSupportPage() {
  const { session, loading } = useSession();

  return (
    <section className="container section info-page">
      <div className="page-intro">
        <h1>Pusat Bantuan &amp; Laporan</h1>
        <p>Panduan singkat fitur Lokama serta layanan tiket bantuan dan pelaporan UMKM.</p>
      </div>
      <div
        className="support-quick-links"
        aria-label="Tautan bantuan cepat"
      >
        <span>Panduan cepat:</span>
        {quickHelpLinks.map((item) => (
          <Link
            key={item.to}
            to={item.to}
          >
            {item.label} <ArrowRight size={14} aria-hidden="true" />
          </Link>
        ))}
      </div>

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
            <div className="support-auth-copy">
              <h2>
                <ShieldAlert
                  size={18}
                  aria-hidden="true"
                />
                Butuh bantuan atau ingin melaporkan UMKM?
              </h2>
              <p>
                Masuk ke akun Lokama untuk mengirim tiket bantuan ke admin atau melaporkan profil UMKM
                yang bermasalah.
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
                  <Headphones size={18} />
                </span>
                <h2>Tiket Bantuan Admin</h2>
              </div>
              <p>Kirim pertanyaan atau kendala akun langsung ke tim admin dan pantau balasannya.</p>
              <ul>
                <li>
                  <strong>Kategori:</strong> Akun &amp; Profil, Verifikasi, Fitur &amp; Layanan, Peluang Ekspansi.
                </li>
                <li>
                  <strong>Alur status:</strong> Menunggu balasan → Diproses → Selesai.
                </li>
              </ul>
            </article>
            <article className="support-overview-card">
              <div className="support-overview-head">
                <span
                  className="support-overview-icon"
                  aria-hidden="true"
                >
                  <Flag size={18} />
                </span>
                <h2>Pelaporan Profil UMKM</h2>
              </div>
              <p>Bantu jaga direktori tetap aman dengan melaporkan profil yang melanggar ketentuan.</p>
              <ul>
                <li>
                  <strong>Kategori:</strong> Konten Menyesatkan, Spam, Penyalahgunaan Akun, Lainnya.
                </li>
                <li>
                  <strong>Alur status:</strong> Diterima → Ditinjau → Selesai.
                </li>
              </ul>
            </article>
          </div>
        </>
      )}
    </section>
  );
}
