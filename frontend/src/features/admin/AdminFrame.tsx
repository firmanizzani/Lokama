import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
  Bell,
  BriefcaseBusiness,
  ChevronDown,
  ClipboardList,
  Flag,
  Handshake,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Store,
  TrendingUp,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BrandIcon } from '../../shared/components/BrandIcon';
import { Notice } from '../../shared/components/Notice';
import { supabase } from '../auth/session';
import { ADMIN_SECTION_META, type AdminProfileSettings, type AdminSectionId } from './admin-data';
import './admin.css';

const ADMIN_SIDEBAR_STORAGE_KEY = 'lokama.admin.sidebar';

type NavEntry = {
  id: AdminSectionId;
  title: string;
  path: string;
  icon: LucideIcon;
};

const ADMIN_NAV_GROUPS: { title: string; items: NavEntry[] }[] = [
  {
    title: 'Utama',
    items: [{ id: 'ringkasan', title: 'Ringkasan', path: '/admin', icon: LayoutDashboard }],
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

function readSidebarPreference() {
  if (typeof window === 'undefined' || isMobileViewport()) return false;
  try {
    return window.localStorage.getItem(ADMIN_SIDEBAR_STORAGE_KEY) !== 'closed';
  } catch {
    return true;
  }
}

export function AdminFrame({
  activeSection,
  profile,
  unreadAlerts,
  children,
}: {
  activeSection: AdminSectionId;
  profile: AdminProfileSettings;
  unreadAlerts: { id: string; title: string; time: string; target: string }[];
  children: ReactNode;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const meta = ADMIN_SECTION_META[activeSection];
  const toggleBtnRef = useRef<HTMLButtonElement>(null);
  const sidebarMenuRef = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(readSidebarPreference);
  const [bellOpen, setBellOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const [signingOut, setSigningOut] = useState(false);

  const bellWrapRef = useRef<HTMLDivElement>(null);
  const profileWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isMobileViewport()) setOpen(false);
    if (sidebarMenuRef.current) sidebarMenuRef.current.open = false;
    setBellOpen(false);
    setProfileMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      const target = event.target as Node;
      if (bellWrapRef.current && !bellWrapRef.current.contains(target)) {
        setBellOpen(false);
      }
      if (profileWrapRef.current && !profileWrapRef.current.contains(target)) {
        setProfileMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  function toggleSidebar() {
    setOpen((prev) => {
      const next = !prev;
      if (!isMobileViewport()) {
        try {
          window.localStorage.setItem(ADMIN_SIDEBAR_STORAGE_KEY, next ? 'open' : 'closed');
        } catch {
          // ignore storage errors
        }
      }
      return next;
    });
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
    } finally {
      setSigningOut(false);
    }
  }

  const initial = (profile.fullName || 'A').trim().charAt(0).toLocaleUpperCase('id-ID');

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
          setProfileMenuOpen(false);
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
          {open ? (
            <PanelLeftClose
              size={20}
              aria-hidden="true"
            />
          ) : (
            <PanelLeftOpen
              size={20}
              aria-hidden="true"
            />
          )}
        </button>

        <div className="umkm-header-heading">
          <h1>{meta.pageTitle}</h1>
          <p>{meta.subtitle}</p>
        </div>

        <div className="admin-header-right">
          <div
            className="admin-header-popover-wrap"
            ref={bellWrapRef}
          >
            <button
              type="button"
              className="admin-circle-btn"
              aria-label="Notifikasi admin"
              aria-expanded={bellOpen}
              onClick={() => {
                setBellOpen((prev) => !prev);
                setProfileMenuOpen(false);
              }}
            >
              <Bell
                size={17}
                aria-hidden="true"
              />
              {unreadAlerts.length > 0 && <span className="admin-bell-dot" />}
            </button>
            {bellOpen && (
              <div
                className="admin-popover"
                role="dialog"
                aria-label="Notifikasi terbaru"
              >
                <div className="admin-popover-head">
                  <span>Notifikasi Moderasi</span>
                  <span className="admin-pill purple">{unreadAlerts.length} Baru</span>
                </div>
                <div className="admin-popover-list">
                  {unreadAlerts.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="admin-popover-item"
                      onClick={() => {
                        setBellOpen(false);
                        navigate(item.target);
                      }}
                    >
                      <strong>{item.title}</strong>
                      <small>{item.time}</small>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div
            className="admin-header-popover-wrap"
            ref={profileWrapRef}
          >
            <button
              type="button"
              className="admin-profile-btn"
              aria-label="Menu profil admin"
              aria-expanded={profileMenuOpen}
              onClick={() => {
                setProfileMenuOpen((prev) => !prev);
                setBellOpen(false);
              }}
            >
              <span className="admin-profile-avatar-sm">
                {profile.photoPreview ? (
                  <img
                    src={profile.photoPreview}
                    alt={profile.fullName}
                  />
                ) : (
                  <UserRound
                    size={16}
                    aria-hidden="true"
                  />
                )}
              </span>
              <ChevronDown
                size={14}
                aria-hidden="true"
              />
            </button>
            {profileMenuOpen && (
              <div
                className="admin-popover compact"
                role="menu"
              >
                <Link
                  className="admin-popover-menu-item"
                  to="/admin/pengaturan"
                  onClick={() => setProfileMenuOpen(false)}
                >
                  <Settings
                    size={15}
                    aria-hidden="true"
                  />
                  Profil & Pengaturan
                </Link>
                <Link
                  className="admin-popover-menu-item"
                  to="/umkm"
                  onClick={() => setProfileMenuOpen(false)}
                >
                  <Store
                    size={15}
                    aria-hidden="true"
                  />
                  Direktori UMKM
                </Link>
                <button
                  type="button"
                  className="admin-popover-menu-item"
                  disabled={signingOut}
                  onClick={() => void handleSignOut()}
                >
                  <LogOut
                    size={15}
                    aria-hidden="true"
                  />
                  Keluar
                </button>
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
          </div>
          <span>
            <LayoutDashboard
              size={11}
              aria-hidden="true"
            />
            Dashboard Admin
          </span>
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
                  <span className="workspace-account-role">{profile.roleTitle}</span>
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
                <Link to="/umkm">
                  <Store
                    size={16}
                    aria-hidden="true"
                  />{' '}
                  Direktori UMKM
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
