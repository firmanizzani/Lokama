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
  Play,
  Plus,
  Rocket,
  Search,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Store,
  Warehouse,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api, money } from '../../shared/lib/api';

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
  if (!list.data?.length)
    return (
      <div className="actions">
        <Link
          className="button outline"
          to="/kemitraan/peluang"
        >
          Buka peluang kemitraan <ArrowRight size={17} />
        </Link>
      </div>
    );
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

const heroFeatures = [
  { title: 'Konsinyasi', detail: '& titipan produk', icon: PackageOpen, href: '/cara-kerja' },
  { title: 'Kasir campuran', detail: 'Sendiri & titipan', icon: ShoppingCart, href: '#demo-kasir' },
  { title: 'AI Pencatatan', detail: 'Draf stok awal', icon: Sparkles, href: '/app/ai?mode=record' },
  {
    title: 'AI Analis',
    detail: 'Kinerja & produk',
    icon: ChartNoAxesColumnIncreasing,
    href: '/app/ai',
  },
  {
    title: 'Permintaan pasokan',
    detail: 'Ajukan stok tambahan',
    icon: Boxes,
    href: '/app/pasokan',
  },
  { title: 'Ekspansi', detail: '& pertumbuhan', icon: Rocket, href: '/ekspansi' },
];

const landingFeatures = [
  {
    title: 'Peluang Kemitraan',
    description: 'Temukan usaha yang sedang mencari produk atau toko.',
    action: 'Jelajahi kemitraan',
    icon: Handshake,
    href: '/kemitraan/peluang',
  },
  {
    title: 'Kasir Campuran',
    description: 'Jual produk sendiri dan titipan dalam satu struk.',
    action: 'Lihat demo kasir',
    icon: ShoppingCart,
    href: '#demo-kasir',
  },
  {
    title: 'AI Pencatatan',
    description: 'Ubah catatan stok awal menjadi draf untuk ditinjau.',
    action: 'Buka pencatatan',
    icon: Sparkles,
    href: '/app/ai?mode=record',
  },
  {
    title: 'AI Analis',
    description: 'Lihat ringkasan kinerja dari laporan penjualanmu.',
    action: 'Buka analisis',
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
    action: 'Buka persediaan',
    icon: Warehouse,
    href: '/app/stok',
  },
  {
    title: 'Permintaan Pasokan',
    description: 'Catat kebutuhan stok dan ajukan pasokan tambahan.',
    action: 'Buka permintaan',
    icon: Boxes,
    href: '/app/pasokan',
  },
  {
    title: 'Ekspansi Usaha',
    description: 'Susun rencana dan simulasikan proyeksi usaha.',
    action: 'Lihat peluang ekspansi',
    icon: Rocket,
    href: '/ekspansi',
  },
];

type DiscoveryStats = {
  businesses: number;
  products: number;
  partnerships: number;
  cities: number;
};

export function Landing() {
  const navigate = useNavigate();
  const stats = useQuery({
    queryKey: ['discovery', 'stats'],
    queryFn: ({ signal }) =>
      api<DiscoveryStats>('/discovery/stats', { signal }).then((result) => result.data),
  });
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
              <h1>Ekosistem kemitraan dan operasional UMKM</h1>
              <p>
                Temukan mitra titip jual, kelola stok dan setoran, serta catat penjualan produk
                sendiri dan titipan dalam satu kasir.
              </p>
              <form
                className="hero-search lokama-hero-search"
                onSubmit={search}
                role="search"
                aria-label="Cari mitra usaha"
              >
                <label htmlFor="hero-search">
                  <Search
                    size={20}
                    aria-hidden="true"
                  />
                  <span className="sr-only">Cari UMKM, produk, atau kota</span>
                </label>
                <input
                  id="hero-search"
                  name="q"
                  maxLength={100}
                  placeholder="Cari UMKM, produk, atau kota"
                />
                <button type="submit">Jelajahi</button>
              </form>
              <div className="lokama-hero-actions">
                <Link
                  className="button primary"
                  to="/daftar"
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
                  Lihat demo
                </a>
              </div>
            </div>
            <div className="lokama-hero-illustration">
              <img
                src="/images/umkm-partnership-illustration.png"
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
      <section className="container lokama-section">
        <div className="lokama-section-heading landing-centered">
          <h2>Dua jalur kemitraan di Lokama</h2>
          <p>Satu usaha bisa menitipkan produk sekaligus menerima titipan.</p>
        </div>
        <div className="lokama-paths">
          <article className="lokama-path">
            <img
              src={publicImages.producer}
              width={760}
              height={504}
              loading="lazy"
              alt="Produsen menyiapkan kemasan pesanan dari usaha kecil."
            />
            <div>
              <h3>Punya produk?</h3>
              <p>
                Temukan toko yang menerima titipan di wilayah tujuan dan pantau penjualan produkmu
                di setiap mitra.
              </p>
              <Link
                className="button primary"
                to="/umkm?position=retailer"
              >
                Cari toko mitra{' '}
                <ArrowRight
                  size={16}
                  aria-hidden="true"
                />
              </Link>
            </div>
          </article>
          <article className="lokama-path">
            <img
              src={publicImages.market}
              width={760}
              height={504}
              loading="lazy"
              alt="Ilustrasi fasad toko kelontong dengan kanopi biru."
            />
            <div>
              <h3>Punya toko?</h3>
              <p>
                Pilih produk lokal yang cocok untuk tokomu dan kelola penjualan sendiri serta
                titipan dalam satu kasir.
              </p>
              <Link
                className="button primary"
                to="/umkm?position=producer"
              >
                Cari produsen{' '}
                <ArrowRight
                  size={16}
                  aria-hidden="true"
                />
              </Link>
            </div>
          </article>
        </div>
      </section>
      <section
        className="lokama-platform-section"
        aria-labelledby="platform-title"
      >
        <div className="container">
          <div className="lokama-section-heading landing-centered">
            <h2 id="platform-title">Kelola kerja sama dalam satu tempat</h2>
            <p>Dari titipan produk sampai penjualan dan pertumbuhan usaha.</p>
          </div>
          <div className="lokama-hero-visual lokama-platform-visual">
            <div className="laptop-scene">
              <picture>
                <source
                  media="(max-width: 620px)"
                  srcSet={publicImages.platformSmall}
                />
                <img
                  src={publicImages.platform}
                  width={1280}
                  height={853}
                  loading="lazy"
                  alt="Laptop memperlihatkan tangkapan layar Ringkasan UMKM Lokama dengan data demo."
                />
              </picture>
              <svg
                className="laptop-screen"
                viewBox="0 0 1280 853"
                aria-hidden="true"
              >
                <foreignObject
                  x="0"
                  y="0"
                  width="1280"
                  height="853"
                >
                  <img
                    className="laptop-dashboard"
                    src={publicImages.dashboardPreview}
                    width={1400}
                    height={920}
                    alt=""
                  />
                </foreignObject>
              </svg>
            </div>
            <div
              className="hero-feature-links"
              aria-label="Fitur Lokama"
            >
              {heroFeatures.map(({ title, detail, href, icon: Icon }) => {
                const content = (
                  <>
                    <Icon
                      size={23}
                      aria-hidden="true"
                    />
                    <span>
                      <strong>{title}</strong>
                      <small>{detail}</small>
                    </span>
                  </>
                );
                const props = { className: 'hero-feature' };
                return href.startsWith('#') ? (
                  <a
                    {...props}
                    key={href}
                    href={href}
                  >
                    {content}
                  </a>
                ) : (
                  <Link
                    {...props}
                    key={href}
                    to={href}
                  >
                    {content}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </section>
      <section className="lokama-tools-section">
        <div className="container lokama-section">
          <div className="lokama-section-heading landing-centered">
            <h2>Fitur untuk kemitraan dan operasional</h2>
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
              return href.startsWith('#') ? (
                <a
                  key={href}
                  href={href}
                >
                  {content}
                </a>
              ) : (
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
            <Link
              className="text-link"
              to="/cara-kerja"
            >
              Pelajari alur titip jual{' '}
              <ArrowRight
                size={17}
                aria-hidden="true"
              />
            </Link>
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
      <section className="container lokama-section lokama-opportunities">
        <div className="lokama-section-heading">
          <h2>Peluang kemitraan</h2>
          <p>Lihat produk dan toko yang sedang dicari pelaku usaha.</p>
        </div>
        <LandingOpportunities />
      </section>
      <section className="container section final-cta">
        <h2>Daftarkan usahamu di Lokama</h2>
        <Link
          className="button light"
          to="/daftar"
        >
          Mulai buat profil <ArrowRight size={17} />
        </Link>
      </section>
    </>
  );
}
