import { type ReactNode } from 'react';
import { ArrowRight, Check, Store } from 'lucide-react';
import { Link } from 'react-router-dom';
import './auth-surface.css';
import './auth-reference.css';

export function AuthSurface({
  title,
  subtitle,
  children,
  wide = false,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <section
      className={
        wide ? 'auth-surface auth-surface-wide auth-reference auth-choice' : 'auth-surface'
      }
    >
      {!wide && (
        <svg
          className="auth-surface-waves"
          viewBox="0 0 1440 300"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            className="auth-wave-back"
            d="M0 15C205 35 174 142 344 207C519 274 813 288 1018 246C1227 203 1276 85 1440 52V300H0Z"
          />
          <path
            className="auth-wave-front"
            d="M0 101C185 100 218 218 468 262C732 309 1028 297 1198 225C1315 175 1352 128 1440 121V300H0Z"
          />
        </svg>
      )}
      <div className="auth-surface-content">
        <header className="auth-surface-title">
          {wide && (
            <span className="auth-intro-badge">
              <Store
                size={16}
                aria-hidden="true"
              />{' '}
              Bergabung dengan Lokama
            </span>
          )}
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </header>
        {children}
      </div>
    </section>
  );
}

export function RegistrationChoice() {
  return (
    <AuthSurface
      title="Pilih Jenis Akun Anda"
      subtitle="Sesuaikan dengan kebutuhan dan peran Anda di ekosistem Lokama."
      wide
    >
      <div className="auth-role-grid">
        <article className="auth-role-card">
          <div className="auth-role-intro">
            <img
              src="/images/lokama-auth-umkm.png"
              width={1536}
              height={1024}
              alt=""
            />
            <div>
              <h2>
                <span>Daftar sebagai</span> UMKM
              </h2>
              <p>Kelola dan kembangkan usaha Anda bersama Lokama.</p>
            </div>
          </div>
          <ul className="auth-role-benefits">
            {[
              'Kelola operasional usaha',
              'Jalin kemitraan bisnis',
              'Pantau performa usaha',
              'Akses peluang ekspansi',
            ].map((text) => (
              <li key={text}>
                <Check
                  size={15}
                  aria-hidden="true"
                />
                {text}
              </li>
            ))}
          </ul>
          <Link
            className="button primary auth-surface-button"
            to="/daftar/umkm"
          >
            Pilih UMKM{' '}
            <ArrowRight
              size={16}
              aria-hidden="true"
            />
          </Link>
        </article>
        <article className="auth-role-card">
          <div className="auth-role-intro">
            <img
              src="/images/lokama-auth-capital.png"
              width={1536}
              height={1024}
              alt=""
            />
            <div>
              <h2>
                <span>Daftar sebagai</span> Investor
              </h2>
              <p>Jajaki peluang pertumbuhan dan ekspansi bersama UMKM.</p>
            </div>
          </div>
          <ul className="auth-role-benefits">
            {[
              'Temukan UMKM potensial',
              'Pelajari performa usaha',
              'Jalin diskusi kemitraan',
              'Dukung pengembangan usaha',
            ].map((text) => (
              <li key={text}>
                <Check
                  size={15}
                  aria-hidden="true"
                />
                {text}
              </li>
            ))}
          </ul>
          <Link
            className="button primary auth-surface-button"
            to="/daftar/investor"
          >
            Pilih Investor{' '}
            <ArrowRight
              size={16}
              aria-hidden="true"
            />
          </Link>
        </article>
      </div>
      <p className="auth-surface-footer">
        Sudah punya akun? <Link to="/masuk">Masuk</Link>
      </p>
    </AuthSurface>
  );
}
