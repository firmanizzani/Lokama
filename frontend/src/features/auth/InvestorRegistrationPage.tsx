import { type FormEvent, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Info,
  LockKeyhole,
  Mail,
  MailCheck,
  UserRound,
} from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { Notice } from '../../shared/components/Notice';
import { api } from '../../shared/lib/api';
import { AuthSplitSurface } from './AuthSplitSurface';
import { signupErrorMessage } from './auth-errors';
import { supabase, useSession } from './session';

export function InvestorRegistrationPage() {
  const { session, loading, recovery } = useSession();
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [emailToVerify, setEmailToVerify] = useState('');
  const status = useQuery({
    queryKey: ['investor-registration'],
    queryFn: ({ signal }) =>
      api<{ enabled: boolean }>('/registration/investor', { signal }).then((result) => result.data),
    enabled: !session,
    retry: false,
  });

  if (session)
    return (
      <Navigate
        to={recovery ? '/atur-kata-sandi' : '/app'}
        replace
      />
    );

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || pending || !status.data?.enabled) return;
    const data = new FormData(event.currentTarget);
    const name = String(data.get('name') || '').trim();
    const email = String(data.get('email') || '').trim();
    const password = String(data.get('password') || '');
    if (name.length < 2) {
      setError('Isi nama lengkap dengan minimal dua karakter.');
      return;
    }
    setError('');
    setPending(true);
    try {
      const { error: signupError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: window.location.origin + '/app',
          data: { display_name: name, lokama_investor_signup: true },
        },
      });
      if (signupError) {
        setError(signupErrorMessage(signupError));
      } else {
        setEmailToVerify(email);
      }
    } catch {
      setError('Pendaftaran belum dapat diproses. Periksa koneksi lalu coba lagi.');
    } finally {
      setPending(false);
    }
  }

  if (emailToVerify) {
    return (
      <AuthSplitSurface
        account="investor"
        title="Verifikasi email"
        subtitle="Verifikasi alamat email untuk mengaktifkan akun Investor."
      >
        <div className="auth-verification">
          <MailCheck
            size={38}
            aria-hidden="true"
          />
          <p>
            Jika pendaftaran dapat diproses, tautan verifikasi dikirim ke{' '}
            <strong>{emailToVerify}</strong>. Periksa juga folder spam.
          </p>
          <Link
            className="button primary auth-surface-button"
            to="/masuk"
          >
            Buka halaman masuk
          </Link>
        </div>
      </AuthSplitSurface>
    );
  }

  return (
    <AuthSplitSurface
      account="investor"
      title="Daftar Investor"
      subtitle="Buat akun untuk menjajaki peluang ekspansi UMKM dalam simulasi Lokama."
    >
      {!supabase && !loading && <Notice error>Layanan akun belum tersedia.</Notice>}
      {status.isError && (
        <Notice error>
          Status pendaftaran belum dapat dimuat.{' '}
          <button
            type="button"
            className="text-link"
            onClick={() => void status.refetch()}
          >
            Coba lagi
          </button>
        </Notice>
      )}
      {status.data?.enabled === false && (
        <Notice error>Pendaftaran Investor simulasi belum tersedia saat ini.</Notice>
      )}
      {error && <Notice error>{error}</Notice>}
      <form
        className="form-stack auth-centered-form"
        onSubmit={register}
      >
        <div className="auth-icon-field">
          <label
            className="auth-field-label"
            htmlFor="investor-name"
          >
            Nama lengkap{' '}
            <span
              className="registration-required"
              aria-hidden="true"
            >
              *
            </span>
          </label>
          <UserRound
            size={19}
            aria-hidden="true"
          />
          <input
            id="investor-name"
            name="name"
            autoComplete="name"
            placeholder="Masukkan nama lengkap"
            required
            minLength={2}
            maxLength={90}
          />
        </div>
        <div className="auth-icon-field">
          <label
            className="auth-field-label"
            htmlFor="investor-email"
          >
            Email{' '}
            <span
              className="registration-required"
              aria-hidden="true"
            >
              *
            </span>
          </label>
          <Mail
            size={19}
            aria-hidden="true"
          />
          <input
            id="investor-email"
            name="email"
            autoComplete="email"
            placeholder="Masukkan email Anda"
            type="email"
            required
            maxLength={254}
          />
        </div>
        <div className="auth-icon-field">
          <label
            className="auth-field-label"
            htmlFor="investor-password"
          >
            Kata sandi{' '}
            <span
              className="registration-required"
              aria-hidden="true"
            >
              *
            </span>
          </label>
          <LockKeyhole
            size={19}
            aria-hidden="true"
          />
          <input
            id="investor-password"
            name="password"
            autoComplete="new-password"
            placeholder="Masukkan kata sandi"
            type={showPassword ? 'text' : 'password'}
            required
            minLength={8}
            aria-describedby="investor-password-hint"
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
        <p
          className="sr-only"
          id="investor-password-hint"
        >
          Gunakan minimal 8 karakter.
        </p>
        <div className="auth-investor-notice">
          <Info
            size={23}
            aria-hidden="true"
          />
          <p>
            Penjajakan modal pada platform ini merupakan <strong>simulasi</strong> pengembangan
            usaha untuk keperluan kompetisi.
          </p>
        </div>
        <label className="auth-consent">
          <input
            type="checkbox"
            name="consent"
            required
          />
          <span>
            Saya menyetujui <Link to="/ketentuan">Syarat dan Ketentuan</Link> serta{' '}
            <Link to="/privasi">Kebijakan Privasi</Link> Lokama.{' '}
            <span
              className="registration-required"
              aria-hidden="true"
            >
              *
            </span>
          </span>
        </label>
        <button
          className="button primary auth-surface-button"
          type="submit"
          disabled={loading || !supabase || pending || !status.data?.enabled}
        >
          {pending
            ? 'Membuat akun…'
            : status.isPending
              ? 'Memeriksa ketersediaan…'
              : 'Buat akun Investor'}
          {!pending && !status.isPending && (
            <ArrowRight
              size={18}
              aria-hidden="true"
            />
          )}
        </button>
      </form>
      <p className="auth-surface-footer">
        Sudah punya akun? <Link to="/masuk">Masuk</Link>
      </p>
    </AuthSplitSurface>
  );
}
