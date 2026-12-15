import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion, MotionConfig, type Variants } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  Boxes,
  Handshake,
  MapPin,
  PackageOpen,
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

const MotionLink = motion.create(Link);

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
          <motion.strong
            key={`consignment-${quantity}`}
            initial={{ scale: 0.92, opacity: 0.6 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 420, damping: 24 }}
          >
            {money.format(consignment)}
          </motion.strong>
        </div>
        <div className="receipt-total">
          <b>Total penjualan</b>
          <motion.b
            key={`total-${quantity}`}
            initial={{ scale: 0.94, opacity: 0.65 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 420, damping: 24 }}
          >
            {money.format(total)}
          </motion.b>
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
            <motion.button
              type="button"
              aria-label="Kurangi jumlah brownies"
              disabled={quantity === 1}
              whileTap={quantity === 1 ? undefined : { scale: 0.88 }}
              onClick={() => setQuantity(quantity - 1)}
            >
              −
            </motion.button>
            <motion.output
              key={quantity}
              aria-live="polite"
              initial={{ scale: 0.78, opacity: 0.45 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 460, damping: 22 }}
            >
              {quantity}
            </motion.output>
            <motion.button
              type="button"
              aria-label="Tambah jumlah brownies"
              disabled={quantity === 9}
              whileTap={quantity === 9 ? undefined : { scale: 0.88 }}
              onClick={() => setQuantity(quantity + 1)}
            >
              +
            </motion.button>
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
const easeOutSoft = [0.22, 1, 0.36, 1] as const;

const fadeUp = {
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.22, margin: '0px 0px -60px 0px' },
  transition: { duration: 0.6, ease: easeOutSoft },
} as const;

const staggerContainer: Variants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.11,
      delayChildren: 0.06,
    },
  },
};

const staggerItem: Variants = {
  hidden: { opacity: 0, y: 26 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease: easeOutSoft },
  },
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
    <motion.div
      className="front-opportunities"
      variants={staggerContainer}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.22, margin: '0px 0px -60px 0px' }}
    >
      {list.data.map((item) => (
        <MotionLink
          key={item.id}
          variants={staggerItem}
          whileHover={{ y: -3 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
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
        </MotionLink>
      ))}
    </motion.div>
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
    'Loka AI',
    'Tanya Loka AI untuk buat draf pencatatan stok atau cek hasil penjualan minggu ini.',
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
            <motion.dd
              key={`${label}-${quantity}`}
              initial={{ y: 4, opacity: 0.6 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
            >
              {money.format(Number(value))}
            </motion.dd>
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
    <MotionConfig reducedMotion="user">
      <div className="front">
        <div className="front-intro">
          <section className="container front-hero">
            <motion.div
              variants={staggerContainer}
              initial="hidden"
              animate="show"
            >
              <motion.h1 variants={staggerItem}>
                Temukan mitra, <span>kembangkan usaha</span> bersama.
              </motion.h1>
              <motion.p variants={staggerItem}>
                Lokama mempertemukan produsen lokal dan toko penerima titipan. Kelola stok,
                penjualan, dan setoran bersama mitra di satu tempat.
              </motion.p>
              <motion.div
                className="front-actions"
                variants={staggerItem}
              >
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
              </motion.div>
            </motion.div>
            <motion.img
              src="/images/umkm-partnership-illustration-perspective.webp"
              width={1536}
              height={1024}
              fetchPriority="high"
              alt="Produsen menyerahkan produk titipan kepada pemilik toko mitra."
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.65, delay: 0.18, ease: easeOutSoft }}
            />
          </section>
          <motion.nav
            className="container front-stats"
            aria-label="Statistik dan direktori Lokama"
            variants={staggerContainer}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, amount: 0.25 }}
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
              <MotionLink
                key={key}
                to={path}
                variants={staggerItem}
              >
                <Icon aria-hidden="true" />
                <span>
                  <strong>
                    {typeof stats.data?.[key] === 'number'
                      ? stats.data[key].toLocaleString('id-ID')
                      : stats.isPending
                        ? '…'
                        : navigationLabel}
                  </strong>
                  {(typeof stats.data?.[key] === 'number' || stats.isPending) && (
                    <small>{caption}</small>
                  )}
                </span>
                <ArrowUpRight
                  size={16}
                  aria-hidden="true"
                />
              </MotionLink>
            ))}
          </motion.nav>
        </div>
        <section className="front-band">
          <div className="container front-section">
            <motion.div
              className="front-heading"
              {...fadeUp}
            >
              <h2>Cara kerja titip jual</h2>
              <Link
                className="front-link"
                to="/cara-kerja"
              >
                Pelajari alurnya <ArrowRight size={16} />
              </Link>
            </motion.div>
            <motion.ol
              className="front-steps"
              variants={staggerContainer}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, amount: 0.22, margin: '0px 0px -60px 0px' }}
            >
              {steps.map(([title, text, image], i) => (
                <motion.li
                  key={title}
                  variants={staggerItem}
                >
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
                </motion.li>
              ))}
            </motion.ol>
          </div>
        </section>
        <section className="container front-section">
          <motion.div
            className="front-heading"
            {...fadeUp}
          >
            <h2>Fitur Lengkap Lokama</h2>
          </motion.div>
          <motion.div
            className="front-tools"
            variants={staggerContainer}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, amount: 0.18, margin: '0px 0px -60px 0px' }}
          >
            {features.map(([Icon, title, text, to]) => (
              <MotionLink
                key={title}
                variants={staggerItem}
                whileHover={{ y: -3 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                to={to}
              >
                <Icon size={24} />
                <div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
                <ArrowUpRight size={18} />
              </MotionLink>
            ))}
          </motion.div>
        </section>
        <section
          id="demo-kasir"
          className="front-demo"
          tabIndex={-1}
        >
          <div className="container front-section">
            <motion.div
              className="front-demo-heading"
              {...fadeUp}
            >
              <h2>Coba kasir dan dashboard Lokama</h2>
              <p>
                Ubah jumlah brownies di struk Kedai Sore dan lihat pembagian hasilnya di dashboard.
                Dari setiap kotak seharga Rp12.000, Bu Rina mendapat Rp9.000 dan kedai mendapat
                Rp3.000.
              </p>
            </motion.div>
            <motion.div
              className="front-split"
              variants={staggerContainer}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, amount: 0.22, margin: '0px 0px -60px 0px' }}
            >
              <motion.div variants={staggerItem}>
                <DashboardSample quantity={quantity} />
              </motion.div>
              <motion.div variants={staggerItem}>
                <ReceiptDemo
                  quantity={quantity}
                  setQuantity={setQuantity}
                />
              </motion.div>
            </motion.div>
          </div>
        </section>
        <LandingDirectory />
        <section className="container front-section front-opportunities-section">
          <motion.div
            className="front-heading"
            {...fadeUp}
          >
            <h2>Peluang titip jual</h2>
            <Link
              className="front-link"
              to="/kemitraan/peluang"
            >
              Semua peluang <ArrowRight size={16} />
            </Link>
          </motion.div>
          <LandingOpportunities />
        </section>
        <motion.section
          className="container front-split front-expansion"
          {...fadeUp}
        >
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
        </motion.section>
        <LandingGuidance />
        <section className="front-end">
          <motion.div
            className="container"
            {...fadeUp}
          >
            <h2>Siap menemukan mitra usaha?</h2>
            <Link
              className="button light"
              to="/daftar/umkm"
            >
              Daftarkan UMKM Anda <ArrowRight size={17} />
            </Link>
          </motion.div>
        </section>
      </div>
    </MotionConfig>
  );
}
