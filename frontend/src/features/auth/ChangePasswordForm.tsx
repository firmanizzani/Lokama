import { useId, useState, type FormEvent } from 'react';
import { Eye, EyeOff, LockKeyhole } from 'lucide-react';
import { Notice } from '../../shared/components/Notice';
import { supabase, useSession } from './session';
import './change-password.css';

export function ChangePasswordForm({ embedded = false }: { embedded?: boolean }) {
  const { session } = useSession();
  const id = useId();
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const current = String(values.get('current-password') || '');
    const password = String(values.get('new-password') || '');
    const confirmation = String(values.get('confirm-password') || '');
    setError('');
    setMessage('');
    if (password !== confirmation) {
      setError('Konfirmasi kata sandi belum cocok. Periksa kembali.');
      return;
    }
    if (current === password) {
      setError('Kata sandi baru harus berbeda dari kata sandi lama.');
      return;
    }
    if (!supabase || !session?.user.email) {
      setError('Sesi akun tidak tersedia. Masuk kembali untuk mengganti kata sandi.');
      return;
    }
    setPending(true);
    try {
      // Verify in an isolated client so a failed check never replaces the active session.
      const { createClient } = await import('@supabase/supabase-js');
      const verifier = createClient(
        import.meta.env.VITE_SUPABASE_URL,
        import.meta.env.VITE_SUPABASE_ANON_KEY,
        { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
      );
      const verified = await verifier.auth.signInWithPassword({
        email: session.user.email,
        password: current,
      });
      if (verified.error) {
        if (verified.error.code === 'invalid_credentials') {
          setError('Kata sandi lama salah. Periksa kembali atau gunakan tautan lupa kata sandi.');
        } else {
          setError('Kata sandi lama belum dapat diperiksa. Tunggu sebentar, lalu coba lagi.');
        }
        return;
      }
      if (verified.data.user.id !== session.user.id) {
        setError('Sesi akun berubah. Muat ulang halaman sebelum mencoba lagi.');
        return;
      }
      const result = await supabase.auth.updateUser({ password, current_password: current });
      if (result.error) {
        const code = result.error.code;
        setError(
          code === 'weak_password'
            ? 'Kata sandi baru terlalu lemah. Gunakan kombinasi huruf besar, huruf kecil, angka, dan simbol.'
            : code === 'same_password'
              ? 'Kata sandi baru harus berbeda dari kata sandi lama.'
              : code === 'reauthentication_needed' || code === 'reauthentication_not_valid'
                ? 'Verifikasi sesi diperlukan. Masuk kembali, lalu coba lagi.'
                : 'Kata sandi belum berhasil diubah. Tunggu sebentar, lalu coba lagi.',
        );
        return;
      }
      form.reset();
      setVisible({});
      setMessage('Kata sandi berhasil diubah. Gunakan kata sandi baru saat masuk berikutnya.');
    } catch {
      setError('Tidak dapat terhubung ke layanan akun. Periksa koneksi, lalu coba lagi.');
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      className="change-password-form"
      onSubmit={submit}
      aria-busy={pending}
    >
      {!embedded && (
        <div className="change-password-heading">
          <h3>Ganti kata sandi</h3>
          <p>Masukkan kata sandi lama untuk menyimpan kata sandi baru.</p>
        </div>
      )}
      <fieldset disabled={pending}>
        {[
          ['current-password', 'Kata sandi lama', 'current-password'],
          ['new-password', 'Kata sandi baru', 'new-password'],
          ['confirm-password', 'Konfirmasi kata sandi baru', 'new-password'],
        ].map(([name, label, autoComplete]) => (
          <div
            key={name}
            className="change-password-field"
          >
            <label htmlFor={`${id}-${name}`}>{label}</label>
            <div className="change-password-input">
              <input
                id={`${id}-${name}`}
                name={name}
                type={visible[name] ? 'text' : 'password'}
                autoComplete={autoComplete}
                placeholder={
                  name === 'current-password'
                    ? 'Masukkan kata sandi lama'
                    : name === 'new-password'
                      ? 'Masukkan kata sandi baru'
                      : 'Ulangi kata sandi baru'
                }
                required
                minLength={name === 'current-password' ? undefined : 8}
                aria-describedby={name === 'new-password' ? `${id}-hint` : undefined}
              />
              <button
                className="change-password-toggle"
                type="button"
                aria-label={`${visible[name] ? 'Sembunyikan' : 'Tampilkan'} ${label.toLowerCase()}`}
                aria-controls={`${id}-${name}`}
                aria-pressed={Boolean(visible[name])}
                onClick={() => setVisible((previous) => ({ ...previous, [name]: !previous[name] }))}
              >
                {visible[name] ? (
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
            {name === 'new-password' && (
              <small id={`${id}-hint`}>
                Minimal 8 karakter. Gunakan kombinasi huruf, angka, dan simbol.
              </small>
            )}
          </div>
        ))}
        {!embedded && (
          <div className="change-password-options">
            <a href="/lupa-kata-sandi">Lupa kata sandi?</a>
          </div>
        )}
      </fieldset>
      {error && <Notice error>{error}</Notice>}
      {message && <Notice>{message}</Notice>}
      <div className={embedded ? 'change-password-actions' : undefined}>
        {embedded && <a href="/lupa-kata-sandi">Lupa kata sandi?</a>}
        <button
          className="button primary"
          type="submit"
          disabled={pending}
        >
          {embedded && (
            <LockKeyhole
              size={16}
              aria-hidden="true"
            />
          )}
          {pending ? 'Menyimpan…' : 'Simpan kata sandi'}
        </button>
      </div>
    </form>
  );
}
