import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
  Bell,
  BriefcaseBusiness,
  CheckCheck,
  ChevronDown,
  ClipboardList,
  Flag,
  Handshake,
  HelpCircle,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  Store,
  TrendingUp,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { BrandIcon } from '../../shared/components/BrandIcon';
import { Notice } from '../../shared/components/Notice';
import { privateQueryOptions } from '../../shared/hooks/usePrivate';
import { supabase } from '../auth/session';
import { ADMIN_SECTION_META, type AdminProfileSettings, type AdminSectionId } from './admin-data';
import './admin.css';

const ADMIN_PRELOADS: Partial<Record<AdminSectionId, readonly string[]>> = {
  ringkasan: ['/admin/overview', '/admin/umkm', '/admin/investors', '/admin/expansions'],
  umkm: ['/admin/umkm'],
  investor: ['/admin/investors'],
  produk: ['/admin/products'],
  kemitraan: ['/admin/partnerships', '/admin/umkm'],
  ekspansi: ['/admin/expansions', '/admin/umkm'],
  laporan: ['/admin/reports'],
  bantuan: ['/admin/tickets'],
  aktivitas: ['/admin/activity-logs'],
  pengaturan: ['/admin/settings'],
};

type NavEntry = {
  id: AdminSectionId;
  title: string;
  path: string;
  icon: LucideIcon;
};

const ADMIN_NAV_GROUPS: { title: string; items: NavEntry[] }[] = [
  {
    title: 'Utama',
    items: [{ id: 'ringkasan', title: 'Dashboard', path: '/admin', icon: LayoutDashboard }],
  },
  {
    title: 'Data & Ekosistem',
    items: [
      { id: 'umkm', title: 'UMKM', path: '/admin/umkm', icon: Store },
      { id: 'investor', title: 'Investor', path: '/admin/investor', icon: BriefcaseBusiness },
      { id: 'produk', title: 'Katalog Produk', path: '/admin/produk', icon: Package },
      { id: 'kemitraan', title: 'Kemitraan', path: '/admin/kemitraan', icon: Handshake },
      { id: 'ekspansi', title: 'Peluang Ekspansi', path: '/admin/ekspansi', icon: TrendingUp },
    ],
  },
  {
    title: 'Moderasi & Bantuan',
    items: [
      { id: 'laporan', title: 'Laporan Pengguna', path: '/admin/laporan', icon: Flag },
      { id: 'bantuan', title: 'Bantuan Pengguna', path: '/admin/bantuan', icon: HelpCircle },
    ],
  },
  {
    title: 'Sistem',
    items: [
      { id: 'aktivitas', title: 'Log Aktivitas', path: '/admin/aktivitas', icon: ClipboardList },
      { id: 'pengaturan', title: 'Pengaturan', path: '/admin/pengaturan', icon: Settings },
    ],
  },
];

function isMobileViewport() {
  return typeof window !== 'undefined' && window.matchMedia('(max-width: 760px)').matches;
}

export function AdminFrame({
  activeSection,
  profile,
  unreadAlerts,
  onMarkAlertRead,
  onMarkAllAlertsRead,
  markingAllAlerts = false,
  token,
  accountID,
  children,
}: {
  activeSection: AdminSectionId;
  profile: AdminProfileSettings;
  unreadAlerts: { id: string; title: string; time: string; target: string; read?: boolean }[];
  onMarkAlertRead?: (id: string) => void;
  onMarkAllAlertsRead?: () => void;
  markingAllAlerts?: boolean;
  token?: string;
  accountID?: string;
  children: ReactNode;
}) {
  const unreadCount = unreadAlerts.filter((item) => !item.read).length;
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const meta = ADMIN_SECTION_META[activeSection];

  function preload(sectionId: AdminSectionId) {
    if (!token || !accountID) return;
    for (const endpoint of ADMIN_PRELOADS[sectionId] ?? []) {
      void queryClient.prefetchQuery(privateQueryOptions(endpoint, token, accountID));
    }
  }
  const toggleBtnRef = useRef<HTMLButtonElement>(null);
  const sidebarMenuRef = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(() => !isMobileViewport());
  const [bellOpen, setBellOpen] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const [signingOut, setSigningOut] = useState(false);

  const bellWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isMobileViewport()) setOpen(false);
    if (sidebarMenuRef.current) sidebarMenuRef.current.open = false;
    setBellOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      const target = event.target as Node;
      if (bellWrapRef.current && !bellWrapRef.current.contains(target)) {
        setBellOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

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

  async function handleSignOut() {
    setSignOutError('');
    setSigningOut(true);
    try {
      const result = await supabase?.auth.signOut();
      if (result?.error) setSignOutError('Belum bisa keluar. Coba lagi.');
      else navigate('/masuk', { replace: true });
    } catch {
      setSignOutError('Belum bisa keluar. Coba lagi.');
    } finally {
      setSigningOut(false);
    }
  }

  const initial = (profile.fullName || 'A').trim().charAt(0).toLocaleUpperCase('id-ID');
  const roleLabel =
    profile.roleTitle && profile.roleTitle !== 'Administrator Lokama'
      ? profile.roleTitle
      : 'Administrator';

  return (
    <section
      className={
        open
          ? 'workspace simple-workspace umkm-dashboard admin-dashboard drawer-open'
          : 'workspace simple-workspace umkm-dashboard admin-dashboard'
      }
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          setBellOpen(false);
          if (open && isMobileViewport()) {
            setOpen(false);
            toggleBtnRef.current?.focus();
          }
        }
      }}
    >
      <header className="umkm-dashboard-header">
        <button
          className="icon-button umkm-menu-toggle"
          ref={toggleBtnRef}
          type="button"
          aria-expanded={open}
          aria-controls="admin-workspace-links"
          aria-label={open ? 'Tutup menu admin' : 'Buka menu admin'}
          title={open ? 'Tutup menu' : 'Buka menu'}
          onClick={toggleSidebar}
        >
          <Menu
            size={20}
            aria-hidden="true"
          />
        </button>

        <div className="umkm-header-heading">
          <h1>{meta.pageTitle}</h1>
          <p>{meta.subtitle}</p>
        </div>

        <div className="umkm-header-utilities">
          <div
            className="admin-header-popover-wrap"
            ref={bellWrapRef}
          >
            <button
              type="button"
              className="icon-button workspace-bell admin-bell-trigger"
              aria-label="Notifikasi admin"
              aria-expanded={bellOpen}
              title="Notifikasi moderasi"
              onClick={() => setBellOpen((prev) => !prev)}
            >
              <Bell
                size={19}
                aria-hidden="true"
              />
              {unreadCount > 0 && <span className="admin-bell-dot" />}
            </button>
            {bellOpen && (
              <div
                className="admin-popover"
                role="dialog"
                aria-label="Notifikasi terbaru"
              >
                <div className="admin-popover-head">
                  <span>Notifikasi Moderasi</span>
                  <span className="admin-pill purple">{unreadCount} Baru</span>
                </div>
                {unreadCount > 0 && onMarkAllAlertsRead && (
                  <div className="admin-popover-actions">
                    <button
                      type="button"
                      className="admin-popover-mark-all"
                      disabled={markingAllAlerts}
                      onClick={() => onMarkAllAlertsRead()}
                    >
                      <CheckCheck
                        size={13}
                        aria-hidden="true"
                      />
                      <span>{markingAllAlerts ? 'Menyimpan…' : 'Tandai semua dibaca'}</span>
                    </button>
                  </div>
                )}
                <div className="admin-popover-list">
                  {unreadAlerts.length === 0 ? (
                    <p className="admin-empty-cell">Tidak ada notifikasi moderasi baru.</p>
                  ) : (
                    unreadAlerts.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={
                          item.read ? 'admin-popover-item read' : 'admin-popover-item unread'
                        }
                        onClick={() => {
                          if (!item.read) onMarkAlertRead?.(item.id);
                          setBellOpen(false);
                          navigate(item.target);
                        }}
                      >
                        <strong>{item.title}</strong>
                        <small>{item.time}</small>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <div
        className="umkm-drawer-backdrop"
        aria-hidden="true"
        onClick={() => setOpen(false)}
      />

      <aside
        className="workspace-nav"
        id="admin-workspace-links"
        aria-label="Navigasi admin"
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
              aria-label="Tutup menu admin"
              onClick={() => {
                setOpen(false);
                toggleBtnRef.current?.focus();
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
          <nav aria-label="Menu admin">
            {ADMIN_NAV_GROUPS.map((group) => (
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
                {group.items.map(({ id, title, path, icon: Icon }) => (
                  <Link
                    key={id}
                    className="workspace-nav-entry"
                    to={path}
                    aria-label={title}
                    title={!open ? title : undefined}
                    aria-current={activeSection === id ? 'page' : undefined}
                    onPointerEnter={(event) => {
                      if (event.pointerType === 'mouse') preload(id);
                    }}
                    onFocus={() => preload(id)}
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
          </nav>
        </div>

        <div className="umkm-sidebar-footer">
          <div className="workspace-account-actions umkm-sidebar-actions">
            <details
              ref={sidebarMenuRef}
              className="workspace-account umkm-sidebar-account"
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) {
                  event.currentTarget.open = false;
                }
              }}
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
                aria-label={'Menu akun ' + profile.fullName}
                title={profile.fullName}
              >
                <span className="workspace-account-initial">
                  {profile.photoPreview ? (
                    <img
                      src={profile.photoPreview}
                      alt=""
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        borderRadius: 'inherit',
                      }}
                    />
                  ) : (
                    initial
                  )}
                </span>
                <span className="workspace-account-label">
                  <span className="workspace-account-name">{profile.fullName}</span>
                  <span className="workspace-account-role">{roleLabel}</span>
                </span>
                <ChevronDown
                  size={14}
                  aria-hidden="true"
                />
              </summary>
              <div className="workspace-account-links">
                <Link to="/admin/pengaturan">
                  <Settings
                    size={16}
                    aria-hidden="true"
                  />{' '}
                  Pengaturan Admin
                </Link>
                <Link to="/">
                  <Home
                    size={16}
                    aria-hidden="true"
                  />{' '}
                  Beranda Lokama
                </Link>
                <button
                  type="button"
                  disabled={signingOut}
                  onClick={() => void handleSignOut()}
                >
                  <LogOut
                    size={16}
                    aria-hidden="true"
                  />{' '}
                  Keluar
                </button>
                {signOutError && <Notice error>{signOutError}</Notice>}
              </div>
            </details>
          </div>
        </div>
      </aside>

      <div
        className="workspace-main"
        id="workspace-content"
        tabIndex={-1}
      >
        {children}
      </div>
    </section>
  );
}
