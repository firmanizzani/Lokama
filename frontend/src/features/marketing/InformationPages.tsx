import { publicImages } from '../../shared/lib/public-visuals';
import {
  ArrowRight,
  ChartNoAxesColumnIncreasing,
  Check,
  CircleHelp,
  Handshake,
  Target,
} from 'lucide-react';
import { Link } from 'react-router-dom';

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

export function AboutLokama() {
  return (
    <section className="container section lokama-editorial">
      <div className="page-intro">
        <h1>Tentang Lokama</h1>
        <p>Lokama membantu UMKM memperluas jalur penjualan melalui kemitraan titip jual.</p>
      </div>
      <div className="lokama-editorial-feature">
        <img
          src={publicImages.producer}
          width={760}
          height={504}
          alt="Ilustrasi kegiatan pengemasan produk pada usaha kecil."
        />
        <div>
          <h2>Produsen dan toko bisa tumbuh lewat kemitraan</h2>
          <p>
            Produsen menemukan tempat baru untuk menjual produknya. Toko bisa memilih produk yang
            sesuai dengan pelanggannya dan mengelola stok, transaksi, serta setoran bersama mitra.
          </p>
          <Link
            className="button primary"
            to="/umkm"
          >
            Jelajahi UMKM{' '}
            <ArrowRight
              size={16}
              aria-hidden="true"
            />
          </Link>
        </div>
      </div>
      <div className="about-points">
        <article>
          <Target
            size={22}
            aria-hidden="true"
          />
          <h2>Visi</h2>
          <p>Memperluas akses UMKM ke mitra titip jual di berbagai wilayah.</p>
        </article>
        <article>
          <Handshake
            size={22}
            aria-hidden="true"
          />
          <h2>Misi</h2>
          <p>Memudahkan pencarian mitra dan pencatatan stok, penjualan, serta setoran bersama.</p>
        </article>
        <article>
          <ChartNoAxesColumnIncreasing
            size={22}
            aria-hidden="true"
          />
          <h2>Operasional terbuka</h2>
          <p>Membantu produsen dan toko menilai kerja sama melalui catatan yang dapat ditinjau.</p>
        </article>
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
