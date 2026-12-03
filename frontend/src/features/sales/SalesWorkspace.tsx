import { WorkspacePageHeading } from '../workspace/WorkspacePageHeading';
import { useLocation } from 'react-router-dom';
import { OperationsStatus, OperationsSummary } from '../workspace/OperationsSummary';
import { Banknote, CircleCheck, Wallet } from 'lucide-react';
import { CatalogImage } from '../../shared/components/Media';
import { type FormEvent, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Package, Plus, Printer, Search, ShoppingBag } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { api, money } from '../../shared/lib/api';
import { Notice } from '../../shared/components/Notice';
import { BrowseStatus } from '../../shared/components/BrowseStatus';
import { CategorySelect } from '../../shared/components/CategorySelect';
import { usePrivate } from '../../shared/hooks/usePrivate';
import { useTradeAction } from '../../shared/hooks/useTradeAction';
import { CorrectionForm } from '../inventory/ExceptionsWorkspace';
import { ReportPeriodSelect, type ReportPeriod } from '../workspace/ReportPeriodSelect';

type Offer = {
  product_id: string;
  product_name: string;
  owner_name: string;
  unit: string;
  sale_price: number;
  is_own: boolean;
  available_quantity: number;
  image_id?: string | null;
};
type Line = Offer & { quantity: number };
type Allocation = {
  id?: string;
  product_name: string;
  unit: string;
  quantity: number;
  unit_sale_price: number;
  unit_settlement_price: number;
  shipment_id?: string;
};
type Quote = {
  id?: string;
  total_amount: number;
  own_sales: number;
  consignment_gross?: number;
  payables_created: number;
  retailer_consignment_share: number;
  cash_received?: number;
  change_amount?: number;
  allocations: Allocation[];
  method?: string;
  created_at?: string;
};
type Sale = Pick<Quote, 'total_amount' | 'created_at' | 'method'> & { id: string };
type Partner = {
  id: string;
  viewer_id: string;
  producer_id: string;
  retailer_name: string;
  product_name: string;
  status: string;
};
type Payment = {
  id: string;
  amount: number;
  method: string;
  reference: string;
  status: string;
  reason?: string;
  has_evidence?: boolean;
};
type Invoice = {
  id: string;
  period_start: string;
  period_end: string;
  due_date: string;
  producer_name: string;
  retailer_name: string;
  is_producer: boolean;
  total_amount: number;
  confirmed_amount: number;
  pending_amount: number;
  payments: Payment[];
};
type Props = { token: string; accountID: string };
export type SalesSection = 'cashier' | 'sales' | 'receipt' | 'settlement';
const methods: Record<string, string> = { cash: 'Tunai', transfer: 'Transfer', qris: 'QRIS' };
const lineKey = (line: Offer) => line.product_id + ':' + line.sale_price;
const errText = (error: unknown) =>
  error instanceof Error ? error.message : 'Permintaan gagal. Coba lagi.';
const showDate = (s?: string) =>
  s ? new Date(s).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) : '';

function MethodSelect({
  setMethod,
  method,
}: {
  setMethod?: (value: string) => void;
  method?: string;
}) {
  return (
    <label>
      Metode pembayaran
      <select
        name="method"
        value={method}
        onChange={(e) => setMethod?.(e.target.value)}
      >
        {Object.entries(methods).map(([key, label]) => (
          <option
            key={key}
            value={key}
          >
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}

function Summary({ quote }: { quote: Quote }) {
  return (
    <dl className="amount-grid">
      <dt>Penjualan produk sendiri</dt>
      <dd>{money.format(quote.own_sales)}</dd>
      <dt>Hak produsen</dt>
      <dd>{money.format(quote.payables_created)}</dd>
      <dt>Bagian toko dari titipan</dt>
      <dd>{money.format(quote.retailer_consignment_share)}</dd>
      <dt className="amount-total">Total transaksi</dt>
      <dd className="amount-total">{money.format(quote.total_amount)}</dd>
    </dl>
  );
}

function Cashier({ token, accountID }: Props) {
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [source, setSource] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [receipt, setReceipt] = useState<Quote | null>(null);
  const [method, setMethod] = useState('cash');
  const [cash, setCash] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const key = useRef<{ body: string; key: string } | null>(null);
  const query = useQueryClient();
  const filters = new URLSearchParams({ q, category, source }).toString();
  const catalog = useQuery({
    queryKey: ['trade', accountID, 'pos', filters],
    queryFn: ({ signal }) =>
      api<Offer[]>('/pos/catalog?' + filters, { token, signal }).then((r) => r.data),
  });
  function update(offer: Offer, quantity: number) {
    const target = lineKey(offer);
    setLines((old) => {
      const found = old.some((line) => lineKey(line) === target);
      const next = { ...offer, quantity };
      return quantity <= 0
        ? old.filter((line) => lineKey(line) !== target)
        : found
          ? old.map((line) => (lineKey(line) === target ? next : line))
          : [...old, next];
    });
    setQuote(null);
    setAccepted(false);
    setError('');
  }
  function itemPayload() {
    return lines.map((line) => ({
      product_id: line.product_id,
      unit_sale_price: line.sale_price,
      quantity: line.quantity,
    }));
  }
  async function preview() {
    if (!lines.length) return;
    setError('');
    setPending(true);
    try {
      setQuote(
        (
          await api<Quote>('/sales/preview', {
            method: 'POST',
            token,
            body: { items: itemPayload() },
          })
        ).data,
      );
    } catch (error) {
      setQuote(null);
      setError(errText(error));
    } finally {
      setPending(false);
    }
  }
  async function post(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!quote || !accepted || pending) return;
    const body = {
      items: itemPayload(),
      expected_total: quote.total_amount,
      method,
      cash_received: method === 'cash' ? Number(cash) : null,
      payment_received_confirmed: true,
    };
    const serialized = JSON.stringify(body);
    if (key.current?.body !== serialized)
      key.current = { body: serialized, key: crypto.randomUUID() };
    setPending(true);
    setError('');
    try {
      const output = await api<Quote>('/sales', {
        method: 'POST',
        token,
        body,
        key: key.current.key,
      });
      setReceipt(output.data);
      setLines([]);
      setCash('');
      setAccepted(false);
      setQuote(null);
      key.current = null;
      await query.invalidateQueries({ queryKey: ['trade', accountID] });
    } catch (error) {
      setError(errText(error));
    } finally {
      setPending(false);
    }
  }
  function search(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    setQ(String(fields.get('q') || '').trim());
    setCategory(String(fields.get('category') || ''));
  }
  const total = lines.reduce((sum, line) => sum + line.quantity * line.sale_price, 0);
  return (
    <>
      <div className="page-intro compact">
        <WorkspacePageHeading>
          <h1>Kasir</h1>
          <p>Catat produk sendiri dan titipan dalam satu transaksi.</p>
        </WorkspacePageHeading>
        <Link
          className="text-link"
          to="/app/kasir/riwayat"
        >
          Riwayat transaksi <ArrowRight size={16} />
        </Link>
      </div>
      {error && <Notice error>{error}</Notice>}
      {receipt && (
        <div className="editor">
          <Notice>Transaksi tersimpan.</Notice>
          <Summary quote={receipt} />
          <div className="actions">
            <Link
              className="button outline"
              to={'/app/kasir/riwayat/' + receipt.id}
            >
              Buka struk
            </Link>
            <button
              className="button ghost"
              onClick={() => setReceipt(null)}
            >
              Tutup ringkasan
            </button>
          </div>
        </div>
      )}
      {lines.length > 0 && (
        <a
          className="cashier-jump"
          href="#keranjang-kasir"
        >
          <ShoppingBag
            size={17}
            aria-hidden="true"
          />
          <span>Lihat keranjang</span>
          <strong>{money.format(total)}</strong>
          <ArrowRight
            size={16}
            aria-hidden="true"
          />
        </a>
      )}
      <div className="cashier-grid">
        <div>
          <div className="cashier-catalog">
            <div
              className="cashier-catalog-tabs"
              role="group"
              aria-label="Jenis produk"
            >
              {(
                [
                  { value: '', label: 'Semua produk' },
                  { value: 'own', label: 'Produk sendiri' },
                  { value: 'consignment', label: 'Produk titipan' },
                ] as const
              ).map((item) => (
                <button
                  type="button"
                  key={item.value}
                  aria-pressed={source === item.value}
                  onClick={() => setSource(item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <form
              className="filter-bar cashier-filters"
              onSubmit={search}
            >
              <label className="filter-search">
                Produk
                <input
                  name="q"
                  placeholder="Cari nama produk atau produsen"
                  maxLength={100}
                />
              </label>
              <CategorySelect name="category" />
              <button className="button outline">
                <Search size={16} /> Cari
              </button>
            </form>
            <BrowseStatus
              error={catalog.error}
              loading={catalog.isPending}
              empty={catalog.data?.length === 0}
              retry={() => void catalog.refetch()}
            >
              <div className="cashier-products">
                {catalog.data?.map((offer) => {
                  const inCart =
                    lines.find((line) => lineKey(line) === lineKey(offer))?.quantity || 0;
                  return (
                    <article
                      className="cashier-product"
                      key={lineKey(offer)}
                    >
                      {offer.image_id && (
                        <CatalogImage
                          kind="product"
                          imageID={offer.image_id}
                          token={token}
                          className="cashier-product-image"
                          fallback={
                            <Package
                              size={23}
                              aria-hidden="true"
                            />
                          }
                        />
                      )}
                      <div className="cashier-product-type">
                        <Package
                          size={15}
                          aria-hidden="true"
                        />
                        <span>
                          {offer.is_own ? 'Produk sendiri' : 'Titipan · ' + offer.owner_name}
                        </span>
                      </div>
                      <h2>{offer.product_name}</h2>
                      <p>
                        Stok {offer.available_quantity} {offer.unit}
                      </p>
                      <div className="cashier-product-footer">
                        <strong>{money.format(offer.sale_price)}</strong>
                        <button
                          className="button primary cashier-add"
                          aria-label={'Tambah ' + offer.product_name}
                          disabled={pending || inCart >= offer.available_quantity}
                          onClick={() => update(offer, inCart + 1)}
                        >
                          <Plus
                            size={18}
                            aria-hidden="true"
                          />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </BrowseStatus>
          </div>
        </div>
        <div
          className="editor cart-panel"
          id="keranjang-kasir"
          tabIndex={-1}
        >
          <div className="cashier-cart-heading">
            <h2>Keranjang{lines.length > 0 ? ' (' + lines.length + ')' : ''}</h2>
            {lines.length > 0 && (
              <button
                className="text-link"
                type="button"
                disabled={pending}
                onClick={() => {
                  setLines([]);
                  setQuote(null);
                  setAccepted(false);
                  setError('');
                }}
              >
                Kosongkan
              </button>
            )}
          </div>
          {!lines.length ? (
            <p>Tambahkan produk yang dibeli.</p>
          ) : (
            <div className="cart-lines">
              {lines.map((line) => (
                <div key={lineKey(line)}>
                  <div className="cashier-cart-product">
                    <CatalogImage
                      kind="product"
                      imageID={line.image_id}
                      token={token}
                      className="cashier-cart-image"
                      fallback={
                        <Package
                          size={18}
                          aria-hidden="true"
                        />
                      }
                    />
                    <div>
                      <strong>{line.product_name}</strong>
                      <p>
                        {money.format(line.sale_price)} ·{' '}
                        {line.is_own ? 'Produk sendiri' : 'Titipan ' + line.owner_name}
                      </p>
                    </div>
                  </div>
                  <div className="actions quantity-control">
                    <button
                      type="button"
                      className="button outline"
                      disabled={pending}
                      aria-label={'Kurangi ' + line.product_name}
                      onClick={() => update(line, line.quantity - 1)}
                    >
                      −
                    </button>
                    <span>{line.quantity}</span>
                    <button
                      type="button"
                      className="button outline"
                      disabled={pending || line.quantity >= line.available_quantity}
                      aria-label={'Tambah ' + line.product_name}
                      onClick={() => update(line, line.quantity + 1)}
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {!quote && lines.length > 0 && (
            <div className="actions cart-total">
              <div>
                <span>Total sementara</span>
                <strong>{money.format(total)}</strong>
              </div>
              <button
                className="button primary"
                disabled={pending}
                onClick={() => void preview()}
              >
                Periksa transaksi{' '}
                <ArrowRight
                  size={16}
                  aria-hidden="true"
                />
              </button>
            </div>
          )}
          {quote && (
            <form
              className="form-stack"
              onSubmit={post}
            >
              <Summary quote={quote} />
              <MethodSelect
                method={method}
                setMethod={setMethod}
              />
              {method === 'cash' && (
                <>
                  <label>
                    Uang diterima (Rp)
                    <input
                      type="number"
                      min={quote.total_amount}
                      max={1000000000000}
                      value={cash}
                      onChange={(e) => setCash(e.target.value)}
                      required
                    />
                  </label>
                  <p>Kembalian {money.format(Math.max(0, Number(cash) - quote.total_amount))}</p>
                </>
              )}
              <label className="check">
                <input
                  type="checkbox"
                  checked={accepted}
                  onChange={(e) => setAccepted(e.target.checked)}
                  required
                />{' '}
                Pembayaran sudah diterima
              </label>
              <button
                className="button primary"
                disabled={pending || !accepted}
              >
                Simpan transaksi
              </button>
            </form>
          )}
        </div>
      </div>
    </>
  );
}

function Sales({ token, accountID }: Props) {
  const [period, setPeriod] = useState<ReportPeriod>('all');
  const query = new URLSearchParams(
    typeof period === 'object' ? period : period === 'all' ? undefined : { range: period },
  ).toString();
  const sales = usePrivate<Sale[]>(query ? '/sales?' + query : '/sales', token, accountID);
  const [method, setMethod] = useState('');
  const [q, setQ] = useState('');
  const term = q.trim().toLowerCase();
  const matching = sales.data?.filter(
    (sale) =>
      (!method || sale.method === method) &&
      (!term ||
        sale.id.toLowerCase().includes(term) ||
        money.format(sale.total_amount).toLowerCase().includes(term)),
  );
  return (
    <>
      <div className="page-intro compact">
        <WorkspacePageHeading>
          <h1>Riwayat transaksi</h1>
          <p>Cari dan buka kembali struk penjualan tokomu.</p>
        </WorkspacePageHeading>
      </div>
      <div className="filter-bar sales-history-filters">
        <label className="filter-search">
          Cari transaksi
          <input
            type="search"
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder="Cari ID struk atau total"
          />
        </label>
        <label>
          Metode pembayaran
          <select
            value={method}
            onChange={(event) => setMethod(event.target.value)}
          >
            <option value="">Semua metode</option>
            {Object.entries(methods).map(([value, label]) => (
              <option
                key={value}
                value={value}
              >
                {label}
              </option>
            ))}
          </select>
        </label>
        <div className="sales-history-period">
          <span aria-hidden="true">Periode transaksi</span>
          <ReportPeriodSelect
            label="Periode transaksi"
            value={period}
            onChange={setPeriod}
          />
        </div>
      </div>
      <BrowseStatus
        error={sales.error}
        loading={sales.isPending}
        empty={matching?.length === 0}
        retry={() => void sales.refetch()}
      >
        <div className="workspace-table-frame">
          <table className="workspace-table">
            <caption className="sr-only">Riwayat transaksi toko</caption>
            <thead>
              <tr>
                <th scope="col">ID transaksi</th>
                <th scope="col">Tanggal</th>
                <th scope="col">Pembayaran</th>
                <th
                  scope="col"
                  className="numeric"
                >
                  Total
                </th>
                <th scope="col">
                  <span className="sr-only">Aksi</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {matching?.map((sale) => (
                <tr key={sale.id}>
                  <th scope="row">
                    <span
                      className="transaction-id"
                      title={sale.id}
                    >
                      {sale.id.slice(0, 8).toUpperCase()}
                    </span>
                  </th>
                  <td>{showDate(sale.created_at)}</td>
                  <td>{methods[sale.method || ''] || '—'}</td>
                  <td className="numeric">{money.format(sale.total_amount)}</td>
                  <td>
                    <Link
                      className="text-link"
                      to={'/app/kasir/riwayat/' + sale.id}
                      aria-label={'Buka struk ' + sale.id.slice(0, 8)}
                    >
                      Lihat struk{' '}
                      <ArrowRight
                        size={14}
                        aria-hidden="true"
                      />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </BrowseStatus>
    </>
  );
}

function Receipt({ token, accountID }: Props) {
  const { id = '' } = useParams();
  const sale = usePrivate<Quote>('/sales/' + encodeURIComponent(id), token, accountID);
  return (
    <>
      <div className="page-intro compact">
        <WorkspacePageHeading>
          <h1>Struk penjualan</h1>
          <p>{showDate(sale.data?.created_at)}</p>
        </WorkspacePageHeading>
        <Link
          className="text-link"
          to="/app/kasir/riwayat"
        >
          Kembali ke riwayat
        </Link>
      </div>
      <BrowseStatus
        error={sale.error}
        loading={sale.isPending}
        empty={false}
        retry={() => void sale.refetch()}
      >
        {sale.data && (
          <article className="editor print-receipt">
            <h2>Lokama</h2>
            <p>Referensi {sale.data.id}</p>
            <div className="cart-lines">
              {sale.data.allocations.map((x, index) => (
                <div key={x.id || index}>
                  <div>
                    <strong>{x.product_name}</strong>
                    <p>
                      {x.quantity} {x.unit} × {money.format(x.unit_sale_price)} ·{' '}
                      {x.shipment_id ? 'Titipan' : 'Produk sendiri'}
                    </p>
                  </div>
                  <strong>{money.format(x.quantity * x.unit_sale_price)}</strong>
                </div>
              ))}
            </div>
            <Summary quote={sale.data} />
            <p>
              {methods[sale.data.method || '']}
              {sale.data.change_amount != null
                ? ' · Kembalian ' + money.format(sale.data.change_amount)
                : ''}
            </p>
            <button
              className="button outline no-print"
              onClick={() => window.print()}
            >
              <Printer size={16} /> Cetak struk
            </button>
          </article>
        )}
      </BrowseStatus>
      {sale.data && (
        <CorrectionForm
          token={token}
          saleID={id}
          allocations={sale.data.allocations}
        />
      )}
    </>
  );
}

function PaymentEvidence({
  payment,
  token,
  isProducer,
}: {
  payment: Payment;
  token: string;
  isProducer: boolean;
}) {
  const [pending, setPending] = useState(false),
    [error, setError] = useState(''),
    [url, setURL] = useState('');
  const query = useQueryClient();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setPending(true);
    try {
      await api('/payments/' + payment.id + '/evidence', {
        method: 'POST',
        token,
        body: new FormData(e.currentTarget),
      });
      await query.invalidateQueries({ queryKey: ['trade'] });
    } catch (err) {
      setError(errText(err));
    } finally {
      setPending(false);
    }
  }
  async function getLink() {
    setError('');
    setPending(true);
    try {
      setURL(
        (await api<{ url: string }>('/payments/' + payment.id + '/evidence', { token })).data.url,
      );
    } catch (err) {
      setError(errText(err));
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="payment-proof">
      {error && <Notice error>{error}</Notice>}
      {payment.has_evidence ? (
        <div className="actions">
          <button
            className="button outline"
            disabled={pending}
            onClick={() => void getLink()}
          >
            Buat tautan bukti
          </button>
          {url && (
            <a
              className="text-link"
              href={url}
              target="_blank"
              rel="noreferrer"
            >
              Buka bukti privat
            </a>
          )}
        </div>
      ) : (
        !isProducer &&
        payment.status === 'reported' && (
          <details>
            <summary>Tambahkan bukti pembayaran</summary>
            <form
              className="form-stack"
              onSubmit={submit}
            >
              <label>
                Bukti JPG, PNG, atau PDF, maks. 1 MB
                <input
                  name="file"
                  type="file"
                  accept="image/png,image/jpeg,application/pdf"
                  required
                />
              </label>
              <button
                className="button outline"
                disabled={pending}
              >
                Unggah bukti
              </button>
            </form>
          </details>
        )
      )}
    </div>
  );
}

function Settlement({ token, accountID }: Props) {
  const showHistory = useLocation().hash === '#riwayat-setoran';
  const invoices = usePrivate<Invoice[]>('/invoices', token, accountID);
  const partnerships = usePrivate<Partner[]>('/partnerships', token, accountID);
  const eligiblePartners = (partnerships.data ?? []).filter(
    (p) => p.viewer_id === p.producer_id && p.status !== 'negotiating',
  );
  const action = useTradeAction(token);
  const [invoiceID, setInvoiceID] = useState('');
  const selectedInvoice =
    invoices.data?.find((item) => item.id === invoiceID) ?? invoices.data?.[0];
  const totals = invoices.data?.reduce(
    (total, item) => ({
      billed: total.billed + item.total_amount,
      paid: total.paid + item.confirmed_amount,
    }),
    { billed: 0, paid: 0 },
  );
  async function submit(
    e: FormEvent<HTMLFormElement>,
    path: string,
    notice: string,
    format: (f: FormData) => unknown,
  ) {
    e.preventDefault();
    const form = e.currentTarget;
    if (await action.send(path, format(new FormData(form)), notice)) form.reset();
  }
  return (
    <>
      <WorkspacePageHeading>
        <h1>{showHistory ? 'Riwayat tagihan' : 'Terbitkan tagihan'}</h1>
        <p>
          Catat pembayaran di luar Lokama. Saldo berubah setelah produsen mengonfirmasi
          penerimaan.
        </p>
      </WorkspacePageHeading>
      <OperationsSummary
        items={[
          { label: 'Total tagihan', value: totals && money.format(totals.billed), icon: Wallet },
          {
            label: 'Setoran dikonfirmasi',
            value: totals && money.format(totals.paid),
            icon: CircleCheck,
            tone: 'green',
          },
          {
            label: 'Sisa tagihan',
            value: totals && money.format(totals.billed - totals.paid),
            icon: Banknote,
            tone: 'orange',
          },
        ]}
      />
      {action.feedback}
      <div
        className={showHistory ? 'operations-layout' : 'workspace-tab-panel invoice-create-panel'}
      >
        <section
          className="operations-panel"
          aria-label="Tagihan dan pembayaran"
          hidden={!showHistory}
        >
          <h2
            className="workspace-heading"
            id="riwayat-setoran"
            tabIndex={-1}
          >
            Riwayat tagihan
          </h2>
          {invoices.isRefetchError && invoices.data && (
            <div className="actions">
              <Notice error>Riwayat terakhir masih ditampilkan. Pembaruan gagal.</Notice>
              <button
                className="button outline"
                type="button"
                onClick={() => void invoices.refetch()}
              >
                Muat ulang riwayat
              </button>
            </div>
          )}
          <BrowseStatus
            error={invoices.data ? null : invoices.error}
            loading={invoices.isPending}
            empty={invoices.data?.length === 0}
            retry={() => void invoices.refetch()}
          >
            <div className="workspace-table-frame operations-table">
              <table className="workspace-table">
                <thead>
                  <tr>
                    <th>Mitra</th>
                    <th>Jatuh tempo</th>
                    <th className="numeric">Tagihan</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.data?.map((item) => {
                    const paid = item.confirmed_amount >= item.total_amount;
                    return (
                      <tr
                        key={item.id}
                        data-selected={selectedInvoice?.id === item.id}
                      >
                        <th scope="row">
                          {item.is_producer ? item.retailer_name : item.producer_name}
                          <small>
                            {item.period_start} – {item.period_end}
                          </small>
                        </th>
                        <td>{item.due_date}</td>
                        <td className="numeric">{money.format(item.total_amount)}</td>
                        <td>
                          <OperationsStatus tone={paid ? 'green' : 'orange'}>
                            {paid
                              ? 'Lunas'
                              : item.pending_amount > 0
                                ? 'Menunggu konfirmasi'
                                : item.confirmed_amount > 0
                                  ? 'Dibayar sebagian'
                                  : 'Belum dibayar'}
                          </OperationsStatus>
                        </td>
                        <td>
                          <button
                            className="button outline operations-row-button"
                            type="button"
                            aria-pressed={selectedInvoice?.id === item.id}
                            onClick={() => setInvoiceID(item.id)}
                          >
                            Detail
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </BrowseStatus>
        </section>
        <aside className="operations-side">
          <div
            className="trade-stack operations-record-detail"
            hidden={!showHistory}
          >
            {(selectedInvoice ? [selectedInvoice] : []).map((i) => {
              const remaining = i.total_amount - i.confirmed_amount;
              const reportable = remaining - i.pending_amount;
              return (
                <article
                  className="editor"
                  key={i.id}
                >
                  <h2>
                    {i.producer_name} → {i.retailer_name}
                  </h2>
                  <p>
                    Periode {i.period_start} sampai {i.period_end} · Jatuh tempo {i.due_date}
                  </p>
                  <dl className="amount-grid">
                    <dt>Total tagihan</dt>
                    <dd>{money.format(i.total_amount)}</dd>
                    <dt>Terkonfirmasi</dt>
                    <dd>{money.format(i.confirmed_amount)}</dd>
                    <dt>Menunggu konfirmasi</dt>
                    <dd>{money.format(i.pending_amount)}</dd>
                    <dt className="amount-total">Sisa kewajiban</dt>
                    <dd className="amount-total">{money.format(remaining)}</dd>
                  </dl>
                  {i.payments.map((p) => (
                    <div
                      className="payment-row"
                      key={p.id}
                    >
                      <p>
                        <strong>{money.format(p.amount)}</strong> · {methods[p.method]} ·{' '}
                        {p.status === 'reported'
                          ? 'Menunggu konfirmasi'
                          : p.status === 'confirmed'
                            ? 'Terkonfirmasi'
                            : 'Ditolak'}
                      </p>
                      {p.reference && <p>Referensi {p.reference}</p>}
                      {p.reason && <p>{p.reason}</p>}
                      <PaymentEvidence
                        payment={p}
                        token={token}
                        isProducer={i.is_producer}
                      />
                      {i.is_producer && p.status === 'reported' && (
                        <div className="actions">
                          <button
                            className="button outline"
                            disabled={Boolean(action.pending)}
                            onClick={() => {
                              if (window.confirm('Konfirmasi dana sudah diterima?'))
                                void action.send(
                                  '/payments/' + p.id + '/confirm',
                                  { reason: '' },
                                  'Setoran dikonfirmasi.',
                                );
                            }}
                          >
                            Konfirmasi penerimaan
                          </button>
                          <button
                            className="button ghost"
                            disabled={Boolean(action.pending)}
                            onClick={() => {
                              const reason = window.prompt('Alasan penolakan setoran');
                              if (reason?.trim())
                                void action.send(
                                  '/payments/' + p.id + '/reject',
                                  { reason: reason.trim() },
                                  'Laporan setoran ditolak.',
                                );
                            }}
                          >
                            Tolak
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                  {!i.is_producer && reportable > 0 && (
                    <form
                      className="form-stack editor"
                      onSubmit={(e) =>
                        void submit(
                          e,
                          '/invoices/' + i.id + '/payments',
                          'Laporan setoran dikirim kepada produsen.',
                          (f) => ({
                            amount: Number(f.get('amount')),
                            method: f.get('method'),
                            reference: f.get('reference'),
                          }),
                        )
                      }
                    >
                      <div className="form-grid">
                        <label>
                          Nominal setoran (Rp)
                          <input
                            name="amount"
                            type="number"
                            min={1}
                            max={reportable}
                            required
                          />
                        </label>
                        <MethodSelect />
                      </div>
                      <label>
                        Referensi pembayaran (opsional)
                        <input
                          name="reference"
                          maxLength={120}
                        />
                      </label>
                      <button
                        className="button primary"
                        disabled={Boolean(action.pending)}
                      >
                        Laporkan setoran
                      </button>
                    </form>
                  )}
                </article>
              );
            })}
          </div>
          <form
            id="terbitkan-tagihan"
            hidden={showHistory}
            className="editor form-stack operations-anchor"
            onSubmit={(e) =>
              void submit(e, '/invoices/generate', 'Tagihan konsinyasi diterbitkan.', (f) => ({
                partnership_id: f.get('partnership'),
                period_start: f.get('start'),
                period_end: f.get('end'),
              }))
            }
          >
            <h2>Terbitkan tagihan</h2>
            {partnerships.isError && (
              <div className="actions">
                <Notice error>{errText(partnerships.error)}</Notice>
                <button
                  type="button"
                  className="button outline"
                  onClick={() => void partnerships.refetch()}
                >
                  Coba lagi
                </button>
              </div>
            )}
            {partnerships.isSuccess && !eligiblePartners.length && (
              <Notice>Belum ada kemitraan produsen yang dapat ditagihkan.</Notice>
            )}
            <label>
              Kemitraan produsen
              <select
                name="partnership"
                required
                defaultValue=""
              >
                <option value="">
                  {partnerships.isPending ? 'Memuat kemitraan…' : 'Pilih kemitraan'}
                </option>
                {eligiblePartners.map((p) => (
                  <option
                    key={p.id}
                    value={p.id}
                  >
                    {p.product_name} → {p.retailer_name}
                  </option>
                ))}
              </select>
            </label>
            <div className="form-grid">
              <label>
                Awal periode
                <input
                  type="date"
                  name="start"
                  required
                />
              </label>
              <label>
                Akhir periode
                <input
                  type="date"
                  name="end"
                  required
                />
              </label>
            </div>
            <button
              className="button primary"
              disabled={Boolean(action.pending) || eligiblePartners.length === 0}
            >
              Terbitkan tagihan
            </button>
          </form>
        </aside>
      </div>
    </>
  );
}

export function SalesWorkspace({ section, ...props }: Props & { section: SalesSection }) {
  if (section === 'cashier') return <Cashier {...props} />;
  if (section === 'sales') return <Sales {...props} />;
  if (section === 'receipt') return <Receipt {...props} />;
  return <Settlement {...props} />;
}
