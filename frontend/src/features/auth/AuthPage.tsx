import { publicImages } from '../../shared/lib/public-visuals';
import { type FormEvent, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff } from 'lucide-react';
import { BrandIcon } from '../../shared/components/BrandIcon';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase, useSession } from './session';
import { Notice } from '../../shared/components/Notice';

type Mode = 'login' | 'recovery' | 'password';
const authCopy = {
  login: ['Masuk ke Lokama', 'Akses profil usaha dan katalogmu.', 'Masuk'],
  recovery: [
    'Lupa kata sandi?',
    'Minta tautan pemulihan untuk alamat email akunmu.',
    'Kirim tautan',
  ],
  password: [
    'Atur kata sandi baru',
    'Gunakan kata sandi yang mudah kamu ingat dan sulit ditebak.',
    'Simpan kata sandi',
  ],
};
const errorText = (error: unknown) =>
  error instanceof Error ? error.message : 'Permintaan gagal. Coba lagi.';

function safeTarget(value: string | null) {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\'))
    return '/app';
  const parsed = new URL(value, window.location.origin);
  return parsed.origin === window.location.origin &&
    /^\/(?:app(?:\/|$)|onboarding$|umkm\/|ekspansi\/|diskusi\/|mitra-modal(?:\/|$)|admin$)/.test(
      parsed.pathname,
    )
    ? parsed.pathname + parsed.search
    : '/app';
}

export function AuthPage({ mode }: { mode: Mode }) {
  const { session, loading, recovery, finishRecovery } = useSession();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [title, subtitle, button] = authCopy[mode];
  const [showPassword, setShowPassword] = useState(false);
  const target = safeTarget(search.get('next'));

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase || (mode === 'password' && !recovery)) return;
    const form = new FormData(e.currentTarget);
    const email = String(form.get('email') || '').trim();
    const password = String(form.get('password') || '');
    setPending(true);
    setError('');
    setMessage('');
    try {
      if (mode === 'recovery') {
        await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin + '/atur-kata-sandi',
        });
        setMessage('Jika alamat email terdaftar, tautan pemulihan akan dikirim.');
      } else if (mode === 'password') {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw new Error('Kata sandi belum dapat diperbarui. Coba minta tautan baru.');
        finishRecovery();
        navigate('/app', { replace: true });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error)
          throw new Error('Gagal masuk. Periksa email, kata sandi, dan status verifikasi email.');
        navigate(target, { replace: true });
      }
    } catch (error) {
      setError(errorText(error));
    } finally {
      setPending(false);
    }
  }

  if (session && recovery && mode !== 'password')
    return (
      <Navigate
        to="/atur-kata-sandi"
        replace
      />
    );
  if (session && mode === 'login')
    return (
      <Navigate
        to={target}
        replace
      />
    );
  return (
    <section className="container section auth-page">
      <div className="auth-aside has-auth-art">
        <span className="auth-logo">
          <BrandIcon /> Lokama
        </span>
        <p>Kelola usaha dan kemitraan dalam satu akun</p>
        <ul className="auth-benefits">
          <li>
            <Check
              size={17}
              aria-hidden="true"
            />{' '}
            Temukan mitra titip jual
          </li>
          <li>
            <Check
              size={17}
              aria-hidden="true"
            />{' '}
            Kelola kasir, stok, dan setoran
          </li>
          <li>
            <Check
              size={17}
              aria-hidden="true"
            />{' '}
            Pantau kinerja usaha
          </li>
        </ul>
        <Link to="/umkm">
          Lihat direktori{' '}
          <ArrowRight
            size={17}
            aria-hidden="true"
          />
        </Link>
        <img
          src={publicImages.market}
          width={760}
          height={504}
          alt=""
        />
      </div>
      <div className="auth-form">
        <h1>{title}</h1>
        <p>{subtitle}</p>
        {!supabase && <Notice error>Konfigurasi layanan akun belum tersedia.</Notice>}
        {mode === 'password' && !loading && !recovery && (
          <Notice error>Tautan pemulihan tidak aktif. Minta tautan baru untuk melanjutkan.</Notice>
        )}
        {message && <Notice>{message}</Notice>}
        {error && <Notice error>{error}</Notice>}
        <form
          className="form-stack"
          onSubmit={submit}
        >
          {mode !== 'password' && (
            <label>
              Email
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
              />
            </label>
          )}
          {mode !== 'recovery' && (
            <div className="auth-password">
              <label htmlFor="lokama-password">Kata sandi</label>
              <div>
                <input
                  id="lokama-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  minLength={mode === 'login' ? 1 : 8}
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? (
                    <EyeOff
                      size={18}
                      aria-hidden="true"
                    />
                  ) : (
                    <Eye
                      size={18}
                      aria-hidden="true"
                    />
                  )}
                </button>
              </div>
            </div>
          )}
          {mode === 'login' && (
            <Link
              className="text-link"
              to="/lupa-kata-sandi"
            >
              Lupa kata sandi?
            </Link>
          )}
          <button
            className="button primary"
            type="submit"
            disabled={!supabase || loading || pending || (mode === 'password' && !recovery)}
          >
            {pending ? 'Memproses…' : button}
            <ArrowRight size={17} />
          </button>
        </form>
        {mode === 'login' ? (
          <p>
            Baru di Lokama? <Link to="/daftar">Daftar UMKM</Link> ·{' '}
            <Link to="/mitra-modal">Akun simulasi</Link>
          </p>
        ) : (
          <Link
            className="text-link"
            to="/masuk"
          >
            <ArrowLeft size={16} /> Kembali ke masuk
          </Link>
        )}
      </div>
    </section>
  );
}
