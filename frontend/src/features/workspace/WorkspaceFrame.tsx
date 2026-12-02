import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { privateQueryOptions } from '../../shared/hooks/usePrivate';
import { BrandIcon } from '../../shared/components/BrandIcon';
import { CatalogImage } from '../../shared/components/Media';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Bell,
  ChevronDown,
  ChevronRight,
  Handshake,
  LayoutDashboard,
  LogOut,
  Package,
  PanelLeft,
  ReceiptText,
  Search,
  Settings,
  ShoppingCart,
  Sparkles,
  Store,
  TrendingUp,
  Truck,
  Wallet,
  Warehouse,
  type LucideIcon,
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { Notice } from '../../shared/components/Notice';
import { supabase, useAccount, useSession } from '../auth/session';

type Destination = { title: string; path: string };
type NavigationItem = Destination & { icon: LucideIcon; sections?: Destination[] };

const groups: { title: string; items: NavigationItem[] }[] = [
  {
    title: 'Penjualan',
    items: [
      { title: 'Ringkasan', path: '/app', icon: LayoutDashboard },
      { title: 'Kasir', path: '/app/kasir', icon: ShoppingCart },
      {
        title: 'Riwayat transaksi',
        path: '/app/kasir/riwayat',
        icon: ReceiptText,
        sections: [
          { title: 'Riwayat dan struk', path: '/app/kasir/riwayat' },
          { title: 'Koreksi', path: '/app/kasir/koreksi' },
        ],
      },
    ],
  },
  {
    title: 'Inventori',
    items: [
      {
        title: 'Produk',
        path: '/app/produk',
        icon: Package,
      },
      {
        title: 'Persediaan',
        path: '/app/stok',
        icon: Warehouse,
        sections: [
          { title: 'Stok dan batch', path: '/app/stok' },
          { title: 'Kedaluwarsa', path: '/app/stok/kedaluwarsa' },
          { title: 'Rekonsiliasi', path: '/app/konsinyasi/rekonsiliasi' },
        ],
      },
    ],
  },
  {
    title: 'Kemitraan',
    items: [
      {
        title: 'Kemitraan',
        path: '/app/kemitraan',
        icon: Handshake,
        sections: [
          { title: 'Pengajuan', path: '/app/kemitraan' },
          { title: 'Peluang', path: '/app/peluang' },
          { title: 'Rekomendasi', path: '/app/kemitraan/rekomendasi' },
          { title: 'Kondisi mitra', path: '/app/kemitraan/kondisi' },
        ],
      },
      {
        title: 'Konsinyasi',
        path: '/app/konsinyasi/pengiriman',
        icon: Truck,
        sections: [
          { title: 'Pengiriman', path: '/app/konsinyasi/pengiriman' },
          { title: 'Retur', path: '/app/konsinyasi/retur' },
          { title: 'Pasokan', path: '/app/pasokan' },
        ],
      },
      {
        title: 'Setoran',
        path: '/app/setoran',
        icon: Wallet,
        sections: [
          { title: 'Terbitkan tagihan', path: '/app/setoran' },
          { title: 'Riwayat tagihan', path: '/app/setoran#riwayat-setoran' },
        ],
      },
    ],
  },
  {
    title: 'Analisis & Pertumbuhan',
    items: [
      {
        title: 'Laporan',
        path: '/app/laporan',
        icon: BarChart3,
        sections: [
          { title: 'Ringkasan laporan', path: '/app/laporan' },
          { title: 'Penjualan', path: '/app/laporan#rincian-laporan' },
          { title: 'Produk', path: '/app/laporan#produk-laporan' },
          { title: 'Persediaan', path: '/app/laporan#persediaan-laporan' },
          { title: 'Keuangan', path: '/app/laporan#keuangan-laporan' },
          { title: 'Mitra & Konsinyasi', path: '/app/laporan#mitra-laporan' },
        ],
      },
      { title: 'Asisten AI', path: '/app/ai', icon: Sparkles },
      {
        title: 'Ekspansi',
        path: '/app/ekspansi',
        icon: TrendingUp,
        sections: [
          { title: 'Rencana ekspansi', path: '/app/ekspansi' },
          { title: 'Diskusi simulasi', path: '/app/ekspansi#diskusi-ekspansi' },
        ],
      },
    ],
  },
];

const navigation = groups.flatMap((group) => group.items);

function resolveEntry(location: ReturnType<typeof useLocation>) {
  const { pathname, search, hash } = location;
  if (pathname === '/app/notifikasi')
    return { parent: null, entry: { title: 'Notifikasi', path: pathname } };
  if (pathname === '/app/pengaturan')
    return { parent: null, entry: { title: 'Pengaturan', path: pathname } };
  let current = { parent: navigation[0], entry: navigation[0] as Destination };
  for (const parent of navigation) {
    for (const entry of parent.sections ?? [parent]) {
      const [path, fragment] = entry.path.split('#');
      const matches = pathname === path || (path !== '/app' && pathname.startsWith(path + '/'));
      if (
        matches &&
        (!fragment || hash === '#' + fragment) &&
        entry.path.length >= current.entry.path.length
      ) {
        current = { parent, entry };
      }
    }
  }
  if (pathname === '/app/ai' && new URLSearchParams(search).get('mode') === 'record') {
    return {
      parent: current.parent,
      entry: { title: 'AI Pencatatan', path: '/app/ai?mode=record' },
    };
  }
  return current;
}

const searchEntries = navigation.flatMap((item) => [
  item,
  ...(item.sections ?? []).filter((section) => section.path !== item.path),
]);

export function WorkspaceSearch() {
  const account = useAccount();
  const location = useLocation();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const term = query.trim().toLocaleLowerCase('id-ID');
  const results = (
    term
      ? searchEntries.filter((item) => item.title.toLocaleLowerCase('id-ID').includes(term))
      : navigation
  ).slice(0, 6);
  useEffect(() => {
    setOpen(false);
    setQuery('');
  }, [location]);

  if (!account.data?.business || account.data.role !== 'business_manager') return null;
  return (
    <div
      className="workspace-search"
      role="search"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.currentTarget.querySelector('input')?.focus();
          setOpen(false);
        }
      }}
    >
      <label>
        <Search
          size={17}
          aria-hidden="true"
        />
        <span className="sr-only">Cari menu dashboard</span>
        <input
          type="search"
          value={query}
          placeholder="Cari menu dashboard…"
          autoComplete="off"
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
        />
      </label>
      {open && (
        <div className="workspace-search-results">
          {results.length === 0 ? (
            <p role="status">Menu tidak ditemukan.</p>
          ) : (
            <ul>
              {results.map((item) => (
                <li key={item.path}>
                  <Link
                    to={item.path}
                    onClick={() => {
                      setOpen(false);
                      setQuery('');
                    }}
                  >
                    {item.title}
                    <ChevronRight
                      size={14}
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export function WorkspaceHeaderActions() {
  const { session } = useSession();
  const account = useAccount();
  const location = useLocation();
  const menu = useRef<HTMLDetailsElement>(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  useEffect(() => {
    if (menu.current) menu.current.open = false;
  }, [location]);

  async function signOut() {
    setError('');
    setPending(true);
    try {
      const result = await supabase?.auth.signOut();
      if (result?.error) setError('Belum bisa keluar. Coba lagi.');
    } finally {
      setPending(false);
    }
  }

  if (!session || account.data?.role !== 'business_manager') {
    return (
      <Link
        className="button ghost"
        to="/umkm"
      >
        Direktori UMKM{' '}
        <ArrowUpRight
          size={16}
          aria-hidden="true"
        />
      </Link>
    );
  }
  return (
    <div className="workspace-account-actions">
      <Link
        className="icon-button workspace-bell"
        to="/app/notifikasi"
        title="Notifikasi"
        aria-label="Notifikasi"
        aria-current={location.pathname === '/app/notifikasi' ? 'page' : undefined}
      >
        <Bell
          size={19}
          aria-hidden="true"
        />
      </Link>
      <details
        ref={menu}
        className="workspace-account"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && event.currentTarget.open) {
            event.currentTarget.open = false;
            event.currentTarget.querySelector('summary')?.focus();
          }
        }}
      >
        <summary
          className="button outline"
          aria-label="Menu akun"
        >
          <CatalogImage
            kind="profile"
            imageID={account.data.business?.image_id}
            token={session.access_token}
            className="workspace-account-initial"
            fallback={(account.data.business?.name || session.user.email || 'L')
              .trim()
              .charAt(0)
              .toLocaleUpperCase('id-ID')}
          />
          <span className="workspace-account-name">{account.data.business?.name || 'Akun'}</span>
          <ChevronDown
            size={14}
            aria-hidden="true"
          />
        </summary>
        <div className="workspace-account-links">
          <Link to="/app/pengaturan">
            <Settings
              size={16}
              aria-hidden="true"
            />{' '}
            Profil usaha
          </Link>
          <Link to="/umkm">
            <Store
              size={16}
              aria-hidden="true"
            />{' '}
            Direktori UMKM
          </Link>
          <button
            type="button"
            disabled={pending}
            onClick={() => void signOut()}
          >
            <LogOut
              size={16}
              aria-hidden="true"
            />{' '}
            Keluar
          </button>
          {error && <Notice error>{error}</Notice>}
        </div>
      </details>
    </div>
  );
}

const workspacePreloads: Record<string, readonly string[]> = {
  '/app': ['/reports/summary', '/inventory/balances', '/inventory/expiry', '/notifications'],
  '/app/kemitraan': ['/applications', '/partnerships'],
  '/app/konsinyasi/pengiriman': ['/shipments', '/inventory/balances', '/partnerships'],
  '/app/stok': ['/inventory/balances', '/inventory/ledger', '/products'],
  '/app/setoran': ['/invoices', '/partnerships'],
  '/app/laporan': ['/reports/summary?view=dashboard', '/invoices', '/products', '/partnerships'],
  '/app/ekspansi': ['/expansion/plans/me', '/expansion/discussions'],
};

export function preloadWorkspaceData(
  query: QueryClient,
  path: string,
  token: string,
  accountID: string,
) {
  for (const endpoint of workspacePreloads[path.replace(/\/$/, '')] ?? []) {
    void query.prefetchQuery(privateQueryOptions(endpoint, token, accountID));
  }
}

export function WorkspaceFrame({ children }: { children: ReactNode }) {
  const { session } = useSession();
  const queryClient = useQueryClient();
  function preload(path: string) {
    if (session) preloadWorkspaceData(queryClient, path, session.access_token, session.user.id);
  }
  const location = useLocation();
  const { parent, entry } = resolveEntry(location);
  const menu = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [location.pathname, location.search, location.hash]);
  useEffect(() => {
    if (!location.hash) return;
    if (entry.path.endsWith(location.hash)) {
      window.scrollTo(0, 0);
      return;
    }
    const target = document.getElementById(location.hash.slice(1));
    if (!target) return;
    target.scrollIntoView({ block: 'start' });
    target.focus({ preventScroll: true });
  }, [entry.path, location.hash, location.pathname]);

  return (
    <section
      className="workspace simple-workspace umkm-dashboard"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          setOpen(false);
          menu.current?.focus();
        }
      }}
    >
      <header className="umkm-dashboard-header">
        <Link
          className="brand umkm-mobile-brand"
          to="/"
          aria-label="Lokama, beranda"
        >
          <BrandIcon />
          Lokama
        </Link>
        <WorkspaceSearch />
        <WorkspaceHeaderActions />
      </header>
      <aside
        className="workspace-nav"
        aria-label="Navigasi usaha"
      >
        <div className="umkm-dashboard-brand">
          <Link
            className="brand"
            to="/"
            aria-label="Lokama, beranda"
          >
            <BrandIcon />
            Lokama
          </Link>
          <span>
            <LayoutDashboard
              size={13}
              aria-hidden="true"
            />
            Dashboard UMKM
          </span>
        </div>
        <div className="workspace-identity umkm-menu-controls">
          <button
            className="button outline workspace-toggle"
            ref={menu}
            type="button"
            aria-expanded={open}
            aria-controls="workspace-links"
            aria-label={open ? 'Tutup menu usaha' : 'Buka menu usaha'}
            onClick={() => setOpen(!open)}
          >
            <PanelLeft
              size={17}
              aria-hidden="true"
            />
            <span>Menu</span>
            <ChevronDown
              size={13}
              aria-hidden="true"
            />
          </button>
        </div>
        <div
          className={open ? 'workspace-links open' : 'workspace-links'}
          id="workspace-links"
        >
          <nav aria-label="Menu usaha">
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
                {group.items.map(({ title, path, icon: Icon }) => (
                  <Link
                    className="workspace-nav-entry"
                    key={path}
                    to={path}
                    aria-current={
                      parent?.path === path
                        ? location.pathname === path
                          ? 'page'
                          : 'location'
                        : undefined
                    }
                    onPointerEnter={
                      workspacePreloads[path]
                        ? (event) => {
                            if (event.pointerType === 'mouse') preload(path);
                          }
                        : undefined
                    }
                    onFocus={workspacePreloads[path] ? () => preload(path) : undefined}
                    onClick={() => setOpen(false)}
                  >
                    <Icon
                      size={17}
                      aria-hidden="true"
                    />
                    <span>{title}</span>
                  </Link>
                ))}
              </div>
            ))}
          </nav>
        </div>
      </aside>
      <div
        className="workspace-main"
        id="workspace-content"
        tabIndex={-1}
      >
        {parent?.title !== entry.title && (
          <div
            className="workspace-breadcrumb"
            aria-label="Lokasi halaman"
          >
            <span>{parent?.title || 'Akun'}</span>
            <ChevronRight
              size={14}
              aria-hidden="true"
            />
            <span>{entry.title}</span>
          </div>
        )}
        {parent?.sections && parent.path !== '/app/laporan' && (
          <nav
            className="workspace-section-nav"
            aria-label={'Bagian ' + parent.title}
          >
            {parent.sections.map((section) => (
              <Link
                key={section.path}
                to={section.path}
                aria-current={entry.path === section.path ? 'page' : undefined}
              >
                {section.title}
              </Link>
            ))}
          </nav>
        )}
        {children}
      </div>
    </section>
  );
}
