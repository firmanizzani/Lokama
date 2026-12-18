import { WorkspacePageHeading } from '../workspace/WorkspacePageHeading';
import '../partnerships/cooperation.css';
import {
  ConsignmentTable,
  ConsignmentForm,
  ConsignmentDetail,
  ConsignmentStatus,
} from '../partnerships/ConsignmentUI';
import { PartnershipRecommendations, PartnershipHealth } from '../partnerships/PartnershipPages';
import {
  reportPeriodParams,
  ReportPeriodSelect,
  type ReportPeriod,
} from '../workspace/ReportPeriodSelect';
import { CatalogImage } from '../../shared/components/Media';
import { LokaMascot } from '../../shared/components/LokaMascot';
import { OperationsSummary } from '../workspace/OperationsSummary';
import {
  type FormEvent,
  type ReactNode,
  type CSSProperties,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  ChevronDown,
  ShoppingCart,
  ReceiptText,
  Package,
  Users,
  Trophy,
  Layers,
  Wallet,
  CircleCheck,
  Clock3,
  CircleX,
  ArrowUp,
  Pencil,
  RotateCcw,
  Trash2,
  BarChart3,
  Download,
  NotebookPen,
  CalendarDays,
  TriangleAlert,
} from 'lucide-react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { api, money, type Product } from '../../shared/lib/api';
import { Notice } from '../../shared/components/Notice';
import { BrowseStatus } from '../../shared/components/BrowseStatus';
import { usePrivate } from '../../shared/hooks/usePrivate';
import { useTradeAction } from '../../shared/hooks/useTradeAction';
import { useAccount } from '../auth/session';
import { PaymentChannelPanel, saveBusinessPaymentAccount } from '../sales/PaymentMethodDetails';
import { SalesComposition, SalesTrend, type DailySale } from '../workspace/WorkspaceOverview';

type Props = { token: string; accountID: string };
export type InsightSection =
  'reports' | 'expiry' | 'health' | 'recommendations' | 'supply' | 'assistant';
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
  product_id: string;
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
type AssistantFact = { label: string; value: string; note?: string };
type AssistantDetail = { label: string; value: string; meta?: string };
type AssistantPeriod = { start: string; end: string; label: string };
type AssistantSource = { label: string; path: string };
type AssistantOption = { kind: string; id: string; label: string; meta?: string };
type AssistantDraft = {
  id: string;
  product_id: string;
  product_name: string;
  unit?: string;
  quantity: number;
  lot_code: string;
  expires_on?: string;
  expires_at: string;
  status: 'pending' | 'confirmed' | 'cancelled' | 'expired';
  confirmed_batch_id?: string;
};
type AssistantSaleDraftItem = {
  product_id: string;
  product_name: string;
  unit?: string;
  quantity: number;
  unit_sale_price: number;
  line_total: number;
  is_own: boolean;
  owner_name?: string;
  available_quantity: number;
};
type AssistantSaleDraft = {
  items: AssistantSaleDraftItem[];
  total_amount: number;
  own_sales: number;
  consignment_gross: number;
  payables_created: number;
  retailer_consignment_share: number;
  method: 'cash' | 'qris' | 'transfer';
  cash_received?: number;
  status: 'pending' | 'saved' | 'cancelled';
};
type AssistantReply = {
  conversation_id?: string;
  kind: 'answer' | 'clarification' | 'draft' | 'sale_draft' | 'saved' | 'error';
  mode?: string;
  title?: string;
  message: string;
  facts?: AssistantFact[];
  details?: AssistantDetail[];
  period?: AssistantPeriod;
  comparison?: {
    previous_period: AssistantPeriod;
    hypotheses?: string[];
  };
  limitation?: string;
  sources?: AssistantSource[];
  options?: AssistantOption[];
  draft?: AssistantDraft;
  sale_draft?: AssistantSaleDraft;
  actions?: string[];
  data_empty?: boolean;
};
type StoredAssistantMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  payload?: AssistantReply;
  created_at: string;
};
type StoredConversation = {
  id: string;
  messages: StoredAssistantMessage[];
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

const reportingTabs = [
  ['', 'Ringkasan'],
  ['#rincian-laporan', 'Penjualan'],
  ['#produk-laporan', 'Produk'],
  ['#persediaan-laporan', 'Persediaan'],
  ['#keuangan-laporan', 'Keuangan'],
  ['#mitra-laporan', 'Mitra & Konsinyasi'],
] as const;
type RankedProduct = {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  sales: number;
  image_id?: string | null;
  is_own: boolean;
};
type DashboardReport = Report & {
  store_product_units?: number;
  active_partners?: number;
  top_products?: RankedProduct[];
  categories?: { category: string; sales: number }[];
};
type ReportInvoice = {
  id: string;
  period_start: string;
  period_end: string;
  due_date: string;
  total_amount: number;
  confirmed_amount: number;
};
type ReportInventory = {
  own: {
    id: string;
    product_name: string;
    lot_code: string;
    available_quantity: number;
    unit: string;
  }[];
};

function ReportPanel({
  title,
  caption,
  icon: Icon,
  className = '',
  children,
}: {
  title: string;
  caption?: string;
  icon: typeof BarChart3;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={'report-dash-panel ' + className}>
      <header>
        <span>
          <Icon
            size={19}
            aria-hidden="true"
          />
        </span>
        <div>
          <h2>{title}</h2>
          {caption && <p>{caption}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}

function Reports({ token, accountID }: Props) {
  const [filters, setFilters] = useState('');
  const [range, setRange] = useState<ReportPeriod>('30');
  const params = new URLSearchParams(filters);
  reportPeriodParams(range).forEach((value, key) => params.set(key, value));
  const reportFilters = params.toString();
  const location = useLocation();
  const tab = reportingTabs.find(([hash]) => hash === location.hash)?.[0] ?? '';
  const isSummary = tab === '';
  const report = usePrivate<DashboardReport>(
    '/reports/summary?view=dashboard' + (reportFilters ? '&' + reportFilters : ''),
    token,
    accountID,
  );
  const lines = usePrivate<ReportLine[]>(
    '/reports/drilldown?' + reportFilters,
    token,
    accountID,
    tab === '#rincian-laporan',
  );
  const products = usePrivate<Product[]>('/products', token, accountID);
  const partners = usePrivate<Partnership[]>('/partnerships', token, accountID);
  const inventory = usePrivate<ReportInventory>(
    '/inventory/balances',
    token,
    accountID,
    tab === '#persediaan-laporan',
  );
  const invoices = usePrivate<ReportInvoice[]>(
    '/invoices',
    token,
    accountID,
    isSummary || tab === '#keuangan-laporan',
  );
  const data = report.data;
  const categoryLabels: Record<string, string> = {
    makanan: 'Makanan',
    minuman: 'Minuman',
    kerajinan: 'Kerajinan',
    fesyen: 'Fesyen',
    'rumah-tangga': 'Rumah tangga',
    lainnya: 'Lainnya',
  };
  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget))
      if (value) params.set(key, String(value));
    setFilters(params.toString());
    const dropdown = event.currentTarget.closest('details');
    if (dropdown) dropdown.open = false;
  }
  function download() {
    if (!data) return;
    const escape = (entry: string | number) => {
      const value = String(entry);
      return '"' + (/^[\s]*[=+\-@]/.test(value) ? "'" : '') + value.replaceAll('"', '""') + '"';
    };
    const exports: Record<string, { name: string; rows: (string | number)[][] }> = {
      '#rincian-laporan': {
        name: 'rincian-penjualan',
        rows: [
          ['Produk', 'Tanggal', 'Peran', 'Jumlah', 'Satuan', 'Nilai per unit'],
          ...(lines.data ?? []).map((item) => [
            item.product_name,
            item.sold_at,
            item.position,
            item.quantity,
            item.unit,
            item.visible_unit_value,
          ]),
        ],
      },
      '#produk-laporan': {
        name: 'produk-terlaris',
        rows: [
          ['Produk', 'Jumlah', 'Satuan', 'Penjualan bruto'],
          ...(data.top_products ?? [])
            .slice(0, 5)
            .map((item) => [item.name, item.quantity, item.unit, item.sales]),
        ],
      },
      '#persediaan-laporan': {
        name: 'stok-sendiri',
        rows: [
          ['Produk', 'Batch', 'Stok tersedia', 'Satuan'],
          ...(inventory.data?.own ?? []).map((item) => [
            item.product_name,
            item.lot_code,
            item.available_quantity,
            item.unit,
          ]),
        ],
      },
      '#mitra-laporan': {
        name: 'mitra-konsinyasi',
        rows: [
          ['Mitra', 'Produk', 'Status'],
          ...(partners.data ?? []).map((item) => [
            item.producer_id === item.viewer_id ? item.retailer_name : item.producer_name,
            item.product_name,
            item.status,
          ]),
        ],
      },
    };
    const { name, rows } = exports[tab] ?? {
      name: tab === '#keuangan-laporan' ? 'laporan-keuangan' : 'ringkasan-laporan',
      rows: [
        ['Indikator', 'Nilai'],
        ['Awal periode', data.period_start],
        ['Akhir periode', data.period_end],
        ['Penjualan toko', data.own_sales + data.consignment_gross],
        ['Total transaksi', data.sales_count],
        ['Produk terjual di toko', data.store_product_units ?? data.product_units],
        ...moneyMetrics.map(([key, label]) => [label, Number(data[key])]),
      ],
    };
    const url = URL.createObjectURL(
      new Blob(['\ufeff' + rows.map((row) => row.map(escape).join(',')).join('\r\n')], {
        type: 'text/csv;charset=utf-8',
      }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'lokama-' + name + '.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }
  const show = (
    query: { error: Error | null; isPending: boolean; refetch: () => unknown },
    body: ReactNode,
    empty = false,
  ) => (
    <BrowseStatus
      error={query.error}
      loading={query.isPending}
      empty={empty}
      retry={() => void query.refetch()}
    >
      {body}
    </BrowseStatus>
  );
  const topProducts = (
    <ReportPanel
      title="Produk Terlaris"
      caption="Diurutkan berdasarkan jumlah terjual."
      icon={Trophy}
    >
      {data?.top_products?.length ? (
        <ol className="report-products">
          {data.top_products.slice(0, 5).map((item, index) => (
            <li key={item.id + ':' + item.name}>
              <span className="report-rank">{index + 1}</span>
              <CatalogImage
                kind="product"
                imageID={item.image_id}
                token={item.is_own ? token : undefined}
                className="report-product-photo"
                fallback={<Package size={18} />}
              />
              <span>
                <strong>{item.name}</strong>
                <small>
                  {integer.format(item.quantity)} {item.unit}
                </small>
              </span>
              <b>{money.format(item.sales)}</b>
            </li>
          ))}
        </ol>
      ) : (
        <p className="overview-state">Belum ada produk terjual pada periode ini.</p>
      )}
    </ReportPanel>
  );
  const categories = data?.categories ?? [];
  const maxCategory = Math.max(1, ...categories.map((item) => item.sales));
  const byCategory = (
    <ReportPanel
      title="Penjualan per Kategori"
      caption="Penjualan bruto berdasarkan kategori produk."
      icon={Layers}
    >
      {categories.length ? (
        <ul className="report-category-bars">
          {categories.map((item) => (
            <li key={item.category}>
              <span>{categoryLabels[item.category] ?? item.category}</span>
              <div>
                <i
                  style={
                    { '--category-height': (item.sales / maxCategory) * 100 + '%' } as CSSProperties
                  }
                />
              </div>
              <strong>{money.format(item.sales)}</strong>
            </li>
          ))}
        </ul>
      ) : (
        <p className="overview-state">Belum ada penjualan kategori.</p>
      )}
    </ReportPanel>
  );
  const groups = [
    { label: 'Lunas', icon: CircleCheck, tone: 'green', amount: 0, count: 0 },
    { label: 'Menunggu', icon: Clock3, tone: 'amber', amount: 0, count: 0 },
    { label: 'Tertunda', icon: CircleX, tone: 'red', amount: 0, count: 0 },
  ];
  const dateParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts();
  const today = ['year', 'month', 'day']
    .map((part) => dateParts.find((value) => value.type === part)?.value)
    .join('-');
  for (const item of invoices.data ?? []) {
    if (data && (item.period_start > data.period_end || item.period_end < data.period_start))
      continue;
    const remaining = Math.max(0, item.total_amount - item.confirmed_amount);
    const group = groups[remaining === 0 ? 0 : item.due_date < today ? 2 : 1];
    group.count++;
    group.amount += remaining || item.confirmed_amount;
  }
  const settlement = (
    <ReportPanel
      title="Ringkasan Setoran"
      icon={Wallet}
    >
      {show(
        invoices,
        <ul className="report-settlement">
          {groups.map(({ label, icon: Icon, tone, amount, count }) => (
            <li key={label}>
              <i data-tone={tone}>
                <Icon
                  size={19}
                  aria-hidden="true"
                />
              </i>
              <strong>{label}</strong>
              <span>
                <b>{money.format(amount)}</b>
                <small>({count} tagihan)</small>
              </span>
            </li>
          ))}
        </ul>,
      )}
    </ReportPanel>
  );
  return (
    <div className="report-dashboard">
      <WorkspacePageHeading>
        <h1>Laporan</h1>
        <p>Analisis penjualan, produk, dan operasional toko Anda.</p>
      </WorkspacePageHeading>
      <div className="report-toolbar">
        <nav
          aria-label="Bagian Laporan"
          className="report-tabs"
        >
          {reportingTabs.map(([hash, label]) => (
            <Link
              key={hash}
              to={'/app/laporan' + hash}
              aria-current={tab === hash ? 'page' : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="report-actions">
          <ReportPeriodSelect
            value={range}
            onChange={setRange}
          />
          <details className="report-period-filter">
            <summary>
              Filter <ChevronDown size={14} />
            </summary>
            <form
              className="report-filter-fields"
              onSubmit={filter}
            >
              <label>
                Produk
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
              <button className="button soft">Terapkan filter</button>
            </form>
          </details>
          <button
            type="button"
            className="button primary report-download"
            disabled={
              !data ||
              (tab === '#rincian-laporan' && !lines.data) ||
              (tab === '#persediaan-laporan' && !inventory.data) ||
              (tab === '#mitra-laporan' && !partners.data)
            }
            onClick={download}
          >
            <Download size={17} />
            Unduh Laporan
          </button>
        </div>
      </div>
      {isSummary &&
        show(
          report,
          data && (
            <>
              <dl className="report-metrics">
                {[
                  {
                    label: 'Total Penjualan',
                    value: money.format(data.own_sales + data.consignment_gross),
                    note: 'Bruto · produk sendiri dan titipan',
                    icon: ShoppingCart,
                    tone: 'purple',
                  },
                  {
                    label: 'Total Transaksi',
                    value: integer.format(data.sales_count),
                    note: 'Transaksi tercatat di kasir',
                    icon: ReceiptText,
                    tone: 'blue',
                  },
                  {
                    label: 'Produk Terjual',
                    value: integer.format(data.store_product_units ?? data.product_units) + ' unit',
                    note: 'Jumlah produk terjual di toko',
                    icon: Package,
                    tone: 'peach',
                  },
                  {
                    label: 'Mitra Aktif',
                    value:
                      data.active_partners === undefined
                        ? '—'
                        : integer.format(data.active_partners) + ' mitra',
                    note: 'Kemitraan aktif saat ini',
                    icon: Users,
                    tone: 'lilac',
                  },
                ].map(({ label, value, note, icon: Icon, tone }) => (
                  <div
                    data-tone={tone}
                    key={label}
                  >
                    <svg
                      className="report-metric-wave"
                      viewBox="0 0 360 64"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <path d="M0 53 C29 52 42 36 71 38 C104 40 117 54 145 46 C169 39 178 28 201 31 C229 33 240 45 266 38 C292 30 305 8 326 10 C339 12 350 25 360 20 L360 64 L0 64 Z" />
                    </svg>
                    <span className="report-metric-icon">
                      <Icon size={23} />
                    </span>
                    <div>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                      <small>{note}</small>
                    </div>
                  </div>
                ))}
              </dl>
              <div className="report-chart-grid">
                <ReportPanel
                  title="Tren Penjualan"
                  caption="Perkembangan nilai penjualan pada periode terpilih."
                  icon={BarChart3}
                >
                  <SalesTrend sales={data.daily_sales ?? []} />
                </ReportPanel>
                <ReportPanel
                  title="Komposisi Penjualan"
                  caption="Berdasarkan sumber produk."
                  icon={Users}
                >
                  <SalesComposition
                    own={data.own_sales}
                    consignment={data.consignment_gross}
                  />
                </ReportPanel>
              </div>
              <div className="report-bottom-grid">
                {topProducts}
                {byCategory}
                {settlement}
              </div>
            </>
          ),
        )}
      {tab === '#rincian-laporan' && (
        <ReportPanel
          title="Rincian Penjualan"
          icon={ReceiptText}
        >
          {show(
            lines,
            <div className="workspace-table-frame operations-table">
              <table className="workspace-table">
                <thead>
                  <tr>
                    <th scope="col">Produk</th>
                    <th scope="col">Tanggal</th>
                    <th scope="col">Peran</th>
                    <th scope="col">Jumlah</th>
                    <th scope="col">Nilai per unit</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.data?.map((item) => (
                    <tr key={item.id}>
                      <th scope="row">{item.product_name}</th>
                      <td>{new Date(item.sold_at).toLocaleString('id-ID')}</td>
                      <td>{item.position}</td>
                      <td>
                        {item.quantity} {item.unit}
                      </td>
                      <td>{money.format(item.visible_unit_value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>,
            lines.data?.length === 0,
          )}
        </ReportPanel>
      )}
      {tab === '#produk-laporan' &&
        show(
          report,
          <div className="report-chart-grid">
            {topProducts}
            {byCategory}
          </div>,
        )}
      {tab === '#persediaan-laporan' && (
        <ReportPanel
          title="Stok Produk Sendiri"
          icon={Package}
        >
          {show(
            inventory,
            <div className="workspace-table-frame operations-table">
              <table className="workspace-table">
                <thead>
                  <tr>
                    <th>Produk</th>
                    <th>Batch</th>
                    <th>Stok tersedia</th>
                  </tr>
                </thead>
                <tbody>
                  {inventory.data?.own.map((item) => (
                    <tr key={item.id}>
                      <th scope="row">{item.product_name}</th>
                      <td>{item.lot_code}</td>
                      <td>
                        {item.available_quantity} {item.unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>,
            inventory.data?.own.length === 0,
          )}
        </ReportPanel>
      )}
      {tab === '#keuangan-laporan' && (
        <div className="report-chart-grid">
          <ReportPanel
            title="Rincian Nilai Keuangan"
            icon={Wallet}
          >
            {show(
              report,
              <dl className="report-settlement">
                {data &&
                  moneyMetrics.map(([key, label]) => (
                    <div key={key}>
                      <dt>{label}</dt>
                      <dd>{money.format(Number(data[key]))}</dd>
                    </div>
                  ))}
              </dl>,
            )}
          </ReportPanel>
          {settlement}
        </div>
      )}
      {tab === '#mitra-laporan' && (
        <ReportPanel
          title="Mitra dan Konsinyasi"
          icon={Users}
        >
          {show(
            partners,
            <div className="workspace-table-frame operations-table">
              <table className="workspace-table">
                <thead>
                  <tr>
                    <th>Mitra</th>
                    <th>Produk</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {partners.data?.map((item) => (
                    <tr key={item.id}>
                      <th scope="row">
                        {item.producer_id === item.viewer_id
                          ? item.retailer_name
                          : item.producer_name}
                      </th>
                      <td>{item.product_name}</td>
                      <td>
                        {item.status === 'active'
                          ? 'Aktif'
                          : item.status === 'ended'
                            ? 'Berakhir'
                            : 'Dalam negosiasi'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>,
            partners.data?.length === 0,
          )}
        </ReportPanel>
      )}
    </div>
  );
}

function ExpirySpace({ token, accountID }: Props) {
  const result = usePrivate<Expiry[]>('/inventory/expiry', token, accountID);
  return (
    <>
      <WorkspacePageHeading>
        <h1>Peringatan kedaluwarsa</h1>
        <p>Lihat batch yang akan habis masa simpannya dalam 14 hari atau sudah kedaluwarsa.</p>
      </WorkspacePageHeading>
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

function HealthFacts({ token, accountID }: Props) {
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

const supplyStates: Record<string, string> = {
  requested: 'Menunggu produsen',
  alternative: 'Ada usulan alternatif',
  accepted: 'Disepakati',
  rejected: 'Ditolak',
  withdrawn: 'Ditarik',
};
function SupplySpace({ token, accountID }: Props) {
  const [params, setParams] = useSearchParams();
  const selectedPartnership = params.get('partnership') || '';
  const requests = usePrivate<Supply[]>('/supply-requests', token, accountID);
  const partnerships = usePrivate<Partnership[]>('/partnerships', token, accountID);
  const shipments = usePrivate<Shipment[]>('/shipments', token, accountID);
  const stock = usePrivate<{
    incoming: { product_id: string; image_id?: string | null }[];
    own: { product_id: string; image_id?: string | null }[];
    outgoing: { product_id: string; image_id?: string | null }[];
  }>('/inventory/balances', token, accountID);
  const retailerPartnerships =
    partnerships.data?.filter((p) => p.retailer_id === p.viewer_id && p.status === 'active') || [];
  const filterPartnership = params.get('partnership');
  const visibleRequests = requests.data?.filter(
    (request) => !filterPartnership || request.partnership_id === filterPartnership,
  );
  const currentPartnership = partnerships.data?.find((p) => p.id === filterPartnership);
  const action = useTradeAction(token);
  const [selectedID, setSelectedID] = useState('');
  async function submit(
    e: FormEvent<HTMLFormElement>,
    route: string,
    notice: string,
    format: (fields: FormData) => unknown,
  ) {
    e.preventDefault();
    const form = e.currentTarget;
    if (await action.send(route, format(new FormData(form)), notice)) {
      form.reset();
      if (route === '/supply-requests') form.closest('dialog')?.close();
    }
  }
  const decision = (s: Supply, d: string) =>
    void action.send(
      '/supply-requests/' + s.id + '/decision',
      { expected_version: s.version, decision: d, quantity: 0, needed_on: '', note: '' },
      'Tanggapan tersimpan.',
    );
  return (
    <>
      <WorkspacePageHeading>
        <h1>Permintaan barang</h1>
        <p>Toko meminta barang ke produsen. Produsen menanggapi dan menyiapkan pengiriman.</p>
      </WorkspacePageHeading>
      <OperationsSummary
        items={[
          {
            label: 'Menunggu tanggapan',
            value: visibleRequests?.filter((item) => item.status === 'requested').length,
            icon: Clock3,
            tone: 'orange',
          },
          {
            label: 'Disepakati',
            value: visibleRequests?.filter((item) => item.status === 'accepted').length,
            icon: CircleCheck,
            tone: 'green',
          },
          {
            label: 'Usulan alternatif',
            value: visibleRequests?.filter((item) => item.status === 'alternative').length,
            icon: NotebookPen,
          },
          {
            label: 'Ditolak / ditarik',
            value: visibleRequests?.filter((item) =>
              ['rejected', 'withdrawn'].includes(item.status),
            ).length,
            icon: CircleX,
          },
        ]}
      />
      {action.feedback}
      {filterPartnership && (
        <Link
          className="text-link"
          to="/app/pasokan"
        >
          Lihat semua permintaan
        </Link>
      )}
      {currentPartnership && (
        <p>
          Kerja sama: <b>{currentPartnership.product_name}</b> · {currentPartnership.producer_name}{' '}
          → {currentPartnership.retailer_name}
        </p>
      )}
      {partnerships.isPending && <Notice>Memuat mitra kerja sama…</Notice>}
      {partnerships.error && (
        <>
          <Notice error>{partnerships.error.message}</Notice>
          <button
            className="button outline"
            onClick={() => void partnerships.refetch()}
          >
            Muat ulang mitra
          </button>
        </>
      )}
      {!partnerships.isPending && !partnerships.error && retailerPartnerships.length === 0 && (
        <Notice>
          {partnerships.data?.some((p) => p.status === 'active') ? (
            'Sebagai produsen, tanggapi permintaan toko pada daftar di bawah. Setelah disetujui, catat pengiriman dan tautkan ke permintaan.'
          ) : (
            <>
              Permintaan barang tersedia setelah kerja sama aktif.{' '}
              <Link to="/app/kemitraan">Mulai atau lanjutkan kesepakatan dengan mitra.</Link>
            </>
          )}
        </Notice>
      )}
      <div className="consignment-full-layout">
        <section>
          {!requests.isPending && !requests.error && visibleRequests?.length === 0 && (
            <Notice>
              Belum ada permintaan barang{filterPartnership ? ' untuk kerja sama ini' : ''}.
              Permintaan dari toko akan muncul di sini untuk ditanggapi produsen.
            </Notice>
          )}
          <BrowseStatus
            error={requests.error}
            loading={requests.isPending}
            empty={false}
            retry={() => void requests.refetch()}
          >
            <ConsignmentTable
              title="Riwayat & Tanggapan Permintaan"
              action={
                retailerPartnerships.length > 0 ? (
                  <ConsignmentForm
                    title="Minta Barang"
                    anchor="minta-barang"
                    busy={Boolean(action.pending)}
                    feedback={action.feedback}
                  >
                    {' '}
                    <form
                      id="minta-barang"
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
                      <h2>Minta barang ke produsen</h2>
                      <label>
                        Produk & produsen
                        <select
                          name="partnership"
                          value={
                            retailerPartnerships.some((p) => p.id === selectedPartnership)
                              ? selectedPartnership
                              : ''
                          }
                          onChange={(event) => {
                            const value = event.target.value;
                            setParams(
                              (previous) => {
                                const next = new URLSearchParams(previous);
                                if (value) next.set('partnership', value);
                                else next.delete('partnership');
                                return next;
                              },
                              { replace: true },
                            );
                          }}
                          required
                        >
                          <option value="">Pilih kemitraan aktif</option>
                          {retailerPartnerships.map((p) => (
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
                  </ConsignmentForm>
                ) : undefined
              }
              columns={['Produk', 'Produsen', 'Jumlah', 'Dibutuhkan', 'Catatan']}
              statusPosition={4}
              selectedID={selectedID}
              onSelect={setSelectedID}
              rows={(visibleRequests ?? []).map((item) => {
                const partner = partnerships.data?.find(
                  (partner) => partner.id === item.partnership_id,
                );
                return {
                  id: item.id,
                  status: item.status,
                  statusLabel: supplyStates[item.status] ?? item.status,
                  search: [
                    item.product_name,
                    partner?.producer_name,
                    partner?.retailer_name,
                    item.note,
                    item.response_note,
                  ].join(' '),
                  cells: [
                    <span className="consignment-product">
                      <CatalogImage
                        kind="product"
                        imageID={
                          [
                            ...(stock.data?.incoming ?? []),
                            ...(stock.data?.own ?? []),
                            ...(stock.data?.outgoing ?? []),
                          ].find((batch) => batch.product_id === partner?.product_id)?.image_id
                        }
                        token={token}
                        fallback={
                          <Package
                            size={20}
                            aria-hidden="true"
                          />
                        }
                      />
                      <strong>{item.product_name}</strong>
                    </span>,
                    partner?.producer_name || '—',
                    <span className="consignment-number">
                      {item.quantity} {item.unit}
                    </span>,
                    <span className="consignment-date">
                      {new Date(item.needed_on + 'T00:00:00').toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>,
                    <span
                      className="consignment-note"
                      title={item.response_note || item.note}
                    >
                      {item.response_note || item.note || '—'}
                    </span>,
                  ],
                };
              })}
            />
            <div className="trade-stack consignment-history-detail">
              {visibleRequests
                ?.filter((item) => item.id === selectedID)
                .map((s) => {
                  const partner = partnerships.data?.find((item) => item.id === s.partnership_id);
                  const imageID = [
                    ...(stock.data?.incoming ?? []),
                    ...(stock.data?.own ?? []),
                    ...(stock.data?.outgoing ?? []),
                  ].find((item) => item.product_id === partner?.product_id)?.image_id;
                  return (
                    <ConsignmentDetail
                      title="Detail Permintaan"
                      key={s.id}
                      busy={Boolean(action.pending)}
                      onClose={() => setSelectedID('')}
                    >
                      {action.feedback}
                      <div className="consignment-detail-product">
                        <CatalogImage
                          kind="product"
                          imageID={imageID}
                          token={token}
                          className="consignment-detail-photo"
                          fallback={
                            <Package
                              size={30}
                              aria-hidden="true"
                            />
                          }
                        />
                        <div>
                          <h3>{s.product_name}</h3>
                          <p>Produsen: {partner?.producer_name || '—'}</p>
                          {s.is_producer && <p>Toko: {partner?.retailer_name || '—'}</p>}
                          <ConsignmentStatus status={s.status}>
                            {s.status === 'requested' && (
                              <Clock3
                                size={14}
                                aria-hidden="true"
                              />
                            )}
                            {supplyStates[s.status]}
                          </ConsignmentStatus>
                        </div>
                      </div>
                      <dl className="consignment-request-facts">
                        <div>
                          <dt>
                            <Package
                              size={18}
                              aria-hidden="true"
                            />
                            Jumlah
                          </dt>
                          <dd>
                            <strong>
                              {s.quantity} {s.unit}
                            </strong>
                          </dd>
                        </div>
                        <div>
                          <dt>
                            <CalendarDays
                              size={18}
                              aria-hidden="true"
                            />
                            Tanggal kebutuhan
                          </dt>
                          <dd>
                            <strong>
                              {new Date(s.needed_on + 'T00:00:00').toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </strong>
                          </dd>
                        </div>
                        <div>
                          <dt>
                            <NotebookPen
                              size={18}
                              aria-hidden="true"
                            />
                            Catatan
                          </dt>
                          <dd>{s.note || '—'}</dd>
                        </div>
                        {s.response_note && (
                          <div>
                            <dt>
                              <ReceiptText
                                size={18}
                                aria-hidden="true"
                              />
                              Tanggapan
                            </dt>
                            <dd>{s.response_note}</dd>
                          </div>
                        )}
                        {s.original_quantity !== s.quantity && (
                          <div>
                            <dt>
                              <Package
                                size={18}
                                aria-hidden="true"
                              />
                              Jumlah awal
                            </dt>
                            <dd>
                              {s.original_quantity} {s.unit}
                            </dd>
                          </div>
                        )}
                        {(s.status === 'accepted' || s.shipped > 0) && (
                          <>
                            <div>
                              <dt>
                                <Package
                                  size={18}
                                  aria-hidden="true"
                                />
                                Dikirim
                              </dt>
                              <dd>
                                {s.shipped} {s.unit}
                              </dd>
                            </div>
                            <div>
                              <dt>
                                <CircleCheck
                                  size={18}
                                  aria-hidden="true"
                                />
                                Diterima
                              </dt>
                              <dd>
                                {s.received} {s.unit}
                              </dd>
                            </div>
                          </>
                        )}
                      </dl>
                      <div className="consignment-detail-actions">
                        {s.status === 'requested' && s.is_producer && (
                          <>
                            <div className="actions">
                              <button
                                className="button outline"
                                onClick={() => decision(s, 'accepted')}
                                disabled={Boolean(action.pending)}
                              >
                                Setujui permintaan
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
                            className="button outline consignment-withdraw"
                            disabled={Boolean(action.pending)}
                            onClick={() => decision(s, 'withdrawn')}
                          >
                            <Trash2
                              size={17}
                              aria-hidden="true"
                            />
                            Tarik Permintaan
                          </button>
                        )}
                        {s.is_producer && s.status === 'accepted' && s.shipped < s.quantity && (
                          <>
                            <p>
                              Permintaan disetujui. Catat pengiriman barang terlebih dahulu, lalu
                              tautkan pengirimannya di bawah agar toko bisa memantau pemenuhan.
                            </p>
                            <Link
                              className="button primary"
                              to={`/app/konsinyasi/pengiriman?partnership=${s.partnership_id}#kirim-titipan`}
                            >
                              Siapkan pengiriman <ArrowRight size={16} />
                            </Link>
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
                          </>
                        )}
                      </div>
                    </ConsignmentDetail>
                  );
                })}
            </div>
          </BrowseStatus>
        </section>
      </div>
    </>
  );
}

type AssistantEntry = {
  id: string;
  text: string;
  request?: {
    periodStart?: string;
    periodEnd?: string;
    selection?: AssistantOption;
  };
  reply?: AssistantReply;
};

const primaryDeckPrompts = [
  {
    title: 'Penjualan',
    subtitle: '7 hari terakhir',
    text: 'Ringkas penjualan 7 hari terakhir',
    icon: BarChart3,
    tone: 'violet',
  },
  {
    title: 'Cek Stok',
    subtitle: 'Sendiri & titipan',
    text: 'Cek stok',
    icon: Package,
    tone: 'emerald',
  },
  {
    title: 'Kedaluwarsa',
    subtitle: 'Batch kritis',
    text: 'Barang yang hampir kedaluwarsa apa saja?',
    icon: Clock3,
    tone: 'amber',
  },
] as const;

const secondaryDeckPrompts = [
  {
    title: 'Tagihan mitra',
    subtitle: 'Belum lunas',
    text: 'Tagihan ke mitra mana yang belum lunas?',
    icon: Wallet,
    tone: 'rose',
  },
  {
    title: 'Produk terlaris',
    subtitle: 'Bulan ini',
    text: 'Produk paling laris bulan ini apa?',
    icon: Trophy,
    tone: 'violet',
  },
] as const;

function hydrateConversation(messages: StoredAssistantMessage[]): AssistantEntry[] {
  const turns: AssistantEntry[] = [];
  for (const msg of messages) {
    if (msg.role === 'user') {
      turns.push({ id: msg.id, text: msg.content });
    } else if (msg.role === 'assistant') {
      const reply: AssistantReply = msg.payload ?? {
        kind: 'answer',
        message: msg.content,
      };
      const last = turns[turns.length - 1];
      if (last && !last.reply) {
        last.reply = reply;
      } else {
        turns.push({ id: msg.id, text: '', reply });
      }
    }
  }
  return turns;
}

export function Assistant({ token, accountID, inPanel = false }: Props & { inPanel?: boolean }) {
  const account = useAccount();
  const business = account.data?.business;
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const [input, setInput] = useState(() => (params.get('mode') === 'record' ? 'Tambah stok ' : ''));
  const [entries, setEntries] = useState<AssistantEntry[]>([]);
  const [conversationID, setConversationID] = useState('');
  const [busy, setBusy] = useState(false);
  const [expandedDetails, setExpandedDetails] = useState<Record<string, boolean>>({});
  const [periodOpen, setPeriodOpen] = useState(false);
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [editingDraftID, setEditingDraftID] = useState('');
  const [editQty, setEditQty] = useState('');
  const [editLot, setEditLot] = useState('');
  const [editExpires, setEditExpires] = useState('');
  const [draftBusy, setDraftBusy] = useState('');
  const [draftError, setDraftError] = useState('');
  const [saleEdits, setSaleEdits] = useState<
    Record<string, { method: 'cash' | 'qris' | 'transfer'; cashInput: string }>
  >({});
  const [saleErrors, setSaleErrors] = useState<Record<string, string>>({});
  const hydratedRef = useRef('');
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const action = useTradeAction(token);

  const historyQuery = usePrivate<StoredConversation>(
    '/ai/conversations/current',
    token,
    accountID,
    Boolean(token && accountID),
  );

  // Reset local state strictly when account changes so history never leaks across accounts.
  useEffect(() => {
    abortRef.current?.abort();
    hydratedRef.current = '';
    setEntries([]);
    setConversationID('');
    setEditingDraftID('');
    setDraftError('');
    setSaleEdits({});
    setSaleErrors({});
    action.clear();
  }, [accountID]);

  useEffect(() => {
    const data = historyQuery.data;
    if (!data) return;
    const signature = accountID + ':' + (data.id || 'empty') + ':' + data.messages.length;
    if (hydratedRef.current === signature || busy) return;
    hydratedRef.current = signature;
    setConversationID(data.id || '');
    setEntries(hydrateConversation(data.messages || []));
  }, [accountID, busy, historyQuery.data]);

  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    if (transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [entries, busy, editingDraftID]);

  useEffect(() => {
    if (params.get('mode') === 'record') setInput((current) => current || 'Catat stok awal ');
  }, [params]);

  function updateDraftInEntries(
    draftID: string,
    updater: (draft: AssistantDraft) => AssistantDraft,
    saved = false,
  ) {
    setEntries((current) =>
      current.map((entry) => {
        if (!entry.reply?.draft || entry.reply.draft.id !== draftID) return entry;
        const nextDraft = updater(entry.reply.draft);
        return {
          ...entry,
          reply: {
            ...entry.reply,
            kind: saved ? 'saved' : entry.reply.kind,
            message: saved
              ? `Stok awal ${nextDraft.product_name} (${integer.format(nextDraft.quantity)} ${nextDraft.unit || 'unit'}, batch ${nextDraft.lot_code}) berhasil disimpan ke persediaan.`
              : entry.reply.message,
            draft: nextDraft,
            actions: nextDraft.status === 'pending' ? entry.reply.actions : undefined,
          },
        };
      }),
    );
  }

  async function sendTurn(options: {
    text: string;
    selection?: AssistantOption;
    start?: string;
    end?: string;
    retryEntryID?: string;
  }) {
    const text = options.text.trim();
    if (busy || action.pending || draftBusy || text.length < 1 || text.length > 500) return;

    const reqStart = options.start ?? periodStart;
    const reqEnd = options.end ?? periodEnd;
    const id = options.retryEntryID || crypto.randomUUID();

    if (options.retryEntryID) {
      setEntries((current) =>
        current.map((entry) => (entry.id === id ? { ...entry, reply: undefined } : entry)),
      );
    } else {
      setEntries((current) => [
        ...current,
        {
          id,
          text,
          request: {
            periodStart: reqStart || undefined,
            periodEnd: reqEnd || undefined,
            selection: options.selection,
          },
        },
      ]);
      if (!options.selection) setInput('');
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setDraftError('');
    action.clear();

    let reply: AssistantReply;
    try {
      const result = await api<AssistantReply>('/ai/chat', {
        method: 'POST',
        token,
        signal: controller.signal,
        body: {
          message: text,
          conversation_id: conversationID || '',
          period_start: reqStart || '',
          period_end: reqEnd || '',
          selection: options.selection ?? null,
        },
      });
      reply = result.data;
      if (reply.conversation_id) {
        setConversationID(reply.conversation_id);
      }
      void queryClient.invalidateQueries({
        queryKey: ['trade', accountID, '/ai/conversations/current'],
      });
    } catch (error) {
      if (controller.signal.aborted) {
        setBusy(false);
        return;
      }
      reply = {
        kind: 'error',
        message: errText(error),
      };
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setBusy(false);
    }

    setEntries((current) =>
      current.map((entry) => (entry.id === id ? { ...entry, reply } : entry)),
    );
    inputRef.current?.focus({ preventScroll: true });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendTurn({ text: input });
  }

  async function clearConversation() {
    if (busy || action.pending || draftBusy) return;
    abortRef.current?.abort();
    setDraftError('');
    setEditingDraftID('');
    setSaleEdits({});
    setSaleErrors({});
    action.clear();
    try {
      await api('/ai/conversations/current', { method: 'DELETE', token });
    } catch {
      // Clear local thread even if no persisted conversation exists yet.
    }
    hydratedRef.current = '';
    setConversationID('');
    setEntries([]);
    void queryClient.invalidateQueries({
      queryKey: ['trade', accountID, '/ai/conversations/current'],
    });
    inputRef.current?.focus();
  }

  function beginEditDraft(draft: AssistantDraft) {
    setDraftError('');
    setEditingDraftID(draft.id);
    setEditQty(String(draft.quantity));
    setEditLot(draft.lot_code);
    setEditExpires(draft.expires_on || '');
  }

  async function saveDraftEdit(event: FormEvent<HTMLFormElement>, draft: AssistantDraft) {
    event.preventDefault();
    if (draftBusy || busy || action.pending) return;
    const qty = Number(editQty);
    const lot = editLot.trim().toUpperCase();
    const exp = editExpires.trim();
    if (!Number.isInteger(qty) || qty < 1 || qty > 1_000_000 || !lot) {
      setDraftError('Isi jumlah (minimal 1) dan kode batch yang valid.');
      return;
    }
    setDraftBusy(draft.id);
    setDraftError('');
    try {
      const result = await api<AssistantDraft>('/ai/record/drafts/' + draft.id, {
        method: 'PATCH',
        token,
        body: {
          product_id: draft.product_id,
          quantity: qty,
          lot_code: lot,
          expires_on: exp,
        },
      });
      updateDraftInEntries(draft.id, () => result.data, false);
      setEditingDraftID('');
      void queryClient.invalidateQueries({
        queryKey: ['trade', accountID, '/ai/conversations/current'],
      });
    } catch (error) {
      setDraftError(errText(error));
    } finally {
      setDraftBusy('');
    }
  }

  async function cancelDraft(draft: AssistantDraft) {
    if (draftBusy || busy || action.pending) return;
    setDraftBusy(draft.id);
    setDraftError('');
    try {
      const result = await api<AssistantDraft>('/ai/record/drafts/' + draft.id + '/cancel', {
        method: 'POST',
        token,
      });
      updateDraftInEntries(draft.id, () => result.data, false);
      if (editingDraftID === draft.id) setEditingDraftID('');
      void queryClient.invalidateQueries({
        queryKey: ['trade', accountID, '/ai/conversations/current'],
      });
    } catch (error) {
      setDraftError(errText(error));
    } finally {
      setDraftBusy('');
    }
  }

  async function confirmDraft(draft: AssistantDraft) {
    if (draftBusy || busy || action.pending) return;
    setDraftError('');
    const ok = await action.send(
      '/ai/record/drafts/' + draft.id + '/confirm',
      { confirm: true },
      '',
    );
    if (ok) {
      if (editingDraftID === draft.id) setEditingDraftID('');
      updateDraftInEntries(draft.id, (current) => ({ ...current, status: 'confirmed' }), true);
    }
  }

  function updateSaleDraftInEntries(
    entryID: string,
    updater: (sale: AssistantSaleDraft) => AssistantSaleDraft,
    saved = false,
  ) {
    setEntries((current) =>
      current.map((entry) => {
        if (entry.id !== entryID || !entry.reply?.sale_draft) return entry;
        const nextSale = updater(entry.reply.sale_draft);
        return {
          ...entry,
          reply: {
            ...entry.reply,
            kind: saved ? 'saved' : entry.reply.kind,
            message: saved
              ? `Penjualan sebesar ${money.format(nextSale.total_amount)} berhasil dicatat ke Kasir.`
              : entry.reply.message,
            sale_draft: nextSale,
          },
        };
      }),
    );
  }

  async function confirmSaleDraft(entryID: string, sale: AssistantSaleDraft) {
    if (draftBusy || busy || action.pending) return;
    const edit = saleEdits[entryID];
    const method = edit?.method ?? sale.method;
    const rawCash = edit?.cashInput ?? String(sale.cash_received ?? sale.total_amount);
    let cashReceived: number | null = null;
    if (method === 'cash') {
      const parsed = Number(rawCash);
      if (!Number.isInteger(parsed) || parsed < sale.total_amount) {
        setSaleErrors((prev) => ({
          ...prev,
          [entryID]: `Nominal uang diterima harus minimal ${money.format(sale.total_amount)}.`,
        }));
        return;
      }
      cashReceived = parsed;
    }
    setSaleErrors((prev) => ({ ...prev, [entryID]: '' }));
    const ok = await action.send(
      '/sales',
      {
        items: sale.items.map((item) => ({
          product_id: item.product_id,
          unit_sale_price: item.unit_sale_price,
          quantity: item.quantity,
        })),
        expected_total: sale.total_amount,
        method,
        cash_received: cashReceived,
        payment_received_confirmed: true,
      },
      '',
    );
    if (ok) {
      updateSaleDraftInEntries(
        entryID,
        (current) => ({
          ...current,
          method,
          cash_received: cashReceived ?? undefined,
          status: 'saved',
        }),
        true,
      );
    }
  }

  function cancelSaleDraft(entryID: string) {
    if (draftBusy || busy || action.pending) return;
    setSaleErrors((prev) => ({ ...prev, [entryID]: '' }));
    updateSaleDraftInEntries(entryID, (current) => ({ ...current, status: 'cancelled' }), false);
  }

  return (
    <section className="lokama-assistant">
      {!inPanel && (
        <WorkspacePageHeading>
          <h1>Loka · Asisten Lokama</h1>
          <p>
            Tanya data usaha, cek barang sendiri atau titipan, tambah stok, atau catat penjualan
            dengan bahasa sehari-hari.
          </p>
        </WorkspacePageHeading>
      )}
      {(inPanel || entries.length > 0) && (
        <header
          className={
            inPanel
              ? 'lokama-assistant-header'
              : 'lokama-assistant-header lokama-assistant-header--compact'
          }
        >
          {inPanel ? (
            <div className="lokama-assistant-brand">
              <LokaMascot
                size={40}
                framed
                mood={busy ? 'thinking' : 'idle'}
              />
              <div>
                <h2>Loka</h2>
                <p>Tanya data usaha, cek barang, tambah stok, atau catat penjualan.</p>
              </div>
            </div>
          ) : (
            <div className="lokama-assistant-brand">
              <LokaMascot
                size={30}
                framed
                mood={busy ? 'thinking' : 'idle'}
              />
              <span className="lokama-assistant-badge">
                {busy ? 'Loka sedang memproses…' : 'Loka'}
              </span>
            </div>
          )}
          {entries.length > 0 && (
            <button
              type="button"
              className="button ghost"
              disabled={busy || Boolean(action.pending) || Boolean(draftBusy)}
              onClick={() => void clearConversation()}
            >
              <Trash2
                size={16}
                aria-hidden="true"
              />{' '}
              Bersihkan
            </button>
          )}
        </header>
      )}
      <div
        className="lokama-assistant-thread"
        ref={transcript}
        role="log"
        aria-label="Percakapan dengan Loka"
      >
        {!entries.length && (
          <div className="lokama-assistant-welcome">
            <div className="lokama-assistant-welcome-hero">
              {!inPanel && (
                <LokaMascot
                  size={48}
                  framed
                  mood="idle"
                  className="loka-welcome-mascot"
                />
              )}
              <div>
                <h2>Mau cek atau catat apa hari ini?</h2>
                <p>Pilih aksi cepat di bawah atau langsung ketik santai.</p>
              </div>
            </div>
            <div className="lokama-deck-primary">
              {primaryDeckPrompts.map(({ title, subtitle, text, icon: Icon, tone }) => (
                <button
                  type="button"
                  key={title}
                  className="lokama-deck-tile"
                  disabled={busy}
                  onClick={() => void sendTurn({ text })}
                >
                  <span className={`lokama-deck-icon lokama-deck-icon--${tone}`}>
                    <Icon
                      size={17}
                      aria-hidden="true"
                    />
                  </span>
                  <span className="lokama-deck-copy">
                    <strong>{title}</strong>
                    <small>{subtitle}</small>
                  </span>
                </button>
              ))}
            </div>
            <div className="lokama-deck-secondary">
              {secondaryDeckPrompts.map(({ title, subtitle, text, icon: Icon, tone }) => (
                <button
                  type="button"
                  key={title}
                  className="lokama-deck-sub"
                  disabled={busy}
                  onClick={() => void sendTurn({ text })}
                >
                  <span className={`lokama-deck-sub-icon lokama-deck-sub-icon--${tone}`}>
                    <Icon
                      size={15}
                      aria-hidden="true"
                    />
                  </span>
                  <span className="lokama-deck-copy">
                    <strong>{title}</strong>
                    <small>{subtitle}</small>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
        {entries.map((entry) => (
          <div
            className="lokama-assistant-turn"
            key={entry.id}
          >
            {entry.text && <p className="lokama-user-message">{entry.text}</p>}
            {entry.reply && (
              <div className="lokama-assistant-reply">
                {entry.reply.kind === 'error' ? (
                  <div className="lokama-assistant-error">
                    <Notice error>{entry.reply.message}</Notice>
                    {entry.text && (
                      <button
                        type="button"
                        className="button outline lokama-assistant-retry"
                        disabled={busy}
                        onClick={() =>
                          void sendTurn({
                            text: entry.text,
                            selection: entry.request?.selection,
                            start: entry.request?.periodStart,
                            end: entry.request?.periodEnd,
                            retryEntryID: entry.id,
                          })
                        }
                      >
                        <RotateCcw
                          size={15}
                          aria-hidden="true"
                        />{' '}
                        Coba lagi
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    {entry.reply.title && <h2>{entry.reply.title}</h2>}
                    {entry.reply.period && (
                      <p className="lokama-assistant-period">
                        <CalendarDays
                          size={14}
                          aria-hidden="true"
                        />
                        <span>
                          Periode: {entry.reply.period.start} s.d. {entry.reply.period.end} (
                          {entry.reply.period.label})
                        </span>
                      </p>
                    )}
                    <p>{entry.reply.message}</p>

                    {entry.reply.facts && entry.reply.facts.length > 0 && (
                      <dl className="lokama-assistant-facts">
                        {entry.reply.facts.map((fact) => (
                          <div key={fact.label}>
                            <dt>{fact.label}</dt>
                            <dd>{fact.value}</dd>
                            {fact.note && <small>{fact.note}</small>}
                          </div>
                        ))}
                      </dl>
                    )}

                    {entry.reply.details &&
                      entry.reply.details.length > 0 &&
                      (() => {
                        const allDetails = entry.reply.details;
                        const isCollapsed =
                          inPanel && allDetails.length > 6 && !expandedDetails[entry.id];
                        const visible = isCollapsed ? allDetails.slice(0, 5) : allDetails;
                        return (
                          <>
                            <dl className="lokama-assistant-stock">
                              {visible.map((item, idx) => (
                                <div key={item.label + '|' + idx}>
                                  <dt>
                                    <span>{item.label}</span>
                                    {item.meta && <small>{item.meta}</small>}
                                  </dt>
                                  <dd>{item.value}</dd>
                                </div>
                              ))}
                            </dl>
                            {inPanel && allDetails.length > 6 && (
                              <button
                                type="button"
                                className="text-link lokama-assistant-more"
                                onClick={() =>
                                  setExpandedDetails((prev) => ({
                                    ...prev,
                                    [entry.id]: !prev[entry.id],
                                  }))
                                }
                              >
                                {isCollapsed
                                  ? `Lihat ${allDetails.length - 5} item lainnya`
                                  : 'Ringkas daftar'}
                              </button>
                            )}
                          </>
                        );
                      })()}

                    {entry.reply.comparison?.hypotheses &&
                      entry.reply.comparison.hypotheses.length > 0 && (
                        <div className="lokama-assistant-hypotheses">
                          <strong>Dugaan yang perlu diperiksa</strong>
                          <ul>
                            {entry.reply.comparison.hypotheses.map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                    {entry.reply.options && entry.reply.options.length > 0 && (
                      <div
                        className="lokama-assistant-options"
                        role="group"
                        aria-label={
                          entry.reply.kind === 'answer' ? 'Filter cepat' : 'Pilihan klarifikasi'
                        }
                      >
                        {entry.reply.options.map((opt) => (
                          <button
                            type="button"
                            key={opt.kind + ':' + opt.id}
                            className="button outline"
                            disabled={busy || Boolean(action.pending) || Boolean(draftBusy)}
                            onClick={() =>
                              void sendTurn({
                                text: opt.label,
                                selection: opt,
                              })
                            }
                          >
                            <span>{opt.label}</span>
                            {opt.meta && <small>{opt.meta}</small>}
                          </button>
                        ))}
                      </div>
                    )}

                    {entry.reply.draft &&
                      (() => {
                        const draft = entry.reply.draft;
                        const isPending = draft.status === 'pending';
                        const isConfirmed = draft.status === 'confirmed';
                        const isCancelled = draft.status === 'cancelled';
                        const isExpired = draft.status === 'expired';
                        const isEditing = editingDraftID === draft.id && isPending;

                        return (
                          <div className="lokama-assistant-draft">
                            <dl className="lokama-assistant-draft-fields">
                              <div>
                                <dt>Produk</dt>
                                <dd>{draft.product_name}</dd>
                              </div>
                              <div>
                                <dt>Jumlah</dt>
                                <dd>
                                  {integer.format(draft.quantity)} {draft.unit || 'unit'}
                                </dd>
                              </div>
                              <div>
                                <dt>Lokasi</dt>
                                <dd>Stok toko sendiri</dd>
                              </div>
                              <div>
                                <dt>Kode batch</dt>
                                <dd>
                                  {draft.lot_code}
                                  {draft.lot_code.startsWith('AUTO-') && (
                                    <small className="muted-note"> (otomatis)</small>
                                  )}
                                </dd>
                              </div>
                              <div>
                                <dt>Kedaluwarsa</dt>
                                <dd>{draft.expires_on || 'Tidak dicatat'}</dd>
                              </div>
                            </dl>

                            {isPending && (
                              <p className="muted-note">
                                Draf berlaku sampai{' '}
                                {new Date(draft.expires_at).toLocaleTimeString('id-ID')}.
                              </p>
                            )}
                            {isConfirmed && (
                              <p className="lokama-assistant-status saved">
                                <CircleCheck
                                  size={16}
                                  aria-hidden="true"
                                />{' '}
                                Stok awal sudah tersimpan ke persediaan.
                              </p>
                            )}
                            {isCancelled && (
                              <p className="lokama-assistant-status cancelled">
                                <CircleX
                                  size={16}
                                  aria-hidden="true"
                                />{' '}
                                Draf dibatalkan.
                              </p>
                            )}
                            {isExpired && (
                              <p className="lokama-assistant-status cancelled">
                                <Clock3
                                  size={16}
                                  aria-hidden="true"
                                />{' '}
                                Draf sudah kedaluwarsa. Siapkan draf baru bila diperlukan.
                              </p>
                            )}

                            {isEditing && (
                              <form
                                className="lokama-assistant-draft-edit"
                                onSubmit={(e) => void saveDraftEdit(e, draft)}
                              >
                                <div className="form-grid">
                                  <label>
                                    Jumlah ({draft.unit || 'unit'})
                                    <input
                                      type="number"
                                      min={1}
                                      max={1000000}
                                      value={editQty}
                                      onChange={(e) => setEditQty(e.target.value)}
                                      required
                                    />
                                  </label>
                                  <label>
                                    Kode batch
                                    <input
                                      type="text"
                                      maxLength={40}
                                      value={editLot}
                                      onChange={(e) => setEditLot(e.target.value)}
                                      required
                                    />
                                  </label>
                                  <label>
                                    Kedaluwarsa (opsional)
                                    <input
                                      type="date"
                                      value={editExpires}
                                      onChange={(e) => setEditExpires(e.target.value)}
                                    />
                                  </label>
                                </div>
                                {draftError && <Notice error>{draftError}</Notice>}
                                <div className="lokama-assistant-draft-actions">
                                  <button
                                    type="submit"
                                    className="button primary"
                                    disabled={Boolean(draftBusy)}
                                  >
                                    Simpan perubahan
                                  </button>
                                  <button
                                    type="button"
                                    className="button ghost"
                                    disabled={Boolean(draftBusy)}
                                    onClick={() => {
                                      setEditingDraftID('');
                                      setDraftError('');
                                    }}
                                  >
                                    Tutup
                                  </button>
                                </div>
                              </form>
                            )}

                            {!isEditing && isPending && (
                              <div className="lokama-assistant-draft-actions">
                                <button
                                  type="button"
                                  className="button primary"
                                  disabled={busy || Boolean(action.pending) || Boolean(draftBusy)}
                                  onClick={() => void confirmDraft(draft)}
                                >
                                  Konfirmasi
                                </button>
                                <button
                                  type="button"
                                  className="button outline"
                                  disabled={busy || Boolean(action.pending) || Boolean(draftBusy)}
                                  onClick={() => beginEditDraft(draft)}
                                >
                                  <Pencil
                                    size={14}
                                    aria-hidden="true"
                                  />{' '}
                                  Ubah
                                </button>
                                <button
                                  type="button"
                                  className="button ghost"
                                  disabled={busy || Boolean(action.pending) || Boolean(draftBusy)}
                                  onClick={() => void cancelDraft(draft)}
                                >
                                  Batal
                                </button>
                              </div>
                            )}
                            {!isEditing && draftError && isPending && (
                              <Notice error>{draftError}</Notice>
                            )}
                          </div>
                        );
                      })()}

                    {entry.reply.sale_draft &&
                      (() => {
                        const sale = entry.reply.sale_draft;
                        const isPending = sale.status === 'pending';
                        const isSaved = sale.status === 'saved';
                        const isCancelled = sale.status === 'cancelled';
                        const edit = saleEdits[entry.id];
                        const activeMethod = edit?.method ?? sale.method;
                        const activeCashInput =
                          edit?.cashInput ?? String(sale.cash_received ?? sale.total_amount);
                        const parsedCash = Number(activeCashInput);
                        const changeAmount =
                          activeMethod === 'cash' && Number.isFinite(parsedCash)
                            ? parsedCash - sale.total_amount
                            : 0;
                        const methodLabel =
                          activeMethod === 'cash'
                            ? 'Tunai'
                            : activeMethod === 'qris'
                              ? 'QRIS'
                              : 'Transfer';
                        const saleErr = saleErrors[entry.id];

                        return (
                          <div className="lokama-assistant-draft">
                            <dl className="lokama-assistant-stock">
                              {sale.items.map((item) => (
                                <div key={item.product_id}>
                                  <dt>
                                    <span>{item.product_name}</span>
                                    <small>
                                      {integer.format(item.quantity)} {item.unit || 'unit'} ×{' '}
                                      {money.format(item.unit_sale_price)}
                                      {!item.is_own && item.owner_name
                                        ? ` · Titipan ${item.owner_name}`
                                        : ''}
                                    </small>
                                  </dt>
                                  <dd>{money.format(item.line_total)}</dd>
                                </div>
                              ))}
                            </dl>
                            <dl className="lokama-assistant-draft-fields">
                              <div>
                                <dt>Total</dt>
                                <dd>{money.format(sale.total_amount)}</dd>
                              </div>
                              <div>
                                <dt>Metode</dt>
                                <dd>{methodLabel}</dd>
                              </div>
                              {sale.payables_created > 0 && (
                                <>
                                  <div>
                                    <dt>Hak produsen</dt>
                                    <dd>{money.format(sale.payables_created)}</dd>
                                  </div>
                                  <div>
                                    <dt>Bagian toko</dt>
                                    <dd>{money.format(sale.retailer_consignment_share)}</dd>
                                  </div>
                                </>
                              )}
                            </dl>

                            {isPending && (
                              <>
                                <div
                                  className="lokama-sale-methods"
                                  role="group"
                                  aria-label="Pilih metode pembayaran"
                                >
                                  {(
                                    [
                                      ['cash', 'Tunai'],
                                      ['qris', 'QRIS'],
                                      ['transfer', 'Transfer'],
                                    ] as const
                                  ).map(([code, label]) => (
                                    <button
                                      key={code}
                                      type="button"
                                      className={
                                        activeMethod === code
                                          ? 'lokama-sale-method-btn active'
                                          : 'lokama-sale-method-btn'
                                      }
                                      aria-pressed={activeMethod === code}
                                      disabled={
                                        busy || Boolean(action.pending) || Boolean(draftBusy)
                                      }
                                      onClick={() => {
                                        setSaleErrors((prev) => ({ ...prev, [entry.id]: '' }));
                                        setSaleEdits((prev) => ({
                                          ...prev,
                                          [entry.id]: {
                                            method: code,
                                            cashInput:
                                              prev[entry.id]?.cashInput ??
                                              String(sale.cash_received ?? sale.total_amount),
                                          },
                                        }));
                                      }}
                                    >
                                      {label}
                                    </button>
                                  ))}
                                </div>

                                {activeMethod === 'cash' ? (
                                  <div className="lokama-sale-cash">
                                    <label>
                                      <span>Uang diterima (Rp)</span>
                                      <input
                                        type="number"
                                        min={sale.total_amount}
                                        step={500}
                                        value={activeCashInput}
                                        disabled={
                                          busy || Boolean(action.pending) || Boolean(draftBusy)
                                        }
                                        onChange={(e) => {
                                          setSaleErrors((prev) => ({ ...prev, [entry.id]: '' }));
                                          setSaleEdits((prev) => ({
                                            ...prev,
                                            [entry.id]: {
                                              method: 'cash',
                                              cashInput: e.target.value,
                                            },
                                          }));
                                        }}
                                      />
                                    </label>
                                    <small
                                      className={
                                        changeAmount < 0
                                          ? 'lokama-sale-change short'
                                          : 'lokama-sale-change'
                                      }
                                    >
                                      {changeAmount >= 0
                                        ? `Kembalian: ${money.format(changeAmount)}`
                                        : `Kurang: ${money.format(Math.abs(changeAmount))}`}
                                    </small>
                                  </div>
                                ) : (
                                  <PaymentChannelPanel
                                    method={activeMethod}
                                    amount={sale.total_amount}
                                    merchantName={business?.name || 'Toko Lokama'}
                                    merchantCity={business?.city}
                                    accountHolder={business?.owner_name || business?.name}
                                    storageKey={'business-' + (business?.id || accountID)}
                                    savedAccount={{
                                      bankName: business?.payment_bank_name,
                                      accountNumber: business?.payment_account_number,
                                      accountHolder: business?.payment_account_holder,
                                      qrisMerchantId: business?.qris_merchant_id,
                                    }}
                                    onSaveAccount={(input) =>
                                      saveBusinessPaymentAccount(token, accountID, queryClient, input)
                                    }
                                    recipientRole="toko"
                                    compact
                                  />
                                )}

                                <div className="lokama-assistant-draft-actions">
                                  <button
                                    type="button"
                                    className="button primary"
                                    disabled={busy || Boolean(action.pending) || Boolean(draftBusy)}
                                    onClick={() => void confirmSaleDraft(entry.id, sale)}
                                  >
                                    Konfirmasi & Catat
                                  </button>
                                  <button
                                    type="button"
                                    className="button ghost"
                                    disabled={busy || Boolean(action.pending) || Boolean(draftBusy)}
                                    onClick={() => cancelSaleDraft(entry.id)}
                                  >
                                    Batal
                                  </button>
                                </div>
                                {saleErr && <Notice error>{saleErr}</Notice>}
                              </>
                            )}

                            {isSaved && (
                              <p className="lokama-assistant-status saved">
                                <CircleCheck
                                  size={16}
                                  aria-hidden="true"
                                />{' '}
                                Penjualan sudah tercatat ke Kasir.
                              </p>
                            )}
                            {isCancelled && (
                              <p className="lokama-assistant-status cancelled">
                                <CircleX
                                  size={16}
                                  aria-hidden="true"
                                />{' '}
                                Pratinjau penjualan dibatalkan.
                              </p>
                            )}
                          </div>
                        );
                      })()}

                    {entry.reply.limitation && (
                      <p className="muted-note">{entry.reply.limitation}</p>
                    )}

                    {entry.reply.sources && entry.reply.sources.length > 0 && (
                      <div className="lokama-assistant-sources">
                        {entry.reply.sources.map((src) => (
                          <Link
                            className="text-link"
                            key={src.path + src.label}
                            to={src.path}
                          >
                            {src.label} <ArrowRight size={15} />
                          </Link>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        ))}
        {busy && (
          <div
            className="lokama-assistant-working"
            role="status"
          >
            <LokaMascot
              size={28}
              framed
              mood="thinking"
            />
            <span>Loka sedang memproses…</span>
          </div>
        )}
        {action.error && (
          <Notice
            error
            onClose={action.clear}
          >
            {action.error}
          </Notice>
        )}
      </div>
      <form
        className="lokama-assistant-compose"
        onSubmit={submit}
      >
        <div
          className="lokama-assistant-period-bar"
          hidden={!periodOpen}
        >
          <span className="lokama-assistant-period-label">Periode:</span>
          <input
            name="start"
            type="date"
            aria-label="Awal periode"
            value={periodStart}
            onChange={(e) => setPeriodStart(e.target.value)}
          />
          <span className="lokama-assistant-period-sep">s.d.</span>
          <input
            name="end"
            type="date"
            aria-label="Akhir periode"
            value={periodEnd}
            onChange={(e) => setPeriodEnd(e.target.value)}
          />
          {(periodStart || periodEnd) && (
            <button
              type="button"
              className="text-link lokama-assistant-period-reset"
              onClick={() => {
                setPeriodStart('');
                setPeriodEnd('');
              }}
            >
              Reset
            </button>
          )}
        </div>
        <label
          className="sr-only"
          htmlFor="lokama-assistant-input"
        >
          Pesan untuk Loka
        </label>
        <div className="lokama-assistant-composer-box">
          <textarea
            id="lokama-assistant-input"
            ref={inputRef}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            rows={2}
            maxLength={500}
            placeholder="Tanya data atau ketik mis. 'tambah kopi 20' / 'terjual roti 2 via qris'…"
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <div className="lokama-assistant-composer-bar">
            <button
              type="button"
              className={
                periodOpen || (periodStart && periodEnd)
                  ? 'lokama-assistant-period-btn active'
                  : 'lokama-assistant-period-btn'
              }
              aria-expanded={periodOpen}
              onClick={() => setPeriodOpen(!periodOpen)}
            >
              <CalendarDays
                size={14}
                aria-hidden="true"
              />
              <span>{periodStart && periodEnd ? `${periodStart} – ${periodEnd}` : 'Periode'}</span>
            </button>
            <div className="lokama-assistant-composer-right">
              {input.length > 350 && (
                <span className="lokama-assistant-count">{input.length}/500</span>
              )}
              <button
                type="submit"
                className="button primary lokama-assistant-send"
                disabled={
                  busy || Boolean(action.pending) || Boolean(draftBusy) || input.trim().length < 1
                }
                aria-label="Kirim pesan"
              >
                <ArrowUp size={17} />
              </button>
            </div>
          </div>
        </div>
      </form>
    </section>
  );
}

export function InsightWorkspace({ section, ...props }: Props & { section: InsightSection }) {
  switch (section) {
    case 'reports':
      return <Reports {...props} />;
    case 'expiry':
      return <ExpirySpace {...props} />;
    case 'health':
      return (
        <PartnershipHealth {...props}>
          <HealthFacts {...props} />
        </PartnershipHealth>
      );
    case 'recommendations':
      return <PartnershipRecommendations {...props} />;
    case 'supply':
      return <SupplySpace {...props} />;
    case 'assistant':
      return <Assistant {...props} />;
  }
}
