import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Bookmark,
  ChevronDown,
  ShieldCheck,
  TrendingUp,
  CalendarDays,
  ChevronRight,
  BadgeCheck,
  BriefcaseBusiness,
  Handshake,
  MapPin,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Search,
  Settings,
  UserRound,
} from 'lucide-react';
import { Link, Navigate, NavLink, useLocation, useParams } from 'react-router-dom';
import { api, money } from '../../shared/lib/api';
import { useQuery } from '@tanstack/react-query';
import { BrandIcon } from '../../shared/components/BrandIcon';
import { BrowseStatus } from '../../shared/components/BrowseStatus';
import { CatalogImage } from '../../shared/components/Media';
import { Notice } from '../../shared/components/Notice';
import { supabase } from '../auth/session';
import { usePrivate } from '../../shared/hooks/usePrivate';
import './investor.css';

const base = '/mitra-modal';
const navigation = [
  ['', 'Ringkasan', LayoutDashboard],
  ['/pantauan', 'Daftar Pantauan', Bookmark],
  ['/minat', 'Minat Kemitraan', Handshake],
  ['/laporan', 'Akses Laporan', FileText],
  ['/diskusi', 'Ruang Diskusi', MessageSquare],
  ['/pertemuan', 'Jadwal Pertemuan', CalendarDays],
  ['/riwayat', 'Riwayat Penjajakan', History],
  ['/pengaturan', 'Pengaturan', Settings],
] as const;

type WatchedPlan = {
  id: string;
  title: string;
  business_name: string;
  city: string;
  funding_need: number;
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
  last_message?: { body: string; created_at: string };
  meetings: { id: string; meeting_at: string; body: string }[];
  access: { id: string; status: string; purpose: string; expires_at?: string }[];
  outcome?: { outcome: string; note: string };
};
const labels: Record<string, string> = {
  open: 'Penjajakan Aktif',
  closed: 'Ditutup',
  requested: 'Menunggu persetujuan',
  approved: 'Diizinkan',
  rejected: 'Ditolak',
  revoked: 'Dicabut',
  expired: 'Kedaluwarsa',
  further_review: 'Kajian lanjutan',
  needs_revision: 'Perlu revisi',
};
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
}: {
  headers: string[];
  rows: { id: string; cells: ReactNode[] }[];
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
        <tbody>
          {rows.map(({ id, cells }) => (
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
          ))}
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
            const value = new Date(year, index, i + 1).toISOString();
            const key = dayKey(value);
            return (
              <button
                type="button"
                key={key}
                aria-pressed={selected === key}
                data-meeting={marked.has(key)}
                aria-label={
                  new Date(value).toLocaleDateString('id-ID', { dateStyle: 'long' }) +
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
  const { hash } = useLocation();
  const sectionName = room ? 'diskusi' : section;
  const latest = useQuery({
    queryKey: ['discovery', 'expansion'],
    enabled: !sectionName,
    queryFn: ({ signal }) =>
      api<WatchedPlan[]>('/expansion/plans', { signal }).then((response) => response.data),
  });
  const active =
    navigation.find(([path]) => path === (sectionName ? '/' + sectionName : '')) ?? navigation[0];
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [meetingDay, setMeetingDay] = useState('');
  const [watched, setWatched] = useState(() => readWatchlist(accountID));
  const [error, setError] = useState('');
  const [leaving, setLeaving] = useState(false);
  const [watchSort, setWatchSort] = useState('recent');
  const result = usePrivate<Summary[]>(
    '/expansion/discussions',
    token,
    accountID,
    sectionName !== 'pengaturan',
  );
  const notifications = usePrivate<
    { event_key: string; title: string; target: string; read_at?: string }[]
  >('/notifications', token, accountID);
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
    name?.trim() ||
    (email.toLowerCase() === 'investor@lokama.com' ? 'Raka Pratama' : email) ||
    'Investor';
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
    <div className="investor-shell">
      <header className="investor-header">
        <Link
          to={base}
          className="brand investor-mobile-brand"
          aria-label="Lokama, Ringkasan investor"
        >
          <BrandIcon />
          Lokama
        </Link>
        {sectionName !== 'pengaturan' && (
          <form
            className="investor-search"
            role="search"
            onSubmit={(event: FormEvent) => event.preventDefault()}
          >
            <Search
              size={17}
              aria-hidden="true"
            />
            <input
              aria-label="Cari di ruang investor"
              type="search"
              placeholder="Cari UMKM, rencana, atau diskusi…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </form>
        )}
        <div className="investor-header-actions">
          <details className="investor-notifications">
            <summary aria-label="Notifikasi investor">
              <Bell size={18} />
              {notifications.data?.some((item) => !item.read_at) && <i />}
            </summary>
            <div>
              <strong>Notifikasi</strong>
              {notifications.data?.length ? (
                notifications.data.slice(0, 5).map((item) => (
                  <Link
                    key={item.event_key}
                    to={item.target}
                  >
                    {item.title}
                  </Link>
                ))
              ) : (
                <p>Belum ada notifikasi.</p>
              )}
            </div>
          </details>
          <Link
            className="investor-account"
            to={base + '/pengaturan'}
          >
            <i>
              <UserRound size={17} />
            </i>
            <span>
              <strong>{displayName}</strong>
              <small>Investor</small>
            </span>
            <ChevronDown size={14} />
          </Link>
        </div>
      </header>
      <aside className="investor-sidebar">
        <div className="investor-sidebar-identity">
          <Link
            to={base}
            className="brand"
            aria-label="Lokama, ringkasan investor"
          >
            <BrandIcon />
            Lokama
          </Link>
          <span>
            <BriefcaseBusiness
              size={13}
              aria-hidden="true"
            />
            Dashboard Investor
          </span>
        </div>
        <nav aria-label="Menu investor">
          <span className="investor-nav-label">Utama</span>
          {navigation.slice(0, 2).map(([path, label, Icon]) => (
            <NavLink
              key={path}
              end
              to={base + path}
            >
              <Icon size={17} />
              {label}
            </NavLink>
          ))}
          <span className="investor-nav-label">Penjajakan</span>
          {navigation.slice(2, -2).map(([path, label, Icon]) => (
            <NavLink
              key={path}
              to={base + path}
            >
              <Icon size={17} />
              {label}
            </NavLink>
          ))}
          <span className="investor-nav-label">Aktivitas</span>
          <NavLink to={base + '/riwayat'}>
            <History size={17} />
            Riwayat Penjajakan
          </NavLink>
          <NavLink
            className="investor-settings-link"
            to={base + '/pengaturan'}
          >
            <Settings size={17} />
            Pengaturan
          </NavLink>
        </nav>
      </aside>
      <div
        className="investor-content"
        id="investor-content"
        tabIndex={-1}
      >
        {error && <Notice error>{error}</Notice>}
        {room ? (
          <>
            <div className="investor-intro">
              <div>
                <h1>Ruang Diskusi</h1>
                <p>Berdiskusi langsung dengan UMKM terkait rencana kemitraan.</p>
              </div>
            </div>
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
                        {shop(item)}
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
            <div className="investor-intro">
              <div>
                <h1>
                  {sectionName
                    ? active[1]
                    : 'Selamat datang kembali, ' +
                      (displayName.includes('@') ? 'Investor' : displayName.split(' ')[0]) +
                      '!'}
                </h1>
                <p>
                  {!sectionName
                    ? 'Pantau peluang, kelola penjajakan, dan ikuti perkembangan UMKM di sini.'
                    : sectionName === 'pantauan'
                      ? 'Kumpulan rencana ekspansi UMKM yang Anda simpan untuk dipantau.'
                      : 'Ruang penjajakan kemitraan Lokama.'}
                </p>
              </div>
            </div>
            {sectionName === 'pengaturan' ? (
              <div className="investor-settings">
                <div className="investor-settings-menu">
                  <a href="#profil-investor">
                    <UserRound size={16} /> Profil Investor
                  </a>
                  <a href="#keamanan-investor">
                    <ShieldCheck size={16} /> Keamanan Akun
                  </a>
                </div>
                <Panel
                  title="Profil investor"
                  anchor="profil-investor"
                >
                  <div className="investor-profile-avatar">
                    <UserRound
                      size={28}
                      aria-hidden="true"
                    />
                  </div>
                  <dl className="investor-profile">
                    <div>
                      <dt>Nama akun</dt>
                      <dd>{displayName}</dd>
                    </div>
                    <div>
                      <dt>Email</dt>
                      <dd>{email}</dd>
                    </div>
                    <div>
                      <dt>Peran</dt>
                      <dd>Calon mitra modal</dd>
                    </div>
                  </dl>
                </Panel>
                <Panel
                  title="Keamanan akun"
                  anchor="keamanan-investor"
                >
                  <div className="investor-settings-actions">
                    <Link
                      className="button outline"
                      to="/lupa-kata-sandi"
                    >
                      Atur ulang kata sandi
                    </Link>
                    <button
                      type="button"
                      className="button ghost"
                      disabled={leaving}
                      onClick={() => void signOut()}
                    >
                      <LogOut size={16} /> Keluar
                    </button>
                  </div>
                </Panel>
              </div>
            ) : (
              <>
                {!sectionName && (
                  <>
                    <div className="investor-metrics">
                      {(
                        [
                          ['Peluang Ekspansi', latest.data?.length, '#peluang-terbaru', TrendingUp],
                          ['Daftar Pantauan', watched.length, '/pantauan', Bookmark],
                          [
                            'Penjajakan Aktif',
                            all.filter((item) => item.status === 'open').length,
                            '/diskusi',
                            Handshake,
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
                          ],
                        ] as const
                      ).map(([label, value, path, Icon]) => (
                        <div key={label}>
                          <Link to={base + path}>
                            <Icon
                              size={22}
                              aria-hidden="true"
                            />
                            <div>
                              <span>{label}</span>
                              <strong>
                                {path === '/pantauan' || path === '#peluang-terbaru'
                                  ? (value ?? '—')
                                  : result.isPending || result.isError
                                    ? '—'
                                    : value}
                              </strong>
                            </div>
                          </Link>
                        </div>
                      ))}
                    </div>
                  </>
                )}
                <BrowseStatus
                  error={result.error}
                  loading={result.isPending}
                  empty={false}
                  retry={() => void result.refetch()}
                >
                  {!sectionName && (
                    <div className="investor-overview investor-summary-panels">
                      <Panel title="Aktivitas Terbaru">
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
                      </Panel>
                      <Panel
                        title="Peluang Ekspansi Terbaru"
                        anchor="peluang-terbaru"
                      >
                        <BrowseStatus
                          error={latest.error}
                          loading={latest.isPending}
                          empty={false}
                          retry={() => void latest.refetch()}
                        >
                          {list(
                            (latest.data ?? [])
                              .filter((plan) => matches(plan.business_name, plan.title, plan.city))
                              .slice(0, 2)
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
                                <h2>
                                  <Link to={'/ekspansi/' + plan.id}>{plan.business_name}</Link>
                                </h2>
                                <p className="investor-watch-city">
                                  <MapPin size={13} />
                                  {plan.city}
                                </p>
                              </div>
                              <div className="investor-watch-actions">
                                <span>Ekspansi</span>
                                <button
                                  className="investor-icon"
                                  type="button"
                                  aria-label={'Hapus ' + plan.title + ' dari pantauan'}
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
                          <Empty>Belum ada rencana tersimpan yang cocok.</Empty>
                        </Panel>
                      )}
                    </>
                  )}
                  {sectionName === 'minat' && (
                    <>
                      <Filters
                        options={tabs(discussions, [
                          ['open', 'Diskusi aktif'],
                          ['closed', 'Ditutup'],
                        ])}
                        value={filter}
                        onChange={setFilter}
                      />
                      <Panel title="Minat berdiskusi">
                        {discussions.some((item) => filter === 'all' || item.status === filter) ? (
                          <DataTable
                            headers={[
                              'UMKM',
                              'Rencana yang diminati',
                              'Tanggal pengajuan',
                              'Status',
                              'Aksi',
                            ]}
                            rows={discussions
                              .filter((item) => filter === 'all' || item.status === filter)
                              .map((item) => ({
                                id: item.id,
                                cells: [
                                  shop(item),
                                  item.title,
                                  shortDate(item.created_at),
                                  <Status status={item.status} />,
                                  link(item, 'Lihat detail'),
                                ],
                              }))}
                          />
                        ) : (
                          <Empty>Belum ada minat pada status ini.</Empty>
                        )}
                      </Panel>
                    </>
                  )}
                  {sectionName === 'diskusi' && (
                    <Panel title="Daftar diskusi">
                      {list(discussionRows(discussions), 'Belum ada ruang diskusi.')}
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
                        {accesses.some((item) => filter === 'all' || item.status === filter) ? (
                          <DataTable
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
                                  link(item.item, 'Buka di diskusi'),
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
                        {meetingDay ? (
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
                                    .filter(
                                      (meeting) => Date.parse(meeting.meeting_at) < Date.now(),
                                    )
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
                      const historyRows = history.map((item) => ({
                        ...item,
                        status: item.outcome?.outcome ?? item.status,
                      }));
                      const visible = historyRows.filter(
                        (item) => filter === 'all' || item.status === filter,
                      );
                      return (
                        <>
                          <Filters
                            options={tabs(historyRows, [
                              ['further_review', 'Berlanjut'],
                              ['needs_revision', 'Perlu revisi'],
                              ['closed', 'Ditutup'],
                            ])}
                            value={filter}
                            onChange={setFilter}
                          />
                          <Panel title="Hasil penjajakan">
                            {visible.length ? (
                              <DataTable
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
      </div>
    </div>
  );
}
