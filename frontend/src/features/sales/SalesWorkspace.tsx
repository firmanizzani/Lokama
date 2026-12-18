import { SettlementWorkspace as Settlement } from './SettlementWorkspace';
import { WorkspacePageHeading } from '../workspace/WorkspacePageHeading';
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
import { CorrectionForm } from '../inventory/ExceptionsWorkspace';
import { ReportPeriodSelect, type ReportPeriod } from '../workspace/ReportPeriodSelect';
import { useAccount } from '../auth/session';
import {
  PaymentChannelPanel,
  PaymentMethodPills,
  saveBusinessPaymentAccount,
} from './PaymentMethodDetails';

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
  disabled,
}: {
  setMethod?: (value: string) => void;
  method?: string;
  disabled?: boolean;
}) {
  return (
    <PaymentMethodPills
      value={method || 'cash'}
      disabled={disabled}
      onChange={(value) => setMethod?.(value)}
    />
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
  const [receipt, setReceipt] = useState<Quote | null>(null);
  const [method, setMethod] = useState('cash');
  const [cash, setCash] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const key = useRef<{ body: string; key: string } | null>(null);
  const account = useAccount();
  const business = account.data?.business;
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
    setError('');
  }
  function itemPayload() {
    return lines.map((line) => ({
      product_id: line.product_id,
      unit_sale_price: line.sale_price,
      quantity: line.quantity,
    }));
  }
  const total = lines.reduce((sum, line) => sum + line.quantity * line.sale_price, 0);
  const ownTotal = lines
    .filter((line) => line.is_own)
    .reduce((sum, line) => sum + line.quantity * line.sale_price, 0);
  const consignmentTotal = total - ownTotal;
  const previewKey = consignmentTotal > 0 ? JSON.stringify(itemPayload()) : '';
  const livePreview = useQuery({
    queryKey: ['trade', accountID, 'pos-preview', previewKey],
    enabled: Boolean(previewKey),
    queryFn: ({ signal }) =>
      api<Quote>('/sales/preview', {
        method: 'POST',
        token,
        signal,
        body: { items: itemPayload() },
      }).then((r) => r.data),
    staleTime: 30_000,
    retry: false,
  });
  async function post(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!lines.length || total < 1 || pending) return;
    if (method === 'cash' && (!cash || Number(cash) < total)) {
      setError('Nominal uang diterima harus sama dengan atau lebih besar dari total transaksi.');
      return;
    }
    const body = {
      items: itemPayload(),
      expected_total: total,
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
  return (
    <>
      <WorkspacePageHeading>
        <h1>Kasir</h1>
        <p>Catat produk sendiri dan titipan dalam satu transaksi.</p>
      </WorkspacePageHeading>
      {error && (
        <Notice
          error
          onClose={() => setError('')}
        >
          {error}
        </Notice>
      )}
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
                          className="button soft cashier-add"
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
                  setCash('');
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
          {lines.length > 0 && (
            <form
              className="form-stack"
              onSubmit={post}
            >
              <dl className="amount-grid">
                <dt>Penjualan produk sendiri</dt>
                <dd>{money.format(ownTotal)}</dd>
                {consignmentTotal > 0 && (
                  <>
                    <dt>Hak produsen</dt>
                    <dd>
                      {livePreview.data
                        ? money.format(livePreview.data.payables_created)
                        : livePreview.isError
                          ? '—'
                          : 'Menghitung…'}
                    </dd>
                    <dt>Bagian toko dari titipan</dt>
                    <dd>
                      {livePreview.data
                        ? money.format(livePreview.data.retailer_consignment_share)
                        : livePreview.isError
                          ? '—'
                          : 'Menghitung…'}
                    </dd>
                  </>
                )}
                <dt className="amount-total">Total transaksi</dt>
                <dd className="amount-total">{money.format(total)}</dd>
              </dl>
              <MethodSelect
                method={method}
                setMethod={setMethod}
                disabled={pending}
              />
              {method === 'cash' ? (
                <>
                  <label>
                    <span className="cashier-cash-label">
                      Uang diterima (Rp)
                      <button
                        type="button"
                        className="text-link"
                        disabled={pending}
                        onClick={() => setCash(String(total))}
                      >
                        Uang pas
                      </button>
                    </span>
                    <input
                      type="number"
                      min={total}
                      max={1000000000000}
                      value={cash}
                      onChange={(e) => setCash(e.target.value)}
                      required
                    />
                  </label>
                  <p>Kembalian {money.format(Math.max(0, Number(cash) - total))}</p>
                </>
              ) : (
                <PaymentChannelPanel
                  method={method}
                  amount={total}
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
                  onSaveAccount={(input) => saveBusinessPaymentAccount(token, accountID, query, input)}
                  recipientRole="toko"
                  allowQrZoom
                />
              )}
              <button
                className="button primary"
                disabled={pending || (method === 'cash' && (!cash || Number(cash) < total))}
              >
                {pending ? 'Menyimpan…' : 'Simpan transaksi'}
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
      <WorkspacePageHeading>
        <h1>Riwayat transaksi</h1>
        <p>Cari dan buka kembali struk penjualan toko Anda.</p>
      </WorkspacePageHeading>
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

export function SalesWorkspace({ section, ...props }: Props & { section: SalesSection }) {
  if (section === 'cashier') return <Cashier {...props} />;
  if (section === 'sales') return <Sales {...props} />;
  if (section === 'receipt') return <Receipt {...props} />;
  return <Settlement {...props} />;
}
