import { WorkspaceRouteState } from '../workspace/WorkspaceRouteState';
import { BusinessSettings } from './BusinessSettings';
import { InventoryWorkspace } from '../inventory/InventoryWorkspace';
import { WorkspacePageHeading } from '../workspace/WorkspacePageHeading';
import { readRegistrationDraft, RegistrationFinish } from '../auth/RegistrationPage';
import { CatalogImage, ImageFileField, saveImage } from '../../shared/components/Media';
import { type FormEvent, useEffect, useMemo, useRef, useState, lazy } from 'react';
import { Archive, MoreHorizontal, Package, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, money, type OwnedBusiness, type Product } from '../../shared/lib/api';
import { usePrivate } from '../../shared/hooks/usePrivate';
import { supabase, useAccount, useSession } from '../auth/session';
import { Notice } from '../../shared/components/Notice';
import { LoadingRows } from '../../shared/components/DashboardSkeleton';
import { useConfirmDialog } from '../../shared/components/ConfirmDialog';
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
          public_street_address: String(form.get('public_street_address') || '').trim(),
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
              Nama jalan di peta
              <input
                name="public_street_address"
                defaultValue={business.public_street_address ?? ''}
                minLength={3}
                maxLength={180}
                placeholder="Nama jalan dan kawasan usaha"
              />
            </label>
            <label>
              Alamat lengkap (privat)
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

const stockFormat = new Intl.NumberFormat('id-ID');

function Products({ token, userID }: { token: string; userID: string }) {
  const [selected, setSelected] = useState<Product | null | undefined>();
  const [cursor, setCursor] = useState('');
  const [busyID, setBusyID] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const { confirm, dialog: confirmDialog } = useConfirmDialog();
  const query = useQueryClient();
  const products = useQuery({
    queryKey: ['own-products', userID, cursor],
    queryFn: ({ signal }) =>
      api<Product[]>('/products?' + new URLSearchParams({ cursor }), { token, signal }),
  });
  const inventory = usePrivate<{
    own: Array<{ product_id?: string; available_quantity: number }>;
  }>('/inventory/balances', token, userID);
  const stockByProduct = useMemo(() => {
    const map = new Map<string, { total: number; batches: number }>();
    for (const batch of inventory.data?.own ?? []) {
      if (!batch.product_id) continue;
      const existing = map.get(batch.product_id);
      if (existing) {
        existing.total += batch.available_quantity;
        existing.batches += 1;
      } else {
        map.set(batch.product_id, {
          total: batch.available_quantity,
          batches: 1,
        });
      }
    }
    return map;
  }, [inventory.data]);
  async function invalidateProducts() {
    await Promise.all([
      query.invalidateQueries({ queryKey: ['own-products'] }),
      query.invalidateQueries({
        queryKey: ['trade'],
        predicate: (entry) =>
          entry.queryKey[2] === '/products' ||
          entry.queryKey[2] === 'pos' ||
          entry.queryKey[2] === '/inventory/balances',
      }),
      query.invalidateQueries({ queryKey: ['discovery'] }),
    ]);
  }
  async function archive(product: Product) {
    const ok = await confirm({
      title: 'Arsipkan produk?',
      message: `Produk "${product.name}" akan disembunyikan dari katalog aktif dan tetap bisa dimunculkan kembali kapan saja.`,
      confirmLabel: 'Arsipkan',
    });
    if (!ok) return;
    setBusyID(product.id);
    setError('');
    setNotice('');
    try {
      await api('/products/' + product.id + '/archive', {
        method: 'POST',
        token,
        body: { expected_version: product.version },
      });
      if (selected?.id === product.id) setSelected(undefined);
      await invalidateProducts();
      setNotice('Produk ' + product.name + ' diarsipkan.');
    } catch (error) {
      setError(errorText(error));
    } finally {
      setBusyID('');
    }
  }
  async function restore(product: Product) {
    setBusyID(product.id);
    setError('');
    setNotice('');
    try {
      await api('/products/' + product.id + '/restore', {
        method: 'POST',
        token,
        body: { expected_version: product.version, visibility: 'public' },
      });
      await invalidateProducts();
      setNotice('Produk ' + product.name + ' dimunculkan kembali di katalog.');
    } catch (error) {
      setError(errorText(error));
    } finally {
      setBusyID('');
    }
  }
  async function remove(product: Product) {
    const ok = await confirm({
      title: 'Hapus produk permanen?',
      message: `Produk "${product.name}" akan dihapus permanen beserta fotonya. Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: 'Hapus produk',
      danger: true,
    });
    if (!ok) return;
    setBusyID(product.id);
    setError('');
    setNotice('');
    try {
      const params = product.version
        ? '?' + new URLSearchParams({ expected_version: String(product.version) })
        : '';
      await api('/products/' + product.id + params, {
        method: 'DELETE',
        token,
      });
      if (selected?.id === product.id) setSelected(undefined);
      await invalidateProducts();
      setNotice('Produk ' + product.name + ' berhasil dihapus.');
    } catch (error) {
      setError(errorText(error));
    } finally {
      setBusyID('');
    }
  }
  return (
    <>
      <div className="page-intro compact overview-title">
        <div>
          <WorkspacePageHeading>
            <h1>Produk</h1>
            <p>Kelola produk sendiri, total stok, harga jual, dan visibilitas di katalog mitra.</p>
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
      {products.isPending && (
        <div className="loading-skeleton-panel">
          <LoadingRows />
        </div>
      )}
      {(products.isError || error) && (
        <Notice
          error
          onClose={error ? () => setError('') : undefined}
        >
          {error || errorText(products.error)}
        </Notice>
      )}
      {notice && !error && <Notice onClose={() => setNotice('')}>{notice}</Notice>}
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
                      Stok
                    </th>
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
                  {products.data.data.map((product) => {
                    const stockInfo = stockByProduct.get(product.id);
                    const stockTotal = stockInfo?.total ?? 0;
                    const lowStock = !product.archived && stockTotal <= 5;
                    return (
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
                              product.archived
                                ? 'status-pill neutral'
                                : product.visibility === 'public'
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
                        <td className="numeric">
                          {inventory.isPending || inventory.isError ? (
                            '—'
                          ) : (
                            <span className="product-stock-cell">
                              <strong
                                className={
                                  lowStock ? 'product-stock-value is-low' : 'product-stock-value'
                                }
                              >
                                {stockFormat.format(stockTotal)} {product.unit}
                              </strong>
                              {stockInfo && stockInfo.batches > 1 && (
                                <small>{stockInfo.batches} batch</small>
                              )}
                            </span>
                          )}
                        </td>
                        <td className="numeric">{money.format(product.price_amount ?? 0)}</td>
                        <td>
                          <div className="workspace-page-actions table-actions">
                            {product.archived ? (
                              <button
                                className="text-link"
                                disabled={!!busyID}
                                type="button"
                                aria-label={'Munculkan kembali ' + product.name}
                                onClick={() => void restore(product)}
                              >
                                Munculkan
                              </button>
                            ) : (
                              <button
                                className="text-link"
                                disabled={!!busyID}
                                type="button"
                                aria-label={'Edit ' + product.name}
                                onClick={() => setSelected(product)}
                              >
                                Edit
                              </button>
                            )}
                            <button
                              className="product-more-button"
                              disabled={!!busyID}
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
                                      Math.min(bounds.bottom + 4, window.innerHeight - 104),
                                    ) + 'px';
                                  popover.style.left = Math.max(8, bounds.right - 176) + 'px';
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
                              {product.archived ? (
                                <button
                                  type="button"
                                  disabled={!!busyID}
                                  aria-label={'Munculkan kembali ' + product.name}
                                  onClick={(event) => {
                                    event.currentTarget
                                      .closest<HTMLElement>('[popover]')
                                      ?.hidePopover();
                                    void restore(product);
                                  }}
                                >
                                  <RotateCcw
                                    size={16}
                                    aria-hidden="true"
                                  />
                                  Munculkan kembali
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={!!busyID}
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
                              )}
                              <button
                                type="button"
                                className="is-danger"
                                disabled={!!busyID}
                                aria-label={'Hapus ' + product.name}
                                onClick={(event) => {
                                  event.currentTarget
                                    .closest<HTMLElement>('[popover]')
                                    ?.hidePopover();
                                  void remove(product);
                                }}
                              >
                                <Trash2
                                  size={16}
                                  aria-hidden="true"
                                />
                                Hapus
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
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
      {confirmDialog}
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
          <p>Profil Anda tersimpan privat sampai Anda memilih untuk menerbitkannya.</p>
        </div>
        <ProfileForm
          token={token}
          userID={userID}
        />
      </section>
    );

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
      {account.data.status === 'suspended' && (
        <Notice error>
          Akun Anda sedang dalam pembatasan sementara oleh admin: profil usaha disembunyikan dari
          direktori publik dan pengajuan kemitraan baru ditangguhkan. Fitur operasional dan Pusat
          Bantuan tetap dapat digunakan.
        </Notice>
      )}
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
          <WorkspacePageHeading>
            <h1>Pusat Bantuan</h1>
            <p>Ajukan tiket bantuan ke admin atau laporkan pelanggaran profil UMKM.</p>
          </WorkspacePageHeading>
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
          <WorkspacePageHeading>
            <h1>Pengaturan</h1>
            <p>Kelola profil usaha dan keamanan akun Lokama.</p>
          </WorkspacePageHeading>
          <BusinessSettings
            key={business.id}
            business={business}
            token={token}
            userID={userID}
            email={session.user.email}
          />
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
