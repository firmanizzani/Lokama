import { BrandIcon } from '../../shared/components/BrandIcon';
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Menu, X } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAccount, useSession } from '../../features/auth/session';
import { WorkspaceHeaderActions } from '../../features/workspace/WorkspaceFrame';
import './public-navbar.css';

function Brand() {
  return (
    <Link
      className="brand"
      to="/"
      aria-label="Lokama, beranda"
    >
      <BrandIcon />
      Lokama
    </Link>
  );
}

function WorkspaceTopbar({ umkm }: { umkm: boolean }) {
  return (
    <header className={umkm ? 'app-topbar umkm-topbar' : 'app-topbar'}>
      <div className="container app-topbar-inner">
        <div className="app-topbar-brand">
          <Brand />
          {!umkm && <span>Ruang kerja</span>}
        </div>
        <WorkspaceHeaderActions />
      </div>
    </header>
  );
}

function UmkmFallbackTopbar() {
  const account = useAccount();
  if (account.data?.role === 'business_manager' && account.data.business) return null;
  return <WorkspaceTopbar umkm />;
}

function AdminFallbackTopbar() {
  const account = useAccount();
  if (account.data?.role === 'admin') return null;
  return <WorkspaceTopbar umkm={false} />;
}

function MenuGroup({ title, links }: { title: string; links: [string, string][] }) {
  const el = useRef<HTMLDetailsElement>(null);
  const location = useLocation();
  useEffect(() => {
    if (el.current) el.current.open = false;
  }, [location]);
  const current = links.some(
    ([, to]) => location.pathname === to || location.pathname.startsWith(to + '/'),
  );
  return (
    <details
      className={current ? 'menu-group current' : 'menu-group'}
      ref={el}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false;
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && e.currentTarget.open) {
          e.stopPropagation();
          e.currentTarget.open = false;
          e.currentTarget.querySelector('summary')?.focus();
        }
      }}
    >
      <summary>
        {title}
        <ChevronDown size={13} />
      </summary>
      <div className="dropdown">
        {links.map(([label, to]) => (
          <NavLink
            key={to}
            to={to}
          >
            {label}
          </NavLink>
        ))}
      </div>
    </details>
  );
}

export function Layout() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const mobileButton = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const { session } = useSession();
  useEffect(() => {
    const updateScroll = () => setScrolled(window.scrollY > 32);
    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    return () => window.removeEventListener('scroll', updateScroll);
  }, []);
  useEffect(() => {
    setOpen(false);
    if (!location.hash) window.scrollTo(0, 0);
  }, [location.pathname, location.hash]);
  const workspace = /^\/(app|admin|mitra-modal|diskusi)(\/|$)/.test(location.pathname);
  const umkmWorkspace = /^\/app(\/|$)/.test(location.pathname);
  const adminWorkspace = /^\/admin(\/|$)/.test(location.pathname);
  if (/^\/mitra-modal(\/|$)/.test(location.pathname))
    return (
      <>
        <a
          className="skip"
          href="#investor-content"
        >
          Lewati navigasi
        </a>
        <main
          id="konten"
          className="workspace-pages"
        >
          <Outlet />
        </main>
      </>
    );
  if (workspace)
    return (
      <>
        <a
          className="skip"
          href={umkmWorkspace || adminWorkspace ? '#workspace-content' : '#konten'}
        >
          Lewati navigasi
        </a>
        {umkmWorkspace ? (
          <UmkmFallbackTopbar />
        ) : adminWorkspace ? (
          <AdminFallbackTopbar />
        ) : (
          <WorkspaceTopbar umkm={false} />
        )}
        <main
          id="konten"
          className="workspace-pages"
          tabIndex={-1}
        >
          <Outlet />
        </main>
      </>
    );
  return (
    <>
      <a
        className="skip"
        href="#konten"
      >
        Lewati navigasi
      </a>
      <header
        className={`site-header public-floating-header${scrolled ? ' is-scrolled' : ''}${open ? ' is-menu-open' : ''}`}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && open) {
            setOpen(false);
            mobileButton.current?.focus();
          }
        }}
      >
        <div className="container header-inner">
          <Brand />
          <button
            type="button"
            ref={mobileButton}
            className="icon-button nav-toggle"
            aria-expanded={open}
            aria-controls="site-navigation"
            aria-label={open ? 'Tutup menu' : 'Buka menu'}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
          <nav
            id="site-navigation"
            aria-label="Utama"
            className={open ? 'navigation open' : 'navigation'}
          >
            <div className="public-navigation-links">
              <NavLink
                end
                to="/"
              >
                Beranda
              </NavLink>
              <MenuGroup
                title="Jelajahi"
                links={[
                  ['Direktori UMKM', '/umkm'],
                  ['Katalog Produk', '/produk'],
                ]}
              />
              <MenuGroup
                title="Kemitraan"
                links={[
                  ['Peluang Kemitraan', '/kemitraan/peluang'],
                  ['Cara Kerja Konsinyasi', '/cara-kerja'],
                ]}
              />
              <NavLink to="/peta">Peta UMKM</NavLink>
              <NavLink to="/ekspansi">Peluang Ekspansi</NavLink>
              <NavLink to="/tentang">Tentang Kami</NavLink>
            </div>
            <div className="nav-account">
              {session ? (
                <Link
                  className="button primary"
                  to="/app"
                >
                  Dashboard
                </Link>
              ) : (
                <>
                  <NavLink
                    className="button outline nav-login"
                    to="/masuk"
                  >
                    Masuk
                  </NavLink>
                  <NavLink
                    className="button primary nav-signup"
                    to="/daftar"
                  >
                    Daftar
                  </NavLink>
                </>
              )}
            </div>
          </nav>
        </div>
      </header>
      <main
        id="konten"
        className="public-pages"
        tabIndex={-1}
      >
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="container footer-content">
          <Brand />
          <p>Platform kemitraan dan operasional UMKM.</p>
          <div>
            <Link to="/tentang">Tentang</Link>
            <Link to="/privasi">Privasi</Link>
            <Link to="/ketentuan">Ketentuan</Link>
            <Link to="/bantuan">Bantuan</Link>
          </div>
        </div>
      </footer>
    </>
  );
}
