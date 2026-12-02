import { type FormEvent, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Download,
  NotebookPen,
  Sparkles,
  TriangleAlert,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, money, type Product } from '../../shared/lib/api';
import { Notice } from '../../shared/components/Notice';
import { BrowseStatus } from '../../shared/components/BrowseStatus';
import { usePrivate } from '../../shared/hooks/usePrivate';
import { useTradeAction } from '../../shared/hooks/useTradeAction';
import { SalesComposition, SalesTrend, type DailySale } from '../workspace/WorkspaceOverview';

type Props = { token: string; accountID: string };
export type InsightSection =
  'reports' | 'expiry' | 'health' | 'recommendations' | 'supply' | 'assistant' | 'import';
type Report = {
  period_start: string;
  period_end: string;
  own_sales: number;
  consignment_gross: number;
  retailer_share: number;
  owed_to_producers: number;
  producer_rights: number;
  posted_correction_gross: number;
  producer_rights_corrections: number;
  sales_count: number;
  product_units: number;
  daily_sales?: DailySale[];
};
type ReportLine = {
  id: string;
  product_name: string;
  unit: string;
  quantity: number;
  sold_at: string;
  position: string;
  visible_unit_value: number;
};
type Partnership = {
  id: string;
  viewer_id: string;
  producer_id: string;
  retailer_id: string;
  product_name: string;
  producer_name: string;
  retailer_name: string;
  status: string;
};
type Health = {
  period_start: string;
  period_end: string;
  due_invoices: number;
  on_time_invoices: number;
  outstanding: number;
  received_units: number;
  returned_units: number;
  open_transit_units: number;
  stock_discrepancies: number;
  sales_days: number;
};
type Expiry = {
  id: string;
  product_name: string;
  lot_code: string;
  expires_on: string;
  available_quantity: number;
  unit: string;
  location_name: string;
  position: string;
  days_remaining: number;
};
type Recommendation = {
  slug: string;
  name: string;
  city: string;
  category_matches: boolean;
  same_city: boolean;
  stated_quantity?: number;
  schedule?: string;
  estimated_km?: number;
};
type Supply = {
  id: string;
  partnership_id: string;
  original_quantity: number;
  original_needed_on: string;
  quantity: number;
  needed_on: string;
  product_name: string;
  unit: string;
  note: string;
  response_note: string;
  status: string;
  version: number;
  is_producer: boolean;
  shipped: number;
  received: number;
};
type Shipment = {
  id: string;
  partnership_id: string;
  lot_code: string;
  quantity: number;
  received_quantity: number;
  producer_id: string;
  viewer_id: string;
};
type Analysis = {
  mode: 'model' | 'report_fallback';
  finding: string;
  next_action: string;
  limitation: string;
  metrics: Report;
  source_path: string;
};
type Draft = {
  id: string;
  product_name: string;
  quantity: number;
  lot_code: string;
  expires_on?: string;
  expires_at: string;
};
type UploadPreview = {
  draft_id: string;
  can_confirm: boolean;
  rows: {
    row: number;
    name: string;
    sku: string;
    category: string;
    unit: string;
    price_amount: number;
    opening_stock: number;
    errors: string[];
  }[];
};

const errText = (error: unknown) =>
  error instanceof Error ? error.message : 'Permintaan gagal. Coba lagi.';
const integer = new Intl.NumberFormat('id-ID');
const moneyMetrics: [keyof Report, string][] = [
  ['own_sales', 'Penjualan sendiri'],
  ['consignment_gross', 'Penjualan titipan bruto'],
  ['retailer_share', 'Bagian toko dari titipan'],
  ['owed_to_producers', 'Hak produsen yang tercatat oleh toko'],
  ['producer_rights', 'Hak usaha sebagai produsen'],
  ['posted_correction_gross', 'Koreksi penjualan toko'],
  ['producer_rights_corrections', 'Koreksi hak usaha sebagai produsen'],
];

function ReportCards({ report }: { report: Report }) {
  return (
    <>
      <div className="insight-metrics">
        {moneyMetrics.map(([key, label]) => (
          <div key={key}>
            <span>{label}</span>
            <strong>{money.format(Number(report[key]))}</strong>
          </div>
        ))}
        <div>
          <span>Transaksi toko</span>
          <strong>{integer.format(report.sales_count)}</strong>
        </div>
      </div>
      {report.daily_sales && (
        <div className="report-analytics">
          <section className="overview-panel">
            <h2>Tren penjualan bruto</h2>
            <SalesTrend sales={report.daily_sales} />
          </section>
          <section className="overview-panel">
            <h2>Komposisi penjualan</h2>
            <SalesComposition
              own={report.own_sales}
              consignment={report.consignment_gross}
            />
          </section>
        </div>
      )}
      <p className="muted-note">
        Periode {report.period_start} sampai {report.period_end}. Nilai bruto dan koreksi
        ditampilkan terpisah.
      </p>
    </>
  );
}

function Reports({ token, accountID }: Props) {
  const [filters, setFilters] = useState('');
  const report = usePrivate<Report>('/reports/summary?' + filters, token, accountID);
  const lines = usePrivate<ReportLine[]>('/reports/drilldown?' + filters, token, accountID);
  const products = usePrivate<Product[]>('/products', token, accountID);
  const partners = usePrivate<Partnership[]>('/partnerships', token, accountID);
  function filter(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const params = new URLSearchParams();
    for (const [k, v] of new FormData(e.currentTarget)) if (v) params.set(k, String(v));
    setFilters(params.toString());
  }
  function exportCSV() {
    const data = lines.data || [];
    const escape = (entry: string | number) => {
      const value = String(entry);
      return '"' + (/^[\s]*[=+\-@]/.test(value) ? "'" : '') + value.replaceAll('"', '""') + '"';
    };
    const csv = [
      ['Produk', 'Tanggal', 'Peran', 'Jumlah', 'Satuan', 'Nilai per unit'],
      ...data.map((x) => [
        x.product_name,
        x.sold_at,
        x.position,
        x.quantity,
        x.unit,
        x.visible_unit_value,
      ]),
    ]
      .map((row) => row.map(escape).join(','))
      .join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'lokama-rincian-penjualan.csv';
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 2500);
  }
  return (
    <>
      <div className="page-intro compact">
        <h1>Laporan usaha</h1>
        <p>Tinjau penjualan, hak produsen, bagian toko, dan koreksi yang tercatat.</p>
      </div>
      <form
        className="filter-bar"
        onSubmit={filter}
      >
        <label>
          Awal periode
          <input
            type="date"
            name="start"
          />
        </label>
        <label>
          Akhir periode
          <input
            type="date"
            name="end"
          />
        </label>
        <label>
          Produk sendiri
          <select name="product_id">
            <option value="">Semua produk</option>
            {products.data?.map((p) => (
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
          Mitra
          <select name="partnership_id">
            <option value="">Semua mitra</option>
            {partners.data?.map((p) => (
              <option
                key={p.id}
                value={p.id}
              >
                {p.product_name} ·{' '}
                {p.producer_id === p.viewer_id ? p.retailer_name : p.producer_name}
              </option>
            ))}
          </select>
        </label>
        <button className="button primary">Terapkan filter</button>
      </form>
      <BrowseStatus
        error={report.error}
        loading={report.isPending}
        empty={false}
        retry={() => void report.refetch()}
      >
        {report.data && <ReportCards report={report.data} />}
      </BrowseStatus>
      <h2
        className="workspace-heading"
        id="rincian-laporan"
        tabIndex={-1}
      >
        Sumber penjualan
      </h2>
      <BrowseStatus
        error={lines.error}
        loading={lines.isPending}
        empty={lines.data?.length === 0}
        retry={() => void lines.refetch()}
      >
        <button
          className="button outline"
          onClick={exportCSV}
        >
          <Download size={16} /> Unduh rincian yang tampil
        </button>
        <div className="workspace-list">
          {lines.data?.map((line) => (
            <article key={line.id}>
              <div>
                <h2>{line.product_name}</h2>
                <p>
                  {line.position} · {new Date(line.sold_at).toLocaleString('id-ID')}
                </p>
              </div>
              <strong>
                {integer.format(line.quantity)} {line.unit} ·{' '}
                {money.format(line.visible_unit_value)} per unit
              </strong>
            </article>
          ))}
        </div>
      </BrowseStatus>
    </>
  );
}

function ExpirySpace({ token, accountID }: Props) {
  const result = usePrivate<Expiry[]>('/inventory/expiry', token, accountID);
  return (
    <>
      <div className="page-intro compact">
        <h1>Peringatan kedaluwarsa</h1>
        <p>Lihat batch yang akan habis masa simpannya dalam 14 hari atau sudah kedaluwarsa.</p>
      </div>
      <BrowseStatus
        error={result.error}
        loading={result.isPending}
        empty={result.data?.length === 0}
        retry={() => void result.refetch()}
      >
        <div className="workspace-list">
          {result.data?.map((x) => (
            <article key={x.position + x.id}>
              <div>
                <h2>
                  {x.product_name} · {x.lot_code}
                </h2>
                <p>
                  {x.location_name} · {x.available_quantity} {x.unit} · {x.expires_on}
                </p>
              </div>
              <span className="expiry-count">
                <TriangleAlert size={16} />
                {x.days_remaining < 0
                  ? 'Kedaluwarsa'
                  : x.days_remaining === 0
                    ? 'Kedaluwarsa hari ini'
                    : 'Sisa ' + x.days_remaining + ' hari'}
              </span>
            </article>
          ))}
        </div>
      </BrowseStatus>
      <div className="actions">
        <Link
          className="text-link"
          to="/app/stok"
        >
          Buka persediaan
        </Link>
        <Link
          className="text-link"
          to="/app/konsinyasi/retur"
        >
          Kelola retur titipan
        </Link>
      </div>
    </>
  );
}

function HealthSpace({ token, accountID }: Props) {
  const [id, setID] = useState('');
  const list = usePrivate<Partnership[]>('/partnerships', token, accountID);
  const result = usePrivate<Health>(
    '/partnerships/' + id + '/health',
    token,
    accountID,
    Boolean(id),
  );
  const data = result.data;
  return (
    <>
      <div className="page-intro compact">
        <h1>Kondisi kemitraan</h1>
        <p>Lihat fakta operasional dalam 30 hari terakhir untuk setiap kemitraan.</p>
      </div>
      {list.isError && <Notice error>{list.error.message}</Notice>}
      <label className="editor">
        Kemitraan
        <select
          value={id}
          onChange={(e) => setID(e.target.value)}
        >
          <option value="">Pilih kemitraan</option>
          {list.data?.map((p) => (
            <option
              value={p.id}
              key={p.id}
            >
              {p.product_name} · {p.producer_name} / {p.retailer_name}
            </option>
          ))}
        </select>
      </label>
      {id && (
        <BrowseStatus
          error={result.error}
          loading={result.isPending}
          empty={!data}
          retry={() => void result.refetch()}
        >
          {data && (
            <>
              <div className="insight-metrics">
                <div>
                  <span>Tagihan lunas tepat waktu</span>
                  <strong>
                    {data.due_invoices
                      ? data.on_time_invoices + ' dari ' + data.due_invoices
                      : 'Belum ada yang jatuh tempo'}
                  </strong>
                </div>
                <div>
                  <span>Saldo tagihan</span>
                  <strong>{money.format(data.outstanding)}</strong>
                </div>
                <div>
                  <span>Retur diterima</span>
                  <strong>
                    {data.returned_units} dari {data.received_units} unit diterima
                  </strong>
                </div>
                <div>
                  <span>Dalam perjalanan</span>
                  <strong>{data.open_transit_units} unit</strong>
                </div>
                <div>
                  <span>Sesi selisih stok</span>
                  <strong>{data.stock_discrepancies}</strong>
                </div>
                <div>
                  <span>Hari dengan penjualan</span>
                  <strong>{data.sales_days}</strong>
                </div>
              </div>
              {data.due_invoices > 0 && (
                <label className="editor">
                  Proporsi tagihan lunas tepat waktu
                  <progress
                    value={data.on_time_invoices}
                    max={data.due_invoices}
                  />
                </label>
              )}
              <p className="muted-note">
                Periode {data.period_start} sampai {data.period_end}. Ketepatan memakai tanggal
                konfirmasi produsen. Retur dan selisih mengikuti pengiriman pada periode tersebut.
              </p>
              <div className="actions">
                <Link
                  className="text-link"
                  to="/app/setoran"
                >
                  Lihat sumber tagihan
                </Link>
                <Link
                  className="text-link"
                  to="/app/konsinyasi/pengiriman"
                >
                  Lihat sumber pengiriman
                </Link>
              </div>
            </>
          )}
        </BrowseStatus>
      )}
    </>
  );
}

function Recommendations({ token, accountID }: Props) {
  const [id, setID] = useState('');
  const products = usePrivate<Product[]>('/products', token, accountID);
  const result = usePrivate<Recommendation[]>(
    '/recommendations/partners?product_id=' + id,
    token,
    accountID,
    Boolean(id),
  );
  return (
    <>
      <div className="page-intro compact">
        <h1>Rekomendasi mitra</h1>
        <p>
          Pilih produk untuk melihat toko yang sesuai berdasarkan informasi yang sudah dibagikan.
        </p>
      </div>
      {products.isError && <Notice error>{products.error.message}</Notice>}
      <label className="editor">
        Produk sendiri
        <select
          value={id}
          onChange={(e) => setID(e.target.value)}
        >
          <option value="">Pilih produk</option>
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
      {id && (
        <BrowseStatus
          error={result.error}
          loading={result.isPending}
          empty={result.data?.length === 0}
          retry={() => void result.refetch()}
        >
          <div className="workspace-list">
            {result.data?.map((r) => (
              <article key={r.slug}>
                <div>
                  <h2>{r.name}</h2>
                  <p>
                    {r.city}
                    {r.estimated_km != null
                      ? ' · Perkiraan ' + r.estimated_km + ' km garis lurus'
                      : ''}
                  </p>
                  <p>
                    {[
                      r.category_matches && 'Kategori sesuai',
                      r.same_city && 'Kota sama',
                      r.stated_quantity != null &&
                        'Kebutuhan tercatat ' + r.stated_quantity + ' unit',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  <p>{r.schedule || 'Kapasitas dan jadwal perlu dikonfirmasi.'}</p>
                </div>
                <Link
                  className="button outline"
                  to={'/umkm/' + r.slug}
                >
                  Buka profil <ArrowRight size={16} />
                </Link>
              </article>
            ))}
          </div>
        </BrowseStatus>
      )}
    </>
  );
}

const supplyStates: Record<string, string> = {
  requested: 'Menunggu produsen',
  alternative: 'Ada usulan alternatif',
  accepted: 'Disepakati',
  rejected: 'Ditolak',
  withdrawn: 'Ditarik',
};
function SupplySpace({ token, accountID }: Props) {
  const requests = usePrivate<Supply[]>('/supply-requests', token, accountID);
  const partnerships = usePrivate<Partnership[]>('/partnerships', token, accountID);
  const shipments = usePrivate<Shipment[]>('/shipments', token, accountID);
  const action = useTradeAction(token);
  async function submit(
    e: FormEvent<HTMLFormElement>,
    route: string,
    notice: string,
    format: (fields: FormData) => unknown,
  ) {
    e.preventDefault();
    const form = e.currentTarget;
    if (await action.send(route, format(new FormData(form)), notice)) form.reset();
  }
  const decision = (s: Supply, d: string) =>
    void action.send(
      '/supply-requests/' + s.id + '/decision',
      { expected_version: s.version, decision: d, quantity: 0, needed_on: '', note: '' },
      'Tanggapan tersimpan.',
    );
  return (
    <>
      <div className="page-intro compact">
        <h1>Permintaan pasokan</h1>
        <p>Ajukan tambahan barang dan pantau jumlah yang dikirim serta diterima.</p>
      </div>
      {action.feedback}
      <form
        className="editor form-stack"
        onSubmit={(e) =>
          void submit(e, '/supply-requests', 'Permintaan sudah dikirim.', (f) => ({
            partnership_id: f.get('partnership'),
            quantity: Number(f.get('quantity')),
            needed_on: f.get('needed_on'),
            note: f.get('note'),
          }))
        }
      >
        <h2>Ajukan tambahan pasokan</h2>
        <label>
          Kemitraan toko
          <select
            name="partnership"
            defaultValue=""
            required
          >
            <option value="">Pilih kemitraan aktif</option>
            {partnerships.data
              ?.filter((p) => p.retailer_id === p.viewer_id && p.status === 'active')
              .map((p) => (
                <option
                  value={p.id}
                  key={p.id}
                >
                  {p.product_name} · {p.producer_name}
                </option>
              ))}
          </select>
        </label>
        <div className="form-grid">
          <label>
            Jumlah
            <input
              type="number"
              min={1}
              max={1000000}
              name="quantity"
              required
            />
          </label>
          <label>
            Tanggal kebutuhan
            <input
              type="date"
              name="needed_on"
              required
            />
          </label>
        </div>
        <label>
          Catatan
          <textarea
            name="note"
            rows={2}
            maxLength={500}
          />
        </label>
        <button
          className="button primary"
          disabled={Boolean(action.pending)}
        >
          Kirim permintaan
        </button>
      </form>
      <BrowseStatus
        error={requests.error}
        loading={requests.isPending}
        empty={requests.data?.length === 0}
        retry={() => void requests.refetch()}
      >
        <div className="trade-stack">
          {requests.data?.map((s) => (
            <article
              className="editor"
              key={s.id}
            >
              <h2>
                {s.product_name} · {supplyStates[s.status]}
              </h2>
              <p>
                {s.quantity} {s.unit} · Dibutuhkan {s.needed_on} · Dikirim {s.shipped} · Diterima{' '}
                {s.received}
              </p>
              {s.original_quantity !== s.quantity && (
                <p>
                  Jumlah awal {s.original_quantity} {s.unit}
                </p>
              )}
              {s.note && <p>{s.note}</p>}
              {s.response_note && <p>{s.response_note}</p>}
              {s.status === 'requested' && s.is_producer && (
                <>
                  <div className="actions">
                    <button
                      className="button outline"
                      onClick={() => decision(s, 'accepted')}
                      disabled={Boolean(action.pending)}
                    >
                      Terima
                    </button>
                    <button
                      className="button ghost"
                      onClick={() => decision(s, 'rejected')}
                      disabled={Boolean(action.pending)}
                    >
                      Tolak
                    </button>
                  </div>
                  <details>
                    <summary>Usulkan alternatif</summary>
                    <form
                      className="form-stack"
                      onSubmit={(e) =>
                        void submit(
                          e,
                          '/supply-requests/' + s.id + '/decision',
                          'Alternatif dikirim ke toko.',
                          (f) => ({
                            expected_version: s.version,
                            decision: 'alternative',
                            quantity: Number(f.get('quantity')),
                            needed_on: f.get('needed_on'),
                            note: f.get('note'),
                          }),
                        )
                      }
                    >
                      <div className="form-grid">
                        <label>
                          Jumlah alternatif
                          <input
                            type="number"
                            min={1}
                            max={1000000}
                            name="quantity"
                            required
                          />
                        </label>
                        <label>
                          Tanggal alternatif
                          <input
                            type="date"
                            name="needed_on"
                            required
                          />
                        </label>
                      </div>
                      <label>
                        Catatan
                        <textarea
                          name="note"
                          rows={2}
                          maxLength={500}
                        />
                      </label>
                      <button
                        className="button outline"
                        disabled={Boolean(action.pending)}
                      >
                        Kirim alternatif
                      </button>
                    </form>
                  </details>
                </>
              )}
              {!s.is_producer && s.status === 'alternative' && (
                <div className="actions">
                  <button
                    className="button outline"
                    disabled={Boolean(action.pending)}
                    onClick={() => decision(s, 'accepted')}
                  >
                    Setujui alternatif
                  </button>
                  <button
                    className="button ghost"
                    disabled={Boolean(action.pending)}
                    onClick={() => decision(s, 'rejected')}
                  >
                    Tolak alternatif
                  </button>
                </div>
              )}
              {!s.is_producer && s.status === 'requested' && (
                <button
                  className="button ghost"
                  disabled={Boolean(action.pending)}
                  onClick={() => decision(s, 'withdrawn')}
                >
                  Tarik permintaan
                </button>
              )}
              {s.is_producer && s.status === 'accepted' && s.shipped < s.quantity && (
                <form
                  className="form-stack"
                  onSubmit={(e) =>
                    void submit(
                      e,
                      '/supply-requests/' + s.id + '/fulfillments',
                      'Pengiriman ditautkan ke permintaan.',
                      (f) => ({ shipment_id: f.get('shipment') }),
                    )
                  }
                >
                  <label>
                    Pengiriman
                    <select
                      name="shipment"
                      defaultValue=""
                      required
                    >
                      <option value="">Pilih pengiriman yang sudah tercatat</option>
                      {shipments.data
                        ?.filter(
                          (x) =>
                            x.partnership_id === s.partnership_id &&
                            x.viewer_id === x.producer_id &&
                            x.quantity <= s.quantity - s.shipped,
                        )
                        .map((x) => (
                          <option
                            key={x.id}
                            value={x.id}
                          >
                            {x.lot_code} · {x.quantity} unit
                          </option>
                        ))}
                    </select>
                  </label>
                  <button
                    className="button outline"
                    disabled={Boolean(action.pending)}
                  >
                    Tautkan pengiriman
                  </button>
                </form>
              )}
            </article>
          ))}
        </div>
      </BrowseStatus>
    </>
  );
}

function Assistant({ token }: Props) {
  const [params, setParams] = useSearchParams();
  const mode = params.get('mode') === 'record' ? 'record' : 'analysis';
  const setMode = (value: 'analysis' | 'record') =>
    setParams(value === 'record' ? { mode: 'record' } : {});
  const [analysis, setAnalysis] = useState<Analysis | null>(null),
    [draft, setDraft] = useState<Draft | null>(null);
  const [pending, setPending] = useState(false),
    [error, setError] = useState('');
  const action = useTradeAction(token);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setPending(true);
    const f = new FormData(e.currentTarget);
    const text = String(f.get('text') || '').trim();
    try {
      if (mode === 'analysis')
        setAnalysis(
          (
            await api<Analysis>('/ai/analyze', {
              method: 'POST',
              token,
              body: { question: text, period_start: f.get('start'), period_end: f.get('end') },
            })
          ).data,
        );
      else
        setDraft(
          (await api<Draft>('/ai/record/parse', { method: 'POST', token, body: { text } })).data,
        );
    } catch (err) {
      setError(errText(err));
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <div className="page-intro compact">
        <h1>Asisten AI</h1>
        <p>Ringkas laporan atau ubah catatan stok awal menjadi draf yang bisa diperiksa.</p>
      </div>
      <div
        className="cashier-catalog-tabs assistant-tabs"
        role="group"
        aria-label="Mode Asisten AI"
      >
        {(
          [
            ['analysis', 'AI Analis', BarChart3],
            ['record', 'AI Pencatatan', NotebookPen],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            aria-pressed={mode === key}
            onClick={() => {
              setMode(key);
              setError('');
            }}
          >
            <Icon
              size={16}
              aria-hidden="true"
            />
            {label}
          </button>
        ))}
      </div>
      <div className="operations-layout assistant-layout">
        <form
          className="editor form-stack assistant-form"
          key={mode}
          onSubmit={submit}
        >
          <label>
            {mode === 'analysis' ? 'Pertanyaan tentang laporan' : 'Catatan stok awal'}
            <textarea
              name="text"
              rows={4}
              minLength={5}
              maxLength={500}
              required
              placeholder={
                mode === 'analysis'
                  ? 'Contoh bagaimana penjualan titipan bulan ini'
                  : 'Contoh stok awal Brownies Bu Rina 20 kotak, kode batch BR-01'
              }
            />
          </label>
          {mode === 'analysis' && (
            <div className="form-grid">
              <label>
                Awal periode
                <input
                  name="start"
                  type="date"
                />
              </label>
              <label>
                Akhir periode
                <input
                  name="end"
                  type="date"
                />
              </label>
            </div>
          )}
          {error && <Notice error>{error}</Notice>}
          <div className="actions">
            <button
              className="button primary"
              disabled={pending}
            >
              {pending ? 'Memproses…' : mode === 'analysis' ? 'Analisis laporan' : 'Buat draf'}
            </button>
            {mode === 'record' && (
              <Link
                className="text-link"
                to="/app/stok"
              >
                Catat stok secara manual
              </Link>
            )}
          </div>
        </form>
        <div className="assistant-output">
          {action.feedback}
          {(mode === 'analysis' ? !analysis : !draft) && (
            <div className="editor">
              <h2>
                <Sparkles
                  size={17}
                  aria-hidden="true"
                />{' '}
                {mode === 'analysis' ? 'Hasil analisis' : 'Pratinjau draf'}
              </h2>
              <p className="muted-note">
                {mode === 'analysis'
                  ? 'Ajukan pertanyaan untuk melihat ringkasan dari laporan penjualanmu.'
                  : 'Draf stok akan muncul di sini setelah catatan diproses.'}
              </p>
            </div>
          )}
          {mode === 'analysis' && analysis && (
            <div className="editor">
              <span className="muted-note">
                {analysis.mode === 'model'
                  ? 'Analisis berbantuan model'
                  : 'Ringkasan otomatis dari laporan'}
              </span>
              <h2>{analysis.finding}</h2>
              <ReportCards report={analysis.metrics} />
              <p>{analysis.limitation}</p>
              <p>{analysis.next_action}</p>
              <Link
                className="text-link"
                to={analysis.source_path}
              >
                Buka sumber laporan
              </Link>
            </div>
          )}
          {mode === 'record' && draft && (
            <div className="editor">
              <h2>Pratinjau stok awal</h2>
              <p>
                {draft.product_name} · {draft.quantity} unit · Batch {draft.lot_code} · Kedaluwarsa{' '}
                {draft.expires_on || 'tidak dicatat'}
              </p>
              <p>Berlaku sampai {new Date(draft.expires_at).toLocaleTimeString('id-ID')}.</p>
              <button
                className="button primary"
                disabled={Boolean(action.pending)}
                onClick={() =>
                  void action
                    .send(
                      '/ai/record/drafts/' + draft.id + '/confirm',
                      { confirm: true },
                      'Draf disimpan sebagai stok awal.',
                    )
                    .then((ok) => {
                      if (ok) setDraft(null);
                    })
                }
              >
                Konfirmasi stok awal
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function ProductImport({ token }: Props) {
  const [preview, setPreview] = useState<UploadPreview | null>(null),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(false);
  const action = useTradeAction(token);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPreview(null);
    setError('');
    setLoading(true);
    try {
      setPreview(
        (
          await api<UploadPreview>('/imports/preview', {
            method: 'POST',
            token,
            body: new FormData(e.currentTarget),
          })
        ).data,
      );
    } catch (err) {
      setError(errText(err));
    } finally {
      setLoading(false);
    }
  }
  return (
    <>
      <div className="page-intro compact">
        <h1>Impor produk</h1>
        <p>
          Unggah CSV atau XLSX hingga 500 baris dan 1 MB. Periksa pratinjau sebelum membuat produk
          dan stok awal.
        </p>
      </div>
      <a
        className="text-link"
        href="/contoh-impor-produk.csv"
        download
      >
        <Download size={17} /> Unduh contoh CSV
      </a>
      <form
        className="editor form-stack assistant-form"
        onSubmit={submit}
      >
        <label>
          File katalog
          <input
            name="file"
            type="file"
            accept=".csv,.xlsx"
            required
          />
        </label>
        <p>
          Kode kategori tersedia sebagai makanan, minuman, kerajinan, fesyen, rumah-tangga, dan
          lainnya.
        </p>
        {error && <Notice error>{error}</Notice>}
        <button
          className="button primary"
          disabled={loading}
        >
          {loading ? 'Memeriksa…' : 'Pratinjau impor'}
        </button>
      </form>
      {action.feedback}
      {preview && (
        <div className="editor">
          <h2>Pratinjau {preview.rows.length} baris</h2>
          {!preview.can_confirm && (
            <Notice error>Perbaiki baris yang bermasalah, lalu unggah ulang.</Notice>
          )}
          <div className="workspace-list">
            {preview.rows.map((r) => (
              <article key={r.row}>
                <div>
                  <h3>
                    Baris {r.row} · {r.name || 'Nama belum valid'}
                  </h3>
                  <p>
                    {r.sku} · {r.unit} · {money.format(r.price_amount)} · stok awal{' '}
                    {r.opening_stock}
                  </p>
                  {r.errors.map((reason) => (
                    <p
                      className="row-error"
                      key={reason}
                    >
                      {reason}
                    </p>
                  ))}
                </div>
              </article>
            ))}
          </div>
          {preview.can_confirm && (
            <button
              className="button primary"
              disabled={Boolean(action.pending)}
              onClick={() =>
                void action
                  .send(
                    '/imports/' + preview.draft_id + '/confirm',
                    { confirm: true },
                    'Produk dan stok awal berhasil diimpor.',
                  )
                  .then((ok) => {
                    if (ok) setPreview(null);
                  })
              }
            >
              Konfirmasi impor
            </button>
          )}
        </div>
      )}
    </>
  );
}

export function InsightWorkspace({ section, ...props }: Props & { section: InsightSection }) {
  switch (section) {
    case 'reports':
      return <Reports {...props} />;
    case 'expiry':
      return <ExpirySpace {...props} />;
    case 'health':
      return <HealthSpace {...props} />;
    case 'recommendations':
      return <Recommendations {...props} />;
    case 'supply':
      return <SupplySpace {...props} />;
    case 'assistant':
      return <Assistant {...props} />;
    case 'import':
      return <ProductImport {...props} />;
  }
}
