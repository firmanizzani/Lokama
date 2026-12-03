import { useRef, useState } from 'react';
import { ChevronDown, CircleHelp, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import './landing-guidance.css';

const reviews = [
  {
    name: 'Nabila',
    role: 'Dapur Nabila Tebet',
    quote:
      'Saya bisa mencari toko yang menerima titipan, lalu melihat status pengiriman dan setoran dari satu tempat.',
    href: '/umkm/demo-dapur-nabila-tebet',
    portrait: 'left',
  },
  {
    name: 'Raka Pratama',
    role: 'Investor simulasi',
    quote:
      'Saya bisa menyimpan peluang UMKM yang menarik dan meninjau rencana ekspansinya sebelum meminta diskusi.',
    href: '/ekspansi',
    portrait: 'center',
  },
  {
    name: 'Raihan',
    role: 'Kopi Sudut Tebet',
    quote:
      'Kopi kedai dan camilan titipan masuk ke satu struk. Saya bisa melihat stok dan bagian produsen dengan jelas.',
    href: '/umkm/demo-kopi-sudut-tebet',
    portrait: 'right',
  },
];

const questions = [
  {
    question: 'Apa itu Lokama?',
    answer: (
      <>
        Lokama membantu produsen dan toko menemukan mitra titip jual. Pelaku usaha juga bisa
        mencatat stok, penjualan, dan setoran dari satu tempat.
      </>
    ),
  },
  {
    question: 'Siapa saja yang bisa menggunakan Lokama?',
    answer: (
      <>
        Produsen lokal, toko, dan kedai bisa mendaftar sebagai UMKM. Calon mitra modal bisa
        menjajaki peluang ekspansi lewat akun Investor simulasi.
      </>
    ),
  },
  {
    question: 'Apakah Lokama hanya untuk pendanaan?',
    answer: (
      <>
        Lokama mendukung kegiatan harian seperti kasir, pengelolaan stok, dan pencatatan barang
        titipan. Fitur ekspansi dipakai untuk simulasi penjajakan dan diskusi.
      </>
    ),
  },
  {
    question: 'Bagaimana cara bergabung di Lokama?',
    answer: (
      <>
        Buka halaman <Link to="/daftar">Daftar</Link>, pilih UMKM atau Investor, lalu lengkapi
        formulir dan verifikasi email. Untuk daftar sebagai UMKM, lengkapi profil usaha sebelum
        menerbitkannya di direktori.
      </>
    ),
  },
  {
    question: 'Bagaimana Lokama menjaga data usaha dan transaksi saya?',
    answer: (
      <>
        Profil usaha disimpan secara privat sampai pemilik menerbitkannya. Data transaksi tersedia
        untuk akun usaha dan akses laporan dibagikan sesuai izin. Baca{' '}
        <Link to="/privasi">Privasi profil usaha</Link> untuk melihat informasi yang tampil di
        direktori.
      </>
    ),
  },
];

function LandingReviews() {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  function selectReview(index: number) {
    setActive(index);
    const list = track.current;
    const card = list?.children[index];
    if (!list || !card || list.scrollWidth <= list.clientWidth) return;
    list.scrollTo({
      left: list.scrollLeft + card.getBoundingClientRect().left - list.getBoundingClientRect().left,
      behavior: 'instant',
    });
  }

  function updateActive() {
    const list = track.current;
    if (!list || list.scrollWidth <= list.clientWidth) return;
    const left = list.getBoundingClientRect().left;
    const distances = Array.from(list.children, (card) =>
      Math.abs(card.getBoundingClientRect().left - left),
    );
    setActive(distances.indexOf(Math.min(...distances)));
  }

  return (
    <section
      className="landing-stories"
      aria-labelledby="landing-stories-title"
    >
      <div className="container">
        <header className="landing-stories-heading guidance-heading">
          <p className="landing-example-label">
            <Star
              size={16}
              fill="currentColor"
              aria-hidden="true"
            />{' '}
            Review Pengguna
          </p>
          <h2 id="landing-stories-title">
            Apa Kata Mereka tentang <span>Lokama?</span>
          </h2>
          <p>
            Contoh ulasan dan rating dari akun demo UMKM, toko mitra, dan investor simulasi Lokama.
          </p>
        </header>
        <div
          className="landing-stories-grid"
          ref={track}
          onScroll={updateActive}
        >
          {reviews.map(({ name, role, quote, href, portrait }, index) => (
            <figure
              key={name}
              id={'landing-review-' + index}
              className="landing-story"
              data-selected={index === active}
            >
              <span
                className="landing-review-quote"
                aria-hidden="true"
              >
                “
              </span>
              <blockquote>
                <p>“{quote}”</p>
              </blockquote>
              <figcaption className="landing-review-footer">
                <Link
                  className="landing-story-profile"
                  to={href}
                >
                  <span
                    className={'landing-story-avatar portrait-' + portrait}
                    aria-hidden="true"
                  />
                  <span>
                    <strong>{name}</strong>
                    <small>{role}</small>
                  </span>
                </Link>
                <span
                  className="landing-review-stars"
                  role="img"
                  aria-label="Contoh rating: 5 dari 5"
                >
                  {[0, 1, 2, 3, 4].map((star) => (
                    <Star
                      key={star}
                      size={14}
                      fill="currentColor"
                      aria-hidden="true"
                    />
                  ))}
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
        <div
          className="landing-review-pagination"
          role="group"
          aria-label="Pilih review"
        >
          {reviews.map(({ name }, index) => (
            <button
              key={name}
              type="button"
              aria-controls={'landing-review-' + index}
              aria-label={'Tampilkan review ' + name}
              aria-pressed={index === active}
              onClick={() => selectReview(index)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

export function LandingGuidance() {
  return (
    <div className="landing-guidance">
      <LandingReviews />
      <section
        className="landing-faq"
        aria-labelledby="landing-faq-title"
        id="faq"
      >
        <div className="container landing-faq-grid">
          <header className="landing-faq-heading guidance-heading">
            <span className="landing-faq-icon">
              <CircleHelp
                size={16}
                aria-hidden="true"
              />{' '}
              FAQ
            </span>
            <h2 id="landing-faq-title">
              Pertanyaan yang <span>Sering Diajukan</span>
            </h2>
            <p>Temukan jawaban tentang akun, kemitraan, dan privasi di Lokama.</p>
            <img
              className="landing-faq-art"
              src="/images/lokama-faq.webp"
              width={620}
              height={620}
              alt=""
              loading="lazy"
            />
          </header>
          <div className="landing-faq-list">
            {questions.map(({ question, answer }) => (
              <details
                key={question}
                name="landing-faq"
              >
                <summary>
                  {question}
                  <ChevronDown
                    size={19}
                    aria-hidden="true"
                  />
                </summary>
                <div className="landing-faq-answer">
                  <p>{answer}</p>
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
