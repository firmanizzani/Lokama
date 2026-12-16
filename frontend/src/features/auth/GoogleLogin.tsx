import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Notice } from '../../shared/components/Notice';
import { supabase } from './session';

const {
  VITE_SUPABASE_URL: authURL,
  VITE_SUPABASE_ANON_KEY: authKey,
  VITE_GOOGLE_CLIENT_ID: googleClientID,
} = import.meta.env;

type GoogleIdentityAPI = {
  accounts: {
    id: {
      initialize: (config: {
        client_id: string;
        callback: (response: { credential?: string }) => void;
        nonce?: string;
        use_fedcm_for_prompt?: boolean;
      }) => void;
      renderButton: (
        parent: HTMLElement,
        options: {
          type?: 'standard' | 'icon';
          theme?: 'outline' | 'filled_blue' | 'filled_black';
          size?: 'large' | 'medium' | 'small';
          text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
          shape?: 'rectangular' | 'pill' | 'circle' | 'square';
          locale?: string;
          width?: number;
        },
      ) => void;
    };
  };
};

declare global {
  interface Window {
    google?: GoogleIdentityAPI;
  }
}

let gisScriptPromise: Promise<GoogleIdentityAPI> | undefined;

function loadGoogleIdentity(): Promise<GoogleIdentityAPI> {
  if (window.google?.accounts?.id) return Promise.resolve(window.google);
  gisScriptPromise ??= new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );
    const finish = () => {
      if (window.google?.accounts?.id) resolve(window.google);
      else reject(new Error('Google Identity Services tidak tersedia.'));
    };
    if (existing) {
      existing.addEventListener('load', finish, { once: true });
      existing.addEventListener('error', () => reject(new Error('Gagal memuat Google Sign-In.')), {
        once: true,
      });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = finish;
    script.onerror = () => {
      gisScriptPromise = undefined;
      reject(new Error('Gagal memuat Google Sign-In.'));
    };
    document.head.appendChild(script);
  });
  return gisScriptPromise;
}

async function createNoncePair(): Promise<{ raw: string; hashed: string }> {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const raw = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  const hashed = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  return { raw, hashed };
}

export function GoogleLogin({ disabled }: { disabled: boolean }) {
  const [pending, setPending] = useState(false);
  const [gisReady, setGisReady] = useState(false);
  const [error, setError] = useState('');
  const gisContainerRef = useRef<HTMLDivElement>(null);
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

  useEffect(() => {
    if (!available || !googleClientID || disabled) {
      setGisReady(false);
      return;
    }
    let active = true;
    void Promise.all([loadGoogleIdentity(), createNoncePair()])
      .then(([gis, { raw: rawNonce, hashed: hashedNonce }]) => {
        const container = gisContainerRef.current;
        if (!active || !container) return;
        gis.accounts.id.initialize({
          client_id: googleClientID,
          nonce: hashedNonce,
          use_fedcm_for_prompt: true,
          callback: (response) => {
            if (!response.credential || !supabase) {
              setError('Masuk dengan Google belum berhasil. Coba lagi atau masuk dengan email.');
              setPending(false);
              return;
            }
            setPending(true);
            setError('');
            void supabase.auth
              .signInWithIdToken({
                provider: 'google',
                token: response.credential,
                nonce: rawNonce,
              })
              .then(({ error: tokenError }) => {
                if (tokenError) {
                  setError('Masuk dengan Google belum berhasil. Coba lagi atau masuk dengan email.');
                  setPending(false);
                }
              })
              .catch(() => {
                setError('Masuk dengan Google belum berhasil. Coba lagi atau masuk dengan email.');
                setPending(false);
              });
          },
        });
        container.innerHTML = '';
        gis.accounts.id.renderButton(container, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          shape: 'rectangular',
          text: 'signin_with',
          locale: 'id',
          width: 400,
        });
        setGisReady(true);
      })
      .catch(() => {
        if (active) setGisReady(false);
      });
    return () => {
      active = false;
    };
  }, [available, disabled]);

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
      <div className="login-google-wrap">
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
        {googleClientID && available && (
          <div
            ref={gisContainerRef}
            aria-hidden="true"
            className={
              gisReady && !pending && !disabled
                ? 'login-google-gis-overlay'
                : 'login-google-gis-overlay is-disabled'
            }
          />
        )}
      </div>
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
