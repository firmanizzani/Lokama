import { BrandIcon } from '../../shared/components/BrandIcon';
import { useEffect, useRef, useState } from 'react';
import { ArrowUp, ChevronDown, Menu, X } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAccount, useSession } from '../../features/auth/session';
import { accountHome, readRememberedAccountHome } from '../../features/auth/account-navigation';
import { WorkspaceHeaderActions } from '../../features/workspace/WorkspaceFrame';
import './public-navbar.css';

function prefetchRouteChunk(path: string) {
  if (path === '/peta') void import('../../features/map/MapPage');
  else if (path === '/ekspansi' || path === '/mitra-modal')
    void import('../../features/expansion/ExpansionWorkspace');
  else if (path === '/admin') void import('../../features/platform/PlatformPages');
}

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

function MenuGroup({ title, links }: { title: string; links: [string, string][] }) {
  const el = useRef<HTMLDetailsElement>(null);
  const location = useLocation();
  useEffect(() => {
    if (el.current) el.current.open = false;
  }, [location]);
  useEffect(() => {
    const closeOnOutside = (target: EventTarget | null) => {
      if (el.current?.open && target instanceof Node && !el.current.contains(target)) {
        el.current.open = false;
      }
    };
    const onPointerDown = (e: PointerEvent) => closeOnOutside(e.target);
    const onFocusIn = (e: FocusEvent) => closeOnOutside(e.target);
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('focusin', onFocusIn);
    };
  }, []);
  const current = links.some(
    ([, to]) => location.pathname === to || location.pathname.startsWith(to + '/'),
  );
  return (
    <details
      className={current ? 'menu-group current' : 'menu-group'}
      ref={el}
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
  const account = useAccount();
  const dashboardPath = account.data
    ? accountHome(account.data)
    : (readRememberedAccountHome(session?.user.id) ?? '/app');
  useEffect(() => {
    const updateScroll = () => setScrolled(window.scrollY > 32);
    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    return () => window.removeEventListener('scroll', updateScroll);
  }, []);
  useEffect(() => {
    setOpen(false);
    if (!location.hash) {
      window.scrollTo(0, 0);
      return;
    }
    const id = decodeURIComponent(location.hash.slice(1));
    let attempts = 0;
    let timer = 0;
    const scrollToTarget = () => {
      const target = document.getElementById(id);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (attempts < 10) {
        attempts += 1;
        timer = window.setTimeout(scrollToTarget, 60);
      }
    };
    scrollToTarget();
    return () => window.clearTimeout(timer);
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
        {!umkmWorkspace && !adminWorkspace && <WorkspaceTopbar umkm={false} />}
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
              <NavLink
                to="/peta"
                onPointerEnter={() => prefetchRouteChunk('/peta')}
                onFocus={() => prefetchRouteChunk('/peta')}
              >
                Peta UMKM
              </NavLink>
              <NavLink
                to="/ekspansi"
                onPointerEnter={() => prefetchRouteChunk('/ekspansi')}
                onFocus={() => prefetchRouteChunk('/ekspansi')}
              >
                Peluang Ekspansi
              </NavLink>
              <NavLink to="/tentang">Tentang Kami</NavLink>
            </div>
            <div className="nav-account">
              {session ? (
                <Link
                  className="button primary"
                  to={dashboardPath}
                  onPointerEnter={() => prefetchRouteChunk(dashboardPath)}
                  onFocus={() => prefetchRouteChunk(dashboardPath)}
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
        <div className="container">
          <div className="footer-content">
            <div>
              <Brand />
              <p>
                Lokama membantu produsen lokal dan toko menemukan mitra, mengelola titip jual, dan
                mencatat hasil penjualan.
              </p>
              <Link to="/tentang">Tentang Lokama</Link>
            </div>
            <nav aria-label="Jelajahi Lokama">
              <h2>Jelajahi</h2>
              <Link to="/umkm">Direktori UMKM</Link>
              <Link to="/produk">Katalog Produk</Link>
              <Link to="/peta">Peta UMKM</Link>
            </nav>
            <nav aria-label="Kemitraan dan ekspansi">
              <h2>Kemitraan</h2>
              <Link to="/cara-kerja">Cara Kerja Konsinyasi</Link>
              <Link to="/kemitraan/peluang">Peluang Kemitraan</Link>
              <Link to="/ekspansi">Peluang Ekspansi</Link>
            </nav>
            <nav aria-label="Akun dan bantuan">
              <h2>Akun &amp; Bantuan</h2>
              {session ? (
                <Link to={dashboardPath}>Dashboard</Link>
              ) : (
                <>
                  <Link to="/masuk">Masuk</Link>
                  <Link to="/daftar/umkm">Daftar UMKM</Link>
                  <Link to="/daftar/investor">Daftar Investor</Link>
                </>
              )}
              <Link to="/bantuan">Pusat Bantuan</Link>
            </nav>
          </div>
          <div className="footer-legal">
            <small>© {new Date().getFullYear()} Lokama. Hak cipta dilindungi.</small>
            <Link to="/privasi">Kebijakan Privasi</Link>
            <Link to="/ketentuan">Syarat dan Ketentuan</Link>
            <a href="#konten">
              Kembali ke atas{' '}
              <ArrowUp
                size={16}
                aria-hidden="true"
              />
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}
