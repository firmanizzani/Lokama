import { type ReactNode } from 'react';
import { Store, UserRound } from 'lucide-react';
import './auth-reference.css';

const intro = {
  login: {
    title: 'Terhubung, Berkolaborasi, dan',
    accent: 'Bertumbuh Bersama.',
    description:
      'Bangun kemitraan, kelola operasional, dan kembangkan peluang usaha dalam satu ekosistem Lokama.',
    image: '/images/lokama-login-illustration.webp',
  },
  umkm: {
    title: 'Kembangkan Usaha Anda',
    accent: 'Bersama Lokama',
    description:
      'Buat akun, kelola profil usaha, dan mulai menjalin kemitraan dengan berbagai mitra strategis.',
    image: '/images/lokama-auth-umkm.png',
  },
  investor: {
    title: 'Temukan Potensi,',
    accent: 'Bangun Peluang.',
    description:
      'Kenali usaha lokal, pelajari performa bisnis, dan jajaki peluang pertumbuhan bersama UMKM.',
    image: '/images/lokama-auth-investor.png',
  },
};

export function AuthSplitSurface({
  title,
  subtitle,
  account = 'login',
  children,
}: {
  title: string;
  subtitle: string;
  account?: keyof typeof intro;
  children: ReactNode;
}) {
  const copy = intro[account];
  return (
    <section className={`login-surface auth-reference auth-reference-${account}`}>
      <div className="login-layout">
        <div className="login-hero">
          <div className="login-hero-copy">
            {account !== 'login' && (
              <span className="auth-intro-badge">
                {account === 'umkm' ? (
                  <Store
                    size={16}
                    aria-hidden="true"
                  />
                ) : (
                  <UserRound
                    size={16}
                    aria-hidden="true"
                  />
                )}
                Pendaftaran {account === 'umkm' ? 'UMKM' : 'Investor'}
              </span>
            )}
            <h2>
              {copy.title}
              <br />
              <span>{copy.accent}</span>
            </h2>
            <p>{copy.description}</p>
          </div>
          <div className="login-art">
            <img
              src={copy.image}
              width={1536}
              height={1024}
              alt=""
              fetchPriority="high"
            />
          </div>
        </div>
        <div className="login-panel auth-surface-content">
          <header className="auth-surface-title">
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </header>
          {children}
        </div>
      </div>
    </section>
  );
}
