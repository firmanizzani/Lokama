import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Bell,
  Bookmark,
  CalendarDays,
  ChevronDown,
  FileText,
  Handshake,
  HelpCircle,
  History,
  Info,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Search,
  Settings,
  Store,
  TrendingUp,
  UserRound,
  X,
} from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { BrandIcon } from '../../shared/components/BrandIcon';
import { privateQueryOptions } from '../../shared/hooks/usePrivate';
import './investor.css';

const investorPreloads: Record<string, readonly string[]> = {
  '': ['/expansion/discussions'],
  '/minat': ['/expansion/discussions'],
  '/laporan': ['/expansion/discussions'],
  '/pertemuan': ['/expansion/discussions'],
  '/riwayat': ['/expansion/discussions'],
  '/diskusi': ['/expansion/discussions'],
  '/notifikasi': ['/notifications'],
  '/bantuan': ['/support/tickets', '/moderation/reports/me'],
};

const base = '/mitra-modal';
const mobile = () => window.matchMedia('(max-width: 760px)').matches;
export const investorNavigation = [
  ['', 'Dashboard', LayoutDashboard],
  ['/peluang', 'Peluang Usaha', TrendingUp],
  ['/pantauan', 'Daftar Pantauan', Bookmark],
  ['/minat', 'Minat Kemitraan', Handshake],
  ['/laporan', 'Akses Laporan', FileText],
  ['/pertemuan', 'Jadwal Pertemuan', CalendarDays],
  ['/riwayat', 'Riwayat Penjajakan', History],
  ['/bantuan', 'Bantuan', HelpCircle],
  ['/pengaturan', 'Pengaturan', Settings],
] as const;
const searchPlaceholders: Record<string, string> = {
  '': 'Cari peluang, UMKM, atau diskusi…',
  peluang: 'Cari peluang usaha, UMKM, atau kota…',
  pantauan: 'Cari UMKM, rencana, atau kota di pantauan…',
  minat: 'Cari UMKM atau rencana yang diminati…',
  laporan: 'Cari UMKM atau tujuan akses laporan…',
  pertemuan: 'Cari UMKM atau agenda pertemuan…',
  riwayat: 'Cari UMKM, rencana, atau catatan hasil…',
};
const descriptions: Record<string, string> = {
  '': 'Pantau peluang, kelola penjajakan, dan ikuti perkembangan UMKM.',
  peluang: 'Jelajahi peluang ekspansi UMKM yang sedang dibuka dalam mode simulasi.',
  pantauan: 'Kumpulan rencana ekspansi UMKM yang Anda simpan untuk dipantau.',
  minat: 'Kelola minat kemitraan dan perkembangan penjajakan dengan UMKM.',
  laporan: 'Lihat permintaan dan akses laporan yang dibagikan oleh UMKM.',
  diskusi: 'Berdiskusi langsung dengan UMKM terkait rencana kemitraan.',
  pertemuan: 'Pantau jadwal pertemuan dengan calon mitra UMKM.',
  riwayat: 'Tinjau hasil dan riwayat penjajakan kemitraan Anda.',
  bantuan: 'Ajukan bantuan ke admin atau laporkan profil UMKM yang bermasalah.',
  pengaturan: 'Kelola informasi profil dan keamanan akun Anda.',
  notifikasi: 'Pantau pesan dan perkembangan penjajakan kemitraan Anda.',
};
export function InvestorFrame({
  sectionName,
  displayName = 'Investor',
  query = '',
  setQuery = () => {},
  token,
  accountID,
  onSignOut,
  leaving,
  children,
}: {
  sectionName: string;
  displayName?: string;
  query?: string;
  setQuery?: (value: string) => void;
  token?: string;
  accountID?: string;
  onSignOut?: () => void;
  leaving?: boolean;
  children: ReactNode;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(() => !mobile());

  function preload(path: string) {
    if (!token || !accountID) return;
    for (const endpoint of investorPreloads[path] ?? []) {
      void queryClient.prefetchQuery(privateQueryOptions(endpoint, token, accountID));
    }
    if (path === '/bantuan') {
      void import('../support/SupportCenter');
    }
  }
  useEffect(() => {
    const viewport = window.matchMedia('(max-width: 760px)');
    const sync = () => setOpen(!viewport.matches);
    viewport.addEventListener('change', sync);
    return () => viewport.removeEventListener('change', sync);
  }, []);
  const toggle = useRef<HTMLButtonElement>(null);
  const accountMenu = useRef<HTMLDetailsElement>(null);
  const location = useLocation();
  useEffect(() => {
    if (mobile()) setOpen(false);
    accountMenu.current?.removeAttribute('open');
  }, [location.pathname]);
  function toggleSidebar() {
    if (mobile()) setOpen((value) => !value);
  }
  const title =
    sectionName === 'notifikasi'
      ? 'Notifikasi'
      : sectionName === 'diskusi'
        ? 'Ruang Diskusi'
        : (investorNavigation.find(([path]) => path === '/' + sectionName)?.[1] ?? 'Dashboard');
  const groups = [
    { title: 'Utama', items: investorNavigation.slice(0, 3) },
    { title: 'Penjajakan', items: investorNavigation.slice(3, 7) },
    { title: 'Akun', items: investorNavigation.slice(7) },
  ];
  return (
    <section
      className={
        'workspace simple-workspace umkm-dashboard investor-dashboard' +
        (open ? ' drawer-open' : '')
      }
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          if (mobile() && open) {
            setOpen(false);
            toggle.current?.focus();
          }
          accountMenu.current?.removeAttribute('open');
        }
      }}
    >
      <header className="umkm-dashboard-header">
        <button
          ref={toggle}
          type="button"
          className="icon-button umkm-menu-toggle"
          aria-expanded={open}
          aria-controls="investor-links"
          aria-label={open ? 'Tutup menu' : 'Buka menu'}
          onClick={toggleSidebar}
        >
          <Menu
            size={20}
            aria-hidden="true"
          />
        </button>
        <div className="umkm-header-heading">
          <h1>{title}</h1>
          <p>{descriptions[sectionName] ?? descriptions.diskusi}</p>
        </div>
        <div className="umkm-header-utilities">
          <Link
            className="icon-button workspace-bell"
            to={base + '/diskusi'}
            aria-label="Ruang Diskusi"
            title="Ruang Diskusi"
            aria-current={sectionName === 'diskusi' ? 'page' : undefined}
            onPointerEnter={(event) => {
              if (event.pointerType === 'mouse') preload('/diskusi');
            }}
            onFocus={() => preload('/diskusi')}
          >
            <MessageSquare
              size={19}
              aria-hidden="true"
            />
          </Link>
          <Link
            className="icon-button workspace-bell"
            to={base + '/notifikasi'}
            aria-label="Notifikasi"
            title="Notifikasi"
            aria-current={sectionName === 'notifikasi' ? 'page' : undefined}
            onPointerEnter={(event) => {
              if (event.pointerType === 'mouse') preload('/notifikasi');
            }}
            onFocus={() => preload('/notifikasi')}
          >
            <Bell
              size={19}
              aria-hidden="true"
            />
          </Link>
        </div>
      </header>
      <div
        className="umkm-drawer-backdrop"
        aria-hidden="true"
        onClick={() => setOpen(false)}
      />
      <aside
        className="workspace-nav"
        id="investor-links"
        aria-label="Navigasi investor"
      >
        <div className="umkm-dashboard-brand">
          <div className="umkm-brand-row">
            <Link
              to="/"
              className="brand"
              aria-label="Lokama, beranda"
              onClick={() => {
                if (mobile()) setOpen(false);
              }}
            >
              <BrandIcon />
              <span>Lokama</span>
            </Link>
            <button
              className="icon-button umkm-drawer-close"
              type="button"
              aria-label="Tutup menu"
              onClick={() => {
                setOpen(false);
                toggle.current?.focus();
              }}
            >
              <X
                size={18}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
        <div className="workspace-links">
          <nav aria-label="Menu investor">
            {groups.map((group) => (
              <div
                className="simple-nav-group"
                role="group"
                aria-label={group.title}
                key={group.title}
              >
                <p
                  className="simple-nav-label"
                  aria-hidden="true"
                >
                  {group.title}
                </p>
                {group.items.map(([path, label, Icon]) => (
                  <NavLink
                    key={path}
                    className="workspace-nav-entry"
                    end={!path}
                    to={base + path}
                    aria-label={label}
                    title={!open ? label : undefined}
                    onPointerEnter={(event) => {
                      if (event.pointerType === 'mouse') preload(path);
                    }}
                    onFocus={() => preload(path)}
                  >
                    <Icon
                      size={17}
                      aria-hidden="true"
                    />
                    <span>{label}</span>
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>
        </div>
        <div className="umkm-sidebar-footer">
          <details
            className="investor-profile-menu umkm-sidebar-account"
            ref={accountMenu}
          >
            <summary>
              <span className="workspace-account-initial">
                <UserRound size={20} />
              </span>
              <span className="workspace-account-label">
                <strong className="workspace-account-name">{displayName}</strong>
                <small className="workspace-account-role">Investor</small>
              </span>
              <ChevronDown size={14} />
            </summary>
            <div>
              <Link to={base + '/pengaturan'}>
                <Settings size={16} />
                Pengaturan akun
              </Link>
              <Link to="/umkm">
                <Store size={16} />
                Direktori UMKM
              </Link>
              <button
                type="button"
                disabled={leaving}
                onClick={onSignOut}
              >
                <LogOut size={16} />
                {leaving ? 'Sedang keluar…' : 'Keluar'}
              </button>
            </div>
          </details>
        </div>
      </aside>
      <div
        className="workspace-main investor-content"
        id="investor-content"
        tabIndex={-1}
      >
        {!['pengaturan', 'bantuan', 'notifikasi'].includes(sectionName) && (
          <div
            className="investor-simulation-notice"
            role="note"
          >
            <Info
              size={17}
              aria-hidden="true"
            />
            <p>Penjajakan modal dilakukan dalam mode simulasi, tanpa transaksi investasi nyata.</p>
          </div>
        )}
        {!['pengaturan', 'bantuan', 'diskusi', 'notifikasi'].includes(sectionName) && (
          <form
            className="investor-search investor-page-search"
            role="search"
            onSubmit={(event) => event.preventDefault()}
          >
            <Search
              size={18}
              aria-hidden="true"
            />
            <input
              aria-label="Cari di ruang investor"
              type="search"
              placeholder={searchPlaceholders[sectionName] ?? 'Cari UMKM, rencana, atau diskusi…'}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </form>
        )}
        {children}
      </div>
    </section>
  );
}
