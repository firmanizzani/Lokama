import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  FileText,
  Handshake,
  MapPin,
  MoreHorizontal,
  Package,
  Plus,
  Search,
  SlidersHorizontal,
  Store,
  Tag,
} from 'lucide-react';
import { api, money, type Business, type Product } from '../../shared/lib/api';
import { categoryLabel, fallbackCategories } from '../../shared/lib/categories';
import { usePrivate } from '../../shared/hooks/usePrivate';
import { useTradeAction } from '../../shared/hooks/useTradeAction';
import { CatalogImage } from '../../shared/components/Media';
import { Notice } from '../../shared/components/Notice';
import { LoadingRows } from '../../shared/components/DashboardSkeleton';
import { WorkspacePageHeading } from '../workspace/WorkspacePageHeading';
import { useAccount } from '../auth/session';
import type { PartnershipCardData } from './PartnershipCard';
import './partnership-pages.css';

export type PartnerSession = { token: string; accountID: string };
type Agreement = {
  id: string;
  revision: number;
  state: string;
  unit_sale_price: number;
  unit_settlement_price: number;
  min_quantity: number;
  settlement_due_days: number;
  delivery_terms: string;
  return_terms: string;
  loss_terms: string;
  ending_terms: string;
  acceptances: string[];
};
export type PartnerRecord = PartnershipCardData & {
  product_id: string;
  created_at: string;
  overdue_amount?: number;
  agreements: Agreement[];
};
type Application = {
  id: string;
  version: number;
  status: string;
  created_at: string;
  partner_name?: string;
  partner_slug?: string;
  partner_image_id?: string;
  partner_category?: string;
  producer_name: string;
  retailer_name: string;
  producer_id: string;
  retailer_id: string;
  product_name: string;
  category?: string;
  quantity: number;
  unit?: string;
  schedule: string;
  note: string;
  viewer_id: string;
  initiated_by: string;
  comments: { author_id: string; body: string; created_at: string }[];
};
type Opportunity = {
  id: string;
  business_name: string;
  business_slug: string;
  business_image_id?: string;
  title: string;
  category: string;
  region: string;
  quantity: number;
  unit: string;
  schedule: string;
  requirements: string;
  seeking: 'producer' | 'retailer';
};
type Recommendation = Business & {
  estimated_km?: number;
  same_city: boolean;
  category_matches: boolean;
  stated_quantity?: number;
  schedule?: string;
};
export const partnerDetailURL = (slug: string, id?: string) =>
  '/app/kemitraan?' +
  new URLSearchParams({ view: 'detail', partner: slug, ...(id ? { partnership: id } : {}) });
const date = (value: string) =>
  new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
const applicationLabels: Record<string, string> = {
  pending: 'Menunggu',
  accepted: 'Disetujui',
  rejected: 'Ditolak',
  withdrawn: 'Ditarik',
};

export function PartnerPageHeading({
  title = 'Kemitraan',
  subtitle = 'Kelola jaringan mitra, pengajuan, dan kesepakatan usaha Anda.',
}: {
  title?: string;
  subtitle?: string;
}) {
  return (
    <WorkspacePageHeading>
      <h1>{title}</h1>
      <p>{subtitle}</p>
    </WorkspacePageHeading>
  );
}
export function PartnerAvatar({ name, imageID }: { name: string; imageID?: string | null }) {
  return (
    <CatalogImage
      kind="profile"
      imageID={imageID}
      className="partner-page-avatar"
      alt={`Foto usaha ${name}`}
      fallback={
        <Store
          size={25}
          aria-hidden="true"
        />
      }
    />
  );
}
export function PartnerPageState({
  loading,
  error,
  retry,
  empty,
  children,
  message = 'Belum ada data untuk pilihan ini.',
}: {
  loading: boolean;
  error: Error | null;
  retry: () => void;
  empty?: boolean;
  children: ReactNode;
  message?: string;
}) {
  if (loading)
    return (
      <div className="loading-skeleton-panel">
        <LoadingRows />
      </div>
    );
  if (error)
    return (
      <>
        <Notice error>{error.message}</Notice>
        <button
          type="button"
          className="button outline"
          onClick={retry}
        >
          Coba lagi
        </button>
      </>
    );
  if (empty) return <Notice>{message}</Notice>;
  return <>{children}</>;
}
function SearchField({ value, change }: { value: string; change: (value: string) => void }) {
  return (
    <label className="partner-page-search">
      <Search
        size={18}
        aria-hidden="true"
      />
      <span className="partner-sr-only">Cari nama mitra, produk, atau kategori</span>
      <input
        type="search"
        value={value}
        onChange={(event) => change(event.target.value)}
        placeholder="Cari nama mitra, produk, atau kategori..."
      />
    </label>
  );
}

export function PartnershipApplications({ token, accountID }: PartnerSession) {
  const query = usePrivate<Application[]>('/applications', token, accountID);
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const filter = params.get('status') || 'all';
  const [opened, setOpened] = useState('');
  const action = useTradeAction(token);
  const items = query.data?.filter(
    (a) =>
      (filter === 'all' ||
        a.status === filter ||
        (filter === 'incoming' && a.initiated_by !== a.viewer_id) ||
        (filter === 'outgoing' && a.initiated_by === a.viewer_id)) &&
      `${a.partner_name || a.producer_name + ' ' + a.retailer_name} ${a.product_name} ${categoryLabel(a.partner_category || a.category)}`
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  return (
    <>
      <PartnerPageHeading />
      {params.get('sent') === '1' && (
        <Notice>
          Pengajuan berhasil dikirim. Pantau tanggapan calon mitra pada daftar di bawah.
        </Notice>
      )}
      {action.feedback}
      <section className="partner-page-section partnership-panel">
        <h2>Daftar Pengajuan</h2>
        <div className="partner-page-toolbar">
          <SearchField
            value={search}
            change={setSearch}
          />
          <label>
            <span className="partner-sr-only">Jenis pengajuan</span>
            <select
              value={filter}
              onChange={(event) =>
                setParams((previous) => {
                  const next = new URLSearchParams(previous);
                  if (event.target.value === 'all') next.delete('status');
                  else next.set('status', event.target.value);
                  return next;
                })
              }
            >
              <option value="all">Semua Jenis</option>
              <option value="pending">Menunggu</option>
              <option value="accepted">Disetujui</option>
              <option value="rejected">Ditolak</option>
              <option value="withdrawn">Ditarik</option>
              <option value="incoming">Pengajuan masuk</option>
              <option value="outgoing">Pengajuan dikirim</option>
            </select>
          </label>
          <Link
            className="button primary"
            to="/app/kemitraan?view=start"
          >
            <Plus size={17} />
            Ajukan
          </Link>
        </div>
        <PartnerPageState
          loading={query.isPending}
          error={query.error}
          retry={() => void query.refetch()}
          empty={items?.length === 0}
          message="Belum ada pengajuan yang sesuai. Ubah filter atau ajukan kerja sama baru."
        >
          <div className="partner-application-list">
            {items?.map((a) => {
              const name =
                a.partner_name ||
                (a.viewer_id === a.producer_id ? a.retailer_name : a.producer_name);
              return (
                <article
                  className="partner-application"
                  key={a.id}
                >
                  <div className="partner-application-row">
                    <PartnerAvatar
                      name={name}
                      imageID={a.partner_image_id}
                    />
                    <div className="partner-application-name">
                      <h3>{name}</h3>
                      <span className="partner-category-label">
                        <Tag size={12} />
                        {categoryLabel(a.partner_category || a.category)}
                      </span>
                      <small>
                        {a.viewer_id === a.producer_id ? 'Produsen' : 'Penerima titipan'} ·{' '}
                        {a.initiated_by === a.viewer_id ? 'Dikirim' : 'Masuk'}
                      </small>
                    </div>
                    <p>{a.product_name}</p>
                    <time dateTime={a.created_at}>{date(a.created_at)}</time>
                    <span
                      className="partner-status-badge"
                      data-status={a.status}
                    >
                      {applicationLabels[a.status] || a.status}
                    </span>
                    <button
                      type="button"
                      className="partner-row-menu"
                      aria-label={`Detail pengajuan ${name}`}
                      aria-expanded={opened === a.id}
                      onClick={() => setOpened(opened === a.id ? '' : a.id)}
                    >
                      <MoreHorizontal size={19} />
                    </button>
                  </div>
                  {opened === a.id && (
                    <div className="partner-application-detail">
                      <p>
                        <b>
                          {a.quantity} {a.unit || 'unit'}
                        </b>{' '}
                        · {a.schedule}
                      </p>
                      {a.note && <p>{a.note}</p>}
                      {a.partner_slug && (
                        <Link
                          className="text-link"
                          to={partnerDetailURL(a.partner_slug)}
                        >
                          Lihat detail mitra <ArrowRight size={14} />
                        </Link>
                      )}
                      {a.status === 'pending' && (
                        <>
                          <div className="actions">
                            {(a.initiated_by === a.viewer_id
                              ? [['withdrawn', 'Tarik pengajuan']]
                              : [
                                  ['accepted', 'Terima pengajuan'],
                                  ['rejected', 'Tolak pengajuan'],
                                ]
                            ).map(([decision, caption]) => (
                              <button
                                type="button"
                                key={decision}
                                className={
                                  'button ' + (decision === 'accepted' ? 'primary' : 'outline')
                                }
                                disabled={Boolean(action.pending)}
                                onClick={() =>
                                  void action.send(
                                    `/applications/${a.id}/decision`,
                                    { expected_version: a.version, decision },
                                    'Status pengajuan diperbarui.',
                                  )
                                }
                              >
                                {caption}
                              </button>
                            ))}
                          </div>
                          <details
                            className="partner-comment-toggle"
                            open={a.comments.length > 0 ? true : undefined}
                          >
                            <summary>
                              {a.comments.length > 0
                                ? `Diskusi pengajuan (${a.comments.length})`
                                : 'Tanya atau kirim catatan'}
                            </summary>
                            {a.comments.map((c, i) => (
                              <p
                                key={i}
                                className="trade-comment"
                              >
                                <b>{c.author_id === a.viewer_id ? 'Usaha Anda' : 'Mitra'}:</b>{' '}
                                {c.body}
                              </p>
                            ))}
                            <form
                              className="form-stack"
                              onSubmit={async (e) => {
                                e.preventDefault();
                                const form = e.currentTarget;
                                if (
                                  await action.send(
                                    `/applications/${a.id}/comments`,
                                    { body: String(new FormData(form).get('body') || '') },
                                    'Komentar terkirim.',
                                  )
                                )
                                  form.reset();
                              }}
                            >
                              <label>
                                Pesan untuk calon mitra
                                <textarea
                                  name="body"
                                  required
                                  maxLength={800}
                                  rows={2}
                                  placeholder="Tulis pertanyaan atau catatan sebelum memutuskan…"
                                />
                              </label>
                              <button
                                className="button outline"
                                disabled={Boolean(action.pending)}
                              >
                                Kirim komentar
                              </button>
                            </form>
                          </details>
                        </>
                      )}
                      {a.status !== 'pending' &&
                        a.comments.map((c, i) => (
                          <p
                            key={i}
                            className="trade-comment"
                          >
                            <b>{c.author_id === a.viewer_id ? 'Usaha Anda' : 'Mitra'}:</b> {c.body}
                          </p>
                        ))}
                      {a.status === 'accepted' && (
                        <Link
                          className="button outline"
                          to={
                            a.partner_slug
                              ? partnerDetailURL(a.partner_slug) + '&tab=agreement'
                              : '/app/kemitraan?status=all'
                          }
                        >
                          Tinjau kesepakatan <ArrowRight size={15} />
                        </Link>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </PartnerPageState>
      </section>
    </>
  );
}

export function PartnershipOpportunities({ children }: { children?: ReactNode }) {
  const account = useAccount();
  const [filters, setFilters] = useState(false),
    [category, setCategory] = useState(''),
    [seeking, setSeeking] = useState(''),
    [region, setRegion] = useState(''),
    [cursor, setCursor] = useState('');
  const queryString = new URLSearchParams({
    ...(category ? { category } : {}),
    ...(seeking ? { seeking } : {}),
    ...(region ? { region } : {}),
    ...(cursor ? { cursor } : {}),
  }).toString();
  const query = useQuery({
    queryKey: ['discovery', 'partnership-opportunities', queryString],
    queryFn: ({ signal }) => api<Opportunity[]>('/opportunities?' + queryString, { signal }),
  });
  return (
    <>
      <PartnerPageHeading />
      <section className="partner-page-section">
        <div className="partner-page-section-heading">
          <div>
            <h2>Peluang Kemitraan</h2>
            <p>Temukan kebutuhan produk dan ajakan kerja sama dari UMKM.</p>
          </div>
          <button
            type="button"
            className="button outline"
            aria-expanded={filters}
            onClick={() => setFilters(!filters)}
          >
            <SlidersHorizontal size={16} />
            Filter
          </button>
        </div>
        {filters && (
          <div className="partner-page-filter-grid">
            <label>
              Kategori
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setCursor('');
                }}
              >
                <option value="">Semua kategori</option>
                {fallbackCategories.map((c) => (
                  <option
                    key={c.code}
                    value={c.code}
                  >
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Jenis peluang
              <select
                value={seeking}
                onChange={(e) => {
                  setSeeking(e.target.value);
                  setCursor('');
                }}
              >
                <option value="">Semua peluang</option>
                <option value="producer">Mencari produk</option>
                <option value="retailer">Mencari toko</option>
              </select>
            </label>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setRegion(String(new FormData(e.currentTarget).get('region') || ''));
                setCursor('');
              }}
            >
              <label>
                Wilayah
                <input
                  name="region"
                  placeholder="Contoh: Semarang"
                  defaultValue={region}
                  maxLength={80}
                />
              </label>
              <button className="button outline">Terapkan</button>
            </form>
          </div>
        )}
        <PartnerPageState
          loading={query.isPending}
          error={query.error}
          retry={() => void query.refetch()}
          empty={
            query.data?.data.filter((o) => o.business_slug !== account.data?.business?.slug)
              .length === 0
          }
          message="Belum ada peluang pada pilihan ini. Coba kategori atau wilayah lain."
        >
          <div className="partner-opportunity-list">
            {query.data?.data
              .filter((o) => o.business_slug !== account.data?.business?.slug)
              .map((o) => (
                <article
                  className="partner-opportunity"
                  key={o.id}
                >
                  <PartnerAvatar
                    name={o.business_name}
                    imageID={o.business_image_id}
                  />
                  <div>
                    <h3>{o.business_name}</h3>
                    <span className="partner-category-label">
                      <Tag size={12} />
                      {categoryLabel(o.category)}
                    </span>
                    <p className="partner-location">
                      <MapPin size={13} />
                      {o.region} · {o.quantity} {o.unit}
                    </p>
                    <p>{o.title}</p>
                    <small>{o.schedule}</small>
                  </div>
                  <div className="partner-opportunity-actions">
                    <Link
                      className="button outline"
                      to={partnerDetailURL(o.business_slug)}
                    >
                      Lihat Detail
                    </Link>
                    <Link
                      className="text-link"
                      to={
                        '/app/kemitraan?' +
                        new URLSearchParams({
                          view: 'start',
                          target: o.business_slug,
                          position: o.seeking === 'producer' ? 'producer' : 'retailer',
                          opportunity: o.id,
                        })
                      }
                    >
                      Ajukan <ArrowRight size={14} />
                    </Link>
                  </div>
                </article>
              ))}
          </div>
        </PartnerPageState>
        <div className="actions partner-pagination">
          {cursor && (
            <button
              className="button outline"
              onClick={() => setCursor('')}
            >
              Halaman pertama
            </button>
          )}
          {query.data?.meta.next_cursor && (
            <button
              className="button outline"
              onClick={() => setCursor(query.data!.meta.next_cursor!)}
            >
              Peluang berikutnya <ArrowRight size={14} />
            </button>
          )}
        </div>
        {children && (
          <details className="partner-own-opportunities">
            <summary>Kelola peluang usaha saya</summary>
            {children}
          </details>
        )}
      </section>
    </>
  );
}

export function PartnershipRecommendations({ token, accountID }: PartnerSession) {
  const products = usePrivate<Product[]>('/products', token, accountID);
  const [chosen, setChosen] = useState(''),
    [filters, setFilters] = useState(false),
    [city, setCity] = useState('');
  const ownProducts = products.data?.filter((p) => !p.archived) || [];
  const id = chosen || ownProducts[0]?.id || '';
  const query = usePrivate<Recommendation[]>(
    '/recommendations/partners?product_id=' + id,
    token,
    accountID,
    Boolean(id),
  );
  const items = query.data?.filter(
    (b) => !city || b.city.toLowerCase().includes(city.toLowerCase()),
  );
  return (
    <>
      <PartnerPageHeading />
      <section className="partner-page-section">
        <div className="partner-page-section-heading">
          <div>
            <h2>Rekomendasi Mitra</h2>
            <p>Berdasarkan kategori produk dan lokasi usaha Anda.</p>
          </div>
          <button
            className="button outline"
            type="button"
            aria-expanded={filters}
            onClick={() => setFilters(!filters)}
          >
            <SlidersHorizontal size={16} />
            Filter
          </button>
        </div>
        <div className="partner-recommendation-filters">
          <label>
            Rekomendasi untuk produk
            <select
              value={id}
              onChange={(e) => setChosen(e.target.value)}
            >
              <option value="">Pilih produk</option>
              {ownProducts.map((p) => (
                <option
                  key={p.id}
                  value={p.id}
                >
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          {filters && (
            <label>
              Kota mitra
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Semua kota"
              />
            </label>
          )}
        </div>
        <PartnerPageState
          loading={products.isPending}
          error={products.error}
          retry={() => void products.refetch()}
          empty={!id}
          message="Tambahkan produk usaha Anda untuk menemukan toko mitra yang sesuai."
        >
          {id && (
            <PartnerPageState
              loading={query.isPending}
              error={query.error}
              retry={() => void query.refetch()}
              empty={items?.length === 0}
              message="Belum ada toko yang sesuai dengan produk dan filter ini. Coba produk atau kota lain."
            >
              <div className="partner-recommendation-grid">
                {items?.map((b) => (
                  <article
                    className="partner-recommendation"
                    key={b.slug}
                  >
                    <div className="partner-recommendation-heading">
                      <PartnerAvatar
                        name={b.name}
                        imageID={b.image_id}
                      />
                      <div>
                        <h3>{b.name}</h3>
                        <span className="partner-category-label">
                          <Tag size={12} />
                          {categoryLabel(b.category)}
                        </span>
                        <p className="partner-location">
                          <MapPin size={13} />
                          {b.city}
                          {b.estimated_km != null ? ` · ±${b.estimated_km} km` : ''}
                        </p>
                      </div>
                      <span
                        className="partner-status-badge"
                        data-status="accepted"
                      >
                        Terbuka
                      </span>
                    </div>
                    <p>{b.description || 'Toko menerima titipan dari produsen UMKM.'}</p>
                    <div className="partner-match-reasons">
                      {b.category_matches && <span>Kategori sesuai</span>}
                      {b.same_city && <span>Kota sama</span>}
                    </div>
                    <Link
                      className="button outline"
                      to={partnerDetailURL(b.slug)}
                    >
                      Lihat Detail <ArrowRight size={14} />
                    </Link>
                  </article>
                ))}
              </div>
            </PartnerPageState>
          )}
        </PartnerPageState>
      </section>
    </>
  );
}

export function PartnershipHealth({
  token,
  accountID,
  children,
}: PartnerSession & { children?: ReactNode }) {
  const query = usePrivate<PartnerRecord[]>('/partnerships', token, accountID);
  const [filter, setFilter] = useState('all');
  const condition = (p: PartnerRecord) =>
    p.status === 'negotiating'
      ? 'negotiating'
      : p.status === 'ended'
        ? 'ended'
        : Number(p.overdue_amount || 0) > 0
          ? 'attention'
          : 'good';
  const items = query.data?.filter((p) => filter === 'all' || condition(p) === filter);
  function download() {
    const rows = [
      [
        'Mitra',
        'Produk',
        'Posisi',
        'Stok di toko',
        'Saldo setoran',
        'Lewat jatuh tempo',
        'Kondisi',
      ],
      ...(items || []).map((p) => [
        p.partner_name || p.producer_name,
        p.product_name,
        p.viewer_id === p.producer_id ? 'Produsen' : 'Penerima titipan',
        String(p.consigned_quantity ?? 0),
        String(p.outstanding_amount ?? 0),
        String(p.overdue_amount ?? 0),
        condition(p),
      ]),
    ];
    const csv =
      '\uFEFF' +
      rows
        .map((row) =>
          row
            .map((value) => {
              const text = /^[=+\-@]/.test(value) ? "'" + value : value;
              return '"' + text.replaceAll('"', '""') + '"';
            })
            .join(','),
        )
        .join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'kondisi-mitra.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  }
  return (
    <>
      <PartnerPageHeading />
      <section className="partner-page-section">
        <div className="partner-page-section-heading">
          <div>
            <h2>Kondisi Mitra</h2>
            <p>Pantau stok titipan dan kewajiban setoran setiap kerja sama.</p>
          </div>
          <div className="actions">
            <label>
              <span className="partner-sr-only">Filter kondisi mitra</span>
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="all">Semua</option>
                <option value="good">Baik</option>
                <option value="attention">Perlu perhatian</option>
                <option value="negotiating">Perlu kesepakatan</option>
                <option value="ended">Berakhir</option>
              </select>
            </label>
            <button
              className="button outline"
              disabled={!items?.length}
              onClick={download}
            >
              <FileText size={16} />
              Unduh
            </button>
          </div>
        </div>
        <PartnerPageState
          loading={query.isPending}
          error={query.error}
          retry={() => void query.refetch()}
          empty={items?.length === 0}
          message="Belum ada mitra pada kondisi yang dipilih."
        >
          <div className="partner-health-table">
            <table>
              <thead>
                <tr>
                  <th>No.</th>
                  <th>Mitra / Usaha</th>
                  <th>Produk</th>
                  <th>Posisi Kemitraan</th>
                  <th>Stok</th>
                  <th>Setoran</th>
                  <th>Keterangan</th>
                </tr>
              </thead>
              <tbody>
                {items?.map((p, i) => (
                  <tr key={p.id}>
                    <td>{i + 1}</td>
                    <th scope="row">
                      <Link to={partnerDetailURL(p.partner_slug || '', p.id)}>
                        <PartnerAvatar
                          name={p.partner_name || p.producer_name}
                          imageID={p.partner_image_id}
                        />
                        {p.partner_name || p.producer_name}
                      </Link>
                    </th>
                    <td>{p.product_name}</td>
                    <td className="partner-role-text">
                      {p.viewer_id === p.producer_id ? 'Produsen' : 'Penerima titipan'}
                    </td>
                    <td>
                      {p.consigned_quantity ?? '—'} {p.unit || 'unit'}
                    </td>
                    <td>
                      {p.outstanding_amount == null ? '—' : money.format(p.outstanding_amount)}
                    </td>
                    <td>
                      <span
                        className="partner-status-badge"
                        data-status={condition(p)}
                      >
                        {
                          {
                            good: 'Baik',
                            attention: 'Perlu perhatian',
                            negotiating: 'Perlu kesepakatan',
                            ended: 'Berakhir',
                          }[condition(p)]
                        }
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </PartnerPageState>
        <p className="partner-explanation">
          “Perlu perhatian” menandakan ada tagihan lewat jatuh tempo yang belum lunas. Saldo setoran
          juga mencakup penjualan yang belum ditagihkan.
        </p>
        {children && (
          <details className="partner-health-facts">
            <summary>Lihat metrik operasional 30 hari</summary>
            {children}
          </details>
        )}
      </section>
    </>
  );
}

export function PartnershipDetail({ token, accountID }: PartnerSession) {
  const [params, setParams] = useSearchParams(),
    [tab, setTab] = useState(
      ['summary', 'products', 'agreement', 'history'].includes(params.get('tab') || '')
        ? params.get('tab')!
        : 'summary',
    );
  const slug = params.get('partner') || '';
  const business = useQuery({
    queryKey: ['discovery', 'detail', slug],
    enabled: Boolean(slug),
    queryFn: ({ signal }) =>
      api<Business>('/businesses/' + encodeURIComponent(slug), { signal }).then((r) => r.data),
  });
  const products = useQuery({
    queryKey: ['discovery', 'catalog', 'partner-detail', slug],
    enabled: Boolean(slug),
    queryFn: ({ signal }) =>
      api<Product[]>('/products/public?' + new URLSearchParams({ business: slug }), {
        signal,
      }).then((r) => r.data),
  });
  const relations = usePrivate<PartnerRecord[]>('/partnerships', token, accountID);
  const record = relations.data?.find(
    (p) =>
      p.partner_slug === slug && (!params.get('partnership') || p.id === params.get('partnership')),
  );
  const related = relations.data?.filter((p) => p.partner_slug === slug) || [];
  const history = usePrivate<
    {
      id: string;
      partnership_id: string;
      product_name: string;
      quantity: number;
      received_quantity: number;
      status: string;
      dispatched_at: string;
    }[]
  >('/shipments', token, accountID, Boolean(record) && tab === 'history');
  const action = useTradeAction(token);
  const b = business.data;
  const active = record?.status === 'active';
  const producer = Boolean(record && record.viewer_id === record.producer_id);
  const wizard =
    '/app/kemitraan?' +
    new URLSearchParams({
      view: 'start',
      target: slug,
      position: b?.accepts_consignment ? 'producer' : 'retailer',
    });
  return (
    <>
      <PartnerPageHeading
        title="Detail Mitra"
        subtitle="Kenali usaha mitra dan kelola kerja sama Anda."
      />
      <Link
        className="partner-back-link"
        to="/app/kemitraan"
      >
        <ArrowLeft size={17} />
        Kembali ke mitra
      </Link>
      {!slug ? (
        <Notice error>Pilih mitra dari daftar kemitraan atau rekomendasi.</Notice>
      ) : (
        <PartnerPageState
          loading={business.isPending}
          error={business.error}
          retry={() => void business.refetch()}
        >
          {b && (
            <>
              <header className="partner-detail-lead">
                <PartnerAvatar
                  name={b.name}
                  imageID={b.image_id}
                />
                <div>
                  <h2>
                    {b.name}
                    {record && (
                      <span
                        className="partner-status-badge"
                        data-status={active ? 'accepted' : record.status}
                      >
                        {active
                          ? 'Aktif'
                          : record.status === 'negotiating'
                            ? 'Perlu kesepakatan'
                            : 'Berakhir'}
                      </span>
                    )}
                  </h2>
                  <span className="partner-category-label">
                    <Tag size={12} />
                    {categoryLabel(b.category)}
                  </span>
                  <p className="partner-location">
                    <MapPin size={14} />
                    {b.city}
                  </p>
                </div>
                <div className="partner-detail-lead-actions">
                  <Link
                    className="button primary"
                    to={
                      active
                        ? producer
                          ? `/app/konsinyasi/pengiriman?partnership=${record.id}#kirim-titipan`
                          : `/app/pasokan?partnership=${record.id}#minta-barang`
                        : wizard
                    }
                  >
                    {active
                      ? producer
                        ? 'Kirim Barang'
                        : 'Ajukan Permintaan'
                      : 'Ajukan Kemitraan'}
                  </Link>
                  {active && (
                    <Link
                      className="button outline"
                      to={'/app/chat?mitra=' + (producer ? record.retailer_id : record.producer_id)}
                    >
                      Hubungi Mitra
                    </Link>
                  )}
                </div>
              </header>
              {relations.error && <Notice error>{relations.error.message}</Notice>}
              {related.length > 1 && (
                <label className="partner-detail-selector">
                  Produk dalam kerja sama
                  <select
                    value={record?.id || ''}
                    onChange={(event) =>
                      setParams(
                        (previous) => {
                          const next = new URLSearchParams(previous);
                          next.set('partnership', event.target.value);
                          return next;
                        },
                        { replace: true },
                      )
                    }
                  >
                    {related.map((p) => (
                      <option
                        key={p.id}
                        value={p.id}
                      >
                        {p.product_name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <nav
                className="partner-detail-tabs"
                aria-label="Bagian detail mitra"
              >
                {[
                  ['summary', 'Ringkasan'],
                  ['products', 'Produk'],
                  ['agreement', 'Kesepakatan'],
                  ['history', 'Riwayat'],
                ].map(([id, title]) => (
                  <button
                    key={id}
                    type="button"
                    className={tab === id ? 'active' : ''}
                    aria-pressed={tab === id}
                    onClick={() => setTab(id)}
                  >
                    {title}
                  </button>
                ))}
              </nav>
              {action.feedback}
              {tab === 'summary' && (
                <div className="partner-detail-grid">
                  <section className="partner-detail-panel">
                    <h3>Informasi Mitra</h3>
                    <dl className="partner-information">
                      <div>
                        <dt>Nama Usaha</dt>
                        <dd>{b.name}</dd>
                      </div>
                      <div>
                        <dt>Kategori</dt>
                        <dd>{categoryLabel(b.category)}</dd>
                      </div>
                      <div>
                        <dt>Lokasi</dt>
                        <dd>{b.city}</dd>
                      </div>
                    </dl>
                    <p>{b.description}</p>
                  </section>
                  <section className="partner-detail-panel">
                    <h3>Posisi Kemitraan</h3>
                    <div className="partner-position-banner">
                      <Handshake size={22} />
                      {record ? (producer ? 'Produsen' : 'Penerima titipan') : 'Calon mitra'}
                    </div>
                    <p className="partner-cooperation-label">Produk dalam kerja sama</p>
                    {record ? (
                      [record].map((p) => (
                        <p
                          className="partner-cooperation-product"
                          key={p.id}
                        >
                          <Package size={15} aria-hidden="true" />
                          <span>{p.product_name}</span>
                        </p>
                      ))
                    ) : (
                      <p>
                        Belum ada kerja sama. Ajukan kemitraan untuk memilih produk dan menyepakati
                        ketentuan.
                      </p>
                    )}
                    {record && (
                      <dl className="partner-detail-numbers">
                        <div>
                          <dt>Stok tersedia di toko</dt>
                          <dd>
                            {record.consigned_quantity ?? '—'} {record.unit || 'unit'}
                          </dd>
                        </div>
                        <div>
                          <dt>{producer ? 'Hak setoran' : 'Kewajiban setoran'}</dt>
                          <dd>
                            {record.outstanding_amount == null
                              ? '—'
                              : money.format(record.outstanding_amount)}
                          </dd>
                        </div>
                      </dl>
                    )}
                  </section>
                </div>
              )}
              {tab === 'products' && (
                <PartnerPageState
                  loading={products.isPending}
                  error={products.error}
                  retry={() => void products.refetch()}
                  empty={!products.data?.length}
                  message="Mitra belum menampilkan produk publik."
                >
                  <div className="partner-detail-product-grid">
                    {products.data?.map((p) => (
                      <article
                        className="partner-detail-panel"
                        key={p.id}
                      >
                        <CatalogImage
                          kind="product"
                          imageID={p.image_id}
                          className="partner-product-image"
                          alt={p.name}
                          fallback={<Package size={38} />}
                        />
                        <h3>{p.name}</h3>
                        <p>
                          {categoryLabel(p.category)} · {p.unit}
                        </p>
                        <strong>
                          {(p.public_price ?? p.price_amount) != null
                            ? money.format(p.public_price ?? p.price_amount!)
                            : 'Harga dibicarakan bersama'}
                        </strong>
                        <Link
                          className="button outline"
                          to={
                            '/app/kemitraan?' +
                            new URLSearchParams({
                              view: 'start',
                              target: slug,
                              position: 'retailer',
                              product: p.id,
                            })
                          }
                        >
                          Ajukan produk ini <ArrowRight size={14} />
                        </Link>
                      </article>
                    ))}
                  </div>
                </PartnerPageState>
              )}
              {tab === 'agreement' && (
                <section className="partner-detail-panel">
                  <h3>Kesepakatan Kerja Sama</h3>
                  {relations.isPending ? (
                    <Notice>Memuat kesepakatan…</Notice>
                  ) : !record ? (
                    <Notice>Kesepakatan tersedia setelah pengajuan diterima.</Notice>
                  ) : record.agreements.length ? (
                    record.agreements.map((g) => (
                      <article
                        className="partner-detail-agreement"
                        key={g.id}
                      >
                        <h4>
                          Versi {g.revision} · {g.state === 'active' ? 'Aktif' : 'Diusulkan'}
                        </h4>
                        <dl className="partner-information">
                          <div>
                            <dt>Harga jual / unit</dt>
                            <dd>{money.format(g.unit_sale_price)}</dd>
                          </div>
                          <div>
                            <dt>Bagian produsen / unit</dt>
                            <dd>{money.format(g.unit_settlement_price)}</dd>
                          </div>
                          <div>
                            <dt>Minimal titipan</dt>
                            <dd>
                              {g.min_quantity} {record.unit || 'unit'}
                            </dd>
                          </div>
                          <div>
                            <dt>Tenggat setoran</dt>
                            <dd>{g.settlement_due_days} hari</dd>
                          </div>
                          {[
                            ['Pengiriman', g.delivery_terms],
                            ['Retur', g.return_terms],
                            ['Rusak / hilang', g.loss_terms],
                            ['Pengakhiran', g.ending_terms],
                          ].map(([title, value]) => (
                            <div key={title}>
                              <dt>{title}</dt>
                              <dd>{value}</dd>
                            </div>
                          ))}
                        </dl>
                        <p>{g.acceptances.length} dari 2 pihak menyetujui.</p>
                        {g.state === 'proposed' &&
                          record.status !== 'ended' &&
                          !g.acceptances.includes(record.viewer_id) && (
                            <button
                              className="button primary"
                              disabled={Boolean(action.pending)}
                              onClick={() =>
                                void action.send(
                                  `/agreements/${g.id}/accept`,
                                  { expected_version: g.revision },
                                  'Persetujuan tersimpan.',
                                )
                              }
                            >
                              Setujui versi {g.revision}
                            </button>
                          )}
                      </article>
                    ))
                  ) : (
                    <Notice>
                      Belum ada usulan kesepakatan. Buka kelola kesepakatan untuk mengusulkan
                      ketentuan.
                    </Notice>
                  )}
                  <Link
                    className="button outline"
                    to="/app/kemitraan?status=all"
                  >
                    Kelola kesepakatan di daftar mitra
                  </Link>
                </section>
              )}
              {tab === 'history' &&
                (!record ? (
                  <Notice>Riwayat tersedia setelah kerja sama dimulai.</Notice>
                ) : (
                  <PartnerPageState
                    loading={history.isPending}
                    error={history.error}
                    retry={() => void history.refetch()}
                    empty={!history.data?.some((s) => record.id === s.partnership_id)}
                    message="Belum ada pengiriman pada kerja sama ini."
                  >
                    <div className="partner-history-list">
                      {history.data
                        ?.filter((s) => record.id === s.partnership_id)
                        .map((s) => (
                          <article
                            className="partner-detail-panel"
                            key={s.id}
                          >
                            <h3>{s.product_name}</h3>
                            <p>
                              Dikirim {s.quantity} · Diterima {s.received_quantity}
                            </p>
                            <time dateTime={s.dispatched_at}>{date(s.dispatched_at)}</time>
                            <Link
                              className="text-link"
                              to="/app/konsinyasi/pengiriman"
                            >
                              Lihat pengiriman <ArrowRight size={14} />
                            </Link>
                          </article>
                        ))}
                    </div>
                  </PartnerPageState>
                ))}
            </>
          )}
        </PartnerPageState>
      )}
    </>
  );
}
