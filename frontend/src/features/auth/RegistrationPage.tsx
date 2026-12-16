import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, MailCheck } from 'lucide-react';
import { AuthSplitSurface } from './AuthSplitSurface';
import { BusinessLocationField } from './BusinessLocationField';
import { validBusinessPoint, type BusinessPoint } from './business-location';
import { signupErrorMessage } from './auth-errors';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { api, type Account, type OwnedBusiness } from '../../shared/lib/api';
import { categoryLabel, fallbackCategories, useCategories } from '../../shared/lib/categories';
import { Notice } from '../../shared/components/Notice';
import { supabase, useSession } from './session';

const businessTypes = [
  {
    id: 'producer',
    label: 'Menitipkan produk',
    supplies_products: true,
    accepts_consignment: false,
  },
  {
    id: 'retailer',
    label: 'Menerima titipan',
    supplies_products: false,
    accepts_consignment: true,
  },
  { id: 'both', label: 'Keduanya', supplies_products: true, accepts_consignment: true },
] as const;
type BusinessType = (typeof businessTypes)[number]['id'];

type RegistrationDraft = {
  name: string;
  category: string;
  type: BusinessType;
  city: string;
  whatsapp: string;
  description: string;
  location?: BusinessPoint & { street: string };
};

const steps = ['Data Akun', 'Profil Usaha', 'Verifikasi', 'Selesai'];
const emptyDraft = {
  name: '',
  category: '',
  type: '',
  city: '',
  email: '',
  phone: '',
  description: '',
};
const registrationFormDraftKey = 'lokama:umkm-registration-draft:v1';

type SavedRegistrationForm = {
  step?: number;
  data?: Partial<typeof emptyDraft>;
  street?: string;
  point?: BusinessPoint | null;
};

function readSavedRegistrationForm(): SavedRegistrationForm {
  try {
    const raw = sessionStorage.getItem(registrationFormDraftKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as SavedRegistrationForm;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function readRegistrationDraft(value: unknown): RegistrationDraft | null {
  if (!value || typeof value !== 'object') return null;
  const draft = value as Partial<Record<keyof RegistrationDraft, unknown>>;
  const type = businessTypes.find((item) => item.id === draft.type);
  const category =
    typeof draft.category === 'string' &&
    draft.category.length > 0 &&
    draft.category.length <= 40 &&
    /^[a-z0-9]+(-[a-z0-9]+)*$/.test(draft.category)
      ? draft.category
      : draft.category === undefined
        ? 'lainnya'
        : null;
  if (
    !type ||
    !category ||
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
  const valueLocation = draft.location;
  let location: RegistrationDraft['location'];
  if (valueLocation !== undefined) {
    if (
      !validBusinessPoint(valueLocation) ||
      !('street' in valueLocation) ||
      typeof valueLocation.street !== 'string'
    )
      return null;
    const street = valueLocation.street.trim();
    if (street.length < 3 || street.length > 180) return null;
    location = { street, latitude: valueLocation.latitude, longitude: valueLocation.longitude };
  }
  return {
    name: draft.name,
    category,
    type: type.id,
    city: draft.city,
    whatsapp: draft.whatsapp,
    description: draft.description,
    ...(location ? { location } : {}),
  };
}

function RegistrationFrame({ step, children }: { step: number; children: ReactNode }) {
  return (
    <AuthSplitSurface
      account="umkm"
      title="Daftar UMKM"
      subtitle="Buat akun dan mulai kembangkan usaha Anda di Lokama."
    >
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
    </AuthSplitSurface>
  );
}

export function RegistrationPage() {
  const { session, loading, recovery } = useSession();
  const categories = useCategories().data ?? fallbackCategories;
  const [savedInitial] = useState(readSavedRegistrationForm);
  const [step, setStep] = useState(() =>
    savedInitial.step === 1 ? 1 : 0,
  );
  const [data, setData] = useState(() => ({ ...emptyDraft, ...savedInitial.data }));
  const [street, setStreet] = useState(() =>
    typeof savedInitial.street === 'string' ? savedInitial.street : '',
  );
  const [point, setPoint] = useState<BusinessPoint | null>(() =>
    validBusinessPoint(savedInitial.point) ? savedInitial.point : null,
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const stepHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    try {
      if (step >= 2) {
        sessionStorage.removeItem(registrationFormDraftKey);
        return;
      }
      sessionStorage.setItem(
        registrationFormDraftKey,
        JSON.stringify({ step, data, street, point }),
      );
    } catch {
      // Ignore storage quota or privacy-mode failures.
    }
  }, [step, data, street, point]);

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
    if (street.trim().length < 3 || !point) {
      setError('Isi nama jalan dan pilih titik lokasi usaha sebelum melanjutkan.');
      document.getElementById('registration-street')?.focus();
      return;
    }
    const password = String(new FormData(event.currentTarget).get('password') || '');
    if (password.length < 8) {
      setError('Kata sandi harus berisi minimal 8 karakter.');
      return;
    }
    const registration = readRegistrationDraft({
      ...data,
      whatsapp: '+62' + data.phone,
      description: data.description.trim(),
      location: { ...point, street: street.trim() },
    });
    if (!registration?.location) {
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
                Kategori Usaha{' '}
                <span
                  className="registration-required"
                  aria-hidden="true"
                >
                  *
                </span>
              </span>
              <select
                name="category"
                required
                value={data.category}
                onChange={(event) => update('category', event.target.value)}
              >
                <option value="">Pilih kategori usaha</option>
                {categories.map((cat) => (
                  <option
                    value={cat.code}
                    key={cat.code}
                  >
                    {cat.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>
                Jenis Mitra{' '}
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
                <option value="">Pilih jenis mitra</option>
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
          </div>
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
              onChange={(event) => {
                update('city', event.target.value);
                setPoint(null);
              }}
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
            className="button primary registration-submit auth-surface-button"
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
          <BusinessLocationField
            city={data.city}
            street={street}
            point={point}
            onStreet={(value) => {
              setStreet(value);
              setPoint(null);
            }}
            onPoint={setPoint}
            onChoose={(value, coordinates) => {
              setStreet(value);
              setPoint(coordinates);
            }}
          />
          <label>
            Deskripsi usaha
            <textarea
              name="description"
              rows={3}
              maxLength={500}
              value={data.description}
              onChange={(event) => update('description', event.target.value)}
              placeholder="Ceritakan produk atau layanan usaha Anda"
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
          <label className="auth-consent">
            <input
              type="checkbox"
              name="consent"
              required
            />
            <span>
              Saya menyetujui <Link to="/ketentuan">Syarat &amp; Ketentuan</Link> dan{' '}
              <Link to="/privasi">Kebijakan Privasi</Link>.{' '}
              <span
                className="registration-required"
                aria-hidden="true"
              >
                *
              </span>
            </span>
          </label>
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
              className="button primary registration-submit auth-surface-button"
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
            className="button primary auth-surface-button"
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
        <p className="auth-surface-footer">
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
          category: draft.category,
          city: draft.city,
          description: draft.description,
          ...(draft.location
            ? {
                street_address: draft.location.street,
                public_latitude: draft.location.latitude,
                public_longitude: draft.location.longitude,
              }
            : {}),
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
            <dt>Kategori usaha</dt>
            <dd>{categoryLabel(draft.category)}</dd>
          </div>
          <div>
            <dt>Jenis mitra</dt>
            <dd>{type.label}</dd>
          </div>
          <div>
            <dt>Kota</dt>
            <dd>{draft.city}</dd>
          </div>
          {draft.location && (
            <div>
              <dt>Nama jalan</dt>
              <dd>{draft.location.street}</dd>
            </div>
          )}
        </dl>
        <p className="registration-note">
          Profil disimpan privat. Anda dapat menerbitkannya dari dashboard.
        </p>
        {error && <Notice error>{error}</Notice>}
        <button
          type="submit"
          className="button primary registration-submit auth-surface-button"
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
