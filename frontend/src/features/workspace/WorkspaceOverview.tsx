import { createPortal } from 'react-dom';
import { WorkspaceHeaderActionsTarget } from './workspace-heading-context';
import { reportPeriodParams, ReportPeriodSelect, type ReportPeriod } from './ReportPeriodSelect';
import { type CSSProperties, type ReactNode, useContext, useId, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Bell,
  ChartPie,
  Clock3,
  Package,
  ReceiptText,
  ShoppingCart,
  Store,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { money } from '../../shared/lib/api';
import { CatalogImage } from '../../shared/components/Media';
import { usePrivate } from '../../shared/hooks/usePrivate';
import { OverviewSkeleton } from './OverviewSkeleton';

export type DailySale = { date: string; total: number };
type Summary = {
  own_sales: number;
  consignment_gross: number;
  retailer_share: number;
  sales_count: number;
  period_start: string;
  period_end: string;
  daily_sales: DailySale[];
};
type Batch = {
  id: string;
  product_id?: string;
  product_name: string;
  image_id?: string | null;
  lot_code: string;
  available_quantity: number;
  unit: string;
};
type Expiry = Batch & { position: string; days_remaining: number };
type Activity = {
  event_key: string;
  title: string;
  target: string;
  occurred_at: string;
  read_at?: string;
};

const integer = new Intl.NumberFormat('id-ID');
const shortDate = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const eventDate = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Jakarta',
});
const displayDate = (value: string) => shortDate.format(new Date(value + 'T00:00:00Z'));
const fullTrendDate = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' });
const lowStockLimit = 5;

function DataState({
  pending,
  error,
  retry,
  kind = 'rows',
}: {
  pending: boolean;
  error: Error | null;
  retry: () => void;
  kind?: 'rows' | 'trend' | 'composition' | 'metrics';
}) {
  if (pending) return kind === 'metrics' ? null : <OverviewSkeleton kind={kind} />;
  if (error)
    return (
      <div
        className="overview-state"
        role="alert"
      >
        Data belum bisa dimuat.{' '}
        <button
          type="button"
          className="text-link"
          onClick={retry}
        >
          Coba lagi
        </button>
      </div>
    );
  return null;
}

function OverviewPanel({
  title,
  link,
  children,
  className = '',
  icon,
}: {
  title: string;
  link?: string;
  children: ReactNode;
  className?: string;
  icon?: ReactNode;
}) {
  return (
    <section className={'overview-panel ' + className}>
      <div className="overview-section-heading">
        <h2>
          {icon}
          {title}
        </h2>
        {link && (
          <Link
            className="overview-panel-link"
            to={link}
            aria-label={'Lihat ' + title.toLowerCase()}
          >
            Lihat semua{' '}
            <ArrowUpRight
              size={13}
              aria-hidden="true"
            />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

export function SalesTrend({ sales }: { sales: DailySale[] }) {
  const gradientId = useId();
  const [activeDate, setActiveDate] = useState<string | null>(null);
  if (!sales.length)
    return <p className="overview-state">Belum ada data tren untuk periode ini.</p>;

  const max = Math.max(0, ...sales.map((day) => day.total));
  const x = (index: number) => ((index + 0.5) / sales.length) * 100;
  const y = (total: number) => 100 - (total / (max || 1)) * 91;
  const points =
    sales.length === 1
      ? '0,' + y(sales[0].total) + ' 100,' + y(sales[0].total)
      : sales.map((day, index) => x(index) + ',' + y(day.total)).join(' ');
  const selectedIndex = sales.findIndex((day) => day.date === activeDate);
  const active = sales[selectedIndex];
  const last = sales.length - 1;
  const labelIndices = [...new Set([0, Math.round(last / 3), Math.round((last * 2) / 3), last])];
  return (
    <figure
      className="sales-trend"
      aria-label="Grafik penjualan bruto harian"
    >
      <div
        className="trend-axis"
        aria-hidden="true"
      >
        <span>{money.format(max)}</span>
        <span>{money.format(0)}</span>
      </div>
      <div className="daily-trend">
        <div
          className="daily-trend-plot"
          onPointerLeave={(event) => {
            if (
              event.pointerType !== 'touch' &&
              !event.currentTarget.contains(document.activeElement)
            )
              setActiveDate(null);
          }}
        >
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient
                id={gradientId}
                x2="0%"
                y2="100%"
              >
                <stop
                  offset="0%"
                  stopColor="#8262ef"
                  stopOpacity=".3"
                />
                <stop
                  offset="100%"
                  stopColor="#8262ef"
                  stopOpacity=".04"
                />
              </linearGradient>
            </defs>
            <polygon
              points={x(0) + ',100 ' + points + ' ' + x(last) + ',100'}
              fill={'url(#' + gradientId + ')'}
            />
            <polyline
              points={points}
              fill="none"
              stroke="#6742d7"
              strokeWidth="2.25"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {active && (
            <>
              <span
                className="daily-trend-guide"
                style={{ left: x(selectedIndex) + '%' }}
                aria-hidden="true"
              />
              <span
                className="daily-trend-point"
                style={{ left: x(selectedIndex) + '%', top: y(active.total) + '%' }}
                aria-hidden="true"
              />
              <div
                className="daily-trend-tooltip"
                style={{ '--trend-x': x(selectedIndex) + '%' } as CSSProperties}
                aria-hidden="true"
              >
                <strong>{money.format(active.total)}</strong>
                <time dateTime={active.date}>
                  {fullTrendDate.format(new Date(active.date + 'T00:00:00Z'))}
                </time>
              </div>
            </>
          )}
          <div
            className="daily-trend-targets"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setActiveDate(null);
            }}
          >
            {sales.map((day, index) => (
              <button
                key={day.date}
                type="button"
                tabIndex={index === Math.max(0, selectedIndex) ? 0 : -1}
                aria-label={
                  fullTrendDate.format(new Date(day.date + 'T00:00:00Z')) +
                  ', ' +
                  money.format(day.total)
                }
                onPointerEnter={(event) => {
                  if (event.pointerType !== 'touch') setActiveDate(day.date);
                }}
                onClick={() => setActiveDate(day.date)}
                onFocus={() => setActiveDate(day.date)}
                onKeyDown={(event) => {
                  const buttons = event.currentTarget.parentElement?.querySelectorAll('button');
                  const next = {
                    ArrowLeft: Math.max(0, index - 1),
                    ArrowRight: Math.min(last, index + 1),
                    Home: 0,
                    End: last,
                  }[event.key];
                  if (next === undefined) return;
                  event.preventDefault();
                  buttons?.[next]?.focus();
                }}
              />
            ))}
          </div>
        </div>
        <div
          className="daily-trend-labels"
          aria-hidden="true"
        >
          {labelIndices.map((index) => (
            <span
              key={sales[index].date}
              style={{ '--trend-x': x(index) + '%' } as CSSProperties}
            >
              {displayDate(sales[index].date)}
            </span>
          ))}
        </div>
      </div>
      {max === 0 && <figcaption>Belum ada penjualan pada periode ini.</figcaption>}
    </figure>
  );
}

export function SalesComposition({ own, consignment }: { own: number; consignment: number }) {
  const total = own + consignment;
  const ownShare = total > 0 ? Math.round((100 * own) / total) : 0;
  return (
    <div className="sales-composition">
      <div
        className="sales-ring"
        aria-hidden="true"
        style={{ '--own-share': (own / (total || 1)) * 100 + '%' } as CSSProperties}
      >
        <div>
          <span>Penjualan bruto</span>
          <strong>{money.format(total)}</strong>
        </div>
      </div>
      <dl className="sales-legend">
        {[
          { label: 'Produk sendiri', amount: own, share: ownShare },
          {
            label: 'Produk titipan',
            amount: consignment,
            share: total > 0 ? 100 - ownShare : 0,
          },
        ].map(({ label, amount, share }) => (
          <div key={label}>
            <dt>
              {label}
              <small>{money.format(amount)}</small>
            </dt>
            <dd>{share}%</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function WorkspaceOverview({ token, accountID }: { token: string; accountID: string }) {
  const [range, setRange] = useState<ReportPeriod>('30');
  const headerActionsTarget = useContext(WorkspaceHeaderActionsTarget);
  const periodQuery = reportPeriodParams(range).toString();
  const summary = usePrivate<Summary>(
    '/reports/summary' + (periodQuery ? '?' + periodQuery : ''),
    token,
    accountID,
  );
  const inventory = usePrivate<{ own: Batch[] }>('/inventory/balances', token, accountID);
  const expiry = usePrivate<Expiry[]>('/inventory/expiry', token, accountID);
  const activity = usePrivate<Activity[]>('/notifications', token, accountID);
  const data = summary.data;
  const gross = data ? data.own_sales + data.consignment_gross : null;
  const metrics = [
    {
      label: 'Penjualan toko',
      Icon: ShoppingCart,
      value: gross === null ? '—' : money.format(gross),
      meta: 'Bruto · sendiri dan titipan',
    },
    {
      label: 'Penjualan sendiri',
      Icon: Store,
      value: data ? money.format(data.own_sales) : '—',
      meta: 'Produk milik usaha',
    },
    {
      label: 'Bagian toko dari titipan',
      Icon: Wallet,
      value: data ? money.format(data.retailer_share) : '—',
      meta: 'Setelah hak produsen',
    },
    {
      label: 'Transaksi toko',
      Icon: ReceiptText,
      value: data ? integer.format(data.sales_count) : '—',
      meta: 'Tercatat melalui kasir',
    },
  ];
  const stockByProduct = new Map<
    string,
    {
      key: string;
      product_name: string;
      image_id?: string | null;
      unit: string;
      total_quantity: number;
      batch_count: number;
    }
  >();
  for (const batch of inventory.data?.own ?? []) {
    const key = batch.product_id || batch.product_name;
    const existing = stockByProduct.get(key);
    if (existing) {
      existing.total_quantity += batch.available_quantity;
      existing.batch_count += 1;
      if (!existing.image_id && batch.image_id) existing.image_id = batch.image_id;
    } else {
      stockByProduct.set(key, {
        key,
        product_name: batch.product_name,
        image_id: batch.image_id,
        unit: batch.unit,
        total_quantity: batch.available_quantity,
        batch_count: 1,
      });
    }
  }
  const lowStock = [...stockByProduct.values()]
    .filter((item) => item.total_quantity <= lowStockLimit)
    .sort((a, b) => a.total_quantity - b.total_quantity);
  const actions = (
    <div className="overview-title-actions">
      <ReportPeriodSelect
        value={range}
        onChange={setRange}
      />
    </div>
  );

  return (
    <>
      {headerActionsTarget && createPortal(actions, headerActionsTarget)}
      <section
        className="overview-metrics"
        aria-label="Metrik penjualan"
        aria-busy={summary.isPending}
      >
        <dl>
          {metrics.map(({ label, value, meta, Icon }) => (
            <div key={label}>
              <dt>
                <Icon
                  size={15}
                  aria-hidden="true"
                />
                {label}
              </dt>
              <dd>
                {summary.isPending ? (
                  <span
                    className="overview-skeleton-line overview-skeleton-value"
                    aria-hidden="true"
                  />
                ) : (
                  value
                )}
              </dd>
              <dd className="metric-meta">{meta}</dd>
            </div>
          ))}
        </dl>
        <DataState
          kind="metrics"
          pending={summary.isPending}
          error={summary.error}
          retry={() => void summary.refetch()}
        />
      </section>
      <div className="overview-analytics">
        <OverviewPanel
          title="Tren penjualan"
          icon={
            <BarChart3
              size={17}
              aria-hidden="true"
            />
          }
          className="overview-trend"
        >
          {data && (
            <>
              <div className="overview-trend-total">
                <strong>{money.format(gross ?? 0)}</strong>
                <span>
                  {displayDate(data.period_start)} – {displayDate(data.period_end)}
                </span>
              </div>
              <SalesTrend sales={data.daily_sales ?? []} />
            </>
          )}
          <DataState
            kind="trend"
            pending={summary.isPending}
            error={summary.error}
            retry={() => void summary.refetch()}
          />
        </OverviewPanel>
        <OverviewPanel
          title="Komposisi penjualan"
          icon={
            <ChartPie
              size={17}
              aria-hidden="true"
            />
          }
        >
          {data && (
            <SalesComposition
              own={data.own_sales}
              consignment={data.consignment_gross}
            />
          )}
          <DataState
            kind="composition"
            pending={summary.isPending}
            error={summary.error}
            retry={() => void summary.refetch()}
          />
        </OverviewPanel>
        <OverviewPanel
          title="Aktivitas terbaru"
          icon={
            <Bell
              size={17}
              aria-hidden="true"
            />
          }
          link="/app/notifikasi"
          className="overview-activity"
        >
          <div className="overview-list-body">
            <DataState
              pending={activity.isPending}
              error={activity.error}
              retry={() => void activity.refetch()}
            />
            {activity.data?.length === 0 && (
              <p className="overview-state">Belum ada aktivitas tercatat.</p>
            )}
            <ul className="overview-rows">
              {activity.data?.slice(0, 3).map((event) => (
                <li key={event.event_key}>
                  <Link to={event.target}>
                    <Bell
                      size={16}
                      aria-hidden="true"
                    />
                    <span>
                      <strong>{event.title}</strong>
                      <small>{eventDate.format(new Date(event.occurred_at))} WIB</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </OverviewPanel>
      </div>
      <div className="overview-alerts">
        <OverviewPanel
          title="Stok menipis"
          link="/app/stok"
          icon={
            <Package
              size={17}
              aria-hidden="true"
            />
          }
        >
          <p className="overview-note">
            Produk stok sendiri dengan total sisa maksimal {lowStockLimit} unit.
          </p>
          <div className="overview-list-body">
            <DataState
              pending={inventory.isPending}
              error={inventory.error}
              retry={() => void inventory.refetch()}
            />
            {inventory.isSuccess && !lowStock.length && (
              <p className="overview-state">Tidak ada produk stok sendiri yang menipis.</p>
            )}
            <ul className="overview-rows">
              {lowStock.slice(0, 3).map((item) => (
                <li key={item.key}>
                  <div>
                    <span className="overview-batch-identity">
                      <CatalogImage
                        kind="product"
                        imageID={item.image_id}
                        token={token}
                        className="overview-batch-photo"
                        fallback={<Package size={17} />}
                      />
                      <span>
                        <strong>{item.product_name}</strong>
                        <small>{item.batch_count} batch</small>
                      </span>
                    </span>
                    <em className="stock-warning">
                      {item.total_quantity <= 0
                        ? 'Stok habis'
                        : `Sisa ${integer.format(item.total_quantity)} ${item.unit}`}
                    </em>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </OverviewPanel>
        <OverviewPanel
          title="Peringatan kedaluwarsa"
          link="/app/stok/kedaluwarsa"
          icon={
            <Clock3
              size={17}
              aria-hidden="true"
            />
          }
        >
          <p className="overview-note">
            Batch yang sudah kedaluwarsa atau akan kedaluwarsa dalam 14 hari.
          </p>
          <div className="overview-list-body">
            <DataState
              pending={expiry.isPending}
              error={expiry.error}
              retry={() => void expiry.refetch()}
            />
            {expiry.data?.length === 0 && (
              <p className="overview-state">Tidak ada batch yang perlu diperiksa.</p>
            )}
            <ul className="overview-rows">
              {expiry.data?.slice(0, 3).map((batch) => (
                <li key={batch.position + batch.id}>
                  <div>
                    <span className="overview-batch-identity">
                      <CatalogImage
                        kind="product"
                        imageID={batch.image_id}
                        token={token}
                        className="overview-batch-photo"
                        fallback={<Package size={17} />}
                      />
                      <span>
                        <strong>{batch.product_name}</strong>
                        <small>Batch {batch.lot_code}</small>
                      </span>
                    </span>
                    <em className="stock-warning">
                      {batch.days_remaining < 0
                        ? 'Kedaluwarsa'
                        : batch.days_remaining === 0
                          ? 'Hari ini'
                          : 'Sisa ' + batch.days_remaining + ' hari'}
                    </em>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </OverviewPanel>
      </div>
    </>
  );
}
