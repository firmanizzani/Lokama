import { type CSSProperties, type ReactNode, useId, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Bell,
  CalendarDays,
  ChartPie,
  Clock3,
  Package,
  ReceiptText,
  ShoppingCart,
  Store,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { money, type OwnedBusiness } from '../../shared/lib/api';
import { CatalogImage } from '../../shared/components/Media';
import { Notice } from '../../shared/components/Notice';
import { usePrivate } from '../../shared/hooks/usePrivate';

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
const dateParts = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: 'Asia/Jakarta',
});
const displayDate = (value: string) => shortDate.format(new Date(value + 'T00:00:00Z'));
const fullTrendDate = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' });
const lowStockLimit = 5;

function reportPath(days: number) {
  if (days === 30) return '/reports/summary';
  const parts = dateParts.formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((entry) => entry.type === type)?.value;
  const end = [part('year'), part('month'), part('day')].join('-');
  const start = new Date(end + 'T00:00:00Z');
  start.setUTCDate(start.getUTCDate() - days + 1);
  return (
    '/reports/summary?' + new URLSearchParams({ start: start.toISOString().slice(0, 10), end })
  );
}

function DataState({
  pending,
  error,
  retry,
}: {
  pending: boolean;
  error: Error | null;
  retry: () => void;
}) {
  if (pending)
    return (
      <p
        className="overview-state"
        role="status"
      >
        Memuat data…
      </p>
    );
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

export function WorkspaceOverview({
  business,
  token,
  accountID,
  publishing,
  error,
  onPublish,
}: {
  business: OwnedBusiness;
  token: string;
  accountID: string;
  publishing: boolean;
  error: string;
  onPublish: () => void;
}) {
  const [days, setDays] = useState(30);
  const summary = usePrivate<Summary>(reportPath(days), token, accountID);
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
  const lowStock = (inventory.data?.own ?? [])
    .filter((batch) => batch.available_quantity <= lowStockLimit)
    .sort((a, b) => a.available_quantity - b.available_quantity);
  const isPublic = business.visibility === 'public';

  return (
    <>
      <div className="page-intro compact overview-title">
        <div>
          <h1>Ringkasan UMKM</h1>
          <p>Pantau penjualan, stok, dan aktivitas {business.name}.</p>
        </div>
        <div className="overview-title-actions">
          <label className="overview-period">
            <CalendarDays
              size={16}
              aria-hidden="true"
            />
            <span className="sr-only">Periode penjualan</span>
            <select
              value={days}
              onChange={(event) => setDays(Number(event.target.value))}
            >
              <option value={7}>7 hari terakhir</option>
              <option value={30}>30 hari terakhir</option>
            </select>
          </label>
          <Link
            className="button primary"
            to="/app/kasir"
          >
            <ShoppingCart
              size={16}
              aria-hidden="true"
            />{' '}
            Buka kasir
          </Link>
        </div>
      </div>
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
              <dd>{value}</dd>
              <dd className="metric-meta">{meta}</dd>
            </div>
          ))}
        </dl>
        <DataState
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
            Batch stok sendiri dengan sisa maksimal {lowStockLimit} unit.
          </p>
          <DataState
            pending={inventory.isPending}
            error={inventory.error}
            retry={() => void inventory.refetch()}
          />
          {inventory.isSuccess && !lowStock.length && (
            <p className="overview-state">Tidak ada batch stok sendiri yang menipis.</p>
          )}
          <ul className="overview-rows">
            {lowStock.slice(0, 3).map((batch) => (
              <li key={batch.id}>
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
                    Sisa {batch.available_quantity} {batch.unit}
                  </em>
                </div>
              </li>
            ))}
          </ul>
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
        </OverviewPanel>
      </div>
      <OverviewPanel
        title="Profil usaha"
        icon={
          <Store
            size={17}
            aria-hidden="true"
          />
        }
        className="overview-profile"
      >
        <p>
          <span className={isPublic ? 'status-pill positive' : 'status-pill'}>
            {isPublic ? 'Publik' : 'Privat'}
          </span>{' '}
          {isPublic
            ? 'Profilmu tampil di direktori UMKM.'
            : 'Terbitkan profil agar calon mitra dapat menemukan usahamu.'}
        </p>
        {error && <Notice error>{error}</Notice>}
        <div className="actions">
          <button
            className="button outline"
            type="button"
            onClick={onPublish}
            disabled={publishing}
          >
            {publishing ? 'Menyimpan…' : isPublic ? 'Sembunyikan profil' : 'Publikasikan profil'}
          </button>
          <Link
            className="text-link"
            to={isPublic ? '/umkm/' + business.slug : '/app/pengaturan'}
          >
            {isPublic ? 'Buka profil publik' : 'Edit profil'}{' '}
            <ArrowUpRight
              size={14}
              aria-hidden="true"
            />
          </Link>
        </div>
      </OverviewPanel>
    </>
  );
}
