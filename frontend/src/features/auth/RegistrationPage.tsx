import { type FormEvent, type ReactNode, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Eye, EyeOff, MailCheck } from 'lucide-react';
import { BrandIcon } from '../../shared/components/BrandIcon';
import { signupErrorMessage } from './auth-errors';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { api, type Account, type OwnedBusiness } from '../../shared/lib/api';
import { Notice } from '../../shared/components/Notice';
import { supabase, useSession } from './session';

const businessTypes = [
  { id: 'producer', label: 'Produsen', supplies_products: true, accepts_consignment: false },
  { id: 'retailer', label: 'Toko penerima', supplies_products: false, accepts_consignment: true },
  { id: 'both', label: 'Produsen dan toko', supplies_products: true, accepts_consignment: true },
] as const;
type BusinessType = (typeof businessTypes)[number]['id'];

type RegistrationDraft = {
  name: string;
  type: BusinessType;
  city: string;
  whatsapp: string;
  description: string;
};

const steps = ['Data Usaha', 'Detail Bisnis', 'Verifikasi', 'Selesai'];
const emptyDraft = { name: '', type: '', city: '', email: '', phone: '', description: '' };

export function readRegistrationDraft(value: unknown): RegistrationDraft | null {
  if (!value || typeof value !== 'object') return null;
  const draft = value as Partial<Record<keyof RegistrationDraft, unknown>>;
  const type = businessTypes.find((item) => item.id === draft.type);
  if (
    !type ||
    typeof draft.name !== 'string' ||
    draft.name.length < 2 ||
    draft.name.length > 90 ||
    typeof draft.city !== 'string' ||
    draft.city.length < 2 ||
    draft.city.length > 70 ||
    typeof draft.whatsapp !== 'string' ||
    !/^\+628\d{7,12}$/.test(draft.whatsapp) ||
    typeof draft.description !== 'string' ||
    draft.description.length > 500
  )
    return null;
  return {
    name: draft.name,
    type: type.id,
    city: draft.city,
    whatsapp: draft.whatsapp,
    description: draft.description,
  };
}

function RegistrationFrame({ step, children }: { step: number; children: ReactNode }) {
  return (
    <section className="container section registration-page">
      <aside className="registration-art">
        <div className="registration-mark">
          <BrandIcon />
          Lokama
        </div>
        <h2>Bergabung di Ekosistem Lokama</h2>
        <ul>
          {[
            'Tampilkan produk dan profil usaha',
            'Jalin kemitraan dengan toko',
            'Kelola kasir, stok, dan setoran',
            'Tinjau kinerja dan rencana ekspansi',
          ].map((benefit) => (
            <li key={benefit}>
              <CheckCircle2
                size={17}
                aria-hidden="true"
              />
              {benefit}
            </li>
          ))}
        </ul>
        <img
          src="/images/lokama-registration.webp"
          width={680}
          height={430}
          fetchPriority="high"
          alt=""
        />
      </aside>
      <div className="registration-content">
        <h1>Daftar UMKM</h1>
        <p>Buat akun dan mulai kembangkan usahamu di Lokama.</p>
        <ol
          className="registration-steps"
          aria-label="Tahap daftar UMKM"
        >
          {steps.map((title, index) => (
            <li
              key={title}
              aria-current={step === index ? 'step' : undefined}
              data-complete={index < step || undefined}
            >
              <span aria-hidden="true">{index < step ? <Check size={14} /> : index + 1}</span>
              {title}
            </li>
          ))}
        </ol>
        {children}
      </div>
    </section>
  );
}

export function RegistrationPage() {
  const { session, loading, recovery } = useSession();
  const [step, setStep] = useState(0);
  const [data, setData] = useState(emptyDraft);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const stepHeading = useRef<HTMLHeadingElement>(null);

  if (session)
    return (
      <Navigate
        replace
        to={recovery ? '/atur-kata-sandi' : '/app'}
      />
    );

  function update(key: keyof typeof emptyDraft, value: string) {
    setData((previous) => ({ ...previous, [key]: value }));
  }

  function move(next: number) {
    setStep(next);
    setError('');
    setShowPassword(false);
    requestAnimationFrame(() => stepHeading.current?.focus({ preventScroll: true }));
  }

  function next(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const phone = data.phone.replace(/[\s()-]/g, '').replace(/^(?:\+?62|0)/, '');
    if (!/^8\d{7,12}$/.test(phone)) {
      setError('Masukkan nomor WhatsApp Indonesia yang valid, misalnya 812-3456-7890.');
      const field = event.currentTarget.elements.namedItem('phone');
      if (field instanceof HTMLElement) field.focus();
      return;
    }
    if (data.name.trim().length < 2 || data.city.trim().length < 2) {
      setError('Isi nama usaha dan kota dengan minimal dua karakter.');
      return;
    }
    setData((previous) => ({
      ...previous,
      name: previous.name.trim(),
      city: previous.city.trim(),
      email: previous.email.trim(),
      phone,
    }));
    move(1);
  }

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || pending) return;
    const password = String(new FormData(event.currentTarget).get('password') || '');
    if (password.length < 8) {
      setError('Kata sandi harus berisi minimal 8 karakter.');
      return;
    }
    const registration = readRegistrationDraft({
      ...data,
      whatsapp: '+62' + data.phone,
      description: data.description.trim(),
    });
    if (!registration) {
      move(0);
      setError('Periksa kembali data usaha sebelum membuat akun.');
      return;
    }
    setError('');
    setPending(true);
    try {
      const result = await supabase.auth.signUp({
        email: data.email,
        password,
        options: {
          emailRedirectTo: window.location.origin + '/app',
          data: { lokama_registration: registration },
        },
      });
      if (result.error) throw new Error(signupErrorMessage(result.error));
      move(2);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Akun belum dapat dibuat. Coba lagi.');
    } finally {
      setPending(false);
    }
  }

  return (
    <RegistrationFrame step={step}>
      <h2
        className="sr-only"
        tabIndex={-1}
        ref={stepHeading}
      >
        {steps[step]}
      </h2>
      {error && <Notice error>{error}</Notice>}
      {step === 0 && (
        <form
          className="form-stack registration-form"
          onSubmit={next}
        >
          <label>
            <span>
              Nama Usaha / Brand{' '}
              <span
                className="registration-required"
                aria-hidden="true"
              >
                *
              </span>
            </span>
            <input
              name="name"
              value={data.name}
              onChange={(event) => update('name', event.target.value)}
              autoComplete="organization"
              required
              minLength={2}
              maxLength={90}
              placeholder="Contoh Dapur Ibu Sari"
            />
          </label>
          <div className="form-grid">
            <label>
              <span>
                Jenis Usaha{' '}
                <span
                  className="registration-required"
                  aria-hidden="true"
                >
                  *
                </span>
              </span>
              <select
                name="type"
                required
                value={data.type}
                onChange={(event) => update('type', event.target.value)}
              >
                <option value="">Pilih jenis usaha</option>
                {businessTypes.map((type) => (
                  <option
                    value={type.id}
                    key={type.id}
                  >
                    {type.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>
                Kota / Domisili{' '}
                <span
                  className="registration-required"
                  aria-hidden="true"
                >
                  *
                </span>
              </span>
              <input
                name="city"
                value={data.city}
                onChange={(event) => update('city', event.target.value)}
                required
                minLength={2}
                maxLength={70}
                autoComplete="address-level2"
                list="registration-cities"
                placeholder="Pilih kota"
              />
              <datalist id="registration-cities">
                {[
                  'Semarang',
                  'Jakarta',
                  'Bandung',
                  'Yogyakarta',
                  'Surabaya',
                  'Malang',
                  'Solo',
                  'Medan',
                  'Makassar',
                  'Denpasar',
                ].map((city) => (
                  <option
                    value={city}
                    key={city}
                  />
                ))}
              </datalist>
            </label>
          </div>
          <label>
            <span>
              Email{' '}
              <span
                className="registration-required"
                aria-hidden="true"
              >
                *
              </span>
            </span>
            <input
              name="email"
              value={data.email}
              onChange={(event) => update('email', event.target.value)}
              required
              type="email"
              maxLength={254}
              autoComplete="email"
              placeholder="contoh@usaha.com"
            />
          </label>
          <label>
            <span>
              Nomor WhatsApp{' '}
              <span
                className="registration-required"
                aria-hidden="true"
              >
                *
              </span>
            </span>
            <span className="registration-phone">
              <span aria-hidden="true">+62</span>
              <input
                name="phone"
                type="tel"
                value={data.phone}
                onChange={(event) => update('phone', event.target.value)}
                autoComplete="tel-national"
                maxLength={22}
                required
                placeholder="812-3456-7890"
              />
            </span>
          </label>
          <button
            type="submit"
            className="button primary registration-submit"
          >
            Lanjutkan{' '}
            <ArrowRight
              size={18}
              aria-hidden="true"
            />
          </button>
        </form>
      )}
      {step === 1 && (
        <form
          className="form-stack registration-form"
          onSubmit={register}
        >
          <label>
            Deskripsi usaha
            <textarea
              name="description"
              rows={3}
              maxLength={500}
              value={data.description}
              onChange={(event) => update('description', event.target.value)}
              placeholder="Ceritakan produk atau layanan usahamu"
            />
          </label>
          <div className="auth-password">
            <label htmlFor="registration-password">Kata sandi</label>
            <div>
              <input
                id="registration-password"
                required
                minLength={8}
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Minimal 8 karakter"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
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
          <p className="registration-note">
            Minimal 8 karakter. Gunakan kata sandi yang panjang dan tidak umum; layanan akun dapat
            menerapkan persyaratan tambahan.
          </p>
          {!supabase && !loading && <Notice error>Layanan akun belum tersedia.</Notice>}
          <p className="registration-note">
            Nomor WhatsApp tersimpan bersama data pendaftaran akun.
          </p>
          <div className="registration-actions">
            <button
              type="button"
              className="button outline"
              disabled={pending}
              onClick={() => move(0)}
            >
              <ArrowLeft
                size={16}
                aria-hidden="true"
              />{' '}
              Kembali
            </button>
            <button
              type="submit"
              className="button primary registration-submit"
              disabled={pending || loading || !supabase}
            >
              {pending ? 'Membuat akun…' : 'Buat akun'}{' '}
              <ArrowRight
                size={17}
                aria-hidden="true"
              />
            </button>
          </div>
        </form>
      )}
      {step === 2 && (
        <div className="registration-verification">
          <MailCheck
            size={33}
            aria-hidden="true"
          />
          <h2>Verifikasi email</h2>
          <p>
            Buka tautan verifikasi yang dikirim ke <strong>{data.email}</strong> untuk menyelesaikan
            pendaftaran.
          </p>
          <Link
            className="button primary"
            to="/masuk"
          >
            Buka halaman masuk{' '}
            <ArrowRight
              size={17}
              aria-hidden="true"
            />
          </Link>
        </div>
      )}
      {step < 2 && (
        <p className="registration-note registration-login">
          Sudah punya akun? <Link to="/masuk">Masuk</Link>
        </p>
      )}
    </RegistrationFrame>
  );
}

export function RegistrationFinish({
  draft,
  token,
  userID,
}: {
  draft: RegistrationDraft;
  token: string;
  userID: string;
}) {
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const navigate = useNavigate();
  const query = useQueryClient();
  const type = businessTypes.find((item) => item.id === draft.type)!;
  async function finish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError('');
    setPending(true);
    try {
      const { data } = await api<OwnedBusiness>('/businesses', {
        method: 'POST',
        token,
        key: userID,
        body: {
          name: draft.name,
          city: draft.city,
          description: draft.description,
          supplies_products: type.supplies_products,
          accepts_consignment: type.accepts_consignment,
        },
      });
      query.setQueryData<Account>(['account', userID], (account) =>
        account ? { ...account, business: data } : account,
      );
      void query.invalidateQueries({ queryKey: ['discovery'] });
      navigate('/app', { replace: true });
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Profil belum tersimpan. Coba lagi.');
    } finally {
      setPending(false);
    }
  }
  return (
    <RegistrationFrame step={3}>
      <form
        className="form-stack registration-form"
        onSubmit={finish}
      >
        <h2>Email terverifikasi</h2>
        <dl className="registration-review">
          <div>
            <dt>Nama usaha</dt>
            <dd>{draft.name}</dd>
          </div>
          <div>
            <dt>Jenis usaha</dt>
            <dd>{type.label}</dd>
          </div>
          <div>
            <dt>Kota</dt>
            <dd>{draft.city}</dd>
          </div>
        </dl>
        <p className="registration-note">
          Profil disimpan privat. Kamu bisa menerbitkannya dari dashboard.
        </p>
        {error && <Notice error>{error}</Notice>}
        <button
          type="submit"
          className="button primary registration-submit"
          disabled={pending}
        >
          {pending ? 'Menyimpan…' : 'Simpan profil dan buka dashboard'}{' '}
          <ArrowRight
            size={17}
            aria-hidden="true"
          />
        </button>
      </form>
    </RegistrationFrame>
  );
}
