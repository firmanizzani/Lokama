import { ChatHeaderLink } from './ChatHeaderLink';
import { PartnershipHeader } from '../partnerships/PartnershipHeader';
import { WorkspaceHeaderActionsTarget, WorkspaceHeadingTarget } from './workspace-heading-context';
import { type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { privateQueryOptions } from '../../shared/hooks/usePrivate';
import { BrandIcon } from '../../shared/components/BrandIcon';
import { LokaMascot } from '../../shared/components/LokaMascot';
import { CatalogImage } from '../../shared/components/Media';
import { lazy, Suspense, type ReactNode, useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Bell,
  ChevronDown,
  Handshake,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ReceiptText,
  Settings,
  ShoppingCart,
  Store,
  TrendingUp,
  Truck,
  Wallet,
  Warehouse,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Notice } from '../../shared/components/Notice';
import { supabase, useAccount, useSession } from '../auth/session';

const WorkspaceAssistant = lazy(() =>
  import('../insights/InsightWorkspace').then((module) => ({ default: module.Assistant })),
);

type Destination = { title: string; path: string };
type NavigationItem = Destination & { icon: LucideIcon; sections?: Destination[] };

const groups: { title: string; items: NavigationItem[] }[] = [
  {
    title: 'Penjualan',
    items: [
      { title: 'Dashboard', path: '/app', icon: LayoutDashboard },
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
          { title: 'Mitra & pengajuan', path: '/app/kemitraan' },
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
          { title: 'Permintaan barang', path: '/app/pasokan' },
        ],
      },
      {
        title: 'Setoran',
        path: '/app/setoran',
        icon: Wallet,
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
      {
        title: 'Ekspansi',
        path: '/app/ekspansi',
        icon: TrendingUp,
        sections: [
          { title: 'Rencana ekspansi', path: '/app/ekspansi' },
          { title: 'Penjajakan investor', path: '/app/ekspansi#diskusi-ekspansi' },
        ],
      },
    ],
  },
];

const navigation = groups.flatMap((group) => group.items);

export function resolveEntry(location: ReturnType<typeof useLocation>) {
  const { pathname, search, hash } = location;
  if (pathname.startsWith('/app/diskusi/')) {
    const parent = navigation.find((item) => item.path === '/app/ekspansi');
    return { parent, entry: { title: 'Diskusi simulasi', path: '/app/ekspansi#diskusi-ekspansi' } };
  }
  if (pathname === '/app/chat') return { parent: null, entry: { title: 'Chat', path: pathname } };
  if (pathname === '/app/notifikasi')
    return { parent: null, entry: { title: 'Notifikasi', path: pathname } };
  if (pathname === '/app/bantuan')
    return { parent: null, entry: { title: 'Bantuan', path: pathname } };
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
  if (pathname === '/app/ai') {
    const recording = new URLSearchParams(search).get('mode') === 'record';
    return {
      parent: null,
      entry: recording
        ? { title: 'AI Pencatatan', path: '/app/ai?mode=record' }
        : { title: 'Asisten AI', path: '/app/ai' },
    };
  }
  return current;
}

type NotificationSummary = { read_at?: string };

function NotificationBellLink({
  token,
  accountID,
  isSidebar = false,
}: {
  token: string;
  accountID: string;
  isSidebar?: boolean;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const notifications = useQuery({
    ...privateQueryOptions<NotificationSummary[]>('/notifications', token, accountID),
    enabled: Boolean(token && accountID),
    refetchInterval: 20_000,
    refetchIntervalInBackground: false,
  });
  const unread = notifications.data?.filter((item) => !item.read_at).length ?? 0;
  const active = location.pathname === '/app/notifikasi';
  return (
    <Link
      className={isSidebar ? 'workspace-nav-entry' : 'icon-button workspace-bell'}
      to="/app/notifikasi"
      title={active && !isSidebar ? 'Tutup notifikasi' : 'Notifikasi'}
      aria-label={
        active && !isSidebar
          ? 'Tutup notifikasi'
          : unread
            ? `Notifikasi, ${unread} belum dibaca`
            : 'Notifikasi'
      }
      aria-current={active ? 'page' : undefined}
      onClick={(event) => {
        if (!active || isSidebar) return;
        event.preventDefault();
        const canGoBack =
          typeof window.history.state?.idx === 'number'
            ? window.history.state.idx > 0
            : window.history.length > 1;
        if (canGoBack) {
          navigate(-1);
        } else {
          navigate('/app', { replace: true });
        }
      }}
    >
      <Bell
        size={isSidebar ? 17 : 19}
        aria-hidden="true"
      />
      {isSidebar && <span>Notifikasi</span>}
      {unread > 0 && (
        <span
          className={isSidebar ? 'chat-count' : 'chat-unread-badge'}
          aria-hidden="true"
        >
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </Link>
  );
}

export function WorkspaceHeaderActions({
  placement = 'header',
  showBell = true,
  pending: preparing = false,
}: {
  placement?: 'header' | 'sidebar';
  showBell?: boolean;
  pending?: boolean;
} = {}) {
  const { session } = useSession();
  const account = useAccount();
  const location = useLocation();
  const menu = useRef<HTMLDetailsElement>(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  useEffect(() => {
    if (menu.current) menu.current.open = false;
  }, [location]);
  useEffect(() => {
    function closeOutside(event: PointerEvent) {
      const current = menu.current;
      if (!current?.open) return;
      if (event.target instanceof Node && !current.contains(event.target)) {
        current.open = false;
      }
    }
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, []);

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

  const isSidebar = placement === 'sidebar';
  if (preparing)
    return isSidebar ? (
      <div className="workspace-account-actions umkm-sidebar-actions">
        <details className="workspace-account umkm-sidebar-account">
          <summary
            className="button outline"
            aria-label="Profil usaha sedang dimuat"
            aria-disabled="true"
            tabIndex={-1}
            onClick={(event) => event.preventDefault()}
          >
            <span className="workspace-account-initial">
              <Store
                size={17}
                aria-hidden="true"
              />
            </span>
            <span className="workspace-account-label">
              <span className="workspace-account-name">Profil usaha</span>
              <span className="workspace-account-role">UMKM</span>
            </span>
          </summary>
        </details>
      </div>
    ) : null;

  if (!session || account.data?.role !== 'business_manager') {
    return (
      <Link
        className={isSidebar ? 'workspace-nav-entry' : 'button ghost'}
        to="/umkm"
        aria-label={isSidebar ? 'Direktori UMKM' : undefined}
        title={isSidebar ? 'Direktori UMKM' : undefined}
      >
        {isSidebar ? (
          <>
            <Store
              size={17}
              aria-hidden="true"
            />
            <span>Direktori UMKM</span>
          </>
        ) : (
          <>
            Direktori UMKM{' '}
            <ArrowUpRight
              size={16}
              aria-hidden="true"
            />
          </>
        )}
      </Link>
    );
  }
  return (
    <div
      className={
        isSidebar ? 'workspace-account-actions umkm-sidebar-actions' : 'workspace-account-actions'
      }
    >
      {showBell && (
        <NotificationBellLink
          token={session.access_token}
          accountID={session.user.id}
          isSidebar={isSidebar}
        />
      )}
      <details
        ref={menu}
        className={isSidebar ? 'workspace-account umkm-sidebar-account' : 'workspace-account'}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && event.currentTarget.open) {
            event.stopPropagation();
            event.currentTarget.open = false;
            event.currentTarget.querySelector('summary')?.focus();
          }
        }}
      >
        <summary
          className="button outline"
          aria-label={
            account.data.business?.name ? 'Menu akun ' + account.data.business.name : 'Menu akun'
          }
          title={account.data.business?.name || 'Menu akun'}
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
          <span className="workspace-account-label">
            <span className="workspace-account-name">{account.data.business?.name || 'Akun'}</span>
            {isSidebar && <span className="workspace-account-role">UMKM</span>}
          </span>
          <ChevronDown
            size={14}
            aria-hidden="true"
          />
        </summary>
        <div className="workspace-account-links">
          <Link
            to="/app/pengaturan"
            onClick={() => {
              if (menu.current) menu.current.open = false;
            }}
          >
            <Settings
              size={16}
              aria-hidden="true"
            />{' '}
            Profil usaha
          </Link>
          <Link
            to="/umkm"
            onClick={() => {
              if (menu.current) menu.current.open = false;
            }}
          >
            <Store
              size={16}
              aria-hidden="true"
            />{' '}
            Direktori UMKM
          </Link>
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (menu.current) menu.current.open = false;
              void signOut();
            }}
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

function isMobileViewport() {
  return typeof window !== 'undefined' && window.matchMedia('(max-width: 760px)').matches;
}

export function WorkspaceFrame({
  children,
  heading,
  pending = false,
}: {
  children: ReactNode;
  heading?: ReactNode;
  pending?: boolean;
}) {
  const { session } = useSession();
  const queryClient = useQueryClient();
  function preload(path: string) {
    if (session && !pending)
      preloadWorkspaceData(queryClient, path, session.access_token, session.user.id);
  }
  const location = useLocation();
  const { parent, entry } = resolveEntry(location);
  const menu = useRef<HTMLButtonElement>(null);
  const assistantDialog = useRef<HTMLDialogElement>(null);
  const [assistantMounted, setAssistantMounted] = useState(false);
  const [headingTarget, setHeadingTarget] = useState<HTMLDivElement | null>(null);
  const [headerActionsTarget, setHeaderActionsTarget] = useState<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(() => !isMobileViewport());
  useEffect(() => {
    const viewport = window.matchMedia('(max-width: 760px)');
    const sync = () => setOpen(!viewport.matches);
    viewport.addEventListener('change', sync);
    return () => viewport.removeEventListener('change', sync);
  }, []);
  function toggleSidebar() {
    if (isMobileViewport()) setOpen((value) => !value);
  }
  function closeOnMobile() {
    if (isMobileViewport()) setOpen(false);
  }
  useEffect(() => {
    setAssistantMounted(false);
    assistantDialog.current?.close();
  }, [session?.user.id]);
  useEffect(() => {
    if (isMobileViewport()) setOpen(false);
    assistantDialog.current?.close();
  }, [location.pathname, location.search, location.hash]);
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
      className={
        open
          ? 'workspace simple-workspace umkm-dashboard drawer-open'
          : 'workspace simple-workspace umkm-dashboard'
      }
      onKeyDown={(event) => {
        if (
          event.key === 'Escape' &&
          open &&
          isMobileViewport() &&
          !assistantDialog.current?.open
        ) {
          setOpen(false);
          menu.current?.focus();
        }
      }}
    >
      <header className="umkm-dashboard-header">
        <button
          className="icon-button umkm-menu-toggle"
          ref={menu}
          type="button"
          aria-expanded={open}
          aria-controls="workspace-links"
          aria-label={open ? 'Tutup menu usaha' : 'Buka menu usaha'}
          title={open ? 'Tutup menu' : 'Buka menu'}
          onClick={toggleSidebar}
        >
          <Menu
            size={20}
            aria-hidden="true"
          />
        </button>
        <div
          className="umkm-header-heading"
          ref={setHeadingTarget}
        >
          {heading}
        </div>
        <div
          className="umkm-header-actions"
          ref={setHeaderActionsTarget}
        />
        <div className="umkm-header-utilities">
          {session && !pending && (
            <>
              <ChatHeaderLink
                token={session.access_token}
                accountID={session.user.id}
              />
              <NotificationBellLink
                token={session.access_token}
                accountID={session.user.id}
              />
            </>
          )}
          {(!session || pending) && (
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
          )}
        </div>
      </header>
      <div
        className="umkm-drawer-backdrop"
        aria-hidden="true"
        onClick={() => setOpen(false)}
      />
      <aside
        className="workspace-nav"
        id="workspace-links"
        aria-label="Navigasi usaha"
      >
        <div className="umkm-dashboard-brand">
          <div className="umkm-brand-row">
            <Link
              className="brand"
              to="/"
              aria-label="Lokama, beranda"
              onClick={closeOnMobile}
            >
              <BrandIcon />
              <span>Lokama</span>
            </Link>
            <button
              className="icon-button umkm-drawer-close"
              type="button"
              aria-label="Tutup menu usaha"
              onClick={() => {
                setOpen(false);
                menu.current?.focus();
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
                    aria-label={title}
                    title={!open ? title : undefined}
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
                    onClick={closeOnMobile}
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
            <div className="simple-nav-group">
              <Link
                className="workspace-nav-entry"
                to="/app/bantuan"
                aria-label="Bantuan"
                title={!open ? 'Bantuan' : undefined}
                aria-current={location.pathname === '/app/bantuan' ? 'page' : undefined}
                onClick={closeOnMobile}
              >
                <HelpCircle
                  size={17}
                  aria-hidden="true"
                />
                <span>Bantuan</span>
              </Link>
              <Link
                className="workspace-nav-entry"
                to="/app/pengaturan"
                aria-label="Pengaturan"
                title={!open ? 'Pengaturan' : undefined}
                aria-current={location.pathname === '/app/pengaturan' ? 'page' : undefined}
                onClick={closeOnMobile}
              >
                <Settings
                  size={17}
                  aria-hidden="true"
                />
                <span>Pengaturan</span>
              </Link>
            </div>
          </nav>
        </div>
        <div className="umkm-sidebar-footer">
          <WorkspaceHeaderActions
            pending={pending}
            placement="sidebar"
            showBell={false}
          />
        </div>
      </aside>
      <div
        className="workspace-main"
        id="workspace-content"
        tabIndex={-1}
      >
        {parent?.path === '/app/kemitraan' && session && !pending && (
          <PartnershipHeader
            token={session.access_token}
            accountID={session.user.id}
          />
        )}
        {parent?.sections &&
          parent.path !== '/app/laporan' &&
          parent.path !== '/app/kemitraan' &&
          parent.path !== '/app/ekspansi' &&
          parent.path !== '/app/stok' && (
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
        <WorkspaceHeadingTarget.Provider value={headingTarget}>
          <WorkspaceHeaderActionsTarget.Provider value={headerActionsTarget}>
            {children}
          </WorkspaceHeaderActionsTarget.Provider>
        </WorkspaceHeadingTarget.Provider>
      </div>
      {session &&
        !pending &&
        location.pathname !== '/app/ai' &&
        !location.pathname.startsWith('/app/chat') && (
        <>
          <button
            className="umkm-assistant-launcher"
            type="button"
            aria-label="Tanya Loka — Asisten AI Lokama"
            aria-haspopup="dialog"
            aria-controls="umkm-assistant-dialog"
            onClick={() => {
              setAssistantMounted(true);
              assistantDialog.current?.showModal();
            }}
          >
            <LokaMascot
              size={36}
              className="umkm-assistant-launcher-mascot"
            />
            <span className="umkm-assistant-launcher-label">Tanya Loka</span>
          </button>
          <dialog
            className="umkm-assistant-dialog"
            id="umkm-assistant-dialog"
            ref={assistantDialog}
            aria-label="Loka — Asisten Lokama"
            onClick={(event) => {
              if (event.target === event.currentTarget) event.currentTarget.close();
            }}
          >
            <button
              className="icon-button umkm-assistant-close"
              type="button"
              aria-label="Tutup Loka"
              onClick={() => assistantDialog.current?.close()}
            >
              <X
                size={20}
                aria-hidden="true"
              />
            </button>
            {assistantMounted && (
              <Suspense fallback={<Notice>Memuat Loka…</Notice>}>
                <WorkspaceAssistant
                  key={session.user.id}
                  token={session.access_token}
                  accountID={session.user.id}
                  inPanel
                />
              </Suspense>
            )}
          </dialog>
        </>
      )}
    </section>
  );
}
