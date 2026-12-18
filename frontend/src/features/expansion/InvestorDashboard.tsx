import { InvestorFrame } from './InvestorFrame';
import { NotificationInbox } from '../platform/NotificationInbox';
import { ChangePasswordForm } from '../auth/ChangePasswordForm';
import { lazy, Suspense, type FormEvent, type ReactNode, useEffect, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  TrendingUp,
  CalendarDays,
  ChevronRight,
  BadgeCheck,
  Eye,
  Handshake,
  MapPin,
  FileText,
  LogOut,
  MessageSquare,
  Search,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react';
import { Link, Navigate, NavLink, useLocation, useParams } from 'react-router-dom';
import { api, money } from '../../shared/lib/api';
import { useQuery } from '@tanstack/react-query';
import { BrowseStatus } from '../../shared/components/BrowseStatus';
import {
  LoadingRows,
  LoadingTableRows,
  LoadingValue,
} from '../../shared/components/DashboardSkeleton';
import { CatalogImage } from '../../shared/components/Media';
import { Notice } from '../../shared/components/Notice';
import { supabase } from '../auth/session';
import { privateQueryOptions, usePrivate } from '../../shared/hooks/usePrivate';
import './investor.css';

const SupportCenter = lazy(() =>
  import('../support/SupportCenter').then((m) => ({ default: m.SupportCenter })),
);

const base = '/mitra-modal';

type WatchedPlan = {
  id: string;
  title: string;
  business_name: string;
  city: string;
  funding_need: number;
  category?: string;
  image_id?: string | null;
};
type Summary = {
  id: string;
  title: string;
  business_name: string;
  status: string;
  created_at: string;
  plan_id: string;
  city: string;
  funding_need: number;
  image_id?: string | null;
  demo_sample?: boolean;
  unread?: number;
  last_message?: { body: string; created_at: string };
  meetings: { id: string; meeting_at: string; body: string }[];
  access: {
    id: string;
    status: string;
    purpose: string;
    expires_at?: string;
    created_at?: string;
  }[];
  outcome?: { outcome: string; note: string };
};
type InvestorReportData = {
  title: string;
  facts: {
    period_start: string;
    period_end: string;
    own_sales: number;
    consignment_gross: number;
    producer_rights: number;
    sales_count: number;
  };
};
const labels: Record<string, string> = {
  open: 'Penjajakan Aktif',
  waiting: 'Menunggu akses',
  closed: 'Selesai',
  requested: 'Menunggu persetujuan',
  approved: 'Diizinkan',
  rejected: 'Ditolak',
  revoked: 'Dicabut',
  expired: 'Kedaluwarsa',
  further_review: 'Lanjut kajian',
  needs_revision: 'Lanjut kajian',
};
const countFormat = new Intl.NumberFormat('id-ID');
const date = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
const shortDate = (value: string) => date.format(new Date(value));
const discussionPath = (id: string) => base + '/diskusi/' + id;

function watchKey(accountID: string) {
  return 'lokama:watchlist:' + accountID;
}
function readWatchlist(accountID: string): WatchedPlan[] {
  try {
    const saved = JSON.parse(localStorage.getItem(watchKey(accountID)) ?? '[]');
    return Array.isArray(saved)
      ? saved.filter(
          (item) => item && typeof item.id === 'string' && typeof item.title === 'string',
        )
      : [];
  } catch {
    return [];
  }
}
function hasWatchlist(accountID: string) {
  try {
    return localStorage.getItem(watchKey(accountID)) !== null;
  } catch {
    return false;
  }
}
function saveWatchlist(accountID: string, plans: WatchedPlan[]) {
  try {
    localStorage.setItem(watchKey(accountID), JSON.stringify(plans));
    return true;
  } catch {
    return false;
  }
}
export function WatchPlanButton({ accountID, plan }: { accountID: string; plan: WatchedPlan }) {
  const [failure, setFailure] = useState(false);
  const [watched, setWatched] = useState(() =>
    readWatchlist(accountID).some((item) => item.id === plan.id),
  );
  function toggle() {
    const current = readWatchlist(accountID);
    const exists = current.some((item) => item.id === plan.id);
    const saved = saveWatchlist(
      accountID,
      exists ? current.filter((item) => item.id !== plan.id) : [...current, plan],
    );
    setFailure(!saved);
    if (saved) setWatched(!exists);
  }
  return (
    <>
      <button
        className="button outline"
        type="button"
        aria-pressed={watched}
        onClick={toggle}
      >
        <Bookmark
          size={16}
          aria-hidden="true"
        />
        {watched ? 'Tersimpan di pantauan' : 'Simpan ke pantauan'}
      </button>
      {failure && <Notice error>Daftar pantauan tidak dapat disimpan di browser ini.</Notice>}
    </>
  );
}

function Panel({
  title,
  children,
  anchor,
  action,
}: {
  title: string;
  children: ReactNode;
  anchor?: string;
  action?: ReactNode;
}) {
  return (
    <section
      className="investor-panel"
      id={anchor}
      aria-label={title}
    >
      <div className="investor-panel-heading">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
function Empty({ children }: { children: ReactNode }) {
  return <p className="investor-empty">{children}</p>;
}
function Status({ status }: { status: string }) {
  return (
    <span
      className="investor-status"
      data-state={status}
    >
      {labels[status] ?? status}
    </span>
  );
}
export function ShopPhoto({ name, image }: { name: string; image?: string | null }) {
  const sampleImages: Record<string, string> = {
    'Toko Roti': 'lokama-store-bakery.webp',
    'Brownies Bu Rina': 'lokama-product-brownies.webp',
    'Kopi Lereng': 'lokama-store-coffee.webp',
    'Kedai Sore': 'lokama-store-coffee.webp',
    'Dapur Mbak Sari': 'lokama-store-market.webp',
    'Kriya Nusantara': 'lokama-store-craft.webp',
  };
  const illustration = sampleImages[name];
  return (
    <CatalogImage
      kind="profile"
      imageID={image}
      className="investor-shop-photo"
      fallback={
        illustration ? (
          <img
            src={'/images/' + illustration}
            alt=""
            loading="lazy"
          />
        ) : (
          <span>{name.slice(0, 2).toUpperCase()}</span>
        )
      }
    />
  );
}
function DataTable({
  headers,
  rows,
  loading = false,
}: {
  headers: string[];
  rows: { id: string; cells: ReactNode[] }[];
  loading?: boolean;
}) {
  return (
    <div
      className="investor-table-scroll"
      tabIndex={0}
    >
      <table className="investor-table">
        <thead>
          <tr>
            {headers.map((header) => (
              <th
                key={header}
                scope="col"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody aria-busy={loading}>
          {loading ? (
            <LoadingTableRows columns={headers.length} />
          ) : (
            rows.map(({ id, cells }) => (
              <tr key={id}>
                {cells.map((cell, index) => (
                  <td key={index}>
                    <span
                      className="investor-mobile-label"
                      aria-hidden="true"
                    >
                      {headers[index]}
                    </span>
                    {cell}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
function Filters({
  options,
  value,
  onChange,
}: {
  options: { id: string; label: string; count: number }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div
      className="investor-filters"
      role="group"
      aria-label="Filter status"
    >
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={value === option.id}
          onClick={() => onChange(option.id)}
        >
          {option.label} ({option.count})
        </button>
      ))}
    </div>
  );
}
function Row({
  title,
  subtitle,
  caption,
  action,
}: {
  title: string;
  subtitle?: string;
  caption?: ReactNode;
  action: ReactNode;
}) {
  return (
    <li className="investor-row">
      <div>
        <strong>{title}</strong>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {caption}
      <div className="investor-row-action">{action}</div>
    </li>
  );
}

function MeetingCalendar({
  dates,
  selected,
  onSelect,
}: {
  dates: string[];
  selected: string;
  onSelect: (day: string) => void;
}) {
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const year = month.getFullYear(),
    index = month.getMonth();
  const days = new Date(year, index + 1, 0).getDate();
  const offset = (month.getDay() + 6) % 7;
  const marked = new Set(dates.map(dayKey));
  return (
    <Panel title="Kalender pertemuan">
      <div className="investor-calendar">
        <div className="investor-calendar-controls">
          <button
            type="button"
            aria-label="Bulan sebelumnya"
            onClick={() => setMonth(new Date(year, index - 1, 1))}
          >
            ‹
          </button>
          <strong aria-live="polite">
            {month.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
          </strong>
          <button
            type="button"
            aria-label="Bulan berikutnya"
            onClick={() => setMonth(new Date(year, index + 1, 1))}
          >
            ›
          </button>
        </div>
        <div className="investor-calendar-grid">
          {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((day) => (
            <span key={day}>{day}</span>
          ))}
          {Array.from({ length: offset }, (_, i) => (
            <span key={'blank-' + i} />
          ))}
          {Array.from({ length: days }, (_, i) => {
            const localDate = new Date(year, index, i + 1);
            const key = `${year}-${String(index + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`;
            return (
              <button
                type="button"
                key={key}
                aria-pressed={selected === key}
                data-meeting={marked.has(key)}
                aria-label={
                  localDate.toLocaleDateString('id-ID', { dateStyle: 'long' }) +
                  (marked.has(key) ? ', ada usulan' : '')
                }
                onClick={() => onSelect(selected === key ? '' : key)}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
        {selected && (
          <button
            className="button ghost"
            type="button"
            onClick={() => onSelect('')}
          >
            Tampilkan semua tanggal
          </button>
        )}
      </div>
    </Panel>
  );
}

function dayKey(value: string) {
  return new Date(value).toLocaleDateString('en-CA');
}

function InvestorReportModal({
  discussionID,
  businessName,
  planTitle,
  token,
  accountID,
  onClose,
}: {
  discussionID: string;
  businessName: string;
  planTitle: string;
  token: string;
  accountID: string;
  onClose: () => void;
}) {
  const report = usePrivate<InvestorReportData>(
    '/expansion/discussions/' + encodeURIComponent(discussionID) + '/report',
    token,
    accountID,
  );
  return (
    <div
      className="investor-report-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="investor-report-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="investor-report-modal-title"
      >
        <header>
          <div>
            <h2 id="investor-report-modal-title">Ringkasan Laporan Simulasi</h2>
            <p>
              {businessName} · {planTitle}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Tutup ringkasan laporan"
            onClick={onClose}
          >
            <X
              size={18}
              aria-hidden="true"
            />
          </button>
        </header>
        <div className="investor-report-modal-body">
          <BrowseStatus
            loading={report.isPending}
            error={report.error}
            empty={!report.data}
            retry={() => void report.refetch()}
          >
            {report.data && (
              <dl className="investor-report-facts">
                <div>
                  <dt>Periode laporan</dt>
                  <dd>
                    {report.data.facts.period_start} – {report.data.facts.period_end}
                  </dd>
                </div>
                <div>
                  <dt>Penjualan sendiri</dt>
                  <dd>{money.format(report.data.facts.own_sales)}</dd>
                </div>
                <div>
                  <dt>Penjualan titipan</dt>
                  <dd>{money.format(report.data.facts.consignment_gross)}</dd>
                </div>
                <div>
                  <dt>Hak produsen</dt>
                  <dd>{money.format(report.data.facts.producer_rights)}</dd>
                </div>
                <div>
                  <dt>Jumlah transaksi</dt>
                  <dd>{countFormat.format(report.data.facts.sales_count)} transaksi</dd>
                </div>
              </dl>
            )}
          </BrowseStatus>
        </div>
        <footer>
          <Link
            className="button outline"
            to={discussionPath(discussionID)}
            onClick={onClose}
          >
            Buka Ruang Diskusi
          </Link>
          <button
            type="button"
            className="button primary"
            onClick={onClose}
          >
            Tutup
          </button>
        </footer>
      </div>
    </div>
  );
}

function InvestorProfileForm({
  initialName,
  email,
  onSaved,
}: {
  initialName: string;
  email: string;
  onSaved: (nextName: string) => void;
}) {
  const [value, setValue] = useState(initialName);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = value.trim();
    if (trimmed.length < 2) {
      setFeedback({ text: 'Nama tampilan minimal 2 karakter.', error: true });
      return;
    }
    if (!supabase) {
      setFeedback({ text: 'Layanan akun belum tersedia.', error: true });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const result = await supabase.auth.updateUser({ data: { display_name: trimmed } });
      if (result.error) {
        setFeedback({ text: 'Nama belum berhasil disimpan. Coba lagi.', error: true });
        return;
      }
      onSaved(trimmed);
      setFeedback({ text: 'Nama profil berhasil diperbarui.', error: false });
    } catch {
      setFeedback({ text: 'Tidak dapat terhubung ke layanan akun.', error: true });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      className="investor-profile-form"
      onSubmit={save}
    >
      <div className="investor-profile-head">
        <div className="investor-profile-avatar">
          <UserRound
            size={26}
            aria-hidden="true"
          />
        </div>
        <div>
          <strong>{value.trim() || initialName}</strong>
          <span>Calon mitra modal · Mode simulasi</span>
        </div>
      </div>
      <label className="investor-settings-field">
        <span>Nama tampilan</span>
        <input
          type="text"
          value={value}
          minLength={2}
          maxLength={80}
          disabled={saving}
          required
          onChange={(event) => setValue(event.target.value)}
        />
      </label>
      <dl className="investor-profile">
        <div>
          <dt>Email akun</dt>
          <dd>{email}</dd>
        </div>
        <div>
          <dt>Peran</dt>
          <dd>Calon mitra modal (Simulasi)</dd>
        </div>
      </dl>
      {feedback && <Notice error={feedback.error}>{feedback.text}</Notice>}
      <div className="investor-settings-actions">
        <button
          className="button primary"
          type="submit"
          disabled={saving || value.trim() === initialName.trim()}
        >
          {saving ? 'Menyimpan…' : 'Simpan profil'}
        </button>
      </div>
    </form>
  );
}

export function InvestorDashboard({
  accountID,
  token,
  email,
  name,
  room,
}: {
  accountID: string;
  token: string;
  email: string;
  name?: string;
  room?: ReactNode;
}) {
  const { section = '' } = useParams();
  const { hash, search } = useLocation();
  const securityTab = new URLSearchParams(search).get('bagian') === 'keamanan';
  const sectionName = room ? 'diskusi' : section;
  const latest = useQuery({
    queryKey: ['discovery', 'expansion'],
    enabled: !sectionName || sectionName === 'peluang',
    queryFn: ({ signal }) =>
      api<WatchedPlan[]>('/expansion/plans', { signal }).then((response) => response.data),
  });
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [meetingDay, setMeetingDay] = useState('');
  const [watched, setWatched] = useState(() => readWatchlist(accountID));
  const [error, setError] = useState('');
  const [leaving, setLeaving] = useState(false);
  const [watchSort, setWatchSort] = useState('recent');
  const [savedName, setSavedName] = useState('');
  const [previewReport, setPreviewReport] = useState<{
    discussionID: string;
    businessName: string;
    planTitle: string;
  } | null>(null);
  const result = useQuery({
    ...privateQueryOptions<Summary[]>('/expansion/discussions', token, accountID),
    enabled: sectionName !== 'pengaturan',
    refetchInterval: 8_000,
    refetchIntervalInBackground: false,
  });
  useEffect(() => {
    setQuery('');
    setFilter('all');
  }, [sectionName]);
  useEffect(() => {
    if (email.toLowerCase() !== 'investor@lokama.com' || !result.data || hasWatchlist(accountID))
      return;
    const examples = result.data
      .filter((item) => item.demo_sample)
      .slice(0, 3)
      .map((item) => ({
        id: item.plan_id,
        title: item.title,
        business_name: item.business_name,
        city: item.city,
        image_id: item.image_id,
        funding_need: item.funding_need,
      }));
    if (examples.length && saveWatchlist(accountID, examples)) setWatched(examples);
  }, [accountID, email, result.data]);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === watchKey(accountID) || event.key === null)
        setWatched(readWatchlist(accountID));
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [accountID]);

  const all = result.data ?? [];
  const matches = (...values: (string | undefined)[]) =>
    values.join(' ').toLocaleLowerCase('id-ID').includes(query.trim().toLocaleLowerCase('id-ID'));
  const discussions = all.filter((item) =>
    matches(item.title, item.business_name, item.last_message?.body, labels[item.status]),
  );
  const meetings = discussions.flatMap((item) =>
    (item.meetings ?? []).map((meeting) => ({ ...meeting, item })),
  );
  const upcoming = meetings
    .filter((meeting) => Date.parse(meeting.meeting_at) >= Date.now())
    .sort((a, b) => Date.parse(a.meeting_at) - Date.parse(b.meeting_at));
  const accesses = discussions.flatMap((item) =>
    (item.access ?? []).map((access) => ({
      ...access,
      item,
      status:
        access.status === 'approved' &&
        access.expires_at &&
        Date.parse(access.expires_at) <= Date.now()
          ? 'expired'
          : access.status,
    })),
  );
  const visibleWatchlist = watched.filter((item) =>
    matches(item.title, item.business_name, item.city),
  );
  const history = discussions.filter((item) => item.outcome || item.status === 'closed');
  const messages = discussions
    .filter((item) => item.last_message)
    .sort(
      (a, b) => Date.parse(b.last_message!.created_at) - Date.parse(a.last_message!.created_at),
    );
  const displayName =
    savedName.trim() ||
    name?.trim() ||
    (email.toLowerCase() === 'investor@lokama.com' ? 'Raka Pratama' : email) ||
    'Investor';
  const latestAccessStatus = (item: Summary) => {
    const latestGrant = [...(item.access ?? [])].sort((a, b) =>
      (b.created_at ?? '').localeCompare(a.created_at ?? ''),
    )[0];
    if (!latestGrant) return '';
    if (
      latestGrant.status === 'approved' &&
      latestGrant.expires_at &&
      Date.parse(latestGrant.expires_at) <= Date.now()
    )
      return 'expired';
    return latestGrant.status;
  };
  const interestState = (item: Summary) => {
    if (item.status === 'closed') return 'closed';
    return latestAccessStatus(item) === 'requested' ? 'waiting' : 'open';
  };
  const sortedWatchlist =
    watchSort === 'name'
      ? [...visibleWatchlist].sort((a, b) => a.business_name.localeCompare(b.business_name, 'id'))
      : [...visibleWatchlist].reverse();

  const shop = (item: { business_name: string; image_id?: string | null }) => (
    <span className="investor-shop">
      <ShopPhoto
        name={item.business_name}
        image={item.image_id}
      />
      <strong>{item.business_name}</strong>
    </span>
  );
  const tabs = (entries: { status: string }[], configs: [string, string][]) => [
    { id: 'all', label: 'Semua', count: entries.length },
    ...configs.map(([id, label]) => ({
      id,
      label,
      count: entries.filter((entry) => entry.status === id).length,
    })),
  ];
  function remove(id: string) {
    const next = watched.filter((item) => item.id !== id);
    if (saveWatchlist(accountID, next)) {
      setWatched(next);
      setError('');
    } else setError('Daftar pantauan tidak dapat diperbarui.');
  }
  function toggleWatch(plan: WatchedPlan) {
    const exists = watched.some((item) => item.id === plan.id);
    const next = exists ? watched.filter((item) => item.id !== plan.id) : [...watched, plan];
    if (saveWatchlist(accountID, next)) {
      setWatched(next);
      setError('');
    } else setError('Daftar pantauan tidak dapat diperbarui.');
  }
  async function signOut() {
    setLeaving(true);
    try {
      if ((await supabase?.auth.signOut())?.error) setError('Belum bisa keluar. Coba lagi.');
    } catch {
      setError('Belum bisa keluar. Coba lagi.');
    } finally {
      setLeaving(false);
    }
  }
  const link = (item: Summary, label = 'Buka diskusi') => (
    <Link
      className="investor-link"
      to={discussionPath(item.id)}
    >
      {label}
      <ArrowRight
        size={14}
        aria-hidden="true"
      />
    </Link>
  );
  const list = (items: ReactNode[], empty: string) =>
    items.length ? (
      <ul className="investor-list">{items}</ul>
    ) : (
      <Empty>{query.trim() ? 'Tidak ada hasil untuk pencarian ini.' : empty}</Empty>
    );
  const discussionRows = (items: Summary[]) =>
    items.map((item) => (
      <Row
        key={item.id}
        title={item.business_name}
        subtitle={item.title}
        caption={<Status status={item.status} />}
        action={link(item)}
      />
    ));
  const meetingRows = (items: typeof meetings) =>
    items.map((meeting) => (
      <Row
        key={meeting.id}
        title={meeting.item.business_name}
        subtitle={meeting.body}
        caption={<time dateTime={meeting.meeting_at}>{shortDate(meeting.meeting_at)}</time>}
        action={link(meeting.item)}
      />
    ));

  if (!sectionName && hash === '#pantauan')
    return (
      <Navigate
        replace
        to={base + '/pantauan'}
      />
    );
  if (!room && sectionName === 'diskusi' && !query && all.length)
    return (
      <Navigate
        replace
        to={discussionPath(all[0].id)}
      />
    );
  return (
    <InvestorFrame
      sectionName={sectionName}
      displayName={displayName}
      query={query}
      setQuery={setQuery}
      token={token}
      accountID={accountID}
      onSignOut={() => void signOut()}
      leaving={leaving}
    >
      {error && <Notice error>{error}</Notice>}
      {previewReport && (
        <InvestorReportModal
          discussionID={previewReport.discussionID}
          businessName={previewReport.businessName}
          planTitle={previewReport.planTitle}
          token={token}
          accountID={accountID}
          onClose={() => setPreviewReport(null)}
        />
      )}
      {room ? (
        <>
          <div className="investor-inbox">
            <Panel title="Percakapan">
              <label className="investor-inbox-search">
                <Search
                  size={15}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Cari percakapan…"
                  aria-label="Cari percakapan"
                />
              </label>
              {list(
                discussions.map((item) => (
                  <li key={item.id}>
                    <NavLink
                      className="investor-thread"
                      to={discussionPath(item.id)}
                    >
                      <span className="investor-thread-head">
                        {shop(item)}
                        {(item.unread ?? 0) > 0 && (
                          <span className="investor-thread-unread">
                            {item.unread! > 99 ? '99+' : item.unread}
                          </span>
                        )}
                      </span>
                      <span>{item.last_message?.body ?? item.title}</span>
                    </NavLink>
                  </li>
                )),
                'Belum ada diskusi.',
              )}
            </Panel>
            <div>{room}</div>
          </div>
        </>
      ) : (
        <>
          {sectionName === 'notifikasi' ? (
            <NotificationInbox
              token={token}
              accountID={accountID}
              investor
            />
          ) : sectionName === 'bantuan' ? (
            <Suspense fallback={<Notice>Memuat pusat bantuan…</Notice>}>
              <SupportCenter
                token={token}
                accountID={accountID}
              />
            </Suspense>
          ) : sectionName === 'pengaturan' ? (
            <div className="investor-settings-page">
              <nav
                className="workspace-section-nav"
                aria-label="Bagian pengaturan investor"
              >
                <Link
                  to={base + '/pengaturan'}
                  aria-current={!securityTab ? 'page' : undefined}
                >
                  <UserRound
                    size={16}
                    aria-hidden="true"
                  />
                  Profil Investor
                </Link>
                <Link
                  to={base + '/pengaturan?bagian=keamanan'}
                  aria-current={securityTab ? 'page' : undefined}
                >
                  <ShieldCheck
                    size={16}
                    aria-hidden="true"
                  />
                  Keamanan Akun
                </Link>
              </nav>
              {securityTab ? (
                <Panel
                  title="Keamanan akun"
                  anchor="keamanan-investor"
                >
                  <div className="investor-security-body">
                    <ChangePasswordForm embedded />
                    <div className="investor-signout-row">
                      <div>
                        <strong>Keluar dari perangkat ini</strong>
                        <p>Akhiri sesi akun investor di browser ini dengan aman.</p>
                      </div>
                      <button
                        type="button"
                        className="button outline"
                        disabled={leaving}
                        onClick={() => void signOut()}
                      >
                        <LogOut
                          size={16}
                          aria-hidden="true"
                        />
                        {leaving ? 'Sedang keluar…' : 'Keluar'}
                      </button>
                    </div>
                  </div>
                </Panel>
              ) : (
                <Panel
                  title="Profil investor"
                  anchor="profil-investor"
                >
                  <InvestorProfileForm
                    initialName={displayName}
                    email={email}
                    onSaved={setSavedName}
                  />
                </Panel>
              )}
            </div>
          ) : (
            <>
              {!sectionName && (
                <>
                  <div className="investor-metrics">
                    {(
                      [
                        ['Peluang Ekspansi', latest.data?.length, '/ekspansi', TrendingUp, true],
                        ['Daftar Pantauan', watched.length, '/pantauan', Bookmark, false],
                        [
                          'Penjajakan Aktif',
                          all.filter((item) => item.status === 'open').length,
                          '/minat',
                          Handshake,
                          false,
                        ],
                        [
                          'Akses Laporan',
                          all.reduce(
                            (count, item) =>
                              count +
                              (item.access ?? []).filter(
                                (access) =>
                                  access.status === 'approved' &&
                                  access.expires_at &&
                                  Date.parse(access.expires_at) > Date.now(),
                              ).length,
                            0,
                          ),
                          '/laporan',
                          FileText,
                          false,
                        ],
                      ] as const
                    ).map(([label, value, path, Icon, external]) => (
                      <div key={label}>
                        <Link to={external ? path : base + path}>
                          <Icon
                            size={22}
                            aria-hidden="true"
                          />
                          <div>
                            <span>{label}</span>
                            <strong>
                              {(
                                external
                                  ? latest.isPending
                                  : path !== '/pantauan' && result.isPending
                              ) ? (
                                <LoadingValue />
                              ) : path === '/pantauan' || external ? (
                                (value ?? '—')
                              ) : result.isPending || result.isError ? (
                                '—'
                              ) : (
                                value
                              )}
                            </strong>
                          </div>
                        </Link>
                      </div>
                    ))}
                  </div>
                </>
              )}
              <BrowseStatus
                error={sectionName ? result.error : null}
                loading={false}
                empty={false}
                retry={() => void result.refetch()}
              >
                {!sectionName && (
                  <div className="investor-overview investor-summary-panels">
                    <Panel title="Aktivitas Terbaru">
                      <BrowseStatus
                        error={result.error}
                        loading={result.isPending}
                        loadingFallback={<LoadingRows />}
                        empty={false}
                        retry={() => void result.refetch()}
                      >
                        {(() => {
                          const approved = accesses.find((item) => item.status === 'approved');
                          const message = messages[0];
                          const meeting = upcoming[0];
                          const entries = [
                            approved && {
                              id: 'report',
                              icon: BadgeCheck,
                              tone: 'green',
                              title: 'Akses laporan disetujui',
                              detail: approved.item.business_name,
                              to: discussionPath(approved.item.id),
                            },
                            message && {
                              id: 'message',
                              icon: MessageSquare,
                              tone: 'violet',
                              title: 'Pesan baru di Ruang Diskusi',
                              detail:
                                message.business_name +
                                ' · ' +
                                shortDate(message.last_message!.created_at),
                              to: discussionPath(message.id),
                            },
                            meeting && {
                              id: 'meeting',
                              icon: CalendarDays,
                              tone: 'violet',
                              title: 'Usulan jadwal pertemuan',
                              detail:
                                meeting.item.business_name + ' · ' + shortDate(meeting.meeting_at),
                              to: base + '/pertemuan',
                            },
                          ];
                          return list(
                            entries.flatMap((entry) =>
                              entry
                                ? [
                                    <li key={entry.id}>
                                      <Link
                                        className="investor-summary-event"
                                        to={entry.to}
                                      >
                                        <span
                                          className="investor-summary-event-icon"
                                          data-tone={entry.tone}
                                        >
                                          <entry.icon size={20} />
                                        </span>
                                        <span>
                                          <strong>{entry.title}</strong>
                                          <small>{entry.detail}</small>
                                        </span>
                                      </Link>
                                    </li>,
                                  ]
                                : [],
                            ),
                            'Belum ada aktivitas penjajakan.',
                          );
                        })()}
                      </BrowseStatus>
                    </Panel>
                    <Panel
                      title="Peluang Ekspansi Terbaru"
                      anchor="peluang-terbaru"
                      action={
                        <Link
                          className="investor-link"
                          to="/mitra-modal/peluang"
                        >
                          Lihat semua
                          <ArrowRight
                            size={14}
                            aria-hidden="true"
                          />
                        </Link>
                      }
                    >
                      <BrowseStatus
                        error={latest.error}
                        loading={latest.isPending}
                        loadingFallback={<LoadingRows />}
                        empty={false}
                        retry={() => void latest.refetch()}
                      >
                        {list(
                          (latest.data ?? [])
                            .filter((plan) => matches(plan.business_name, plan.title, plan.city))
                            .slice(0, 4)
                            .map((plan) => (
                              <li key={plan.id}>
                                <Link
                                  className="investor-summary-opportunity"
                                  to={'/ekspansi/' + plan.id}
                                >
                                  <ShopPhoto
                                    name={plan.business_name}
                                    image={plan.image_id}
                                  />
                                  <span>
                                    <strong>{plan.business_name}</strong>
                                    <small>{plan.title}</small>
                                    <b>
                                      {money.format(plan.funding_need)} <span>· {plan.city}</span>
                                    </b>
                                  </span>
                                  <ChevronRight
                                    size={18}
                                    aria-hidden="true"
                                  />
                                </Link>
                              </li>
                            )),
                          'Belum ada peluang ekspansi yang diterbitkan.',
                        )}
                      </BrowseStatus>
                    </Panel>
                  </div>
                )}
                {sectionName === 'peluang' && (() => {
                  const catalog = (latest.data ?? []).filter((plan) =>
                    matches(plan.title, plan.business_name, plan.city),
                  );
                  return (
                    <>
                      <div className="investor-watch-toolbar">
                        <span className="investor-watch-count">
                          Semua ({catalog.length})
                        </span>
                      </div>
                      <BrowseStatus
                        loading={latest.isPending}
                        error={latest.error}
                        empty={catalog.length === 0}
                        retry={() => void latest.refetch()}
                      >
                        <div className="investor-watch-grid">
                          {catalog.map((plan) => {
                            const isWatched = watched.some((item) => item.id === plan.id);
                            const existingDiscussion = all.find((d) => d.plan_id === plan.id);
                            return (
                              <article
                                className="investor-watch-card"
                                key={plan.id}
                              >
                                <div className="investor-watch-cover">
                                  <ShopPhoto
                                    name={plan.business_name}
                                    image={plan.image_id}
                                  />
                                </div>
                                <div className="investor-watch-body">
                                  <p className="investor-watch-biz">
                                    {plan.business_name} ·{' '}
                                    <span className="investor-watch-city">
                                      <MapPin
                                        size={12}
                                        aria-hidden="true"
                                      />
                                      {plan.city}
                                    </span>
                                  </p>
                                  <h2>
                                    <Link to={'/ekspansi/' + plan.id}>{plan.title}</Link>
                                  </h2>
                                  <p className="investor-watch-fund">
                                    Kebutuhan modal <strong>{money.format(plan.funding_need)}</strong>
                                  </p>
                                </div>
                                <div className="investor-watch-actions">
                                  <Link
                                    className="investor-link"
                                    to={
                                      existingDiscussion
                                        ? discussionPath(existingDiscussion.id)
                                        : '/ekspansi/' + plan.id
                                    }
                                  >
                                    {existingDiscussion ? 'Buka diskusi' : 'Lihat rencana'}
                                    <ArrowRight
                                      size={14}
                                      aria-hidden="true"
                                    />
                                  </Link>
                                  <button
                                    className="investor-icon"
                                    type="button"
                                    aria-label={
                                      isWatched
                                        ? 'Hapus ' + plan.title + ' dari pantauan'
                                        : 'Simpan ' + plan.title + ' ke pantauan'
                                    }
                                    title={isWatched ? 'Hapus dari pantauan' : 'Simpan ke pantauan'}
                                    onClick={() => toggleWatch(plan)}
                                  >
                                    <Bookmark
                                      size={17}
                                      fill={isWatched ? 'currentColor' : 'none'}
                                    />
                                  </button>
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      </BrowseStatus>
                    </>
                  );
                })()}
                {sectionName === 'pantauan' && (
                  <>
                    <div className="investor-watch-toolbar">
                      <span className="investor-watch-count">
                        Semua ({visibleWatchlist.length})
                      </span>
                      <label>
                        <span className="sr-only">Urutkan daftar pantauan</span>
                        <select
                          value={watchSort}
                          onChange={(event) => setWatchSort(event.target.value)}
                        >
                          <option value="recent">Terbaru ditambahkan</option>
                          <option value="name">Nama UMKM A–Z</option>
                        </select>
                      </label>
                    </div>
                    {sortedWatchlist.length ? (
                      <div className="investor-watch-grid">
                        {sortedWatchlist.map((plan) => (
                          <article
                            className="investor-watch-card"
                            key={plan.id}
                          >
                            <div className="investor-watch-cover">
                              <ShopPhoto
                                name={plan.business_name}
                                image={plan.image_id}
                              />
                            </div>
                            <div className="investor-watch-body">
                              <p className="investor-watch-biz">
                                {plan.business_name} ·{' '}
                                <span className="investor-watch-city">
                                  <MapPin
                                    size={12}
                                    aria-hidden="true"
                                  />
                                  {plan.city}
                                </span>
                              </p>
                              <h2>
                                <Link to={'/ekspansi/' + plan.id}>{plan.title}</Link>
                              </h2>
                              <p className="investor-watch-fund">
                                Kebutuhan modal <strong>{money.format(plan.funding_need)}</strong>
                              </p>
                            </div>
                            <div className="investor-watch-actions">
                              <Link
                                className="investor-link"
                                to={'/ekspansi/' + plan.id}
                              >
                                Lihat rencana
                                <ArrowRight
                                  size={14}
                                  aria-hidden="true"
                                />
                              </Link>
                              <button
                                className="investor-icon"
                                type="button"
                                aria-label={'Hapus ' + plan.title + ' dari pantauan'}
                                title="Hapus dari pantauan"
                                onClick={() => remove(plan.id)}
                              >
                                <Bookmark
                                  size={17}
                                  fill="currentColor"
                                />
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                    ) : (
                      <Panel title="Rencana tersimpan">
                        <div className="investor-empty-cta">
                          <Empty>
                            {query.trim()
                              ? 'Tidak ada rencana tersimpan yang sesuai pencarian.'
                              : 'Belum ada rencana ekspansi yang Anda simpan ke daftar pantauan.'}
                          </Empty>
                          {!query.trim() && (
                            <Link
                              className="button primary"
                              to="/ekspansi"
                            >
                              Jelajahi Peluang Ekspansi
                              <ArrowRight
                                size={15}
                                aria-hidden="true"
                              />
                            </Link>
                          )}
                        </div>
                      </Panel>
                    )}
                  </>
                )}
                {sectionName === 'minat' &&
                  (() => {
                    const interestRows = discussions.map((item) => ({
                      ...item,
                      interestStatus: interestState(item),
                      accessStatus: latestAccessStatus(item),
                    }));
                    const visibleInterests = interestRows.filter(
                      (item) => filter === 'all' || item.interestStatus === filter,
                    );
                    return (
                      <>
                        <Filters
                          options={[
                            { id: 'all', label: 'Semua', count: interestRows.length },
                            {
                              id: 'waiting',
                              label: 'Menunggu akses',
                              count: interestRows.filter(
                                (item) => item.interestStatus === 'waiting',
                              ).length,
                            },
                            {
                              id: 'open',
                              label: 'Diskusi aktif',
                              count: interestRows.filter((item) => item.interestStatus === 'open')
                                .length,
                            },
                            {
                              id: 'closed',
                              label: 'Selesai',
                              count: interestRows.filter((item) => item.interestStatus === 'closed')
                                .length,
                            },
                          ]}
                          value={filter}
                          onChange={setFilter}
                        />
                        <Panel title="Minat berdiskusi">
                          {result.isPending || visibleInterests.length ? (
                            <DataTable
                              loading={result.isPending}
                              headers={[
                                'UMKM',
                                'Rencana & modal',
                                'Akses laporan',
                                'Tanggal',
                                'Status',
                                'Aksi',
                              ]}
                              rows={visibleInterests.map((item) => ({
                                id: item.id,
                                cells: [
                                  shop(item),
                                  <>
                                    {item.title}
                                    <small>{money.format(item.funding_need)} · Simulasi</small>
                                  </>,
                                  item.accessStatus ? (
                                    <Status status={item.accessStatus} />
                                  ) : (
                                    <span className="investor-muted-cell">Belum diminta</span>
                                  ),
                                  shortDate(item.created_at),
                                  <Status status={item.interestStatus} />,
                                  link(item, 'Buka diskusi'),
                                ],
                              }))}
                            />
                          ) : (
                            <div className="investor-empty-cta">
                              <Empty>
                                {query.trim()
                                  ? 'Tidak ada minat yang sesuai pencarian.'
                                  : 'Belum ada minat pada status ini.'}
                              </Empty>
                              {!query.trim() && filter === 'all' && (
                                <Link
                                  className="button primary"
                                  to="/ekspansi"
                                >
                                  Jelajahi Peluang Ekspansi
                                  <ArrowRight
                                    size={15}
                                    aria-hidden="true"
                                  />
                                </Link>
                              )}
                            </div>
                          )}
                        </Panel>
                      </>
                    );
                  })()}
                {sectionName === 'diskusi' && (
                  <Panel title="Daftar diskusi">
                    {result.isPending ? (
                      <LoadingRows />
                    ) : (
                      list(discussionRows(discussions), 'Belum ada ruang diskusi.')
                    )}
                  </Panel>
                )}
                {sectionName === 'laporan' && (
                  <>
                    <Filters
                      options={tabs(accesses, [
                        ['requested', 'Permintaan saya'],
                        ['approved', 'Akses disetujui'],
                        ['revoked', 'Dicabut'],
                        ['rejected', 'Ditolak'],
                        ['expired', 'Kedaluwarsa'],
                      ])}
                      value={filter}
                      onChange={setFilter}
                    />
                    <Panel title="Permintaan dan izin laporan">
                      {result.isPending ||
                      accesses.some((item) => filter === 'all' || item.status === filter) ? (
                        <DataTable
                          loading={result.isPending}
                          headers={['UMKM', 'Tujuan akses', 'Masa berlaku', 'Status', 'Aksi']}
                          rows={accesses
                            .filter((item) => filter === 'all' || item.status === filter)
                            .map((item) => ({
                              id: item.id,
                              cells: [
                                shop(item.item),
                                item.purpose,
                                item.expires_at ? shortDate(item.expires_at) : '—',
                                <Status status={item.status} />,
                                <div className="investor-cell-actions">
                                  {link(item.item, 'Diskusi')}
                                  {item.status === 'approved' &&
                                    item.expires_at &&
                                    Date.parse(item.expires_at) > Date.now() && (
                                    <button
                                      type="button"
                                      className="investor-link investor-report-btn"
                                      onClick={() =>
                                        setPreviewReport({
                                          discussionID: item.item.id,
                                          businessName: item.item.business_name,
                                          planTitle: item.item.title,
                                        })
                                      }
                                    >
                                      <Eye
                                        size={14}
                                        aria-hidden="true"
                                      />
                                      Lihat laporan
                                    </button>
                                  )}
                                </div>,
                              ],
                            }))}
                        />
                      ) : (
                        <Empty>Belum ada permintaan atau izin pada status ini.</Empty>
                      )}
                    </Panel>
                  </>
                )}
                {sectionName === 'pertemuan' && (
                  <div className="investor-meetings">
                    <MeetingCalendar
                      dates={meetings.map((meeting) => meeting.meeting_at)}
                      selected={meetingDay}
                      onSelect={setMeetingDay}
                    />
                    <div className="investor-meeting-lists">
                      {result.isPending ? (
                        <Panel title="Usulan pertemuan">
                          <LoadingRows />
                        </Panel>
                      ) : meetingDay ? (
                        <Panel title="Usulan pada tanggal terpilih">
                          {list(
                            meetingRows(
                              meetings.filter(
                                (meeting) => dayKey(meeting.meeting_at) === meetingDay,
                              ),
                            ),
                            'Tidak ada usulan pada tanggal ini.',
                          )}
                        </Panel>
                      ) : (
                        <>
                          <Panel title="Usulan mendatang">
                            {list(meetingRows(upcoming), 'Belum ada usulan pertemuan mendatang.')}
                          </Panel>
                          <Panel title="Usulan terdahulu">
                            {list(
                              meetingRows(
                                meetings
                                  .filter((meeting) => Date.parse(meeting.meeting_at) < Date.now())
                                  .sort(
                                    (a, b) => Date.parse(b.meeting_at) - Date.parse(a.meeting_at),
                                  ),
                              ),
                              'Belum ada usulan pertemuan terdahulu.',
                            )}
                          </Panel>
                        </>
                      )}
                    </div>
                  </div>
                )}
                {sectionName === 'riwayat' &&
                  (() => {
                    const historyRows = history.map((item) => {
                      const rawOutcome =
                        item.outcome?.outcome === 'needs_revision'
                          ? 'further_review'
                          : item.outcome?.outcome;
                      return {
                        ...item,
                        status: item.status === 'closed' ? 'closed' : (rawOutcome ?? item.status),
                      };
                    });
                    const visible = historyRows.filter(
                      (item) => filter === 'all' || item.status === filter,
                    );
                    return (
                      <>
                        <Filters
                          options={tabs(historyRows, [
                            ['further_review', 'Lanjut kajian'],
                            ['closed', 'Selesai'],
                          ])}
                          value={filter}
                          onChange={setFilter}
                        />
                        <Panel title="Hasil penjajakan">
                          {result.isPending || visible.length ? (
                            <DataTable
                              loading={result.isPending}
                              headers={[
                                'UMKM',
                                'Jenis penjajakan',
                                'Tanggal mulai',
                                'Hasil',
                                'Aksi',
                              ]}
                              rows={visible.map((item) => ({
                                id: item.id,
                                cells: [
                                  shop(item),
                                  <>
                                    {item.title}
                                    <small>{item.outcome?.note}</small>
                                  </>,
                                  shortDate(item.created_at),
                                  <Status status={item.status} />,
                                  link(item, 'Detail'),
                                ],
                              }))}
                            />
                          ) : (
                            <Empty>Belum ada hasil penjajakan pada status ini.</Empty>
                          )}
                        </Panel>
                      </>
                    );
                  })()}
              </BrowseStatus>
            </>
          )}
        </>
      )}
    </InvestorFrame>
  );
}
