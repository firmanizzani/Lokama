import { publicImages } from '../../shared/lib/public-visuals';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CircleHelp,
  Handshake,
  HeartHandshake,
  MapPin,
  Package,
  Store,
  Target,
} from 'lucide-react';
import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { useSession } from '../auth/session';
import { Notice } from '../../shared/components/Notice';
import { useDiscoveryStats } from './useDiscoveryStats';
import '../support/support-center.css';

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

export const info = {
  privasi: {
    title: 'Privasi profil usaha',
    text: 'Profil usaha disimpan privat sampai kamu memublikasikannya.',
    entries: [
      [
        'Data direktori',
        'Nama, kota, kategori, deskripsi, foto, dan jenis kemitraan tampil saat profil diterbitkan. Produk dan harga jualnya ikut tampil jika produk dipublikasikan.',
      ],
      [
        'Lokasi perkiraan',
        'Titik perkiraan hanya muncul jika kamu mengisinya dan profil dipublikasikan.',
      ],
    ],
  },
  ketentuan: {
    title: 'Ketentuan penggunaan',
    text: 'Pakai Lokama untuk kemitraan usaha dan pencatatan yang disetujui pihak terkait.',
    entries: [
      [
        'Profil dan produk',
        'Masukkan informasi yang akurat dan publikasikan materi yang berhak kamu bagikan.',
      ],
      ['Simulasi ekspansi', 'Penjajakan modal di Lokama menggunakan data dan alur simulasi.'],
    ],
  },
  bantuan: {
    title: 'Bantuan',
    text: 'Gunakan panduan ini untuk memulai profil usaha dan menemukan mitra.',
    entries: [
      [
        'Membuat profil',
        'Masuk, lengkapi profil usaha, lalu pilih terbitkan saat siap menampilkannya di direktori.',
      ],
      [
        'Lupa kata sandi',
        'Buka halaman masuk dan pilih lupa kata sandi untuk meminta tautan pemulihan.',
      ],
    ],
  },
};
export function InfoPage({ name }: { name: keyof typeof info }) {
  const page = info[name];
  return (
    <section className="container section info-page">
      <div className="page-intro">
        <h1>{page.title}</h1>
        <p>{page.text}</p>
      </div>
      <div className="steps">
        {page.entries.map(([title, text]) => (
          <article key={title}>
            <CircleHelp size={20} />
            <h2>{title}</h2>
            <p>{text}</p>
          </article>
        ))}
      </div>
      <Link
        className="text-link"
        to="/umkm"
      >
        Jelajahi UMKM <ArrowRight size={16} />
      </Link>
    </section>
  );
}

export function PublicSupportPage() {
  const page = info.bantuan;
  const { session, loading } = useSession();

  return (
    <section className="container section info-page">
      <div className="page-intro">
        <h1>Pusat Bantuan & Laporan</h1>
        <p>{page.text}</p>
      </div>
      <div className="steps">
        {page.entries.map(([title, text]) => (
          <article key={title}>
            <CircleHelp size={20} />
            <h2>{title}</h2>
            <p>{text}</p>
          </article>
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
        <div className="support-auth-gate">
          <div>
            <h2>Butuh bantuan lebih lanjut atau ingin melaporkan UMKM?</h2>
            <p>
              Masuk ke akun Lokama Anda untuk mengirim tiket bantuan, memantau balasan admin, atau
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
      )}
    </section>
  );
}
