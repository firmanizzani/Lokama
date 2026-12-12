import { WorkspaceRouteState } from '../workspace/WorkspaceRouteState';
import { ChangePasswordForm } from '../auth/ChangePasswordForm';
import { InventoryWorkspace } from '../inventory/InventoryWorkspace';
import { WorkspacePageHeading } from '../workspace/WorkspacePageHeading';
import { readRegistrationDraft, RegistrationFinish } from '../auth/RegistrationPage';
import {
  CatalogImage,
  ImageFileField,
  ProfileImageEditor,
  saveImage,
} from '../../shared/components/Media';
import { type FormEvent, useEffect, useRef, useState, lazy } from 'react';
import { Archive, MoreHorizontal, Package, Plus, ShieldCheck, Store } from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, money, type Account, type OwnedBusiness, type Product } from '../../shared/lib/api';
import { supabase, useAccount, useSession } from '../auth/session';
import { Notice } from '../../shared/components/Notice';
import { preloadWorkspaceData, WorkspaceFrame } from '../workspace/WorkspaceFrame';
import { WorkspaceOverview } from '../workspace/WorkspaceOverview';
import { CategorySelect } from '../../shared/components/CategorySelect';
import { TradeWorkspace } from '../partnerships/TradeWorkspace';
import { SalesWorkspace, type SalesSection } from '../sales/SalesWorkspace';
import { ExceptionsWorkspace, type ExceptionSection } from '../inventory/ExceptionsWorkspace';
import type { InsightSection } from '../insights/InsightWorkspace';

const ChatWorkspace = lazy(() =>
  import('../workspace/ChatWorkspace').then((module) => ({ default: module.ChatWorkspace })),
);
const InsightWorkspace = lazy(() =>
  import('../insights/InsightWorkspace').then((m) => ({ default: m.InsightWorkspace })),
);
const ExpansionWorkspace = lazy(() =>
  import('../expansion/ExpansionWorkspace').then((m) => ({ default: m.ExpansionWorkspace })),
);
const NotificationsWorkspace = lazy(() =>
  import('../platform/PlatformPages').then((m) => ({ default: m.NotificationsWorkspace })),
);
const SupportCenter = lazy(() =>
  import('../support/SupportCenter').then((m) => ({ default: m.SupportCenter })),
);

const errorText = (error: unknown) =>
  error instanceof Error ? error.message : 'Permintaan gagal. Coba lagi.';

function ProfileForm({
  business,
  token,
  userID,
}: {
  business?: OwnedBusiness;
  token: string;
  userID: string;
}) {
  const query = useQueryClient();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const requestKey = useRef({ payload: '', key: '' });

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const core = {
      name: String(form.get('name')).trim(),
      city: String(form.get('city')).trim(),
      description: String(form.get('description')).trim(),
      owner_name: String(form.get('owner_name') || '').trim(),
      owner_phone: String(form.get('owner_phone') || '').trim(),
      owner_phone_visibility: String(form.get('owner_phone_visibility') || 'partners'),
      supplies_products: form.has('producer'),
      accepts_consignment: form.has('retailer'),
    };
    if (!core.supplies_products && !core.accepts_consignment) {
      setError('Pilih minimal satu jenis kemitraan.');
      return;
    }
    setPending(true);
    setError('');
    setMessage('');
    try {
      if (business) {
        const latitude = String(form.get('latitude') || '').trim(),
          longitude = String(form.get('longitude') || '').trim();
        if (Boolean(latitude) !== Boolean(longitude))
          throw new Error('Isi kedua koordinat atau kosongkan keduanya.');
        const body = {
          ...core,
          category: form.get('category'),
          street_address: String(form.get('street_address') || '').trim(),
          expected_version: business.version,
          public_latitude: latitude ? Number(latitude) : null,
          public_longitude: longitude ? Number(longitude) : null,
        };
        await api('/businesses/me', { method: 'PATCH', body, token });
        setMessage('Profil usaha tersimpan.');
      } else {
        const payload = JSON.stringify(core);
        if (requestKey.current.payload !== payload)
          requestKey.current = { payload, key: crypto.randomUUID() };
        await api('/businesses', {
          method: 'POST',
          body: core,
          token,
          key: requestKey.current.key,
        });
      }
      await Promise.all([
        query.invalidateQueries({ queryKey: ['account', userID] }),
        query.invalidateQueries({ queryKey: ['discovery'] }),
        query.invalidateQueries({ queryKey: ['business-contact'] }),
      ]);
      if (!business) navigate('/app', { replace: true });
    } catch (error) {
      setError(errorText(error));
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      className="form-stack editor"
      onSubmit={save}
    >
      {business && <h2 id="umkm-profile-title">Profil usaha</h2>}
      <div className="form-grid">
        <label>
          Nama usaha
          <input
            name="name"
            required
            minLength={2}
            maxLength={90}
            defaultValue={business?.name}
          />
        </label>
        <label>
          Kota atau kabupaten
          <input
            name="city"
            required
            minLength={2}
            maxLength={70}
            defaultValue={business?.city}
          />
        </label>
      </div>
      <fieldset>
        <legend>Kontak pemilik</legend>
        <div className="form-grid">
          <label>
            Nama pemilik
            <input
              name="owner_name"
              autoComplete="name"
              maxLength={90}
              defaultValue={business?.owner_name ?? ''}
              placeholder="Nama lengkap pemilik usaha"
            />
          </label>
          <label>
            Nomor telepon pemilik
            <input
              name="owner_phone"
              type="tel"
              autoComplete="tel"
              inputMode="numeric"
              maxLength={13}
              pattern="(?:08[0-9]{5,10}|628[0-9]{5,10})"
              title="Gunakan 08 maksimal 12 digit atau 62 maksimal 13 digit."
              onChange={(event) => {
                event.currentTarget.value = event.currentTarget.value.replace(/\D/g, '');
              }}
              onBlur={(event) => {
                if (event.currentTarget.value.startsWith('08')) {
                  event.currentTarget.value = '62' + event.currentTarget.value.slice(1);
                }
              }}
              defaultValue={business?.owner_phone ?? ''}
              placeholder="6281581238231"
            />
          </label>
        </div>
        <label>
          Siapa yang dapat melihat nomor telepon?
          <select
            name="owner_phone_visibility"
            defaultValue={business?.owner_phone_visibility ?? 'partners'}
          >
            <option value="partners">Hanya mitra aktif</option>
            <option value="public">Semua pengunjung profil</option>
          </select>
        </label>
        <p>
          Nomor disimpan dalam format 62, maksimal 13 digit. Nama pemilik tampil di profil usaha.
        </p>
      </fieldset>
      <label>
        Deskripsi usaha
        <textarea
          name="description"
          maxLength={500}
          rows={4}
          defaultValue={business?.description}
        />
      </label>
      <fieldset>
        <legend>Jenis kemitraan</legend>
        <label className="check">
          <input
            name="producer"
            type="checkbox"
            defaultChecked={business?.supplies_products}
          />{' '}
          Menitipkan produk ke toko
        </label>
        <label className="check">
          <input
            name="retailer"
            type="checkbox"
            defaultChecked={business?.accepts_consignment}
          />{' '}
          Menerima titipan dari produsen
        </label>
      </fieldset>
      {business && (
        <>
          <CategorySelect
            name="category"
            defaultValue={business.category || 'lainnya'}
            optional={false}
          />
          <fieldset>
            <legend>Lokasi usaha</legend>
            <label>
              Nama jalan (privat)
              <input
                name="street_address"
                defaultValue={business.street_address ?? ''}
                minLength={3}
                maxLength={180}
              />
            </label>
            <p>
              Kosongkan keduanya untuk menyembunyikan titik dari peta. Gunakan titik umum di sekitar
              wilayah usaha.
            </p>
            <div className="form-grid">
              <label>
                Lintang
                <input
                  name="latitude"
                  type="number"
                  min={-11.5}
                  max={6.1}
                  step="any"
                  defaultValue={business.public_latitude ?? ''}
                />
              </label>
              <label>
                Bujur
                <input
                  name="longitude"
                  type="number"
                  min={94.8}
                  max={141.2}
                  step="any"
                  defaultValue={business.public_longitude ?? ''}
                />
              </label>
            </div>
          </fieldset>
        </>
      )}
      {error && <Notice error>{error}</Notice>}
      {message && <Notice>{message}</Notice>}
      <button
        className="button primary"
        type="submit"
        disabled={pending}
      >
        {pending ? 'Menyimpan…' : business ? 'Simpan profil' : 'Simpan profil privat'}
      </button>
    </form>
  );
}

function ProductEditor({
  product,
  token,
  close,
}: {
  product?: Product;
  token: string;
  close: () => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [remove, setRemove] = useState(false);
  const query = useQueryClient();
  const saved = useRef<{ product: Product; details: string } | null>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    nameInput.current?.focus();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const details = {
      name: fields.get('name'),
      sku: fields.get('sku'),
      unit: fields.get('unit'),
      category: fields.get('category'),
      price_amount: Number(fields.get('price_amount')),
      visibility: fields.get('visibility'),
    };
    const fingerprint = JSON.stringify(details);
    setError('');
    setPending(true);
    let savedDetails = false;
    try {
      if (saved.current?.details !== fingerprint) {
        const current = saved.current?.product ?? product;
        const response = await api<Product>(current ? '/products/' + current.id : '/products', {
          method: current ? 'PATCH' : 'POST',
          token,
          body: { ...details, expected_version: current?.version || 0 },
        });
        saved.current = { product: response.data, details: fingerprint };
      }
      savedDetails = true;
      if (file || remove)
        await saveImage('/products/' + saved.current.product.id + '/image', token, file);
      close();
    } catch (error) {
      setError((savedDetails ? 'Detail produk sudah tersimpan. ' : '') + errorText(error));
    } finally {
      if (savedDetails)
        await Promise.all([
          query.invalidateQueries({ queryKey: ['own-products'] }),
          query.invalidateQueries({
            queryKey: ['trade'],
            predicate: (entry) => entry.queryKey[2] === '/products' || entry.queryKey[2] === 'pos',
          }),
          query.invalidateQueries({ queryKey: ['discovery'] }),
        ]);
      setPending(false);
    }
  }
  return (
    <form
      className="form-stack editor"
      onSubmit={submit}
    >
      <div className="form-grid">
        <label>
          Nama produk
          <input
            name="name"
            ref={nameInput}
            required
            minLength={2}
            maxLength={90}
            defaultValue={product?.name}
          />
        </label>
        <label>
          SKU
          <input
            name="sku"
            required
            maxLength={40}
            defaultValue={product?.sku}
          />
        </label>
      </div>
      <div className="form-grid">
        <CategorySelect
          name="category"
          defaultValue={product?.category || 'lainnya'}
          optional={false}
        />
        <label>
          Satuan
          <input
            name="unit"
            maxLength={20}
            placeholder="Contoh kotak"
            required
            defaultValue={product?.unit}
          />
        </label>
      </div>
      <div className="form-grid">
        <label>
          Harga jual sendiri (Rp)
          <input
            name="price_amount"
            type="number"
            required
            min={0}
            max={1000000000}
            step={1}
            defaultValue={product?.price_amount}
          />
        </label>
        <label>
          Visibilitas
          <select
            name="visibility"
            defaultValue={product?.visibility || 'public'}
          >
            <option value="public">Tampilkan produk dan harga di katalog</option>
            <option value="private">Privat</option>
          </select>
        </label>
      </div>
      {product?.image_id && !file && (
        <CatalogImage
          kind="product"
          imageID={product.image_id}
          token={token}
          className="profile-image-preview"
          alt="Foto produk saat ini"
        />
      )}
      <ImageFileField
        file={file}
        setFile={(next) => {
          setFile(next);
          if (next) setRemove(false);
        }}
        noun="Foto produk (opsional)"
        disabled={pending}
      />
      {product?.image_id && !file && (
        <label className="check">
          <input
            type="checkbox"
            checked={remove}
            onChange={(event) => setRemove(event.target.checked)}
            disabled={pending}
          />{' '}
          Hapus foto produk saat disimpan
        </label>
      )}
      {error && <Notice error>{error}</Notice>}
      <div className="actions">
        <button
          className="button primary"
          disabled={pending}
        >
          {pending ? 'Menyimpan…' : 'Simpan produk'}
        </button>
        <button
          className="button outline"
          type="button"
          disabled={pending}
          onClick={close}
        >
          Batal
        </button>
      </div>
    </form>
  );
}

function Products({ token, userID }: { token: string; userID: string }) {
  const [selected, setSelected] = useState<Product | null | undefined>();
  const [cursor, setCursor] = useState('');
  const [archiving, setArchiving] = useState('');
  const [error, setError] = useState('');
  const query = useQueryClient();
  const products = useQuery({
    queryKey: ['own-products', userID, cursor],
    queryFn: ({ signal }) =>
      api<Product[]>('/products?' + new URLSearchParams({ cursor }), { token, signal }),
  });
  async function archive(product: Product) {
    if (!window.confirm('Arsipkan ' + product.name + ' dari katalog aktif?')) return;
    setArchiving(product.id);
    setError('');
    try {
      await api('/products/' + product.id + '/archive', {
        method: 'POST',
        token,
        body: { expected_version: product.version },
      });
      await Promise.all([
        query.invalidateQueries({ queryKey: ['own-products'] }),
        query.invalidateQueries({
          queryKey: ['trade'],
          predicate: (entry) => entry.queryKey[2] === '/products',
        }),
        query.invalidateQueries({ queryKey: ['discovery'] }),
      ]);
    } catch (error) {
      setError(errorText(error));
    } finally {
      setArchiving('');
    }
  }
  return (
    <>
      <div className="page-intro compact overview-title">
        <div>
          <WorkspacePageHeading>
            <h1>Produk</h1>
            <p>Kelola produk sendiri, harga jual, dan visibilitas di katalog mitra.</p>
          </WorkspacePageHeading>
        </div>
        <div className="workspace-page-actions product-page-actions">
          <button
            className="button primary"
            type="button"
            onClick={() => setSelected(null)}
          >
            <Plus
              size={17}
              aria-hidden="true"
            />{' '}
            Tambah produk
          </button>
        </div>
      </div>
      {products.isPending && <Notice>Memuat produk…</Notice>}
      {(products.isError || error) && <Notice error>{error || errorText(products.error)}</Notice>}
      <div className={selected === undefined ? 'products-layout' : 'products-layout has-editor'}>
        <div>
          {products.data?.data.length === 0 && <Notice>Belum ada produk di halaman ini.</Notice>}
          {!!products.data?.data.length && (
            <div className="workspace-table-frame">
              <table className="workspace-table">
                <caption className="sr-only">Daftar produk sendiri</caption>
                <thead>
                  <tr>
                    <th scope="col">Produk</th>
                    <th scope="col">Visibilitas</th>
                    <th
                      scope="col"
                      className="numeric"
                    >
                      Harga jual
                    </th>
                    <th scope="col">
                      <span className="sr-only">Aksi</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {products.data.data.map((product) => (
                    <tr key={product.id}>
                      <th scope="row">
                        <span className="product-table-identity">
                          <CatalogImage
                            kind="product"
                            imageID={product.image_id}
                            token={token}
                            className="catalog-thumbnail"
                            fallback={
                              <Package
                                size={16}
                                aria-hidden="true"
                              />
                            }
                          />
                          <span>
                            {product.name}
                            <small>
                              {product.sku || '—'} · {product.unit}
                            </small>
                          </span>
                        </span>
                      </th>
                      <td>
                        <span
                          className={
                            product.visibility === 'public' && !product.archived
                              ? 'status-pill positive'
                              : 'status-pill'
                          }
                        >
                          {product.archived
                            ? 'Diarsipkan'
                            : product.visibility === 'public'
                              ? 'Publik'
                              : 'Privat'}
                        </span>
                      </td>
                      <td className="numeric">{money.format(product.price_amount ?? 0)}</td>
                      <td>
                        {!product.archived && (
                          <div className="workspace-page-actions table-actions">
                            <button
                              className="text-link"
                              disabled={!!archiving}
                              type="button"
                              aria-label={'Edit ' + product.name}
                              onClick={() => setSelected(product)}
                            >
                              Edit
                            </button>
                            <button
                              className="product-more-button"
                              disabled={!!archiving}
                              type="button"
                              aria-label={'Aksi lainnya untuk ' + product.name}
                              title="Aksi lainnya"
                              popoverTarget={'product-actions-' + product.id}
                              onClick={(event) => {
                                const bounds = event.currentTarget.getBoundingClientRect();
                                const popover = document.getElementById(
                                  'product-actions-' + product.id,
                                );
                                if (popover) {
                                  popover.style.top =
                                    Math.max(
                                      8,
                                      Math.min(bounds.bottom + 4, window.innerHeight - 64),
                                    ) + 'px';
                                  popover.style.left = Math.max(8, bounds.right - 160) + 'px';
                                }
                              }}
                            >
                              <MoreHorizontal
                                size={19}
                                aria-hidden="true"
                              />
                            </button>
                            <div
                              id={'product-actions-' + product.id}
                              className="product-actions-popover"
                              popover="auto"
                            >
                              <button
                                type="button"
                                disabled={!!archiving}
                                aria-label={'Arsipkan ' + product.name}
                                onClick={(event) => {
                                  event.currentTarget
                                    .closest<HTMLElement>('[popover]')
                                    ?.hidePopover();
                                  void archive(product);
                                }}
                              >
                                <Archive
                                  size={16}
                                  aria-hidden="true"
                                />
                                Arsipkan
                              </button>
                            </div>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="workspace-page-actions product-pagination">
            {cursor && (
              <button
                className="button outline"
                onClick={() => setCursor('')}
              >
                Halaman awal
              </button>
            )}
            {products.data?.meta.next_cursor && (
              <button
                className="button outline"
                onClick={() => setCursor(products.data!.meta.next_cursor!)}
              >
                Halaman berikutnya
              </button>
            )}
          </div>
        </div>
        {selected !== undefined && (
          <ProductEditor
            key={selected?.id || 'new'}
            product={selected || undefined}
            token={token}
            close={() => setSelected(undefined)}
          />
        )}
      </div>
    </>
  );
}

export function AccountArea({
  section,
}: {
  section:
    | 'onboarding'
    | 'home'
    | 'products'
    | 'settings'
    | 'opportunities'
    | 'partnerships'
    | 'stock'
    | 'shipments'
    | SalesSection
    | ExceptionSection
    | InsightSection
    | 'expansion'
    | 'chat'
    | 'notifications'
    | 'support';
}) {
  const { session, loading, recovery } = useSession();
  const account = useAccount();
  const query = useQueryClient();
  const location = useLocation();
  const showSecurity = new URLSearchParams(location.search).get('bagian') === 'keamanan';
  const [error, setError] = useState('');
  const [publishing, setPublishing] = useState(false);
  useEffect(() => {
    if (!session || recovery || !account.isPending) return;
    preloadWorkspaceData(query, location.pathname, session.access_token, session.user.id);
  }, [account.isPending, location.pathname, query, recovery, session]);

  if (loading)
    return section === 'onboarding' ? <Notice>Menyiapkan akun…</Notice> : <WorkspaceRouteState />;
  if (recovery)
    return (
      <Navigate
        to="/atur-kata-sandi"
        replace
      />
    );
  if (!session)
    return (
      <Navigate
        to={'/masuk?' + new URLSearchParams({ next: location.pathname + location.search })}
        replace
      />
    );
  const token = session.access_token;
  if (account.isPending)
    return section === 'onboarding' ? <Notice>Menyiapkan profil…</Notice> : <WorkspaceRouteState />;
  if (account.isError)
    return (
      <div className="container section">
        <Notice error>{errorText(account.error)}</Notice>
        <button
          className="button outline"
          onClick={() => void account.refetch()}
        >
          Coba lagi
        </button>{' '}
        <button
          className="button ghost"
          onClick={() => void supabase?.auth.signOut()}
        >
          Keluar
        </button>
      </div>
    );
  const business = account.data.business;
  const userID = session.user.id;
  if (account.data.role === 'capital_partner')
    return (
      <Navigate
        to="/mitra-modal"
        replace
      />
    );
  if (account.data.role === 'admin')
    return (
      <Navigate
        to="/admin"
        replace
      />
    );
  if (!business && section !== 'onboarding')
    return (
      <Navigate
        to="/onboarding"
        replace
      />
    );
  if (business && section === 'onboarding')
    return (
      <Navigate
        to="/app"
        replace
      />
    );
  const registration = readRegistrationDraft(session.user.user_metadata.lokama_registration);
  if (!business && registration)
    return (
      <RegistrationFinish
        draft={registration}
        token={token}
        userID={userID}
      />
    );
  if (!business)
    return (
      <section className="container section editor-page">
        <div className="page-intro compact">
          <h1>Buat profil usaha</h1>
          <p>Profilmu tersimpan privat sampai kamu memilih untuk menerbitkannya.</p>
        </div>
        <ProfileForm
          token={token}
          userID={userID}
        />
      </section>
    );

  async function publish() {
    if (!business) return;
    const makePublic = business.visibility === 'private';
    if (
      !window.confirm(
        makePublic
          ? 'Publikasikan profil ini agar tampil di direktori?'
          : 'Sembunyikan profil usaha dari direktori dan peta?',
      )
    )
      return;
    setPublishing(true);
    setError('');
    try {
      await api('/businesses/me/' + (makePublic ? 'publish' : 'hide'), {
        method: 'POST',
        token,
        body: { expected_version: business.version },
      });
      await Promise.all([
        query.invalidateQueries({ queryKey: ['account', userID] }),
        query.invalidateQueries({ queryKey: ['discovery'] }),
      ]);
    } catch (error) {
      setError(errorText(error));
    } finally {
      setPublishing(false);
    }
  }

  return (
    <WorkspaceFrame
      heading={
        section === 'home' ? (
          <>
            <h1>Dashboard</h1>
            <p>Pantau penjualan, stok, dan aktivitas {business.name}.</p>
          </>
        ) : undefined
      }
    >
      {section === 'stock' || section === 'expiry' || section === 'reconciliation' ? (
        <InventoryWorkspace
          token={token}
          accountID={userID}
        />
      ) : section === 'expansion' ? (
        <ExpansionWorkspace
          token={token}
          accountID={userID}
        />
      ) : section === 'chat' ? (
        <ChatWorkspace
          token={token}
          accountID={userID}
        />
      ) : section === 'notifications' ? (
        <NotificationsWorkspace
          token={token}
          accountID={userID}
        />
      ) : section === 'support' ? (
        <>
          <div className="workspace-page-header">
            <WorkspacePageHeading>
              <h1>Pusat Bantuan</h1>
              <p>Ajukan tiket bantuan ke admin atau laporkan pelanggaran profil UMKM.</p>
            </WorkspacePageHeading>
          </div>
          <SupportCenter
            token={token}
            accountID={userID}
          />
        </>
      ) : section === 'reports' ||
        section === 'health' ||
        section === 'recommendations' ||
        section === 'supply' ||
        section === 'assistant' ? (
        <InsightWorkspace
          section={section}
          token={token}
          accountID={userID}
        />
      ) : section === 'returns' || section === 'corrections' ? (
        <ExceptionsWorkspace
          section={section}
          token={token}
          accountID={userID}
        />
      ) : section === 'cashier' ||
        section === 'sales' ||
        section === 'receipt' ||
        section === 'settlement' ? (
        <SalesWorkspace
          section={section}
          token={token}
          accountID={userID}
        />
      ) : section === 'products' ? (
        <Products
          token={token}
          userID={userID}
        />
      ) : section === 'opportunities' || section === 'partnerships' || section === 'shipments' ? (
        <TradeWorkspace
          section={section}
          token={token}
          accountID={userID}
        />
      ) : section === 'settings' ? (
        <>
          <div className="page-intro compact">
            <WorkspacePageHeading>
              <h1>Pengaturan</h1>
              <p>Kelola profil usaha dan keamanan akun Lokama.</p>
            </WorkspacePageHeading>
          </div>
          <div className="umkm-settings">
            <nav
              className="editor umkm-settings-nav"
              aria-label="Bagian pengaturan"
            >
              <Link
                to="/app/pengaturan"
                aria-current={!showSecurity ? 'page' : undefined}
              >
                <Store
                  size={17}
                  aria-hidden="true"
                />
                Profil usaha
              </Link>
              <Link
                to="?bagian=keamanan"
                aria-current={showSecurity ? 'page' : undefined}
              >
                <ShieldCheck
                  size={17}
                  aria-hidden="true"
                />
                Keamanan akun
              </Link>
            </nav>
            <div className="umkm-settings-content">
              <section
                hidden={showSecurity}
                aria-labelledby="umkm-profile-title"
              >
                <div className="operations-layout">
                  <ProfileForm
                    key={business.id}
                    token={token}
                    userID={userID}
                    business={business}
                  />
                  <div className="umkm-settings-aside">
                    <ProfileImageEditor
                      token={token}
                      imageID={business.image_id}
                      onChange={(imageID) => {
                        query.setQueryData<Account>(['account', userID], (current) =>
                          current?.business
                            ? { ...current, business: { ...current.business, image_id: imageID } }
                            : current,
                        );
                        void query.invalidateQueries({ queryKey: ['discovery'] });
                      }}
                    />
                    <section
                      className="editor form-stack umkm-visibility-card"
                      aria-labelledby="umkm-visibility-title"
                    >
                      <div className="umkm-visibility-header">
                        <h2 id="umkm-visibility-title">Visibilitas profil</h2>
                        <div className="umkm-visibility-control">
                          <span
                            className={
                              business.visibility === 'public'
                                ? 'umkm-visibility-state is-public'
                                : 'umkm-visibility-state'
                            }
                          >
                            {publishing
                              ? 'Menyimpan…'
                              : business.visibility === 'public'
                                ? 'Publik'
                                : 'Privat'}
                          </span>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={business.visibility === 'public'}
                            aria-labelledby="umkm-visibility-title"
                            className="umkm-switch"
                            onClick={() => void publish()}
                            disabled={publishing}
                          >
                            <span
                              className="umkm-switch-thumb"
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                      </div>
                      <p>
                        {business.visibility === 'public'
                          ? 'Profil tampil di direktori dan peta UMKM.'
                          : 'Profil disembunyikan. Aktifkan agar calon mitra dapat menemukan usahamu.'}
                      </p>
                      {error && <Notice error>{error}</Notice>}
                    </section>
                  </div>
                </div>
              </section>
              <section
                className="editor umkm-settings-security"
                hidden={!showSecurity}
                aria-labelledby="umkm-security-title"
              >
                <h2 id="umkm-security-title">Keamanan akun</h2>
                {session.user.email && <p>Email akun: {session.user.email}</p>}
                <ChangePasswordForm />
              </section>
            </div>
          </div>
        </>
      ) : (
        <WorkspaceOverview
          token={token}
          accountID={userID}
        />
      )}
    </WorkspaceFrame>
  );
}
