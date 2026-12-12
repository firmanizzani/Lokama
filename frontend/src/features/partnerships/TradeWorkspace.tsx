import { InventoryWorkspace } from '../inventory/InventoryWorkspace';
import { WorkspacePageHeading } from '../workspace/WorkspacePageHeading';
import './cooperation.css';
import {
  ConsignmentForm,
  ConsignmentTable,
  ConsignmentDetail,
  ConsignmentStatus,
} from './ConsignmentUI';
import { PartnershipCard, type PartnershipCardData } from './PartnershipCard';
import {
  PartnershipApplications,
  PartnershipDetail,
  PartnershipOpportunities,
} from './PartnershipPages';
import { PartnershipWizard } from './PartnershipWizard';
import { categoryLabel } from '../../shared/lib/categories';
import { OperationsSummary } from '../workspace/OperationsSummary';
import { publicImages } from '../../shared/lib/public-visuals';
import { BusinessPhoto } from '../../shared/components/BusinessPhoto';
import { CatalogImage } from '../../shared/components/Media';
import { type FormEvent, type ReactNode, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  MapPin,
  Handshake,
  FileText,
  Truck,
  PackageCheck,
  Boxes,
  Search,
  Plus,
  Layers,
  CalendarDays,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, money } from '../../shared/lib/api';
import { Notice } from '../../shared/components/Notice';
import { BrowseStatus } from '../../shared/components/BrowseStatus';
import { CategorySelect } from '../../shared/components/CategorySelect';
import { usePrivate } from '../../shared/hooks/usePrivate';
import { useTradeAction } from '../../shared/hooks/useTradeAction';

type Opportunity = {
  id: string;
  version: number;
  seeking: 'producer' | 'retailer';
  status: string;
  title: string;
  category: string;
  region: string;
  quantity: number;
  unit: string;
  schedule: string;
  requirements: string;
  business_name?: string;
  business_slug?: string;
  business_image_id?: string | null;
};
type Agreement = {
  id: string;
  revision: number;
  state: string;
  acceptances: string[];
  unit_sale_price: number;
  unit_settlement_price: number;
  min_quantity: number;
  settlement_due_days: number;
  delivery_terms: string;
  return_terms: string;
  loss_terms: string;
  ending_terms: string;
};
type Partnership = PartnershipCardData & {
  id: string;
  version: number;
  status: string;
  product_id: string;
  product_name: string;
  producer_name: string;
  retailer_name: string;
  viewer_id: string;
  producer_id: string;
  retailer_id: string;
  agreements: Agreement[];
};
type StockLine = {
  id: string;
  image_id?: string | null;
  product_id: string;
  product_name: string;
  unit: string;
  lot_code: string;
  available_quantity: number;
  expires_on?: string | null;
  transit_quantity?: number;
  status?: string;
  quantity?: number;
  received_quantity?: number;
};
type Shipment = StockLine & {
  partnership_id: string;
  dispatched_at: string;
  version: number;
  retailer_id: string;
  producer_id: string;
  viewer_id: string;
};
type Inventory = { own: StockLine[]; incoming: StockLine[]; outgoing: StockLine[] };
type WorkSection = 'opportunities' | 'partnerships' | 'stock' | 'shipments';

const labels: Record<string, string> = {
  draft: 'Draf',
  published: 'Terbit',
  closed: 'Ditutup',
  archived: 'Diarsipkan',
  pending: 'Menunggu tanggapan',
  accepted: 'Diterima',
  rejected: 'Ditolak',
  withdrawn: 'Ditarik',
  negotiating: 'Menunggu kesepakatan',
  active: 'Aktif',
  ended: 'Berakhir',
  proposed: 'Diusulkan',
  in_transit: 'Dalam perjalanan',
  partially_received: 'Diterima sebagian',
  received: 'Diterima',
  own: 'Stok sendiri',
  transit: 'Dalam perjalanan',
  consignment: 'Titipan',
  opening: 'Stok awal',
  dispatch: 'Pengiriman',
  receipt: 'Penerimaan',
  sale: 'Penjualan',
  return: 'Retur',
  adjustment: 'Penyesuaian',
  correction: 'Koreksi',
  hold: 'Ditahan',
  damaged: 'Rusak',
};
const label = (key: string | undefined) => (key ? labels[key] || key : '');
const message = (err: unknown) =>
  err instanceof Error ? err.message : 'Permintaan gagal. Coba lagi.';
const text = (form: FormData, name: string) => String(form.get(name) || '').trim();
const integer = (form: FormData, name: string) => Number(form.get(name));
const version = (expected_version: number) => ({ expected_version });

function Editor({
  title,
  action,
  submit,
  pending,
  children,
}: {
  title: string;
  action: string;
  submit: (data: FormData) => Promise<boolean>;
  pending: string;
  children: ReactNode;
}) {
  async function handle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (await submit(new FormData(form))) {
      form.reset();
      form.closest('dialog')?.close();
    }
  }
  return (
    <form
      className="editor form-stack"
      onSubmit={handle}
    >
      <h2>{title}</h2>
      {children}
      <button
        className="button primary"
        disabled={Boolean(pending)}
      >
        {action}
      </button>
    </form>
  );
}

export function PublicOpportunities() {
  const [params, setParams] = useSearchParams();
  const query = params.toString();
  const result = useQuery({
    queryKey: ['discovery', 'opportunities', query],
    queryFn: ({ signal }) => api<Opportunity[]>('/opportunities?' + query, { signal }),
  });
  function search(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = new URLSearchParams();
    for (const [name, value] of new FormData(e.currentTarget))
      if (String(value).trim()) values.set(name, String(value).trim());
    setParams(values);
  }
  function move(cursor?: string) {
    const next = new URLSearchParams(params);
    if (cursor) next.set('cursor', cursor);
    else next.delete('cursor');
    setParams(next);
  }
  return (
    <section className="container section public-opportunities">
      <div className="page-intro public-listing-intro">
        <div>
          <h1>Peluang kemitraan</h1>
          <p>Lihat kebutuhan produk dan toko mitra yang sedang dibuka.</p>
        </div>
        <Link
          className="button primary"
          to="/app/peluang"
        >
          Buat peluang{' '}
          <ArrowRight
            size={16}
            aria-hidden="true"
          />
        </Link>
      </div>
      <form
        className="filter-bar"
        onSubmit={search}
        key={query.replace(/(^|&)cursor=[^&]*/, '')}
      >
        <label className="filter-search">
          Pencarian
          <input
            name="q"
            defaultValue={params.get('q') || ''}
            maxLength={100}
            placeholder="Cari peluang"
          />
        </label>
        <label>
          Wilayah
          <input
            name="region"
            defaultValue={params.get('region') || ''}
            maxLength={80}
          />
        </label>
        <label>
          Kebutuhan
          <select
            name="seeking"
            defaultValue={params.get('seeking') || ''}
          >
            <option value="">Semua</option>
            <option value="producer">Mencari produk</option>
            <option value="retailer">Mencari toko</option>
          </select>
        </label>
        <CategorySelect
          name="category"
          defaultValue={params.get('category') || ''}
        />
        <button className="button primary">Cari</button>
        {params.size > 0 && (
          <button
            type="button"
            className="button ghost"
            onClick={() => setParams({})}
          >
            Reset
          </button>
        )}
      </form>
      <div className="public-deal-layout">
        <div>
          <BrowseStatus
            error={result.error}
            loading={result.isPending}
            empty={result.data?.data.length === 0}
            retry={() => void result.refetch()}
          >
            <div className="public-deal-list">
              {result.data?.data.map((item) => (
                <article
                  className="editor opportunity public-visual-card"
                  key={item.id}
                >
                  <BusinessPhoto
                    name={item.business_name || 'UMKM'}
                    imageID={item.business_image_id}
                  />
                  <div>
                    <div className="tags">
                      <span>{item.seeking === 'producer' ? 'Mencari produk' : 'Mencari toko'}</span>
                    </div>
                    <h2>{item.title}</h2>
                    <p>
                      <MapPin
                        size={15}
                        aria-hidden="true"
                      />
                      {item.region} · {item.quantity.toLocaleString('id-ID')} {item.unit}
                    </p>
                    <p>{item.schedule}</p>
                    {item.requirements && <p>{item.requirements}</p>}
                    <div className="actions">
                      <Link
                        className="text-link"
                        to={'/umkm/' + item.business_slug}
                      >
                        {item.business_name}
                      </Link>
                      <Link
                        className="button outline"
                        to={
                          '/app/kemitraan?' +
                          new URLSearchParams({
                            target: item.business_slug || '',
                            opportunity: item.id,
                            position: item.seeking,
                          })
                        }
                      >
                        Ajukan kemitraan{' '}
                        <ArrowRight
                          size={16}
                          aria-hidden="true"
                        />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            <div className="actions">
              {params.has('cursor') && (
                <button
                  className="button outline"
                  onClick={() => move()}
                >
                  Halaman awal
                </button>
              )}
              {result.data?.meta.next_cursor && (
                <button
                  className="button outline"
                  onClick={() => move(result.data!.meta.next_cursor!)}
                >
                  Halaman berikutnya
                </button>
              )}
            </div>
          </BrowseStatus>
        </div>
        <aside className="public-discovery-aside">
          <img
            src={publicImages.consignment}
            width={760}
            height={504}
            alt=""
            loading="lazy"
          />
          <div>
            <h2>Temukan rekomendasi mitra</h2>
            <p>Lihat calon mitra berdasarkan kategori usaha dan wilayah dari profilmu.</p>
            <Link
              className="button primary"
              to="/app/kemitraan/rekomendasi"
            >
              Buka rekomendasi{' '}
              <ArrowRight
                size={16}
                aria-hidden="true"
              />
            </Link>
          </div>
        </aside>
      </div>
    </section>
  );
}

function OwnOpportunities({
  token,
  accountID,
  embedded = false,
}: {
  token: string;
  accountID: string;
  embedded?: boolean;
}) {
  const opportunities = usePrivate<Opportunity[]>('/opportunities/me', token, accountID);
  const action = useTradeAction(token);
  return (
    <>
      <div className="page-intro compact">
        {!embedded && (
          <WorkspacePageHeading>
            <h1>Peluang usaha</h1>
            <p>
              Buat kebutuhan produk atau ajakan untuk toko mitra. Terbitkan profil usaha terlebih
              dahulu agar peluang tampil publik.
            </p>
          </WorkspacePageHeading>
        )}
      </div>
      {action.feedback}
      <Editor
        title="Buat draf peluang"
        action="Simpan draf"
        pending={action.pending}
        submit={(f) =>
          action.send(
            '/opportunities',
            {
              seeking: text(f, 'seeking'),
              title: text(f, 'title'),
              category: text(f, 'category'),
              region: text(f, 'region'),
              quantity: integer(f, 'quantity'),
              unit: text(f, 'unit'),
              schedule: text(f, 'schedule'),
              requirements: text(f, 'requirements'),
            },
            'Draf peluang disimpan.',
          )
        }
      >
        <div className="form-grid">
          <label>
            Judul
            <input
              name="title"
              required
              minLength={3}
              maxLength={100}
            />
          </label>
          <label>
            Kebutuhan
            <select name="seeking">
              <option value="producer">Mencari produk</option>
              <option value="retailer">Mencari toko</option>
            </select>
          </label>
        </div>
        <div className="form-grid">
          <CategorySelect
            name="category"
            optional={false}
            defaultValue="lainnya"
          />
          <label>
            Wilayah
            <input
              name="region"
              required
              minLength={2}
              maxLength={80}
            />
          </label>
        </div>
        <div className="form-grid">
          <label>
            Jumlah
            <input
              name="quantity"
              type="number"
              min={1}
              max={1000000}
              required
            />
          </label>
          <label>
            Satuan
            <input
              name="unit"
              required
              maxLength={20}
            />
          </label>
        </div>
        <label>
          Jadwal
          <input
            name="schedule"
            required
            minLength={2}
            maxLength={120}
            placeholder="Contoh setiap Jumat"
          />
        </label>
        <label>
          Persyaratan
          <textarea
            name="requirements"
            rows={3}
            maxLength={800}
          />
        </label>
      </Editor>
      <BrowseStatus
        error={opportunities.error}
        loading={opportunities.isPending}
        empty={opportunities.data?.length === 0}
        retry={() => void opportunities.refetch()}
      >
        <div className="workspace-list">
          {opportunities.data?.map((o) => {
            const transition =
              o.status === 'draft'
                ? ['publish', 'Terbitkan']
                : o.status === 'published'
                  ? ['close', 'Tutup']
                  : o.status === 'closed'
                    ? ['archive', 'Arsipkan']
                    : null;
            return (
              <article key={o.id}>
                <div>
                  <h2>{o.title}</h2>
                  <p>
                    {o.region} · {o.quantity} {o.unit} · {label(o.status)}
                  </p>
                </div>
                {transition && (
                  <button
                    className="button outline"
                    disabled={Boolean(action.pending)}
                    onClick={() =>
                      void action.send(
                        '/opportunities/' + o.id + '/' + transition[0],
                        version(o.version),
                        'Status peluang diperbarui.',
                      )
                    }
                  >
                    {transition[1]}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      </BrowseStatus>
    </>
  );
}

function AgreementView({
  g,
  k,
  action,
}: {
  g: Agreement;
  k: Partnership;
  action: ReturnType<typeof useTradeAction>;
}) {
  return (
    <div className="editor agreement">
      <h3>
        Versi {g.revision} · {label(g.state)}
      </h3>
      <p>
        Harga jual {money.format(g.unit_sale_price)} · Harga setor{' '}
        {money.format(g.unit_settlement_price)} · Bagian toko{' '}
        {money.format(g.unit_sale_price - g.unit_settlement_price)}
      </p>
      <p>
        Minimal {g.min_quantity} unit · Tenggat setoran {g.settlement_due_days} hari ·{' '}
        {g.acceptances.length} dari 2 persetujuan
      </p>
      <details>
        <summary>Ketentuan lengkap</summary>
        <dl>
          <dt>Pengiriman</dt>
          <dd>{g.delivery_terms}</dd>
          <dt>Retur</dt>
          <dd>{g.return_terms}</dd>
          <dt>Barang rusak atau hilang</dt>
          <dd>{g.loss_terms}</dd>
          <dt>Pengakhiran</dt>
          <dd>{g.ending_terms}</dd>
        </dl>
      </details>
      {k.status !== 'ended' && g.state === 'proposed' && !g.acceptances.includes(k.viewer_id) && (
        <button
          className="button primary"
          disabled={Boolean(action.pending)}
          onClick={() =>
            void action.send(
              '/agreements/' + g.id + '/accept',
              version(g.revision),
              'Persetujuan versi ini tersimpan.',
            )
          }
        >
          Setujui versi {g.revision}
        </button>
      )}
    </div>
  );
}

function PartnershipSpace({ token, accountID }: { token: string; accountID: string }) {
  const [params, setParams] = useSearchParams();
  const requestedView = params.get('view');
  const view =
    requestedView === 'applications' || requestedView === 'start' || requestedView === 'detail'
      ? requestedView
      : requestedView === 'partners'
        ? 'partners'
        : params.has('target')
          ? 'start'
          : 'partners';

  const [partnerSearch, setPartnerSearch] = useState('');
  const [positionFilter, setPositionFilter] = useState('all');
  const statusFilter = params.get('status') || 'active';
  const partnerships = usePrivate<Partnership[]>('/partnerships', token, accountID);
  const action = useTradeAction(token);
  const visiblePartnerships = (partnerships.data || []).filter((k) => {
    const isProducer = k.producer_id === k.viewer_id;
    const peer = k.partner_name || (isProducer ? k.retailer_name : k.producer_name);
    const matchesSearch =
      `${peer} ${k.product_name} ${categoryLabel(k.partner_category || k.product_category)}`
        .toLocaleLowerCase('id-ID')
        .includes(partnerSearch.trim().toLocaleLowerCase('id-ID'));
    return (
      (statusFilter === 'all' || k.status === statusFilter) &&
      matchesSearch &&
      (positionFilter === 'all' || (positionFilter === 'producer' ? isProducer : !isProducer))
    );
  });
  const listTitle =
    statusFilter === 'negotiating'
      ? 'Menunggu Kesepakatan'
      : statusFilter === 'ended'
        ? 'Riwayat Mitra'
        : statusFilter === 'all'
          ? 'Semua Mitra'
          : 'Mitra Aktif';
  if (view === 'applications')
    return (
      <PartnershipApplications
        token={token}
        accountID={accountID}
      />
    );
  if (view === 'start')
    return (
      <PartnershipWizard
        token={token}
        accountID={accountID}
      />
    );
  if (view === 'detail')
    return (
      <PartnershipDetail
        token={token}
        accountID={accountID}
      />
    );
  return (
    <>
      <WorkspacePageHeading>
        <h1>Kemitraan</h1>
        <p>Kelola jaringan mitra, pengajuan, dan kesepakatan usaha Anda.</p>
      </WorkspacePageHeading>
      {action.feedback}
      <div className="cooperation-content">
        {view === 'partners' && (
          <>
            <section
              className="partnership-panel"
              aria-label="Daftar mitra"
            >
              <div className="partnership-panel-heading">
                <div>
                  <h2>
                    {listTitle}
                    <span className="partnership-count">
                      {partnerships.isPending ? '…' : visiblePartnerships.length} mitra
                    </span>
                  </h2>
                  <p>Daftar mitra yang sudah terjalin kerja sama dengan usaha Anda.</p>
                </div>
                <Link
                  className="button primary"
                  to="/umkm"
                >
                  <Plus
                    size={18}
                    aria-hidden="true"
                  />
                  Cari Mitra
                </Link>
              </div>
              <div className="partnership-toolbar">
                <label className="partnership-search">
                  <Search
                    size={18}
                    aria-hidden="true"
                  />
                  <span className="sr-only">Cari mitra, produk, atau kategori</span>
                  <input
                    type="search"
                    placeholder="Cari nama mitra, produk, atau kategori..."
                    value={partnerSearch}
                    onChange={(event) => setPartnerSearch(event.target.value)}
                  />
                </label>
                <label className="partnership-position">
                  <Layers
                    size={18}
                    aria-hidden="true"
                  />
                  <span className="sr-only">Posisi usaha Anda</span>
                  <select
                    value={positionFilter}
                    onChange={(event) => setPositionFilter(event.target.value)}
                  >
                    <option value="all">Semua Posisi</option>
                    <option value="retailer">Penerima titipan</option>
                    <option value="producer">Produsen</option>
                  </select>
                </label>
                <label className="partnership-status-filter">
                  <span className="sr-only">Status kemitraan</span>
                  <select
                    value={statusFilter}
                    onChange={(event) =>
                      setParams((previous) => {
                        const next = new URLSearchParams(previous);
                        next.set('status', event.target.value);
                        return next;
                      })
                    }
                  >
                    <option value="active">Aktif</option>
                    <option value="negotiating">Perlu kesepakatan</option>
                    <option value="ended">Berakhir</option>
                    <option value="all">Semua Status</option>
                  </select>
                </label>
              </div>
              {!partnerships.isPending &&
                !partnerships.error &&
                visiblePartnerships.length === 0 && (
                  <div className="partnership-empty">
                    <Handshake
                      size={28}
                      aria-hidden="true"
                    />
                    <h3>
                      {partnerships.data?.length
                        ? 'Tidak ada mitra yang sesuai'
                        : 'Mulai kemitraan pertama Anda'}
                    </h3>
                    <p>
                      {partnerships.data?.length
                        ? 'Coba kata pencarian, posisi, atau status kemitraan lain.'
                        : 'Temukan produsen atau toko, lalu ajukan kerja sama titip jual.'}
                    </p>
                    <div className="actions">
                      <Link
                        className="button primary"
                        to="/umkm"
                      >
                        Cari Mitra <ArrowRight size={16} />
                      </Link>
                      {Boolean(partnerships.data?.length) && (
                        <button
                          type="button"
                          className="button outline"
                          onClick={() => {
                            setPartnerSearch('');
                            setPositionFilter('all');
                            setParams({ view: 'partners', status: 'all' });
                          }}
                        >
                          Reset Filter
                        </button>
                      )}
                    </div>
                  </div>
                )}
              <BrowseStatus
                error={partnerships.error}
                loading={partnerships.isPending}
                empty={false}
                retry={() => void partnerships.refetch()}
              >
                <div className="partnership-grid">
                  {visiblePartnerships.map((k) => (
                    <PartnershipCard
                      key={k.id}
                      partnership={k}
                    >
                      {k.status === 'negotiating' && (
                        <Notice>
                          Langkah berikutnya: usulkan ketentuan titip jual di bawah, lalu kedua
                          pihak menyetujui versi yang sama untuk mengaktifkan kerja sama.
                        </Notice>
                      )}
                      <details
                        className="cooperation-agreement"
                        open={k.status === 'negotiating' ? true : undefined}
                      >
                        <summary>
                          {k.status === 'negotiating' ? 'Susun Kesepakatan' : 'Kelola Kesepakatan'}{' '}
                          <ArrowRight
                            size={15}
                            aria-hidden="true"
                          />
                        </summary>
                        {k.agreements.map((g) => (
                          <AgreementView
                            g={g}
                            k={k}
                            key={g.id}
                            action={action}
                          />
                        ))}
                        {k.status !== 'ended' && (
                          <details>
                            <summary>Usulkan versi kesepakatan</summary>
                            <Editor
                              title="Ketentuan titip jual"
                              action="Kirim usulan"
                              pending={action.pending}
                              submit={(f) =>
                                action.send(
                                  '/partnerships/' + k.id + '/agreements',
                                  {
                                    expected_version: k.version,
                                    unit_sale_price: integer(f, 'sale'),
                                    unit_settlement_price: integer(f, 'settle'),
                                    min_quantity: integer(f, 'minimum'),
                                    settlement_due_days: integer(f, 'days'),
                                    delivery_terms: text(f, 'delivery'),
                                    return_terms: text(f, 'returns'),
                                    loss_terms: text(f, 'loss'),
                                    ending_terms: text(f, 'ending'),
                                  },
                                  'Versi kesepakatan diusulkan.',
                                )
                              }
                            >
                              <div className="form-grid">
                                <label>
                                  Harga jual per unit (Rp)
                                  <input
                                    name="sale"
                                    type="number"
                                    min={1}
                                    max={1000000000}
                                    required
                                  />
                                </label>
                                <label>
                                  Harga setor per unit (Rp)
                                  <input
                                    name="settle"
                                    type="number"
                                    min={1}
                                    max={1000000000}
                                    required
                                  />
                                </label>
                              </div>
                              <div className="form-grid">
                                <label>
                                  Minimal kirim
                                  <input
                                    name="minimum"
                                    type="number"
                                    min={1}
                                    max={1000000}
                                    required
                                  />
                                </label>
                                <label>
                                  Tenggat setoran (hari)
                                  <input
                                    name="days"
                                    type="number"
                                    min={1}
                                    max={90}
                                    required
                                  />
                                </label>
                              </div>
                              {(
                                [
                                  ['delivery', 'Pengiriman'],
                                  ['returns', 'Retur'],
                                  ['loss', 'Rusak atau hilang'],
                                  ['ending', 'Pengakhiran'],
                                ] as const
                              ).map(([key, caption]) => (
                                <label key={key}>
                                  {caption}
                                  <textarea
                                    name={key}
                                    required
                                    minLength={2}
                                    maxLength={800}
                                    rows={2}
                                  />
                                </label>
                              ))}
                            </Editor>
                          </details>
                        )}
                        {k.status !== 'ended' && (
                          <button
                            className="button ghost"
                            disabled={Boolean(action.pending)}
                            onClick={() => {
                              if (window.confirm('Akhiri kemitraan dan hentikan titipan baru?'))
                                void action.send(
                                  '/partnerships/' + k.id + '/end',
                                  version(k.version),
                                  'Kemitraan diakhiri.',
                                );
                            }}
                          >
                            Akhiri kemitraan
                          </button>
                        )}
                      </details>
                    </PartnershipCard>
                  ))}
                </div>
              </BrowseStatus>
            </section>
          </>
        )}
      </div>
    </>
  );
}

function ShipmentSpace({ token, accountID }: { token: string; accountID: string }) {
  const [params] = useSearchParams();
  const shipments = usePrivate<Shipment[]>('/shipments', token, accountID);
  const inventory = usePrivate<Inventory>('/inventory/balances', token, accountID);
  const partnerships = usePrivate<Partnership[]>('/partnerships', token, accountID);
  const active =
    partnerships.data?.filter((x) => x.status === 'active' && x.producer_id === x.viewer_id) || [];
  const [selection, setSelection] = useState(params.get('partnership') || '');
  const [shipmentID, setShipmentID] = useState<string | null>(null);
  const selectedShipment = shipments.data?.find((item) => item.id === shipmentID);
  const current = active.find((x) => x.id === selection);
  const selectedPartner = partnerships.data?.find(
    (item) => item.id === selectedShipment?.partnership_id,
  );
  const selectedStock = [
    ...(inventory.data?.incoming ?? []),
    ...(inventory.data?.outgoing ?? []),
    ...(inventory.data?.own ?? []),
  ].find((item) => item.product_id === selectedShipment?.product_id);
  const action = useTradeAction(token);
  return (
    <>
      <WorkspacePageHeading>
        <h1>Pengiriman Konsinyasi</h1>
        <p>Kelola pengiriman batch dan konfirmasi penerimaan barang titipan.</p>
      </WorkspacePageHeading>
      <OperationsSummary
        items={[
          {
            label: 'Dalam perjalanan',
            value: shipments.data?.filter((item) => (item.transit_quantity ?? 0) > 0).length,
            icon: Truck,
            tone: 'orange',
          },
          {
            label: 'Diterima lengkap',
            value: shipments.data?.filter((item) => item.status === 'received').length,
            icon: PackageCheck,
            tone: 'green',
          },
          {
            label: 'Diterima sebagian',
            value: shipments.data?.filter((item) => item.status === 'partially_received').length,
            icon: Boxes,
          },
          { label: 'Total pengiriman', value: shipments.data?.length, icon: FileText },
        ]}
      />
      {action.feedback}
      {(inventory.isError || partnerships.isError) && (
        <Notice error>{message(inventory.error || partnerships.error)}</Notice>
      )}
      <div className="consignment-layout">
        <BrowseStatus
          error={shipments.error}
          loading={shipments.isPending}
          empty={false}
          retry={() => void shipments.refetch()}
        >
          <ConsignmentTable
            title="Daftar Pengiriman Titipan"
            action={
              active.length > 0 ? (
                <ConsignmentForm
                  title="Catat Pengiriman"
                  anchor="kirim-titipan"
                  busy={Boolean(action.pending)}
                  feedback={action.feedback}
                >
                  {' '}
                  <Editor
                    title="Catat pengiriman"
                    action="Konfirmasi kirim"
                    pending={action.pending}
                    submit={(f) =>
                      action.send(
                        '/shipments',
                        {
                          partnership_id: selection,
                          batch_id: text(f, 'batch_id'),
                          quantity: integer(f, 'quantity'),
                        },
                        'Pengiriman dicatat. Barang dalam perjalanan.',
                      )
                    }
                  >
                    <label>
                      Kemitraan aktif
                      <select
                        value={selection}
                        onChange={(e) => setSelection(e.target.value)}
                        required
                      >
                        <option value="">Pilih kemitraan</option>
                        {active.map((k) => (
                          <option
                            value={k.id}
                            key={k.id}
                          >
                            {k.product_name} → {k.retailer_name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="form-grid">
                      <label>
                        Batch
                        <select
                          key={selection}
                          name="batch_id"
                          defaultValue=""
                          required
                        >
                          <option value="">Pilih batch</option>
                          {inventory.data?.own
                            .filter(
                              (b) =>
                                b.product_id === current?.product_id && b.available_quantity > 0,
                            )
                            .map((b) => (
                              <option
                                value={b.id}
                                key={b.id}
                              >
                                {b.lot_code} · {b.available_quantity} {b.unit}
                              </option>
                            ))}
                        </select>
                      </label>
                      <label>
                        Jumlah dikirim
                        <input
                          name="quantity"
                          type="number"
                          min={1}
                          max={1000000}
                          required
                        />
                      </label>
                    </div>
                  </Editor>
                </ConsignmentForm>
              ) : undefined
            }
            columns={['Produk', 'Mitra', 'Batch', 'Dikirim', 'Diterima']}
            selectedID={selectedShipment?.id}
            onSelect={setShipmentID}
            rows={(shipments.data ?? []).map((item) => {
              const partner = partnerships.data?.find(
                (partner) => partner.id === item.partnership_id,
              );
              const peer = partner
                ? item.viewer_id === item.producer_id
                  ? partner.retailer_name
                  : partner.producer_name
                : '—';
              return {
                id: item.id,
                status: item.status ?? '',
                statusLabel: label(item.status),
                search: [item.product_name, item.lot_code, peer].join(' '),
                cells: [
                  <span className="consignment-product">
                    <CatalogImage
                      kind="product"
                      imageID={
                        [
                          ...(inventory.data?.incoming ?? []),
                          ...(inventory.data?.outgoing ?? []),
                          ...(inventory.data?.own ?? []),
                        ].find((stock) => stock.product_id === item.product_id)?.image_id
                      }
                      token={token}
                      fallback={<PackageCheck size={20} />}
                    />
                    <strong>{item.product_name}</strong>
                  </span>,
                  peer,
                  item.lot_code,
                  <span className="consignment-number">
                    {item.quantity} {item.unit}
                  </span>,
                  <span className="consignment-number">
                    {item.received_quantity} {item.unit}
                  </span>,
                ],
              };
            })}
          />
        </BrowseStatus>
        {selectedShipment && (
          <ConsignmentDetail
            title="Detail Pengiriman"
            busy={Boolean(action.pending)}
            onClose={() => setShipmentID(null)}
          >
            {action.feedback}
            <div className="consignment-detail-product">
              <CatalogImage
                kind="product"
                imageID={selectedStock?.image_id}
                token={token}
                className="consignment-detail-photo"
                fallback={
                  <PackageCheck
                    size={30}
                    aria-hidden="true"
                  />
                }
              />
              <div>
                <h3>{selectedShipment.product_name}</h3>
                <p>
                  {selectedShipment.viewer_id === selectedShipment.producer_id
                    ? 'Toko'
                    : 'Produsen'}
                  :{' '}
                  {selectedShipment.viewer_id === selectedShipment.producer_id
                    ? selectedPartner?.retailer_name || '—'
                    : selectedPartner?.producer_name || '—'}
                </p>
                <ConsignmentStatus status={selectedShipment.status ?? ''}>
                  {label(selectedShipment.status)}
                </ConsignmentStatus>
              </div>
            </div>
            <dl className="consignment-request-facts">
              <div>
                <dt>
                  <Boxes
                    size={18}
                    aria-hidden="true"
                  />
                  Batch
                </dt>
                <dd>{selectedShipment.lot_code}</dd>
              </div>
              <div>
                <dt>
                  <CalendarDays
                    size={18}
                    aria-hidden="true"
                  />
                  Tanggal kirim
                </dt>
                <dd>
                  {new Date(selectedShipment.dispatched_at).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </dd>
              </div>
              <div>
                <dt>
                  <Truck
                    size={18}
                    aria-hidden="true"
                  />
                  Dikirim
                </dt>
                <dd>
                  {selectedShipment.quantity} {selectedShipment.unit}
                </dd>
              </div>
              <div>
                <dt>
                  <PackageCheck
                    size={18}
                    aria-hidden="true"
                  />
                  Diterima
                </dt>
                <dd>
                  {selectedShipment.received_quantity} {selectedShipment.unit}
                </dd>
              </div>
              <div>
                <dt>
                  <Truck
                    size={18}
                    aria-hidden="true"
                  />
                  Dalam perjalanan
                </dt>
                <dd>
                  {selectedShipment.transit_quantity} {selectedShipment.unit}
                </dd>
              </div>
            </dl>
            <div className="consignment-detail-actions">
              {selectedShipment.viewer_id === selectedShipment.retailer_id &&
                Boolean(selectedShipment.transit_quantity) && (
                  <Editor
                    title="Konfirmasi penerimaan fisik"
                    action="Catat penerimaan"
                    pending={action.pending}
                    submit={(fields) =>
                      action.send(
                        '/shipments/' + selectedShipment.id + '/receipts',
                        {
                          expected_version: selectedShipment.version,
                          quantity: integer(fields, 'quantity'),
                        },
                        'Penerimaan tercatat.',
                      )
                    }
                  >
                    <label>
                      Jumlah diterima
                      <input
                        name="quantity"
                        type="number"
                        min={1}
                        max={selectedShipment.transit_quantity}
                        required
                      />
                    </label>
                  </Editor>
                )}
            </div>
          </ConsignmentDetail>
        )}
      </div>
    </>
  );
}

export function TradeWorkspace({
  section,
  token,
  accountID,
}: {
  section: WorkSection;
  token: string;
  accountID: string;
}) {
  if (section === 'opportunities')
    return (
      <PartnershipOpportunities>
        <OwnOpportunities
          token={token}
          accountID={accountID}
          embedded
        />
      </PartnershipOpportunities>
    );
  if (section === 'partnerships')
    return (
      <PartnershipSpace
        token={token}
        accountID={accountID}
      />
    );
  if (section === 'stock')
    return (
      <InventoryWorkspace
        token={token}
        accountID={accountID}
      />
    );
  return (
    <ShipmentSpace
      token={token}
      accountID={accountID}
    />
  );
}
