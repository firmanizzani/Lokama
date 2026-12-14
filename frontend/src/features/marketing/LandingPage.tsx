import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowUpRight,
  Boxes,
  Handshake,
  MapPin,
  PackageOpen,
  Play,
  ShoppingBag,
  Sparkles,
  Store,
  Warehouse,
  ChartPie,
  ReceiptText,
  Rocket,
  Wallet,
  ChartColumn,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, money } from '../../shared/lib/api';
import { publicImages } from '../../shared/lib/public-visuals';
import { useDiscoveryStats } from './useDiscoveryStats';
import { LandingGuidance } from './LandingGuidance';
import { LandingDirectory } from './LandingDirectory';
import './landing-page.css';

function saleExample(quantity: number) {
  const own = 10000,
    consignment = 12000 * quantity,
    producer = 9000 * quantity;
  return { own, consignment, producer, total: own + consignment };
}
function ReceiptDemo({
  quantity,
  setQuantity,
}: {
  quantity: number;
  setQuantity: (value: number) => void;
}) {
  const { own, consignment, producer, total } = saleExample(quantity);
  return (
    <div
      className="receipt-shell"
      id="struk-kasir"
      tabIndex={-1}
    >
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
    <div className="front-opportunities">
      {list.data.map((item) => (
        <Link
          key={item.id}
          to={'/kemitraan/peluang?' + new URLSearchParams({ q: item.title })}
        >
          <span>{item.seeking === 'producer' ? 'Mencari produk' : 'Mencari toko'}</span>
          <h3>{item.title}</h3>
          <ArrowUpRight
            size={19}
            aria-hidden="true"
          />
          <p>
            {item.region} · {item.quantity} {item.unit}
          </p>
        </Link>
      ))}
    </div>
  );
}

const steps = [
  [
    'Temukan mitra',
    'Cari toko yang menerima titipan atau temukan produk lokal untuk dijual di toko Anda.',
    publicImages.market,
  ],
  [
    'Sepakati titipan',
    'Tentukan harga jual, bagian toko, jadwal setoran, dan aturan retur bersama mitra.',
    publicImages.consignment,
  ],
  [
    'Catat penjualan',
    'Jual produk lewat kasir. Stok berkurang dan bagian produsen tercatat untuk disetorkan.',
    '/images/lokama-product-brownies.webp',
  ],
] as const;
const features = [
  [
    ReceiptText,
    'Kasir Digital',
    'Catat penjualan produk sendiri dan titipan dalam satu transaksi.',
    '/app/kasir',
  ],
  [
    Warehouse,
    'Manajemen Persediaan',
    'Cek stok tiap batch dan pantau tanggal kedaluwarsa produk.',
    '/app/stok',
  ],
  [
    Handshake,
    'Kemitraan',
    'Cari toko atau produsen dan lihat rekomendasi mitra untuk usaha Anda.',
    '/app/kemitraan',
  ],
  [
    Boxes,
    'Konsinyasi',
    'Pantau pengiriman barang titipan, ajukan retur, dan minta tambahan stok.',
    '/app/konsinyasi/pengiriman',
  ],
  [
    Wallet,
    'Setoran',
    'Periksa pembagian hasil penjualan, terbitkan tagihan, dan konfirmasi setoran.',
    '/app/setoran',
  ],
  [
    ChartColumn,
    'Laporan & Analisis',
    'Bandingkan tren penjualan dan lihat produk yang paling laris.',
    '/app/laporan',
  ],
  [
    Sparkles,
    'Asisten AI',
    'Buat draf pencatatan stok atau tanyakan hasil penjualan minggu ini.',
    '/app/ai',
  ],
  [
    Rocket,
    'Ekspansi Usaha',
    'Bagikan rencana pengembangan usaha dan berdiskusi dengan calon investor dalam simulasi.',
    '/ekspansi',
  ],
] as const;
function DashboardSample({ quantity }: { quantity: number }) {
  const { own, consignment, producer, total } = saleExample(quantity);
  return (
    <article className="front-sample">
      <header>
        <strong>
          <ChartPie size={20} /> Dashboard
        </strong>
        <span>Data contoh · Kedai Sore</span>
      </header>
      <dl>
        {[
          ['Penjualan toko', total],
          ['Hak produsen', producer],
          ['Bagian toko dari titipan', consignment - producer],
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{money.format(Number(value))}</dd>
          </div>
        ))}
      </dl>
      <div className="front-composition">
        <div
          className="front-ring"
          style={{ background: 'conic-gradient(#5436ce ' + (own / total) * 100 + '%, #c6b6ff 0)' }}
          aria-hidden="true"
        >
          <span>
            <ShoppingBag size={24} />
          </span>
        </div>
        <div>
          <b>Komposisi penjualan</b>
          <p>
            Produk sendiri <strong>{money.format(own)}</strong>
          </p>
          <p>
            Produk titipan <strong>{money.format(consignment)}</strong>
          </p>
        </div>
      </div>
      <a
        className="front-link"
        href="#struk-kasir"
      >
        Ubah jumlah di demo kasir <ArrowRight size={16} />
      </a>
    </article>
  );
}
export function Landing() {
  const stats = useDiscoveryStats();
  const [quantity, setQuantity] = useState(1);
  return (
    <div className="front">
      <div className="front-intro">
        <section className="container front-hero">
          <div>
            <h1>
              Temukan mitra, <span>kembangkan usaha</span> bersama.
            </h1>
            <p>
              Lokama mempertemukan produsen lokal dan toko penerima titipan. Kelola stok, penjualan,
              dan setoran bersama mitra di satu tempat.
            </p>
            <div className="front-actions">
              <Link
                className="button primary"
                to="/daftar/umkm"
              >
                Mulai Sekarang <ArrowRight size={17} />
              </Link>
              <a
                className="button outline"
                href="#jelajahi"
              >
                Jelajahi UMKM
              </a>
            </div>
          </div>
          <img
            src="/images/umkm-partnership-illustration-perspective.webp"
            width={1536}
            height={1024}
            fetchPriority="high"
            alt="Produsen menyerahkan produk titipan kepada pemilik toko mitra."
          />
        </section>
        <nav
          className="container front-stats"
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
        </nav>
      </div>
      <section className="front-band">
        <div className="container front-section">
          <div className="front-heading">
            <h2>Cara kerja titip jual</h2>
            <Link
              className="front-link"
              to="/cara-kerja"
            >
              Pelajari alurnya <ArrowRight size={16} />
            </Link>
          </div>
          <ol className="front-steps">
            {steps.map(([title, text, image], i) => (
              <li key={title}>
                <img
                  src={image}
                  alt=""
                  loading="lazy"
                />
                <div>
                  <h3>
                    <span>0{i + 1}</span>
                    {title}
                  </h3>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section className="container front-section">
        <div className="front-heading">
          <h2>Fitur Lengkap Lokama</h2>
          <a
            className="front-link"
            href="#demo-kasir"
          >
            <Play size={16} /> Coba demo kasir
          </a>
        </div>
        <div className="front-tools">
          {features.map(([Icon, title, text, to]) => (
            <Link
              key={title}
              to={to}
            >
              <Icon size={24} />
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
              <ArrowUpRight size={18} />
            </Link>
          ))}
        </div>
      </section>
      <section
        id="demo-kasir"
        className="front-demo"
        tabIndex={-1}
      >
        <div className="container front-section">
          <div className="front-demo-heading">
            <h2>Coba kasir dan dashboard Lokama</h2>
            <p>
              Ubah jumlah brownies di struk Kedai Sore dan lihat pembagian hasilnya di dashboard.
              Dari setiap kotak seharga Rp12.000, Bu Rina mendapat Rp9.000 dan kedai mendapat
              Rp3.000.
            </p>
          </div>
          <div className="front-split">
            <DashboardSample quantity={quantity} />
            <ReceiptDemo
              quantity={quantity}
              setQuantity={setQuantity}
            />
          </div>
        </div>
      </section>
      <LandingDirectory />
      <section className="container front-section">
        <div className="front-heading">
          <h2>Peluang titip jual</h2>
          <Link
            className="front-link"
            to="/kemitraan/peluang"
          >
            Semua peluang <ArrowRight size={16} />
          </Link>
        </div>
        <LandingOpportunities />
      </section>
      <section className="container front-split front-expansion">
        <img
          src="/images/lokama-investor-discussion.png"
          loading="lazy"
          alt="Pemilik usaha dan calon investor meninjau rencana pengembangan usaha."
          width={1536}
          height={1024}
        />
        <div>
          <h2>Jajaki rencana ekspansi usaha</h2>
          <p>
            UMKM dapat menerbitkan rencana pengembangan usaha. Calon investor bisa menyimpan
            rencana, berdiskusi, dan meminta akses laporan.
          </p>
          <p>Penjajakan berlangsung dalam simulasi tanpa transaksi investasi nyata.</p>
          <div className="front-actions">
            <Link
              className="button primary"
              to="/ekspansi"
            >
              Lihat peluang ekspansi
            </Link>
            <Link
              className="front-link"
              to="/daftar/investor"
            >
              Daftar investor <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>
      <LandingGuidance />
      <section className="front-end">
        <div className="container">
          <h2>Siap menemukan mitra usaha?</h2>
          <Link
            className="button light"
            to="/daftar/umkm"
          >
            Daftarkan UMKM Anda <ArrowRight size={17} />
          </Link>
        </div>
      </section>
    </div>
  );
}
