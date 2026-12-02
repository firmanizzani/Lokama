import { OperationsStatus, OperationsSummary } from '../workspace/OperationsSummary';
import { publicImages } from '../../shared/lib/public-visuals';
import { type FormEvent, type ReactNode, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  MapPin,
  Handshake,
  Clock3,
  FileText,
  Truck,
  PackageCheck,
  Boxes,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, money, type Business, type Product } from '../../shared/lib/api';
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
};
type Application = {
  id: string;
  version: number;
  status: string;
  product_name: string;
  producer_name: string;
  retailer_name: string;
  quantity: number;
  schedule: string;
  note: string;
  viewer_id: string;
  initiated_by: string;
  comments: { body: string; author_id: string; created_at: string }[];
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
type Partnership = {
  id: string;
  version: number;
  status: string;
  product_id: string;
  product_name: string;
  producer_name: string;
  retailer_name: string;
  viewer_id: string;
  producer_id: string;
  agreements: Agreement[];
};
type StockLine = {
  id: string;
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
  version: number;
  retailer_id: string;
  producer_id: string;
  viewer_id: string;
};
type Inventory = { own: StockLine[]; incoming: StockLine[]; outgoing: StockLine[] };
type Movement = {
  id: string;
  product_name: string;
  source_kind: string;
  bucket: string;
  quantity_delta: number;
  occurred_at: string;
};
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
    if (await submit(new FormData(form))) form.reset();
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
                  <img
                    alt=""
                    loading="lazy"
                    width={760}
                    height={504}
                    src={item.seeking === 'producer' ? publicImages.producer : publicImages.market}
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

function OwnOpportunities({ token, accountID }: { token: string; accountID: string }) {
  const opportunities = usePrivate<Opportunity[]>('/opportunities/me', token, accountID);
  const action = useTradeAction(token);
  return (
    <>
      <div className="page-intro compact">
        <h1>Peluang usaha</h1>
        <p>
          Buat kebutuhan produk atau ajakan untuk toko mitra. Terbitkan profil usaha terlebih dahulu
          agar peluang tampil publik.
        </p>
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

function ApplicationForm({ token, accountID }: { token: string; accountID: string }) {
  const [params] = useSearchParams();
  const slug = params.get('target') || '';
  const opportunity = params.get('opportunity') || '';
  const [position, setPosition] = useState(
    params.get('position') === 'retailer' ? 'retailer' : 'producer',
  );
  const target = useQuery({
    queryKey: ['discovery', 'detail', slug],
    enabled: Boolean(slug),
    queryFn: ({ signal }) =>
      api<Business>('/businesses/' + encodeURIComponent(slug), { signal }).then((r) => r.data),
  });
  const own = usePrivate<Product[]>(
    '/products',
    token,
    accountID,
    Boolean(slug) && position === 'producer',
  );
  const other = useQuery({
    queryKey: ['discovery', 'catalog', 'target', slug],
    enabled: Boolean(slug) && position === 'retailer',
    queryFn: ({ signal }) =>
      api<Product[]>('/products/public?' + new URLSearchParams({ business: slug }), {
        signal,
      }).then((r) => r.data),
  });
  const action = useTradeAction(token);
  if (!slug)
    return (
      <Link
        className="text-link"
        to="/umkm"
      >
        Temukan calon mitra <ArrowRight size={16} />
      </Link>
    );
  if (target.isError) return <Notice error>{message(target.error)}</Notice>;
  if (target.isPending) return <Notice>Memuat calon mitra…</Notice>;
  const source = position === 'producer' ? own : other;
  const products = source.data?.filter((p) => !p.archived) || [];
  return (
    <>
      {action.feedback}
      {source.isError && <Notice error>{message(source.error)}</Notice>}
      <Editor
        title={'Ajukan kerja sama ke ' + target.data.name}
        action="Kirim pengajuan"
        pending={action.pending}
        submit={(f) =>
          action.send(
            '/applications',
            {
              target_slug: slug,
              opportunity_id: opportunity,
              position,
              product_id: text(f, 'product_id'),
              quantity: integer(f, 'quantity'),
              schedule: text(f, 'schedule'),
              note: text(f, 'note'),
            },
            'Pengajuan dikirim ke calon mitra.',
          )
        }
      >
        <label>
          Posisi usahamu
          <select
            value={position}
            disabled={Boolean(opportunity)}
            onChange={(e) => setPosition(e.target.value)}
          >
            <option value="producer">Produsen</option>
            <option value="retailer">Toko penerima</option>
          </select>
        </label>
        <div className="form-grid">
          <label>
            Produk
            <select
              name="product_id"
              required
              defaultValue=""
            >
              <option value="">{source.isPending ? 'Memuat produk…' : 'Pilih produk'}</option>
              {products.map((p) => (
                <option
                  key={p.id}
                  value={p.id}
                >
                  {p.name}
                </option>
              ))}
            </select>
          </label>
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
        </div>
        <label>
          Jadwal
          <input
            name="schedule"
            minLength={2}
            maxLength={120}
            required
          />
        </label>
        <label>
          Catatan
          <textarea
            name="note"
            maxLength={800}
            rows={3}
          />
        </label>
      </Editor>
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
  const applications = usePrivate<Application[]>('/applications', token, accountID);
  const partnerships = usePrivate<Partnership[]>('/partnerships', token, accountID);
  const action = useTradeAction(token);
  return (
    <>
      <div className="page-intro compact operations-page-intro">
        <div>
          <h1>Kemitraan</h1>
          <p>Kelola pengajuan kerja sama dan pantau kesepakatan titip jual.</p>
        </div>
        <a
          className="button primary"
          href="#ajukan-kemitraan"
        >
          Ajukan kemitraan <ArrowRight size={16} />
        </a>
      </div>
      <OperationsSummary
        items={[
          {
            label: 'Mitra aktif',
            value: partnerships.data?.filter((k) => k.status === 'active').length,
            icon: Handshake,
            tone: 'green',
          },
          {
            label: 'Menunggu kesepakatan',
            value: partnerships.data?.filter((k) => k.status === 'negotiating').length,
            icon: FileText,
          },
          {
            label: 'Pengajuan menunggu',
            value: applications.data?.filter((a) => a.status === 'pending').length,
            icon: Clock3,
            tone: 'orange',
          },
          { label: 'Total pengajuan', value: applications.data?.length, icon: Boxes },
        ]}
      />
      {action.feedback}
      <div className="operations-layout operations-dashboard">
        <section
          className="operations-panel"
          aria-label="Pengajuan kemitraan"
        >
          <div className="operations-panel-heading">
            <h2 className="workspace-heading">Pengajuan kemitraan</h2>
            <Link
              className="text-link"
              to="/app/kemitraan/rekomendasi"
            >
              Rekomendasi mitra
            </Link>
          </div>
          <BrowseStatus
            error={applications.error}
            loading={applications.isPending}
            empty={applications.data?.length === 0}
            retry={() => void applications.refetch()}
          >
            <div className="trade-stack">
              {applications.data?.map((a) => (
                <article
                  className="editor"
                  key={a.id}
                >
                  <h3>
                    {a.product_name}{' '}
                    <OperationsStatus
                      tone={
                        a.status === 'accepted'
                          ? 'green'
                          : a.status === 'pending'
                            ? 'orange'
                            : 'neutral'
                      }
                    >
                      {label(a.status)}
                    </OperationsStatus>
                  </h3>
                  <p>
                    {a.producer_name} → {a.retailer_name} · {a.quantity} unit · {a.schedule}
                  </p>
                  {a.note && <p>{a.note}</p>}
                  {a.comments.map((comment, i) => (
                    <p
                      className="trade-comment"
                      key={i}
                    >
                      <b>{comment.author_id === a.viewer_id ? 'Usahamu' : 'Calon mitra'}</b>{' '}
                      {comment.body}
                    </p>
                  ))}
                  {a.status === 'pending' && (
                    <>
                      <Editor
                        title="Komentar"
                        action="Kirim komentar"
                        pending={action.pending}
                        submit={(f) =>
                          action.send(
                            '/applications/' + a.id + '/comments',
                            { body: text(f, 'body') },
                            'Komentar ditambahkan.',
                          )
                        }
                      >
                        <label>
                          Pesan
                          <textarea
                            name="body"
                            required
                            maxLength={800}
                            rows={2}
                          />
                        </label>
                      </Editor>
                      <div className="actions">
                        {(a.initiated_by === a.viewer_id
                          ? [['wid', 'Tarik pengajuan']]
                          : [
                              ['acc', 'Terima pengajuan'],
                              ['rej', 'Tolak pengajuan'],
                            ]
                        ).map(([decision, caption]) => (
                          <button
                            key={decision}
                            className="button outline"
                            disabled={Boolean(action.pending)}
                            onClick={() =>
                              void action.send(
                                '/applications/' + a.id + '/decision',
                                {
                                  ...version(a.version),
                                  decision:
                                    decision === 'wid'
                                      ? 'withdrawn'
                                      : decision === 'acc'
                                        ? 'accepted'
                                        : 'rejected',
                                },
                                'Status pengajuan diperbarui.',
                              )
                            }
                          >
                            {caption}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </article>
              ))}
            </div>
          </BrowseStatus>
        </section>
        <section
          className="operations-panel"
          aria-label="Kesepakatan kemitraan"
        >
          <div className="operations-panel-heading">
            <h2 className="workspace-heading">Kesepakatan</h2>
            <Link
              className="text-link"
              to="/app/kemitraan/kondisi"
            >
              Kondisi kemitraan
            </Link>
          </div>
          <BrowseStatus
            error={partnerships.error}
            loading={partnerships.isPending}
            empty={partnerships.data?.length === 0}
            retry={() => void partnerships.refetch()}
          >
            <div className="trade-stack">
              {partnerships.data?.map((k) => (
                <article
                  key={k.id}
                  className="editor"
                >
                  <h3>
                    {k.product_name}{' '}
                    <OperationsStatus
                      tone={
                        k.status === 'active'
                          ? 'green'
                          : k.status === 'negotiating'
                            ? 'orange'
                            : 'neutral'
                      }
                    >
                      {label(k.status)}
                    </OperationsStatus>
                  </h3>
                  <p>
                    {k.producer_name} → {k.retailer_name}
                  </p>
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
                </article>
              ))}
            </div>
          </BrowseStatus>
        </section>
      </div>
      <div
        id="ajukan-kemitraan"
        className="operations-anchor"
        tabIndex={-1}
      >
        <ApplicationForm
          token={token}
          accountID={accountID}
        />
      </div>
    </>
  );
}

function StockSpace({ token, accountID }: { token: string; accountID: string }) {
  const inventory = usePrivate<Inventory>('/inventory/balances', token, accountID);
  const ledger = usePrivate<Movement[]>('/inventory/ledger', token, accountID);
  const products = usePrivate<Product[]>('/products', token, accountID);
  const [tab, setTab] = useState<keyof Inventory>('own');
  const action = useTradeAction(token);
  const lines = inventory.data?.[tab] || [];
  return (
    <>
      <div className="page-intro compact">
        <h1>Persediaan</h1>
        <p>Lihat saldo per batch dan bedakan barang milik sendiri dari titipan.</p>
        <Link
          className="text-link"
          to="/app/ai?mode=record"
        >
          Catat dengan AI{' '}
          <ArrowRight
            size={16}
            aria-hidden="true"
          />
        </Link>
      </div>
      <OperationsSummary
        items={[
          { label: 'Batch stok sendiri', value: inventory.data?.own.length, icon: Boxes },
          {
            label: 'Batch titipan masuk',
            value: inventory.data?.incoming.length,
            icon: PackageCheck,
            tone: 'green',
          },
          { label: 'Batch titipan keluar', value: inventory.data?.outgoing.length, icon: Truck },
          { label: 'Mutasi tercatat', value: ledger.data?.length, icon: FileText },
        ]}
      />
      {action.feedback}
      <div className="operations-layout">
        <section
          className="operations-panel"
          aria-label="Saldo dan mutasi persediaan"
        >
          <div className="actions operations-tabs">
            {(
              [
                ['own', 'Produk sendiri'],
                ['incoming', 'Titipan masuk'],
                ['outgoing', 'Titipan keluar'],
              ] as const
            ).map(([key, caption]) => (
              <button
                type="button"
                className={tab === key ? 'button primary' : 'button outline'}
                aria-pressed={tab === key}
                onClick={() => setTab(key)}
                key={key}
              >
                {caption}
              </button>
            ))}
          </div>
          <BrowseStatus
            error={inventory.error}
            loading={inventory.isPending}
            empty={lines.length === 0}
            retry={() => void inventory.refetch()}
          >
            <div className="workspace-table-frame operations-table">
              <table className="workspace-table">
                <thead>
                  <tr>
                    <th>Produk</th>
                    <th>Batch</th>
                    <th>Kedaluwarsa</th>
                    <th className="numeric">Stok tersedia</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line) => (
                    <tr key={line.id}>
                      <th scope="row">{line.product_name}</th>
                      <td>{line.lot_code}</td>
                      <td>{line.expires_on ?? '—'}</td>
                      <td className="numeric">
                        {line.available_quantity} {line.unit}
                        {line.transit_quantity ? (
                          <small>Dalam perjalanan {line.transit_quantity}</small>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </BrowseStatus>
          <h2 className="workspace-heading">Riwayat mutasi</h2>
          <BrowseStatus
            error={ledger.error}
            loading={ledger.isPending}
            empty={ledger.data?.length === 0}
            retry={() => void ledger.refetch()}
          >
            <div className="workspace-table-frame operations-table">
              <table className="workspace-table">
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Produk</th>
                    <th>Jenis</th>
                    <th className="numeric">Jumlah</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.data?.map((item) => (
                    <tr key={item.id}>
                      <td>{new Date(item.occurred_at).toLocaleString('id-ID')}</td>
                      <th scope="row">{item.product_name}</th>
                      <td>
                        <OperationsStatus tone={item.quantity_delta > 0 ? 'green' : 'orange'}>
                          {label(item.source_kind)}
                        </OperationsStatus>
                      </td>
                      <td className="numeric">
                        {item.quantity_delta > 0 ? '+' : ''}
                        {item.quantity_delta}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </BrowseStatus>
        </section>
        <aside>
          <Editor
            title="Catat stok awal"
            action="Simpan batch"
            pending={action.pending}
            submit={(f) =>
              action.send(
                '/inventory/opening-stock',
                {
                  product_id: text(f, 'product_id'),
                  lot_code: text(f, 'lot_code'),
                  quantity: integer(f, 'quantity'),
                  expires_on: text(f, 'expires_on'),
                },
                'Batch dan mutasi stok awal dicatat.',
              )
            }
          >
            {products.isError && (
              <div className="actions operations-tabs">
                <Notice error>{message(products.error)}</Notice>
                <button
                  className="button outline"
                  type="button"
                  onClick={() => void products.refetch()}
                >
                  Coba lagi
                </button>
              </div>
            )}
            <div className="form-grid">
              <label>
                Produk
                <select
                  name="product_id"
                  defaultValue=""
                  required
                >
                  <option value="">
                    {products.isPending ? 'Memuat produk…' : 'Pilih produk sendiri'}
                  </option>
                  {products.data
                    ?.filter((p) => !p.archived)
                    .map((p) => (
                      <option
                        key={p.id}
                        value={p.id}
                      >
                        {p.name}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Kode batch
                <input
                  name="lot_code"
                  maxLength={40}
                  required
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
                Tanggal kedaluwarsa (opsional)
                <input
                  name="expires_on"
                  type="date"
                />
              </label>
            </div>
          </Editor>
        </aside>
      </div>
    </>
  );
}

function ShipmentSpace({ token, accountID }: { token: string; accountID: string }) {
  const shipments = usePrivate<Shipment[]>('/shipments', token, accountID);
  const inventory = usePrivate<Inventory>('/inventory/balances', token, accountID);
  const partnerships = usePrivate<Partnership[]>('/partnerships', token, accountID);
  const active =
    partnerships.data?.filter((x) => x.status === 'active' && x.producer_id === x.viewer_id) || [];
  const [selection, setSelection] = useState('');
  const [shipmentID, setShipmentID] = useState('');
  const selectedShipment =
    shipments.data?.find((item) => item.id === shipmentID) ?? shipments.data?.[0];
  const current = active.find((x) => x.id === selection);
  const action = useTradeAction(token);
  return (
    <>
      <div className="page-intro compact operations-page-intro">
        <div>
          <h1>Konsinyasi</h1>
          <p>Kelola pengiriman batch dan konfirmasi penerimaan barang titipan.</p>
        </div>
        <a
          className="button primary"
          href="#kirim-titipan"
        >
          <Truck size={17} /> Kirim titipan
        </a>
      </div>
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
      <div className="operations-layout">
        <section
          className="operations-panel"
          aria-label="Daftar pengiriman"
        >
          <div className="operations-panel-heading">
            <h2 className="workspace-heading">Daftar Pengiriman Titipan</h2>
          </div>
          <BrowseStatus
            error={shipments.error}
            loading={shipments.isPending}
            empty={shipments.data?.length === 0}
            retry={() => void shipments.refetch()}
          >
            <div className="workspace-table-frame operations-table">
              <table className="workspace-table">
                <thead>
                  <tr>
                    <th>Produk</th>
                    <th>Batch</th>
                    <th className="numeric">Dikirim</th>
                    <th className="numeric">Diterima</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {shipments.data?.map((item) => (
                    <tr
                      key={item.id}
                      data-selected={selectedShipment?.id === item.id}
                    >
                      <th scope="row">{item.product_name}</th>
                      <td>{item.lot_code}</td>
                      <td className="numeric">{item.quantity}</td>
                      <td className="numeric">{item.received_quantity}</td>
                      <td>
                        <OperationsStatus tone={item.status === 'received' ? 'green' : 'orange'}>
                          {label(item.status)}
                        </OperationsStatus>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="button outline operations-row-button"
                          aria-pressed={selectedShipment?.id === item.id}
                          onClick={() => setShipmentID(item.id)}
                        >
                          Detail
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="trade-stack operations-record-detail">
              {(selectedShipment ? [selectedShipment] : []).map((s) => (
                <article
                  className="editor"
                  key={s.id}
                >
                  <h2>
                    {s.product_name} · {label(s.status)}
                  </h2>
                  <p>
                    Batch {s.lot_code} · Dikirim {s.quantity} · Diterima {s.received_quantity} ·
                    Dalam perjalanan {s.transit_quantity}
                  </p>
                  {s.viewer_id === s.retailer_id && Boolean(s.transit_quantity) && (
                    <Editor
                      title="Konfirmasi penerimaan fisik"
                      action="Catat penerimaan"
                      pending={action.pending}
                      submit={(f) =>
                        action.send(
                          '/shipments/' + s.id + '/receipts',
                          { expected_version: s.version, quantity: integer(f, 'quantity') },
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
                          max={s.transit_quantity}
                          required
                        />
                      </label>
                    </Editor>
                  )}
                </article>
              ))}
            </div>
          </BrowseStatus>
        </section>
        <aside
          id="kirim-titipan"
          className="operations-anchor"
          tabIndex={-1}
        >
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
                    .filter((b) => b.product_id === current?.product_id && b.available_quantity > 0)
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
        </aside>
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
      <OwnOpportunities
        token={token}
        accountID={accountID}
      />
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
      <StockSpace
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
