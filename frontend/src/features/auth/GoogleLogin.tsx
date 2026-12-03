import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Notice } from '../../shared/components/Notice';
import { supabase } from './session';

const { VITE_SUPABASE_URL: authURL, VITE_SUPABASE_ANON_KEY: authKey } = import.meta.env;

export function GoogleLogin({ disabled }: { disabled: boolean }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const provider = useQuery({
    queryKey: ['auth-provider', 'google'],
    enabled: Boolean(authURL && authKey),
    retry: false,
    staleTime: 5 * 60 * 1000,
    queryFn: async ({ signal }) => {
      const response = await fetch(new URL('/auth/v1/settings', authURL), {
        signal,
        headers: { apikey: authKey },
      });
      if (!response.ok) throw new Error('Pengaturan login belum tersedia.');
      const settings: { external?: { google?: boolean } } = await response.json();
      return settings.external?.google === true;
    },
  });
  const available = Boolean(provider.data);

  async function signIn() {
    if (!supabase || !available || disabled || pending) return;
    setPending(true);
    setError('');
    try {
      const { error: signInError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin + '/app' },
      });
      if (signInError) throw signInError;
    } catch {
      setError('Masuk dengan Google belum berhasil. Coba lagi atau masuk dengan email.');
      setPending(false);
    }
  }

  return (
    <>
      <div className="login-divider">atau</div>
      <button
        type="button"
        className="button login-google"
        disabled={disabled || !available || pending}
        aria-describedby={!provider.isPending && !available ? 'google-login-status' : undefined}
        title={!provider.isPending && !available ? 'Login Google belum aktif' : undefined}
        onClick={() => void signIn()}
      >
        <svg
          viewBox="0 0 48 48"
          width={25}
          height={25}
          aria-hidden="true"
        >
          <path
            fill="#4285f4"
            d="M43.6 24.5c0-1.4-.1-2.7-.4-4H24v7.6h11a9.5 9.5 0 0 1-4.1 6.1v5h6.6c3.8-3.5 6.1-8.6 6.1-14.7Z"
          />
          <path
            fill="#34a853"
            d="M24 44c5.4 0 10-1.8 13.3-4.9l-6.6-5c-1.8 1.2-4 1.9-6.7 1.9-5.2 0-9.6-3.5-11.2-8.2H6v5.2A20 20 0 0 0 24 44Z"
          />
          <path
            fill="#fbbc05"
            d="M12.8 27.8a12 12 0 0 1 0-7.6V15H6a20 20 0 0 0 0 18l6.8-5.2Z"
          />
          <path
            fill="#ea4335"
            d="M24 12c2.9 0 5.4 1 7.4 2.9l5.6-5.6A19 19 0 0 0 24 4 20 20 0 0 0 6 15l6.8 5.2C14.4 15.5 18.8 12 24 12Z"
          />
        </svg>
        {pending ? 'Menghubungkan…' : 'Masuk dengan Google'}
      </button>
      {!provider.isPending && !available && (
        <span
          id="google-login-status"
          className="sr-only"
        >
          Login Google belum aktif.
        </span>
      )}
      {error && <Notice error>{error}</Notice>}
    </>
  );
}
