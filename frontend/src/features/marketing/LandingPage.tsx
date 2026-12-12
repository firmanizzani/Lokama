import { publicImages } from '../../shared/lib/public-visuals';
import { type FormEvent, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowUpRight,
  Boxes,
  ChartNoAxesColumnIncreasing,
  Handshake,
  MapPin,
  PackageOpen,
  ClipboardCheck,
  ReceiptText,
  Play,
  Plus,
  Rocket,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  Warehouse,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api, money } from '../../shared/lib/api';
import { useDiscoveryStats } from './useDiscoveryStats';
import { LandingGuidance } from './LandingGuidance';
import './landing-page.css';

function ReceiptDemo() {
  const [quantity, setQuantity] = useState(1);
  const own = 10000,
    consignment = 12000 * quantity,
    producer = 9000 * quantity,
    total = own + consignment;
  return (
    <div className="receipt-shell">
      <div className="receipt">
        <div className="receipt-header">
          <div>
            <span>Simulasi kasir</span>
            <strong>Struk Kedai Sore</strong>
          </div>
          <ShoppingBag size={22} />
        </div>
        <div className="receipt-item">
          <span>
            Es kopi susu<small>Produk kedai</small>
          </span>
          <strong>{money.format(own)}</strong>
        </div>
        <div className="receipt-item">
          <span>
            Brownies Bu Rina<small>Titipan · {quantity} kotak</small>
          </span>
          <strong>{money.format(consignment)}</strong>
        </div>
        <div className="receipt-total">
          <b>Total penjualan</b>
          <b>{money.format(total)}</b>
        </div>
        <div className="receipt-share">
          <span>Hak produsen</span>
          <strong>{money.format(producer)}</strong>
          <span>Bagian toko dari titipan</span>
          <strong>{money.format(consignment - producer)}</strong>
        </div>
        <div className="receipt-controls">
          <span>Jumlah brownies</span>
          <div>
            <button
              type="button"
              aria-label="Kurangi jumlah brownies"
              disabled={quantity === 1}
              onClick={() => setQuantity(quantity - 1)}
            >
              −
            </button>
            <output aria-live="polite">{quantity}</output>
            <button
              type="button"
              aria-label="Tambah jumlah brownies"
              disabled={quantity === 9}
              onClick={() => setQuantity(quantity + 1)}
            >
              +
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

type LandingOpportunity = {
  id: string;
  title: string;
  region: string;
  quantity: number;
  unit: string;
  seeking: string;
};
function LandingOpportunities() {
  const list = useQuery({
    queryKey: ['discovery', 'landing-opportunities'],
    queryFn: ({ signal }) =>
      api<LandingOpportunity[]>('/opportunities', { signal }).then((r) => r.data.slice(0, 3)),
  });
  if (list.isPending) return <p role="status">Memuat peluang kemitraan…</p>;
  if (list.isError)
    return <p>Peluang belum bisa dimuat. Buka daftar lengkap untuk mencoba lagi.</p>;
  if (!list.data?.length) return <p>Belum ada peluang titip jual yang tersedia.</p>;
  return (
    <div className="opportunity-preview">
      {list.data.map((item) => (
        <Link
          key={item.id}
          to={'/kemitraan/peluang?' + new URLSearchParams({ q: item.title })}
        >
          <span>{item.seeking === 'producer' ? 'Mencari produk' : 'Mencari toko'}</span>
          <h3>{item.title}</h3>
          <p>
            {item.region} · {item.quantity} {item.unit}
          </p>
        </Link>
      ))}
    </div>
  );
}

const landingFeatures = [
  {
    title: 'AI Pencatatan',
    description: 'Ubah catatan stok awal menjadi draf untuk ditinjau.',
    action: 'Buka pencatatan UMKM',
    icon: Sparkles,
    href: '/app/ai?mode=record',
  },
  {
    title: 'AI Analis',
    description: 'Lihat ringkasan kinerja dari laporan penjualanmu.',
    action: 'Buka analisis UMKM',
    icon: ChartNoAxesColumnIncreasing,
    href: '/app/ai',
  },
  {
    title: 'Konsinyasi',
    description: 'Kelola barang titipan dari pengiriman sampai setoran.',
    action: 'Pelajari konsinyasi',
    icon: PackageOpen,
    href: '/cara-kerja',
  },
  {
    title: 'Stok & Persediaan',
    description: 'Pantau batch, mutasi, dan produk mendekati kedaluwarsa.',
    action: 'Buka persediaan UMKM',
    icon: Warehouse,
    href: '/app/stok',
  },
  {
    title: 'Permintaan Pasokan',
    description: 'Catat kebutuhan stok dan ajukan pasokan tambahan.',
    action: 'Buka permintaan pasokan',
    icon: Boxes,
    href: '/app/pasokan',
  },
  {
    title: 'Ekspansi Usaha',
    description:
      'Susun rencana pengembangan usaha dan jajaki minat calon investor dalam mode simulasi.',
    action: 'Lihat peluang ekspansi',
    icon: Rocket,
    href: '/ekspansi',
  },
];

export function Landing() {
  const navigate = useNavigate();
  const stats = useDiscoveryStats();
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = String(new FormData(event.currentTarget).get('q') || '').trim();
    navigate(query ? '/umkm?' + new URLSearchParams({ q: query }) : '/umkm');
  }

  return (
    <>
      <div className="lokama-landing-intro">
        <section className="lokama-hero">
          <div className="container lokama-hero-grid">
            <div className="lokama-hero-copy">
              <h1>Temukan mitra, kelola titip jual</h1>
              <p>
                Lokama membantu produsen dan toko menemukan mitra, mencatat penjualan produk sendiri
                dan titipan dalam satu kasir, serta mengelola stok dan setoran.
              </p>
              <div className="lokama-hero-actions">
                <Link
                  className="button primary"
                  to="/daftar/umkm"
                >
                  <Plus
                    size={18}
                    aria-hidden="true"
                  />{' '}
                  Daftar UMKM
                </Link>
                <a
                  className="button outline"
                  href="#demo-kasir"
                >
                  <Play
                    size={16}
                    aria-hidden="true"
                  />{' '}
                  Coba demo kasir
                </a>
              </div>
            </div>
            <div className="lokama-hero-illustration">
              <img
                src="/images/umkm-partnership-illustration-perspective.webp"
                width={1536}
                height={1024}
                fetchPriority="high"
                alt="Dua pemilik toko UMKM bekerja sama dengan menyerahkan produk titipan di depan toko mereka."
              />
            </div>
          </div>
        </section>
        <div
          className="container lokama-discover-band"
          aria-label="Statistik dan direktori Lokama"
        >
          {(
            [
              ['businesses', '/umkm', 'UMKM publik', 'Jelajahi UMKM', Store],
              ['products', '/produk', 'Produk lokal', 'Katalog produk', PackageOpen],
              [
                'partnerships',
                '/kemitraan/peluang',
                'Kemitraan aktif',
                'Peluang kemitraan',
                Handshake,
              ],
              ['cities', '/peta', 'Kota terjangkau', 'Peta UMKM', MapPin],
            ] as const
          ).map(([key, path, caption, navigationLabel, Icon]) => (
            <Link
              key={key}
              to={path}
            >
              <Icon aria-hidden="true" />
              <span>
                <strong>
                  {typeof stats.data?.[key] === 'number'
                    ? stats.data[key].toLocaleString('id-ID')
                    : navigationLabel}
                </strong>
                {typeof stats.data?.[key] === 'number' && <small>{caption}</small>}
              </span>
              <ArrowUpRight
                size={16}
                aria-hidden="true"
              />
            </Link>
          ))}
        </div>
      </div>
      <section
        className="demo-section"
        id="demo-kasir"
        aria-labelledby="demo-title"
        tabIndex={-1}
      >
        <div className="container demo-grid">
          <div className="demo-copy">
            <h2 id="demo-title">Produk sendiri dan titipan dalam satu struk</h2>
            <p>
              Kedai Sore menjual kopi sendiri dan brownies titipan Bu Rina. Ubah jumlah brownies
              untuk melihat hitungan bagian tiap pihak.
            </p>
            <img
              className="demo-editorial-photo"
              src={publicImages.consignment}
              width={760}
              height={504}
              loading="lazy"
              alt="Penyerahan paket titipan di meja toko."
            />
          </div>
          <ReceiptDemo />
        </div>
      </section>
      <section
        className="container lokama-section landing-workflow"
        aria-labelledby="workflow-title"
      >
        <div className="lokama-section-heading">
          <h2 id="workflow-title">Cara kerja titip jual</h2>
          <p>
            Produsen menitipkan produk di toko mitra. Toko menjualnya dan menyetor bagian produsen
            sesuai kesepakatan.
          </p>
        </div>
        <ol>
          <li>
            <Search aria-hidden="true" />
            <div>
              <h3>Temukan mitra</h3>
              <p>
                Produsen bisa mencari toko yang menerima titipan. Toko bisa mencari produk yang
                cocok untuk dijual.
              </p>
            </div>
          </li>
          <li>
            <ClipboardCheck aria-hidden="true" />
            <div>
              <h3>Sepakati titipan</h3>
              <p>
                Tetapkan harga jual, bagian toko, jadwal setoran, dan ketentuan retur sebelum produk
                dikirim.
              </p>
            </div>
          </li>
          <li>
            <ReceiptText aria-hidden="true" />
            <div>
              <h3>Catat penjualan dan setoran</h3>
              <p>
                Saat produk terjual di kasir, stok berkurang dan bagian produsen tercatat. Riwayat
                setoran bisa ditinjau oleh kedua mitra.
              </p>
            </div>
          </li>
        </ol>
        <Link
          className="text-link"
          to="/cara-kerja"
        >
          Pelajari alur lengkap{' '}
          <ArrowRight
            size={17}
            aria-hidden="true"
          />
        </Link>
      </section>
      <section className="lokama-tools-section">
        <div className="container lokama-section">
          <div className="lokama-section-heading landing-centered">
            <h2>Yang bisa Anda kelola di Lokama</h2>
            <p>
              Setelah kerja sama berjalan, gunakan fitur ini untuk kegiatan harian dan rencana
              pengembangan usaha.
            </p>
          </div>
          <div className="lokama-feature-grid">
            {landingFeatures.map(({ title, description, action, icon: Icon, href }) => {
              const content = (
                <>
                  <Icon
                    size={24}
                    aria-hidden="true"
                  />
                  <span>
                    <strong>{title}</strong>
                    <small>{description}</small>
                    <b>
                      {action}{' '}
                      <ArrowRight
                        size={14}
                        aria-hidden="true"
                      />
                    </b>
                  </span>
                </>
              );
              return (
                <Link
                  key={href}
                  to={href}
                >
                  {content}
                </Link>
              );
            })}
          </div>
        </div>
      </section>
      <section
        className="container lokama-section lokama-opportunities landing-discovery"
        aria-labelledby="discovery-title"
      >
        <div className="lokama-section-heading">
          <h2 id="discovery-title">Jelajahi UMKM dan peluang kemitraan</h2>
          <p>Cari usaha, produk, atau kota di direktori Lokama.</p>
        </div>
        <form
          className="hero-search lokama-hero-search landing-discovery-search"
          onSubmit={search}
          role="search"
          aria-label="Cari mitra usaha"
        >
          <label htmlFor="landing-directory-search">
            <Search
              size={20}
              aria-hidden="true"
            />
            <span className="sr-only">Cari UMKM, produk, atau kota</span>
          </label>
          <input
            id="landing-directory-search"
            name="q"
            maxLength={100}
            placeholder="Cari UMKM, produk, atau kota"
          />
          <button type="submit">Cari</button>
        </form>
        <div className="lokama-section-heading">
          <h3>Peluang titip jual</h3>
          <p>Lihat produk dan toko yang sedang dicari pelaku usaha.</p>
        </div>
        <LandingOpportunities />
        <Link
          className="text-link landing-opportunity-link"
          to="/kemitraan/peluang"
        >
          Lihat semua peluang kemitraan{' '}
          <ArrowRight
            size={17}
            aria-hidden="true"
          />
        </Link>
      </section>
      <section
        className="container lokama-section"
        aria-labelledby="join-title"
      >
        <div className="lokama-section-heading landing-centered">
          <h2 id="join-title">Pilih akun Lokama</h2>
          <p>Kelola usaha Anda atau jajaki peluang ekspansi sebagai investor simulasi.</p>
        </div>
        <div className="lokama-paths">
          <article className="lokama-path">
            <img
              src={publicImages.market}
              width={760}
              height={504}
              loading="lazy"
              alt="Toko UMKM lokal dengan etalase produk dan kanopi biru."
            />
            <div>
              <h3>Untuk UMKM</h3>
              <p>
                Buat profil sebagai produsen atau toko. Temukan mitra, kelola produk sendiri dan
                titipan, serta pantau stok, penjualan, dan setoran.
              </p>
              <Link
                className="button primary"
                to="/daftar/umkm"
              >
                Daftar UMKM{' '}
                <ArrowRight
                  size={16}
                  aria-hidden="true"
                />
              </Link>
            </div>
          </article>
          <article className="lokama-path">
            <img
              src="/images/lokama-investor-discussion.png"
              width={1536}
              height={1024}
              loading="lazy"
              alt="Pemilik UMKM dan calon investor berdiskusi sambil meninjau laporan usaha di laptop dalam toko."
            />
            <div>
              <h3>Untuk investor simulasi</h3>
              <p>
                Jelajahi rencana ekspansi yang terbit, mulai diskusi dengan UMKM, dan minta akses
                laporan jika diperlukan. Penjajakan berjalan dalam mode simulasi, tanpa transaksi
                investasi.
              </p>
              <Link
                className="button primary"
                to="/daftar/investor"
              >
                Daftar investor{' '}
                <ArrowRight
                  size={16}
                  aria-hidden="true"
                />
              </Link>
            </div>
          </article>
        </div>
      </section>
      <LandingGuidance />
      <section className="container section final-cta landing-final-cta">
        <h2>Daftarkan usahamu di Lokama</h2>
        <Link
          className="button light"
          to="/daftar/umkm"
        >
          Mulai buat profil <ArrowRight size={17} />
        </Link>
      </section>
    </>
  );
}
