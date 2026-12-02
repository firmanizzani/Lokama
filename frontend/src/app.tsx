import { RegistrationPage } from './registration';
import { BrandIcon } from './brand';
import { publicImages } from './public-visuals';
import { type FormEvent, type ReactNode, useEffect, useRef, useState, lazy, Suspense } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, ArrowUpRight, Boxes, ChartNoAxesColumnIncreasing, Check, ChevronDown, CircleHelp, Handshake, MapPin, Menu, PackageOpen, Play, Plus, Rocket, Search, ShoppingBag, ShoppingCart, Sparkles, Store, Target, Warehouse, X } from 'lucide-react';
import { Link, Navigate, NavLink, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AuthPage, AccountArea } from './account';
import { Directory, Catalog, BusinessDetail } from './discovery';
import { useSession } from './session';
import { WorkspaceHeaderActions, WorkspaceSearch } from './workspace';
import { PublicOpportunities } from './trade';
import { api, money } from './api';

const ExpansionPublic = lazy(() => import('./expansion').then(m => ({default:m.ExpansionPublic})));
const ExpansionDetail = lazy(() => import('./expansion').then(m => ({default:m.ExpansionDetail})));
const CapitalArea = lazy(() => import('./expansion').then(m => ({default:m.CapitalArea})));
const DiscussionPage = lazy(() => import('./expansion').then(m => ({default:m.DiscussionPage})));
const AdminArea = lazy(() => import('./platform').then(m => ({default:m.AdminArea})));
const MapPage = lazy(() => import('./map'));
export function Notice({children, error = false}: {children: ReactNode; error?: boolean}) {
  return <p className={error ? 'notice error' : 'notice'} role={error ? 'alert' : 'status'}>{children}</p>;
}

function Brand() {
  return <Link className="brand" to="/" aria-label="Lokama, beranda"><BrandIcon/>Lokama</Link>;
}

function MenuGroup({title, links}: {title: string; links: [string,string][]}) {
  const el = useRef<HTMLDetailsElement>(null);
  const location = useLocation();
  useEffect(() => { if (el.current) el.current.open = false; }, [location]);
  const current = links.some(([, to]) => location.pathname === to || location.pathname.startsWith(to + '/'));
  return <details className={current ? 'menu-group current' : 'menu-group'} ref={el} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open=false; }}
    onKeyDown={e => { if (e.key==='Escape' && e.currentTarget.open) { e.stopPropagation(); e.currentTarget.open=false; e.currentTarget.querySelector('summary')?.focus(); } }}>
    <summary>{title}<ChevronDown size={13}/></summary>
    <div className="dropdown">{links.map(([label,to])=><NavLink key={to} to={to}>{label}</NavLink>)}</div>
  </details>;
}

function Layout() {
  const [open,setOpen] = useState(false);
  const mobileButton = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const { session } = useSession();
  useEffect(() => { setOpen(false); if (!location.hash) window.scrollTo(0,0); }, [location.pathname,location.hash]);
  const workspace = /^\/(app|admin|mitra-modal|diskusi)(\/|$)/.test(location.pathname);
  const umkmWorkspace = /^\/app(\/|$)/.test(location.pathname);
  if (/^\/mitra-modal(\/|$)/.test(location.pathname)) return <>
    <a className="skip" href="#investor-content">Lewati navigasi</a>
    <main id="konten" className="workspace-pages"><Outlet/></main>
  </>;
  if (workspace) return <>
    <a className="skip" href={location.pathname.startsWith('/app') ? '#workspace-content' : '#konten'}>Lewati navigasi</a>
    <header className={umkmWorkspace ? 'app-topbar umkm-topbar' : 'app-topbar'}><div className="container app-topbar-inner">
      <div className="app-topbar-brand"><Brand/>{!umkmWorkspace && <span>Ruang kerja</span>}</div>
      {umkmWorkspace && <WorkspaceSearch/>}
      <WorkspaceHeaderActions/>
    </div></header>
    <main id="konten" className="workspace-pages" tabIndex={-1}><Outlet/></main>
  </>;
  return <>
    <a className="skip" href="#konten">Lewati navigasi</a>
    <header className="site-header" onKeyDown={e=>{if(e.key==='Escape'&&open){setOpen(false);mobileButton.current?.focus();}}}><div className="container header-inner">
      <Brand/>
      <button type="button" ref={mobileButton} className="icon-button nav-toggle" aria-expanded={open} aria-controls="site-navigation" aria-label={open?'Tutup menu':'Buka menu'} onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button>
      <nav id="site-navigation" aria-label="Utama" className={open?'navigation open':'navigation'}>
        <NavLink end to="/">Beranda</NavLink>
        <MenuGroup title="Jelajahi" links={[['Direktori UMKM','/umkm'],['Katalog Produk','/produk']]}/>
        <MenuGroup title="Kemitraan" links={[['Peluang Kemitraan','/kemitraan/peluang'],['Cara Kerja Konsinyasi','/cara-kerja']]}/>
        <NavLink to="/peta">Peta UMKM</NavLink>
        <NavLink to="/ekspansi">Peluang Ekspansi</NavLink>
        <NavLink to="/tentang">Tentang Kami</NavLink>
        <div className="nav-account">{session?<Link className="button primary" to="/app">Dashboard</Link>:<><Link className="button ghost" to="/masuk">Masuk</Link><Link className="button primary" to="/daftar">Daftar UMKM</Link></>}</div>
      </nav>
    </div></header>
    <main id="konten" className="public-pages" tabIndex={-1}><Outlet/></main>
    <footer className="site-footer"><div className="container footer-content">
      <Brand/><p>Platform kemitraan dan operasional UMKM.</p>
      <div><Link to="/tentang">Tentang</Link><Link to="/privasi">Privasi</Link><Link to="/ketentuan">Ketentuan</Link><Link to="/bantuan">Bantuan</Link></div>
    </div></footer>
  </>;
}

function ReceiptDemo() {
  const [quantity,setQuantity] = useState(1);
  const own=10000, consignment=12000*quantity, producer=9000*quantity, total=own+consignment;
  return <div className="receipt-shell">
    <div className="receipt"><div className="receipt-header"><div><span>Simulasi kasir</span><strong>Struk Kedai Sore</strong></div><ShoppingBag size={22}/></div>
      <div className="receipt-item"><span>Es kopi susu<small>Produk kedai</small></span><strong>{money.format(own)}</strong></div>
      <div className="receipt-item"><span>Brownies Bu Rina<small>Titipan · {quantity} kotak</small></span><strong>{money.format(consignment)}</strong></div>
      <div className="receipt-total"><b>Total penjualan</b><b>{money.format(total)}</b></div>
      <div className="receipt-share"><span>Hak produsen</span><strong>{money.format(producer)}</strong><span>Bagian toko dari titipan</span><strong>{money.format(consignment-producer)}</strong></div>
      <div className="receipt-controls"><span>Jumlah brownies</span><div><button type="button" aria-label="Kurangi jumlah brownies" disabled={quantity===1} onClick={()=>setQuantity(quantity-1)}>−</button><output aria-live="polite">{quantity}</output><button type="button" aria-label="Tambah jumlah brownies" disabled={quantity===9} onClick={()=>setQuantity(quantity+1)}>+</button></div></div>
    </div>
  </div>;
}

type LandingOpportunity = { id:string;title:string;region:string;quantity:number;unit:string;seeking:string };
function LandingOpportunities(){
  const list=useQuery({queryKey:['discovery','landing-opportunities'],queryFn:({signal})=>api<LandingOpportunity[]>('/opportunities',{signal}).then(r=>r.data.slice(0,3))});
  if(!list.data?.length)return <div className="actions"><Link className="button outline" to="/kemitraan/peluang">Buka peluang kemitraan <ArrowRight size={17}/></Link></div>;
  return <div className="opportunity-preview">{list.data.map(item=><Link key={item.id} to={'/kemitraan/peluang?'+new URLSearchParams({q:item.title})}><span>{item.seeking==='producer'?'Mencari produk':'Mencari toko'}</span><h3>{item.title}</h3><p>{item.region} · {item.quantity} {item.unit}</p></Link>)}</div>;
}

const heroFeatures = [
  { title: 'Konsinyasi', detail: '& titipan produk', icon: PackageOpen, href: '/cara-kerja' },
  { title: 'Kasir campuran', detail: 'Sendiri & titipan', icon: ShoppingCart, href: '#demo-kasir' },
  { title: 'AI Pencatatan', detail: 'Draf stok awal', icon: Sparkles, href: '/app/ai?mode=record' },
  { title: 'AI Analis', detail: 'Kinerja & produk', icon: ChartNoAxesColumnIncreasing, href: '/app/ai' },
  { title: 'Permintaan pasokan', detail: 'Ajukan stok tambahan', icon: Boxes, href: '/app/pasokan' },
  { title: 'Ekspansi', detail: '& pertumbuhan', icon: Rocket, href: '/ekspansi' },
];

const landingFeatures = [
  { title: 'Peluang Kemitraan', description: 'Temukan usaha yang sedang mencari produk atau toko.', action: 'Jelajahi kemitraan', icon: Handshake, href: '/kemitraan/peluang' },
  { title: 'Kasir Campuran', description: 'Jual produk sendiri dan titipan dalam satu struk.', action: 'Lihat demo kasir', icon: ShoppingCart, href: '#demo-kasir' },
  { title: 'AI Pencatatan', description: 'Ubah catatan stok awal menjadi draf untuk ditinjau.', action: 'Buka pencatatan', icon: Sparkles, href: '/app/ai?mode=record' },
  { title: 'AI Analis', description: 'Lihat ringkasan kinerja dari laporan penjualanmu.', action: 'Buka analisis', icon: ChartNoAxesColumnIncreasing, href: '/app/ai' },
  { title: 'Konsinyasi', description: 'Kelola barang titipan dari pengiriman sampai setoran.', action: 'Pelajari konsinyasi', icon: PackageOpen, href: '/cara-kerja' },
  { title: 'Stok & Persediaan', description: 'Pantau batch, mutasi, dan produk mendekati kedaluwarsa.', action: 'Buka persediaan', icon: Warehouse, href: '/app/stok' },
  { title: 'Permintaan Pasokan', description: 'Catat kebutuhan stok dan ajukan pasokan tambahan.', action: 'Buka permintaan', icon: Boxes, href: '/app/pasokan' },
  { title: 'Ekspansi Usaha', description: 'Susun rencana dan simulasikan proyeksi usaha.', action: 'Lihat peluang ekspansi', icon: Rocket, href: '/ekspansi' },
];


type DiscoveryStats = { businesses: number; products: number; partnerships: number; cities: number };

function Landing() {
  const navigate = useNavigate();
  const stats = useQuery({ queryKey: ['discovery', 'stats'], queryFn: ({ signal }) => api<DiscoveryStats>('/discovery/stats', { signal }).then(result => result.data) });
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = String(new FormData(event.currentTarget).get('q') || '').trim();
    navigate(query ? '/umkm?' + new URLSearchParams({ q: query }) : '/umkm');
  }

  return <>
    <section className="lokama-hero">
      <div className="container lokama-hero-grid">
        <div className="lokama-hero-copy">
          <h1>Ekosistem kemitraan dan operasional UMKM</h1>
          <p>Temukan mitra titip jual, kelola stok dan setoran, serta catat penjualan produk sendiri dan titipan dalam satu kasir.</p>
          <form className="hero-search lokama-hero-search" onSubmit={search} role="search" aria-label="Cari mitra usaha">
            <label htmlFor="hero-search"><Search size={20} aria-hidden="true"/><span className="sr-only">Cari UMKM, produk, atau kota</span></label>
            <input id="hero-search" name="q" maxLength={100} placeholder="Cari UMKM, produk, atau kota"/>
            <button type="submit">Jelajahi</button>
          </form>
          <div className="lokama-hero-actions">
            <Link className="button primary" to="/daftar"><Plus size={18} aria-hidden="true"/> Daftar UMKM</Link>
            <a className="button outline" href="#demo-kasir"><Play size={16} aria-hidden="true"/> Lihat demo</a>
          </div>
        </div>
        <div className="lokama-hero-visual">
          <div className="laptop-scene">
            <picture>
              <source media="(max-width: 620px)" srcSet={publicImages.platformSmall}/>
              <img src={publicImages.platform} width={1280} height={853} fetchPriority="high" alt="Laptop memperlihatkan tangkapan layar Ringkasan UMKM Lokama dengan data demo."/>
            </picture>
            <svg className="laptop-screen" viewBox="0 0 1280 853" aria-hidden="true">
              <foreignObject x="0" y="0" width="1280" height="853">
                <img className="laptop-dashboard" src={publicImages.dashboardPreview} width={1400} height={920} alt=""/>
              </foreignObject>
            </svg>
          </div>
          <div className="hero-feature-links" aria-label="Fitur Lokama">
            {heroFeatures.map(({ title, detail, href, icon: Icon }) => {
              const content = <><Icon size={23} aria-hidden="true"/><span><strong>{title}</strong><small>{detail}</small></span></>;
              const props = { className: 'hero-feature' };
              return href.startsWith('#') ? <a {...props} key={href} href={href}>{content}</a> : <Link {...props} key={href} to={href}>{content}</Link>;
            })}
          </div>
        </div>
      </div>
    </section>
    <div className="container lokama-discover-band" aria-label="Statistik dan direktori Lokama">
      {([
        ['businesses', '/umkm', 'UMKM publik', 'Jelajahi UMKM', Store],
        ['products', '/produk', 'Produk lokal', 'Katalog produk', PackageOpen],
        ['partnerships', '/kemitraan/peluang', 'Kemitraan aktif', 'Peluang kemitraan', Handshake],
        ['cities', '/peta', 'Kota terjangkau', 'Peta UMKM', MapPin],
      ] as const).map(([key, path, caption, navigationLabel, Icon]) =>
        <Link key={key} to={path}><Icon aria-hidden="true"/><span>
          <strong>{typeof stats.data?.[key] === 'number' ? stats.data[key].toLocaleString('id-ID') : navigationLabel}</strong>
          {typeof stats.data?.[key] === 'number' && <small>{caption}</small>}
        </span><ArrowUpRight size={16} aria-hidden="true"/></Link>,
      )}
    </div>
    <section className="container lokama-section">
      <div className="lokama-section-heading landing-centered"><h2>Dua jalur kemitraan di Lokama</h2><p>Satu usaha bisa menitipkan produk sekaligus menerima titipan.</p></div>
      <div className="lokama-paths">
        <article className="lokama-path"><img src={publicImages.producer} width={760} height={504} loading="lazy" alt="Produsen menyiapkan kemasan pesanan dari usaha kecil."/>
          <div><h3>Punya produk?</h3><p>Temukan toko yang menerima titipan di wilayah tujuan dan pantau penjualan produkmu di setiap mitra.</p>
          <Link className="button primary" to="/umkm?position=retailer">Cari toko mitra <ArrowRight size={16} aria-hidden="true"/></Link></div></article>
        <article className="lokama-path"><img src={publicImages.market} width={760} height={504} loading="lazy" alt="Ilustrasi fasad toko kelontong dengan kanopi biru."/>
          <div><h3>Punya toko?</h3><p>Pilih produk lokal yang cocok untuk tokomu dan kelola penjualan sendiri serta titipan dalam satu kasir.</p>
          <Link className="button primary" to="/umkm?position=producer">Cari produsen <ArrowRight size={16} aria-hidden="true"/></Link></div></article>
      </div>
    </section>
    <section className="lokama-tools-section"><div className="container lokama-section">
      <div className="lokama-section-heading landing-centered"><h2>Fitur untuk kemitraan dan operasional</h2></div>
      <div className="lokama-feature-grid">
        {landingFeatures.map(({ title, description, action, icon: Icon, href }) => {
          const content = <><Icon size={24} aria-hidden="true"/><span><strong>{title}</strong><small>{description}</small><b>{action} <ArrowRight size={14} aria-hidden="true"/></b></span></>;
          return href.startsWith('#') ? <a key={href} href={href}>{content}</a> : <Link key={href} to={href}>{content}</Link>;
        })}
      </div>
    </div></section>
    <section className="demo-section" id="demo-kasir" aria-labelledby="demo-title" tabIndex={-1}>
      <div className="container demo-grid">
        <div className="demo-copy">
          <h2 id="demo-title">Produk sendiri dan titipan dalam satu struk</h2>
          <p>Kedai Sore menjual kopi sendiri dan brownies titipan Bu Rina. Ubah jumlah brownies untuk melihat hitungan bagian tiap pihak.</p>
          <Link className="text-link" to="/cara-kerja">Pelajari alur titip jual <ArrowRight size={17} aria-hidden="true"/></Link>
          <img className="demo-editorial-photo" src={publicImages.consignment} width={760} height={504} loading="lazy" alt="Penyerahan paket titipan di meja toko."/>
        </div>
        <ReceiptDemo/>
      </div>
    </section>
    <section className="container lokama-section lokama-opportunities">
      <div className="lokama-section-heading"><h2>Peluang kemitraan</h2><p>Lihat produk dan toko yang sedang dicari pelaku usaha.</p></div>
      <LandingOpportunities/>
    </section>
    <section className="container section final-cta"><h2>Daftarkan usahamu di Lokama</h2><Link className="button light" to="/daftar">Mulai buat profil <ArrowRight size={17}/></Link></section>
  </>;
}


const consignmentSteps = [
  ['Temukan mitra', 'Cari produsen atau toko yang cocok dengan produk dan wilayahmu.'],
  ['Sepakati ketentuan', 'Tetapkan harga, bagian toko, jadwal setoran, dan ketentuan retur.'],
  ['Kirim barang', 'Produsen mencatat pengiriman. Toko mencatat jumlah yang benar-benar diterima.'],
  ['Catat penjualan', 'Jual produk sendiri dan titipan dalam satu kasir.'],
  ['Kelola setoran', 'Catat pembayaran dan konfirmasi penerimaan di Lokama.'],
  ['Evaluasi kemitraan', 'Tinjau kinerja, retur, selisih stok, dan kebutuhan pasokan berikutnya.'],
];

function ConsignmentGuide() {
  return <section className="container section lokama-editorial">
    <div className="page-intro"><h1>Cara kerja konsinyasi</h1><p>Produsen menitipkan barang kepada toko mitra dan menerima bagian penjualan sesuai kesepakatan.</p></div>
    <ol className="consignment-process">{consignmentSteps.map(([title, description], index) => <li key={title}>
      <span aria-hidden="true">{index + 1}</span><h2>{title}</h2><p>{description}</p>
    </li>)}</ol>
    <div className="lokama-editorial-feature">
      <img src={publicImages.consignment} width={760} height={504} alt="Ilustrasi penyerahan paket barang titipan di toko."/>
      <div><h2>Kelola barang titipan dari pengiriman sampai setoran</h2>
        <p>Produsen dan toko dapat melihat status barang, penjualan, serta hak masing-masing dari satu pencatatan.</p>
        <ul className="consignment-checks"><li><Check size={16} aria-hidden="true"/> Catat produk sendiri dan titipan dalam satu kasir</li><li><Check size={16} aria-hidden="true"/> Pantau stok per batch</li><li><Check size={16} aria-hidden="true"/> Lihat bagian produsen dan toko</li></ul>
        <Link className="button primary" to="/kemitraan/peluang">Lihat peluang kemitraan <ArrowRight size={16} aria-hidden="true"/></Link>
      </div>
    </div>
  </section>;
}

function AboutLokama() {
  return <section className="container section lokama-editorial">
    <div className="page-intro"><h1>Tentang Lokama</h1><p>Lokama membantu UMKM memperluas jalur penjualan melalui kemitraan titip jual.</p></div>
    <div className="lokama-editorial-feature">
      <img src={publicImages.producer} width={760} height={504} alt="Ilustrasi kegiatan pengemasan produk pada usaha kecil."/>
      <div><h2>Produsen dan toko bisa tumbuh lewat kemitraan</h2>
        <p>Produsen menemukan tempat baru untuk menjual produknya. Toko bisa memilih produk yang sesuai dengan pelanggannya dan mengelola stok, transaksi, serta setoran bersama mitra.</p>
        <Link className="button primary" to="/umkm">Jelajahi UMKM <ArrowRight size={16} aria-hidden="true"/></Link>
      </div>
    </div>
    <div className="about-points">
      <article><Target size={22} aria-hidden="true"/><h2>Visi</h2><p>Memperluas akses UMKM ke mitra titip jual di berbagai wilayah.</p></article>
      <article><Handshake size={22} aria-hidden="true"/><h2>Misi</h2><p>Memudahkan pencarian mitra dan pencatatan stok, penjualan, serta setoran bersama.</p></article>
      <article><ChartNoAxesColumnIncreasing size={22} aria-hidden="true"/><h2>Operasional terbuka</h2><p>Membantu produsen dan toko menilai kerja sama melalui catatan yang dapat ditinjau.</p></article>
    </div>
  </section>;
}


const info = {
  privasi: { title:'Privasi profil usaha', text:'Profil usaha disimpan privat sampai kamu memublikasikannya.', entries:[['Data direktori','Nama, kota, kategori, deskripsi, foto, dan jenis kemitraan tampil saat profil diterbitkan. Produk dan harga jualnya ikut tampil jika produk dipublikasikan.'],['Lokasi perkiraan','Titik perkiraan hanya muncul jika kamu mengisinya dan profil dipublikasikan.']] },
  ketentuan: { title:'Ketentuan penggunaan', text:'Pakai Lokama untuk kemitraan usaha dan pencatatan yang disetujui pihak terkait.', entries:[['Profil dan produk','Masukkan informasi yang akurat dan publikasikan materi yang berhak kamu bagikan.'],['Simulasi ekspansi','Penjajakan modal di Lokama menggunakan data dan alur simulasi.']] },
  bantuan: { title:'Bantuan', text:'Gunakan panduan ini untuk memulai profil usaha dan menemukan mitra.', entries:[['Membuat profil','Masuk, lengkapi profil usaha, lalu pilih terbitkan saat siap menampilkannya di direktori.'],['Lupa kata sandi','Buka halaman masuk dan pilih lupa kata sandi untuk meminta tautan pemulihan.']] },
};
function InfoPage({name}: {name: keyof typeof info}) {
  const page=info[name];
  return <section className="container section info-page"><div className="page-intro"><h1>{page.title}</h1><p>{page.text}</p></div><div className="steps">{page.entries.map(([title,text])=><article key={title}><CircleHelp size={20}/><h2>{title}</h2><p>{text}</p></article>)}</div><Link className="text-link" to="/umkm">Jelajahi UMKM <ArrowRight size={16}/></Link></section>;
}

export function App() {
  return <Suspense fallback={<div className="container section"><Notice>Memuat Lokama…</Notice></div>}><Routes><Route element={<Layout/>}>
    <Route index element={<Landing/>}/>
    <Route path="umkm" element={<Directory/>}/>
    <Route path="umkm/:slug" element={<BusinessDetail/>}/>
    <Route path="produk" element={<Catalog/>}/>
    <Route path="peta" element={<Suspense fallback={<div className="container section"><Notice>Memuat halaman peta…</Notice></div>}><MapPage/></Suspense>}/>
    <Route path="cara-kerja" element={<ConsignmentGuide/>}/>
    <Route path="tentang" element={<AboutLokama/>}/>
    {Object.keys(info).map(name=><Route key={name} path={name} element={<InfoPage name={name as keyof typeof info}/>}/>)}
    <Route path="masuk" element={<AuthPage key="login" mode="login"/>}/>
    <Route path="daftar" element={<RegistrationPage/>}/>
    <Route path="lupa-kata-sandi" element={<AuthPage key="recovery" mode="recovery"/>}/>
    <Route path="atur-kata-sandi" element={<AuthPage key="password" mode="password"/>}/>
    <Route path="onboarding" element={<AccountArea section="onboarding"/>}/>
    <Route path="app" element={<AccountArea section="home"/>}/>
    <Route path="app/produk" element={<AccountArea section="products"/>}/>
    <Route path="app/pengaturan" element={<AccountArea section="settings"/>}/>
    <Route path="kemitraan/peluang" element={<PublicOpportunities/>}/>
    <Route path="app/peluang" element={<AccountArea section="opportunities"/>}/>
    <Route path="app/kemitraan" element={<AccountArea section="partnerships"/>}/>
    <Route path="app/stok" element={<AccountArea section="stock"/>}/>
    <Route path="app/kasir" element={<AccountArea section="cashier"/>}/>
    <Route path="app/laporan" element={<AccountArea section="reports"/>}/>
    <Route path="app/stok/kedaluwarsa" element={<AccountArea section="expiry"/>}/>
    <Route path="app/kemitraan/kondisi" element={<AccountArea section="health"/>}/>
    <Route path="app/kemitraan/rekomendasi" element={<AccountArea section="recommendations"/>}/>
    <Route path="app/pasokan" element={<AccountArea section="supply"/>}/>
    <Route path="app/ai" element={<AccountArea section="assistant"/>}/>
    <Route path="app/ekspansi" element={<AccountArea section="expansion"/>}/>
    <Route path="app/notifikasi" element={<AccountArea section="notifications"/>}/>
    <Route path="ekspansi" element={<ExpansionPublic/>}/>
    <Route path="ekspansi/:id" element={<ExpansionDetail/>}/>
    <Route path="mitra-modal" element={<CapitalArea/>}/>
    <Route path="mitra-modal/:section" element={<CapitalArea/>}/>
    <Route path="mitra-modal/diskusi/:id" element={<CapitalArea/>}/>
    <Route path="diskusi/:id" element={<DiscussionPage/>}/>
    <Route path="app/diskusi/:id" element={<DiscussionPage/>}/>
    <Route path="admin" element={<AdminArea/>}/>
    <Route path="app/produk/impor" element={<AccountArea section="import"/>}/>
    <Route path="app/kasir/riwayat" element={<AccountArea section="sales"/>}/>
    <Route path="app/kasir/riwayat/:id" element={<AccountArea section="receipt"/>}/>
    <Route path="app/setoran" element={<AccountArea section="settlement"/>}/>
    <Route path="app/kasir/koreksi" element={<AccountArea section="corrections"/>}/>
    <Route path="app/konsinyasi/retur" element={<AccountArea section="returns"/>}/>
    <Route path="app/konsinyasi/rekonsiliasi" element={<AccountArea section="reconciliation"/>}/>
    <Route path="app/konsinyasi/pengiriman" element={<AccountArea section="shipments"/>}/>
    <Route path="dashboard" element={<Navigate to="/app" replace/>}/>
    <Route path="*" element={<section className="container section"><h1>Halaman tidak ditemukan</h1><Link className="text-link" to="/"><ArrowLeft size={16}/> Kembali ke beranda</Link></section>}/>
  </Route></Routes></Suspense>;
}
