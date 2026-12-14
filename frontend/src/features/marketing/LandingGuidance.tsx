import { CircleHelp } from 'lucide-react';
import { motion, type Variants } from 'motion/react';
import { Link } from 'react-router-dom';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '../../shared/components/Accordion';
import './landing-guidance.css';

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
    question: 'Apakah penjajakan investor melibatkan uang sungguhan?',
    answer: (
      <>
        Penjajakan investor di Lokama berjalan dalam mode simulasi. Investor dapat berdiskusi dan
        meminta akses ringkasan laporan, tetapi tidak melakukan transfer dana atau transaksi
        investasi di Lokama.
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

const easeOutSoft = [0.22, 1, 0.36, 1] as const;

const faqListVariants: Variants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.05,
    },
  },
};

const faqItemVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: easeOutSoft },
  },
};

export function LandingGuidance() {
  return (
    <div className="landing-guidance">
      <section
        className="landing-faq"
        aria-labelledby="landing-faq-title"
        id="faq"
      >
        <div className="container landing-faq-grid">
          <motion.header
            className="landing-faq-heading guidance-heading"
            initial={{ opacity: 0, y: 26 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.22, margin: '0px 0px -60px 0px' }}
            transition={{ duration: 0.6, ease: easeOutSoft }}
          >
            <span className="landing-faq-icon">
              <CircleHelp
                size={15}
                aria-hidden="true"
              />
              FAQ
            </span>
            <h2 id="landing-faq-title">Pertanyaan yang Sering Diajukan</h2>
            <p>Temukan jawaban tentang akun, kemitraan, dan privasi di Lokama.</p>
          </motion.header>
          <motion.div
            variants={faqListVariants}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, amount: 0.2, margin: '0px 0px -60px 0px' }}
          >
            <Accordion
              className="landing-faq-list"
              type="single"
              collapsible
            >
              {questions.map(({ question, answer }) => (
                <motion.div
                  key={question}
                  variants={faqItemVariants}
                >
                  <AccordionItem
                    className="landing-faq-item"
                    value={question}
                  >
                    <AccordionTrigger className="landing-faq-trigger">{question}</AccordionTrigger>
                    <AccordionContent>
                      <div className="landing-faq-answer">
                        <p>{answer}</p>
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                </motion.div>
              ))}
            </Accordion>
          </motion.div>
        </div>
      </section>
    </div>
  );
}
