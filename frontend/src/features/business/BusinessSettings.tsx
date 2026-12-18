import { lazy, Suspense, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Eye,
  Handshake,
  ImagePlus,
  Info,
  Landmark,
  LockKeyhole,
  LocateFixed,
  Mail,
  Map,
  MapPin,
  Save,
  ShieldCheck,
  Store,
  Trash2,
  Upload,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type Account, type OwnedBusiness } from '../../shared/lib/api';
import { fallbackCategories, useCategories } from '../../shared/lib/categories';
import { CatalogImage, saveImage } from '../../shared/components/Media';
import { Notice } from '../../shared/components/Notice';
import { useConfirmDialog } from '../../shared/components/ConfirmDialog';
import { ConsignmentDialog } from '../partnerships/ConsignmentUI';
import { ChangePasswordForm } from '../auth/ChangePasswordForm';
import { validBusinessPoint, type BusinessPoint } from '../auth/business-location';
import { searchStreet, reverseStreet } from '../auth/BusinessLocationField';
import { streetSearchParts } from '../auth/street-search';
import { PAYMENT_BANKS, saveBusinessPaymentAccount } from '../sales/PaymentMethodDetails';
import './business-settings.css';
const LocationMap = lazy(() => import('../auth/RegistrationLocationMap'));
const errorText = (error: unknown) =>
  error instanceof Error ? error.message : 'Perubahan belum dapat disimpan. Coba lagi.';
function PanelHeading({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <header className="settings-panel-heading">
      <Icon
        size={22}
        aria-hidden="true"
      />
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
    </header>
  );
}
function draftFrom(business: OwnedBusiness) {
  return {
    name: business.name,
    city: business.city,
    category: business.category || 'lainnya',
    description: business.description,
    owner_name: business.owner_name || '',
    owner_phone: business.owner_phone || '',
    owner_phone_visibility: business.owner_phone_visibility || 'partners',
    public_street_address: business.public_street_address || '',
    street_address: business.street_address || '',
    supplies_products: business.supplies_products,
    accepts_consignment: business.accepts_consignment,
    point:
      business.public_latitude != null && business.public_longitude != null
        ? { latitude: business.public_latitude, longitude: business.public_longitude }
        : null,
  };
}
export function BusinessSettings({
  business,
  token,
  userID,
  email,
}: {
  business: OwnedBusiness;
  token: string;
  userID: string;
  email?: string;
}) {
  const security = new URLSearchParams(useLocation().search).get('bagian') === 'keamanan';
  const cache = useQueryClient();
  const { data: categories } = useCategories();
  const formID = useId();
  const [draft, setDraft] = useState(() => draftFrom(business));
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; error: boolean }>();
  const [mapOpen, setMapOpen] = useState(false);
  const [mapPoint, setMapPoint] = useState<BusinessPoint | null>(draft.point);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoFeedback, setPhotoFeedback] = useState<{ text: string; error: boolean }>();
  const { confirm, dialog: confirmDialog } = useConfirmDialog();
  const fileInput = useRef<HTMLInputElement>(null);
  const [visibilityBusy, setVisibilityBusy] = useState(false);
  const [visibilityError, setVisibilityError] = useState('');
  const [paymentDraft, setPaymentDraft] = useState(() => ({
    payment_bank_name: business.payment_bank_name || 'BCA',
    payment_account_number: business.payment_account_number || '',
    payment_account_holder: business.payment_account_holder || business.owner_name || business.name,
    qris_merchant_id: business.qris_merchant_id || '',
  }));
  const [paymentSaving, setPaymentSaving] = useState(false);
  const [paymentFeedback, setPaymentFeedback] = useState<{ text: string; error: boolean }>();
  useEffect(() => {
    setPaymentDraft({
      payment_bank_name: business.payment_bank_name || 'BCA',
      payment_account_number: business.payment_account_number || '',
      payment_account_holder: business.payment_account_holder || business.owner_name || business.name,
      qris_merchant_id: business.qris_merchant_id || '',
    });
  }, [
    business.payment_bank_name,
    business.payment_account_number,
    business.payment_account_holder,
    business.qris_merchant_id,
    business.owner_name,
    business.name,
  ]);
  const [locating, setLocating] = useState(false);
  const [locationNotice, setLocationNotice] = useState<{ text: string; error: boolean }>();
  const [debouncedAddress, setDebouncedAddress] = useState('');
  const [searchActive, setSearchActive] = useState(false);
  const [locationPreview, setLocationPreview] = useState(false);
  const detectedTerm = useRef('');
  const addressTerm =
    searchActive && draft.city.trim().length >= 2 && draft.public_street_address.trim().length >= 4
      ? draft.public_street_address.trim() + ', ' + draft.city.trim()
      : '';
  useEffect(() => {
    if (!addressTerm) {
      setDebouncedAddress('');
      return;
    }
    const timer = window.setTimeout(() => setDebouncedAddress(addressTerm), 550);
    return () => window.clearTimeout(timer);
  }, [addressTerm]);
  const addressSearch = useQuery({
    queryKey: ['settings-street', debouncedAddress],
    enabled: Boolean(addressTerm && addressTerm === debouncedAddress),
    queryFn: ({ signal }) => searchStreet(debouncedAddress, signal),
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
  const addressSuggestions =
    addressTerm && addressTerm === debouncedAddress ? (addressSearch.data ?? []) : [];
  useEffect(() => {
    const closest = addressSearch.data?.[0];
    if (
      !closest ||
      !addressTerm ||
      addressTerm !== debouncedAddress ||
      detectedTerm.current === addressTerm
    )
      return;
    detectedTerm.current = addressTerm;
    if (!closest.autoLocate) {
      setLocationNotice({
        text: 'Nama jalan ditemukan di wilayah lain. Pilih hasil dengan kota yang sesuai untuk menetapkan titik peta.',
        error: false,
      });
      return;
    }
    const explicitArea = streetSearchParts(addressTerm).area;
    if (explicitArea && closest.city) {
      detectedTerm.current = `${draft.public_street_address.trim()}, ${closest.city}`;
    }
    setDraft((current) => ({
      ...current,
      point: closest.point,
      city: explicitArea && closest.city ? closest.city : current.city,
    }));
    setMapPoint(closest.point);
    setLocationPreview(true);
    setLocationNotice(
      closest.approximate
        ? {
            text: `Nama jalan persis belum ditemukan. Ini perkiraan terdekat di ${closest.city}; sesuaikan pin bila diperlukan.`,
            error: false,
          }
        : !closest.inCity
          ? {
              text: `Hasil ditemukan di ${closest.city}. Periksa kembali kota usaha atau gunakan Lokasi Saya.`,
              error: false,
            }
          : undefined,
    );
  }, [addressSearch.data, addressTerm, debouncedAddress]);
  function chooseAddress(point: BusinessPoint, city?: string) {
    detectedTerm.current = addressTerm;
    setDraft((current) => ({ ...current, point, city: city || current.city }));
    setMapPoint(point);
    setLocationPreview(true);
    setSearchActive(false);
  }
  function updateBusiness(value: OwnedBusiness) {
    cache.setQueryData<Account>(['account', userID], (current) =>
      current ? { ...current, business: value } : current,
    );
    void cache.invalidateQueries({ queryKey: ['discovery'] });
    void cache.invalidateQueries({ queryKey: ['business-contact'] });
    void cache.invalidateQueries({ queryKey: ['support-public-businesses'] });
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || visibilityBusy || photoBusy) return;
    setFeedback(undefined);
    if (!draft.supplies_products && !draft.accepts_consignment) {
      setFeedback({ text: 'Pilih minimal satu jenis kemitraan.', error: true });
      return;
    }
    if (draft.public_street_address.trim() && !draft.point) {
      setFeedback({
        text: 'Pilih saran alamat atau atur titik di peta agar koordinat usaha terisi.',
        error: true,
      });
      return;
    }
    setSaving(true);
    try {
      const { point, ...fields } = draft;
      const response = await api<OwnedBusiness>('/businesses/me', {
        method: 'PATCH',
        token,
        body: {
          ...fields,
          name: fields.name.trim(),
          city: fields.city.trim(),
          description: fields.description.trim(),
          owner_name: fields.owner_name.trim(),
          owner_phone: fields.owner_phone.startsWith('08')
            ? '62' + fields.owner_phone.slice(1)
            : fields.owner_phone,
          public_street_address: fields.public_street_address.trim(),
          street_address: fields.street_address.trim(),
          public_latitude: point?.latitude ?? null,
          public_longitude: point?.longitude ?? null,
          expected_version: business.version,
        },
      });
      updateBusiness(response.data);
      setDraft(draftFrom(response.data));
      setFeedback({ text: 'Perubahan profil usaha berhasil disimpan.', error: false });
    } catch (error) {
      setFeedback({ text: errorText(error), error: true });
    } finally {
      setSaving(false);
    }
  }
  async function changePhoto(file: File | null) {
    if (photoBusy || saving) return;
    setPhotoFeedback(undefined);
    if (
      file &&
      (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
        file.size === 0 ||
        file.size > 2 * 1024 * 1024)
    ) {
      setPhotoFeedback({ text: 'Pilih foto JPG, PNG, atau WebP maksimal 2 MB.', error: true });
      return;
    }
    setPhotoBusy(true);
    try {
      const image = await saveImage('/businesses/me/image', token, file);
      cache.setQueryData<Account>(['account', userID], (current) =>
        current?.business
          ? { ...current, business: { ...current.business, image_id: image } }
          : current,
      );
      void cache.invalidateQueries({ queryKey: ['discovery'] });
      setPhotoFeedback({
        text: file ? 'Foto profil berhasil disimpan.' : 'Foto profil dihapus.',
        error: false,
      });
    } catch (error) {
      setPhotoFeedback({ text: errorText(error), error: true });
    } finally {
      setPhotoBusy(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  }
  async function changeVisibility() {
    if (visibilityBusy || saving) return;
    setVisibilityBusy(true);
    setVisibilityError('');
    try {
      const response = await api<OwnedBusiness>(
        '/businesses/me/' + (business.visibility === 'public' ? 'hide' : 'publish'),
        { method: 'POST', token, body: { expected_version: business.version } },
      );
      updateBusiness(response.data);
    } catch (error) {
      setVisibilityError(errorText(error));
    } finally {
      setVisibilityBusy(false);
    }
  }
  async function locateMe() {
    if (!navigator.geolocation) {
      setLocationNotice({
        text: 'Perangkat ini belum mendukung pengambilan lokasi. Atur titik lewat peta.',
        error: true,
      });
      return;
    }
    setLocating(true);
    setLocationNotice(undefined);
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 12000,
          maximumAge: 30000,
        }),
      );
      const point = { latitude: position.coords.latitude, longitude: position.coords.longitude };
      if (!validBusinessPoint(point))
        throw new Error(
          'Titik perangkat berada di luar wilayah Indonesia. Pilih lokasi usaha melalui peta.',
        );
      detectedTerm.current = addressTerm;
      setSearchActive(false);
      setLocationPreview(true);
      setDraft((current) => ({ ...current, point }));
      setMapPoint(point);
      try {
        const address = await reverseStreet(point, AbortSignal.timeout(7000));
        if (address?.street)
          setDraft((current) => ({
            ...current,
            public_street_address: address.street.slice(0, 180),
            city: address.city || current.city,
          }));
      } catch {
        /* The device coordinate remains usable when the address provider is unavailable. */
      }
      const accuracy = Number.isFinite(position.coords.accuracy)
        ? ` (akurasi ?${Math.round(position.coords.accuracy).toLocaleString('id-ID')} m)`
        : '';
      setLocationNotice({
        text: `Lokasi perangkat terisi${accuracy}. Periksa kembali alamat usaha.`,
        error: false,
      });
    } catch (failure) {
      const code =
        failure && typeof failure === 'object' && 'code' in failure ? failure.code : undefined;
      setLocationNotice({
        text:
          code === 1
            ? 'Izin lokasi ditolak. Izinkan akses lokasi di browser, lalu coba lagi.'
            : code === 3
              ? 'Pengambilan lokasi terlalu lama. Coba lagi atau atur titik lewat peta.'
              : failure instanceof Error
                ? failure.message
                : 'Lokasi perangkat belum ditemukan. Coba lagi atau atur titik lewat peta.',
        error: true,
      });
    } finally {
      setLocating(false);
    }
  }
  const blocked = saving || photoBusy || visibilityBusy || locating;
  return (
    <div className="business-settings">
      <nav
        className="workspace-section-nav settings-tabs"
        aria-label="Bagian pengaturan"
      >
        <Link
          to="/app/pengaturan"
          aria-current={!security ? 'page' : undefined}
        >
          <Store size={16} />
          Profil Usaha
        </Link>
        <Link
          to="?bagian=keamanan"
          aria-current={security ? 'page' : undefined}
        >
          <ShieldCheck size={16} />
          Keamanan Akun
        </Link>
      </nav>
      {security ? (
        <div className="settings-security-grid">
          <section className="settings-panel settings-password-panel">
            <PanelHeading
              icon={LockKeyhole}
              title="Ubah Kata Sandi"
              description="Jaga keamanan akun Anda dengan kata sandi yang kuat."
            />
            <div className="settings-account-email">
              <Mail size={21} />
              <div>
                <span>Email akun</span>
                <strong>{email || '—'}</strong>
              </div>
            </div>
            <ChangePasswordForm embedded />
          </section>
          <aside className="settings-panel settings-security-tips">
            <h2>
              <ShieldCheck size={21} />
              Tips Keamanan Akun
            </h2>
            <div className="settings-security-advice">
              <ul>
                <li>
                  <CheckCircle2 size={17} />
                  Gunakan kata sandi yang kuat dan unik.
                </li>
                <li>
                  <CheckCircle2 size={17} />
                  Jangan bagikan kata sandi kepada orang lain.
                </li>
                <li>
                  <CheckCircle2 size={17} />
                  Ubah kata sandi jika terdapat indikasi penyalahgunaan akun.
                </li>
              </ul>
              <div
                className="settings-security-art"
                aria-hidden="true"
              >
                <div className="settings-security-screen">
                  <LockKeyhole
                    size={65}
                    strokeWidth={1.4}
                  />
                  <span>••••••</span>
                </div>
                <div className="settings-security-base" />
              </div>
            </div>
          </aside>
        </div>
      ) : (
        <>
          <div className="settings-profile-grid">
            <form
              id={formID}
              className="settings-profile-form"
              onSubmit={save}
              aria-busy={saving}
            >
              <fieldset
                className="settings-profile-fields"
                disabled={blocked}
              >
                <div className="settings-main-column">
                  <section className="settings-panel">
                    <PanelHeading
                      icon={Store}
                      title="Informasi Usaha"
                      description="Informasi utama usaha Anda di Lokama."
                    />
                    <div className="settings-fields-grid">
                      <label>
                        Nama usaha{' '}
                        <input
                          name="name"
                          value={draft.name}
                          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                          minLength={2}
                          maxLength={90}
                          required
                        />
                      </label>
                      <label>
                        Kategori usaha
                        <select
                          name="category"
                          value={draft.category}
                          onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                          required
                        >
                          {(categories?.length ? categories : fallbackCategories).map((c) => (
                            <option
                              key={c.code}
                              value={c.code}
                            >
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <label>
                      Kota atau kabupaten
                      <input
                        name="city"
                        value={draft.city}
                        onChange={(e) => {
                          detectedTerm.current = '';
                          setLocationNotice(undefined);
                          setSearchActive(true);
                          setLocationPreview(false);
                          setDraft({ ...draft, city: e.target.value, point: null });
                        }}
                        minLength={2}
                        maxLength={70}
                        required
                        autoComplete="address-level2"
                      />
                    </label>
                    <label>
                      Deskripsi usaha
                      <textarea
                        name="description"
                        value={draft.description}
                        onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                        maxLength={500}
                        rows={3}
                      />
                      <small className="settings-character-count">
                        {draft.description.length} / 500
                      </small>
                    </label>
                  </section>
                  <section className="settings-panel">
                    <PanelHeading
                      icon={UserRound}
                      title="Kontak Pemilik"
                      description="Informasi pemilik usaha yang dapat dihubungi."
                    />
                    <div className="settings-fields-grid">
                      <label>
                        Nama pemilik
                        <input
                          name="owner_name"
                          autoComplete="name"
                          maxLength={90}
                          value={draft.owner_name}
                          onChange={(e) => setDraft({ ...draft, owner_name: e.target.value })}
                          placeholder="Nama lengkap pemilik"
                        />
                      </label>
                      <label>
                        Nomor telepon
                        <input
                          name="owner_phone"
                          type="tel"
                          inputMode="numeric"
                          autoComplete="tel"
                          maxLength={13}
                          pattern="(?:08[0-9]{5,10}|628[0-9]{5,10})"
                          title="Gunakan 08 maksimal 12 digit atau 62 maksimal 13 digit."
                          value={draft.owner_phone}
                          onChange={(e) =>
                            setDraft({ ...draft, owner_phone: e.target.value.replace(/\D/g, '') })
                          }
                          onBlur={() => {
                            if (draft.owner_phone.startsWith('08'))
                              setDraft({
                                ...draft,
                                owner_phone: '62' + draft.owner_phone.slice(1),
                              });
                          }}
                          placeholder="6281581238231"
                        />
                      </label>
                    </div>
                    <label>
                      Siapa yang dapat melihat nomor telepon?
                      <select
                        name="owner_phone_visibility"
                        value={draft.owner_phone_visibility}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            owner_phone_visibility: e.target.value as 'public' | 'partners',
                          })
                        }
                      >
                        <option value="partners">Hanya mitra aktif</option>
                        <option value="public">Semua pengunjung profil</option>
                      </select>
                    </label>
                  </section>
                </div>
                <div className="settings-middle-column">
                  <section className="settings-panel">
                    <PanelHeading
                      icon={MapPin}
                      title="Lokasi Usaha"
                      description="Atur lokasi dan titik peta usaha Anda."
                    />
                    <label>
                      Nama jalan di peta
                      <input
                        name="public_street_address"
                        value={draft.public_street_address}
                        onChange={(e) => {
                          detectedTerm.current = '';
                          setLocationNotice(undefined);
                          setSearchActive(true);
                          setLocationPreview(false);
                          setDraft({
                            ...draft,
                            public_street_address: e.target.value,
                            point: null,
                          });
                        }}
                        minLength={3}
                        maxLength={180}
                        placeholder="Contoh: Jl. Kaliurang, Caturtunggal"
                      />
                    </label>
                    <p className="settings-field-help">
                      <Info size={15} />
                      Nama jalan tampil di peta dan profil publik. Titik peta mengikuti hasil nama
                      jalan terdekat secara otomatis; pilih saran lain jika diperlukan.
                    </p>
                    {import.meta.env.VITE_GEOAPIFY_API_KEY?.trim() && (
                      <p className="settings-field-help">
                        Pencarian alamat oleh{' '}
                        <a
                          href="https://www.geoapify.com/"
                          target="_blank"
                          rel="noreferrer"
                        >
                          Geoapify
                        </a>
                        {' · '}Data{' '}
                        <a
                          href="https://www.openstreetmap.org/copyright"
                          target="_blank"
                          rel="noreferrer"
                        >
                          OpenStreetMap
                        </a>
                      </p>
                    )}
                    {addressTerm &&
                      addressTerm === debouncedAddress &&
                      !addressSuggestions.length &&
                      (addressSearch.isFetching ? (
                        <p
                          className="settings-geocode-status"
                          role="status"
                        >
                          Mendeteksi koordinat alamat…
                        </p>
                      ) : addressSearch.isError ? (
                        <p
                          className="settings-geocode-status"
                          role="status"
                        >
                          Saran alamat belum tersedia. Atur titik lewat peta.
                        </p>
                      ) : (
                        <p
                          className="settings-geocode-status"
                          role="status"
                        >
                          Alamat belum ditemukan. Coba ejaan lain atau atur titik lewat peta.
                        </p>
                      ))}
                    {addressSuggestions.length > 0 && (
                      <ul
                        className="settings-location-suggestions"
                        aria-label="Saran alamat"
                      >
                        {addressSuggestions.map(({ label, point, city }) => (
                          <li key={label + point.latitude + point.longitude}>
                            <button
                              type="button"
                              onClick={() => chooseAddress(point, city)}
                            >
                              <MapPin
                                size={15}
                                aria-hidden="true"
                              />{' '}
                              {label}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="settings-location-control">
                      <Map size={22} />
                      <div>
                        <strong>Titik perkiraan lokasi</strong>
                        <p>
                          {draft.point
                            ? `Koordinat: ${draft.point.latitude.toFixed(5)}, ${draft.point.longitude.toFixed(5)}`
                            : 'Belum ada koordinat. Pilih saran atau atur lewat peta.'}
                        </p>
                      </div>
                    </div>
                    <div className="settings-location-actions">
                      <button
                        type="button"
                        className="button outline"
                        disabled={blocked}
                        onClick={() => void locateMe()}
                        aria-busy={locating}
                      >
                        <LocateFixed size={16} />
                        {locating ? 'Mencari lokasi...' : 'Lokasi Saya'}
                      </button>
                      <button
                        type="button"
                        className="button outline"
                        aria-haspopup="dialog"
                        onClick={() => {
                          setMapPoint(draft.point);
                          setMapOpen(true);
                        }}
                      >
                        Atur Titik Peta
                      </button>
                    </div>
                    {locationNotice && (
                      <Notice error={locationNotice.error}>{locationNotice.text}</Notice>
                    )}
                    {locationPreview && draft.point && !mapOpen && (
                      <div className="settings-location-preview">
                        <Suspense fallback={<p role="status">Memuat peta…</p>}>
                          <LocationMap
                            point={draft.point}
                            onChange={(point) => {
                              detectedTerm.current = addressTerm;
                              setDraft((current) => ({ ...current, point }));
                              setMapPoint(point);
                            }}
                          />
                        </Suspense>
                      </div>
                    )}
                    <label>
                      Alamat lengkap (privat)
                      <input
                        name="street_address"
                        value={draft.street_address}
                        onChange={(event) =>
                          setDraft({ ...draft, street_address: event.target.value })
                        }
                        minLength={3}
                        maxLength={180}
                        placeholder="Nomor bangunan dan detail alamat"
                      />
                    </label>
                  </section>
                  <section className="settings-panel">
                    <PanelHeading
                      icon={Handshake}
                      title="Jenis Kemitraan"
                      description="Atur peran kemitraan usaha Anda di Lokama."
                    />
                    <label className="settings-check">
                      <input
                        name="producer"
                        type="checkbox"
                        checked={draft.supplies_products}
                        onChange={(e) =>
                          setDraft({ ...draft, supplies_products: e.target.checked })
                        }
                      />
                      <span>Menitipkan produk ke toko</span>
                    </label>
                    <label className="settings-check">
                      <input
                        name="retailer"
                        type="checkbox"
                        checked={draft.accepts_consignment}
                        onChange={(e) =>
                          setDraft({ ...draft, accepts_consignment: e.target.checked })
                        }
                      />
                      <span>Menerima titipan dari produsen</span>
                    </label>
                  </section>
                </div>
              </fieldset>
            </form>
            <aside className="settings-side-column">
              <section className="settings-panel settings-photo-panel">
                <PanelHeading
                  icon={ImagePlus}
                  title="Foto Profil Usaha"
                  description="Foto tampil di profil dan direktori UMKM."
                />
                <CatalogImage
                  kind="profile"
                  imageID={business.image_id}
                  token={token}
                  className="settings-business-photo"
                  alt="Foto profil usaha saat ini"
                  fallback={<ImagePlus size={36} />}
                />
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="settings-photo-input"
                  aria-label="Pilih foto profil usaha"
                  disabled={blocked}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void changePhoto(file);
                  }}
                />
                <button
                  type="button"
                  className="button primary"
                  disabled={blocked}
                  onClick={() => fileInput.current?.click()}
                >
                  <Upload size={16} />
                  {photoBusy ? 'Memproses…' : business.image_id ? 'Ganti Foto' : 'Unggah Foto'}
                </button>
                <button
                  type="button"
                  className="button outline"
                  disabled={blocked || !business.image_id}
                  onClick={async () => {
                    const ok = await confirm({
                      title: 'Hapus foto profil usaha?',
                      message:
                        'Foto profil usaha akan dihapus dari halaman profil dan direktori UMKM.',
                      confirmLabel: 'Hapus foto',
                      danger: true,
                    });
                    if (ok) void changePhoto(null);
                  }}
                >
                  <Trash2 size={16} />
                  Hapus Foto
                </button>
                <p className="settings-photo-help">
                  JPG, PNG, atau WebP. Maksimal 2 MB.
                  <br />
                  Perubahan foto langsung disimpan.
                </p>
                {photoFeedback && <Notice error={photoFeedback.error}>{photoFeedback.text}</Notice>}
              </section>
              <section className="settings-panel">
                <PanelHeading
                  icon={Landmark}
                  title="Rekening & QRIS"
                  description="Tampil di Kasir dan tagihan setoran mitra."
                />
                <form
                  className="form-stack"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (paymentSaving || blocked) return;
                    setPaymentSaving(true);
                    setPaymentFeedback(undefined);
                    try {
                      await saveBusinessPaymentAccount(token, userID, cache, paymentDraft);
                      setPaymentFeedback({ text: 'Rekening pembayaran tersimpan.', error: false });
                    } catch (err) {
                      setPaymentFeedback({ text: errorText(err), error: true });
                    } finally {
                      setPaymentSaving(false);
                    }
                  }}
                >
                  <label>
                    Bank / E-Wallet
                    <select
                      disabled={blocked || paymentSaving}
                      value={paymentDraft.payment_bank_name}
                      onChange={(e) =>
                        setPaymentDraft((prev) => ({ ...prev, payment_bank_name: e.target.value }))
                      }
                    >
                      {PAYMENT_BANKS.map((bank) => (
                        <option
                          key={bank}
                          value={bank}
                        >
                          {bank}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    No. Rekening
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={24}
                      disabled={blocked || paymentSaving}
                      value={paymentDraft.payment_account_number}
                      onChange={(e) =>
                        setPaymentDraft((prev) => ({
                          ...prev,
                          payment_account_number: e.target.value.replace(/[^0-9\s-]/g, ''),
                        }))
                      }
                      placeholder="Contoh: 5420881930"
                    />
                  </label>
                  <label>
                    Atas Nama Rekening
                    <input
                      type="text"
                      maxLength={90}
                      disabled={blocked || paymentSaving}
                      value={paymentDraft.payment_account_holder}
                      onChange={(e) =>
                        setPaymentDraft((prev) => ({
                          ...prev,
                          payment_account_holder: e.target.value,
                        }))
                      }
                      placeholder="Nama pemilik rekening"
                    />
                  </label>
                  <label>
                    NMID QRIS (opsional)
                    <input
                      type="text"
                      maxLength={40}
                      disabled={blocked || paymentSaving}
                      value={paymentDraft.qris_merchant_id}
                      onChange={(e) =>
                        setPaymentDraft((prev) => ({ ...prev, qris_merchant_id: e.target.value }))
                      }
                      placeholder="Contoh: ID1020001234567"
                    />
                  </label>
                  {paymentFeedback && (
                    <Notice error={paymentFeedback.error}>{paymentFeedback.text}</Notice>
                  )}
                  <button
                    type="submit"
                    className="button outline"
                    disabled={blocked || paymentSaving}
                  >
                    <Save size={16} />
                    {paymentSaving ? 'Menyimpan…' : 'Simpan Rekening'}
                  </button>
                </form>
              </section>
              <section className="settings-panel settings-visibility-panel">
                <div className="settings-visibility-heading">
                  <h2>
                    <Eye size={20} />
                    Visibilitas Profil
                  </h2>
                  <div className="settings-visibility-control">
                    <button
                      type="button"
                      className="umkm-switch"
                      role="switch"
                      aria-label="Profil publik"
                      aria-checked={business.visibility === 'public'}
                      disabled={blocked}
                      onClick={() => void changeVisibility()}
                    >
                      <span className="umkm-switch-thumb" />
                    </button>
                    <span>
                      {visibilityBusy
                        ? 'Menyimpan…'
                        : business.visibility === 'public'
                          ? 'Publik'
                          : 'Privat'}
                    </span>
                  </div>
                </div>
                <p>
                  {business.visibility === 'public'
                    ? 'Profil dapat ditemukan melalui direktori UMKM. Lokasi tampil di peta jika titik publik telah diatur.'
                    : 'Profil disembunyikan dari direktori dan peta UMKM.'}
                </p>
                {visibilityError && <Notice error>{visibilityError}</Notice>}
              </section>
              <footer className="settings-save-bar">
                {feedback && <Notice error={feedback.error}>{feedback.text}</Notice>}
                <div>
                  <button
                    type="button"
                    className="button outline"
                    disabled={blocked}
                    onClick={() => {
                      setDraft(draftFrom(business));
                      setSearchActive(false);
                      setLocationPreview(false);
                      detectedTerm.current = '';
                      setFeedback(undefined);
                    }}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    form={formID}
                    className="button primary"
                    disabled={blocked}
                  >
                    <Save size={16} />
                    {saving ? 'Menyimpan…' : 'Simpan Perubahan'}
                  </button>
                </div>
              </footer>
            </aside>
          </div>
          {mapOpen && (
            <ConsignmentDialog
              className="settings-map-dialog"
              title="Atur Titik Peta"
              onClose={() => setMapOpen(false)}
            >
              <p>
                Pilih titik perkiraan di sekitar lokasi usaha. Alamat dan titik tampil di profil
                publik.
              </p>
              <Suspense fallback={<Notice>Memuat peta…</Notice>}>
                <LocationMap
                  point={mapPoint}
                  onChange={setMapPoint}
                />
              </Suspense>
              <p className="settings-map-coordinates">
                {mapPoint
                  ? `${mapPoint.latitude.toFixed(5)}, ${mapPoint.longitude.toFixed(5)}`
                  : 'Titik lokasi belum dipilih. Profil tidak akan ditampilkan di peta.'}
              </p>
              <div className="settings-map-actions">
                <button
                  type="button"
                  className="button ghost"
                  onClick={() => setMapPoint(null)}
                >
                  Hapus titik
                </button>
                <button
                  type="button"
                  className="button outline"
                  onClick={() => setMapOpen(false)}
                >
                  Batal
                </button>
                <button
                  type="button"
                  className="button primary"
                  onClick={() => {
                    setDraft({ ...draft, point: mapPoint });
                    detectedTerm.current = addressTerm;
                    setSearchActive(false);
                    setLocationPreview(Boolean(mapPoint));
                    setMapOpen(false);
                  }}
                >
                  Gunakan Titik
                </button>
              </div>
            </ConsignmentDialog>
          )}
        </>
      )}
      {confirmDialog}
    </div>
  );
}
