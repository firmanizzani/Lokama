import { type FormEvent, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react';
import { AuthSurface } from './AuthSurface';
import { GoogleLogin } from './GoogleLogin';
import { AuthSplitSurface } from './AuthSplitSurface';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase, useSession } from './session';
import { Notice } from '../../shared/components/Notice';

type Mode = 'login' | 'recovery' | 'password';
const authCopy = {
  login: ['Masuk ke Lokama', 'Lanjutkan dan kelola aktivitas Anda.', 'Masuk'],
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

const savedEmailKey = 'lokama.remembered-email';

function readSavedEmail() {
  try {
    return localStorage.getItem(savedEmailKey) ?? '';
  } catch {
    return '';
  }
}

function rememberEmail(email: string, remember: boolean) {
  try {
    if (remember) localStorage.setItem(savedEmailKey, email);
    else localStorage.removeItem(savedEmailKey);
  } catch {
    // The sign-in succeeds even if local storage is unavailable.
  }
}

function safeTarget(value: string | null) {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\'))
    return '/app';
  const parsed = new URL(value, window.location.origin);
  return parsed.origin === window.location.origin &&
    /^\/(?:app(?:\/|$)|onboarding$|umkm\/|ekspansi\/|diskusi\/|mitra-modal(?:\/|$)|admin(?:\/|$))/.test(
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
  const [savedEmail] = useState(readSavedEmail);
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
        rememberEmail(email, form.has('remember_email'));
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
  const Surface = mode === 'login' ? AuthSplitSurface : AuthSurface;
  return (
    <Surface
      title={title}
      subtitle={subtitle}
    >
      {!supabase && !loading && <Notice error>Konfigurasi layanan akun belum tersedia.</Notice>}
      {mode === 'password' && !loading && !recovery && (
        <Notice error>Tautan pemulihan tidak aktif. Minta tautan baru untuk melanjutkan.</Notice>
      )}
      {message && <Notice>{message}</Notice>}
      {error && <Notice error>{error}</Notice>}
      <form
        className="form-stack auth-centered-form"
        onSubmit={submit}
      >
        {mode !== 'password' && (
          <div className="auth-icon-field">
            <label
              className={mode === 'login' ? 'auth-field-label' : 'sr-only'}
              htmlFor="lokama-email"
            >
              Email
            </label>
            <Mail
              size={19}
              aria-hidden="true"
            />
            <input
              id="lokama-email"
              name="email"
              type="email"
              placeholder={mode === 'login' ? 'Masukkan email Anda' : 'Email'}
              autoComplete={mode === 'login' ? 'username' : 'email'}
              defaultValue={mode === 'login' ? savedEmail : ''}
              required
              maxLength={254}
            />
          </div>
        )}
        {mode !== 'recovery' && (
          <div className="auth-icon-field">
            <label
              className={mode === 'login' ? 'auth-field-label' : 'sr-only'}
              htmlFor="lokama-password"
            >
              Kata sandi
            </label>
            <LockKeyhole
              size={19}
              aria-hidden="true"
            />
            <input
              id="lokama-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Masukkan kata sandi"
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
        )}
        {mode === 'login' && (
          <div className="auth-login-options">
            <label>
              <input
                name="remember_email"
                type="checkbox"
                defaultChecked={Boolean(savedEmail)}
              />
              Ingat email saya
            </label>
            <Link to="/lupa-kata-sandi">Lupa kata sandi?</Link>
          </div>
        )}
        <button
          className="button primary auth-surface-button"
          type="submit"
          disabled={!supabase || loading || pending || (mode === 'password' && !recovery)}
        >
          {pending ? 'Memproses…' : button}
        </button>
      </form>
      {mode === 'login' && <GoogleLogin disabled={loading || pending || !supabase} />}
      <p className="auth-surface-footer">
        {mode === 'login' ? (
          <>
            Belum punya akun? <Link to="/daftar">Daftar sekarang</Link>
          </>
        ) : (
          <Link
            className="text-link"
            to="/masuk"
          >
            <ArrowLeft
              size={16}
              aria-hidden="true"
            />{' '}
            Kembali ke masuk
          </Link>
        )}
      </p>
    </Surface>
  );
}
