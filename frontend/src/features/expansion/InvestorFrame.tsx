import { type FormEvent, type ReactNode } from 'react';
import {
  Bell,
  Bookmark,
  BriefcaseBusiness,
  CalendarDays,
  ChevronDown,
  FileText,
  Handshake,
  HelpCircle,
  History,
  LayoutDashboard,
  MessageSquare,
  Search,
  Settings,
  UserRound,
} from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { BrandIcon } from '../../shared/components/BrandIcon';
import './investor.css';

const base = '/mitra-modal';
export const investorNavigation = [
  ['', 'Ringkasan', LayoutDashboard],
  ['/pantauan', 'Daftar Pantauan', Bookmark],
  ['/minat', 'Minat Kemitraan', Handshake],
  ['/laporan', 'Akses Laporan', FileText],
  ['/diskusi', 'Ruang Diskusi', MessageSquare],
  ['/pertemuan', 'Jadwal Pertemuan', CalendarDays],
  ['/riwayat', 'Riwayat Penjajakan', History],
  ['/bantuan', 'Bantuan', HelpCircle],
  ['/pengaturan', 'Pengaturan', Settings],
] as const;

export function InvestorFrame({
  sectionName,
  displayName = 'Investor',
  query = '',
  setQuery = () => {},
  notifications = [],
  children,
}: {
  sectionName: string;
  displayName?: string;
  query?: string;
  setQuery?: (value: string) => void;
  notifications?: { event_key: string; title: string; target: string; read_at?: string }[];
  children: ReactNode;
}) {
  const navigation = investorNavigation;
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
              {notifications?.some((item) => !item.read_at) && <i />}
            </summary>
            <div>
              <strong>Notifikasi</strong>
              {notifications?.length ? (
                notifications.slice(0, 5).map((item) => (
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
        {children}
      </div>
    </div>
  );
}
