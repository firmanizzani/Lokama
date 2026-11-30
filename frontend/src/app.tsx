import { type FormEvent, type ReactNode, useEffect, useRef, useState, lazy, Suspense } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowDownRight, ArrowLeft, ArrowRight, ChevronDown, CircleHelp, Handshake, MapPin, Menu, PackageOpen, Search, ShoppingBag, Store, X } from 'lucide-react';
import { Link, Navigate, NavLink, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AuthPage, AccountArea } from './account';
import { Directory, Catalog, BusinessDetail } from './discovery';
import { useSession } from './session';
import { WorkspaceHeaderActions } from './workspace';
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
  return <Link className="brand" to="/" aria-label="Lokama, beranda"><span className="brand-icon"><Store size={20} strokeWidth={2.1}/></span>Lokama</Link>;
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
  if (workspace) return <>
    <a className="skip" href={location.pathname.startsWith('/app') ? '#workspace-content' : '#konten'}>Lewati navigasi</a>
    <header className="app-topbar"><div className="container app-topbar-inner">
      <div className="app-topbar-brand"><Brand/><span>Ruang kerja</span></div>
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
    <main id="konten" className={/^\/(app|admin|mitra-modal|diskusi)(\/|$)/.test(location.pathname) ? undefined : "public-pages"} tabIndex={-1}><Outlet/></main>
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

function Landing() {
  const navigate=useNavigate();
  function search(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q=String(new FormData(e.currentTarget).get('q')||'').trim();
    navigate(q?'/umkm?'+new URLSearchParams({q}):'/umkm');
  }
  return <>
    <section className="hero"><div className="container hero-grid">
      <div className="hero-copy">
        <h1>Perluas pasar,<br/>tumbuh bersama <em>mitra.</em></h1>
        <p>Temukan mitra titip jual, kelola stok dan setoran, lalu catat produk sendiri dan titipan dalam satu kasir.</p>
        <div className="hero-actions"><Link className="button primary" to="/daftar">Daftar UMKM <ArrowRight size={18}/></Link><a className="button outline" href="#demo-kasir">Lihat Demo <ArrowDownRight size={18}/></a></div>
        <form className="hero-search" onSubmit={search} role="search" aria-label="Cari mitra usaha">
          <label htmlFor="hero-search"><Search size={20} aria-hidden="true"/><span className="sr-only">Cari usaha, produk, atau kota</span></label>
          <input id="hero-search" name="q" maxLength={100} placeholder="Cari usaha, produk, atau kota"/>
          <button type="submit">Cari <span>mitra</span></button>
        </form>
      </div>
      <div className="hero-visual">
        <picture className="hero-artwork">
          <source media="(max-width: 620px)" srcSet="/images/lokama-mitra-flat-640.webp"/>
          <img src="/images/lokama-mitra-flat.webp" width={1200} height={900} fetchPriority="high" alt="Ilustrasi 2D pemilik toko memindai paket titipan di meja kasir."/>
        </picture>
        <Link className="hero-route" to="/cara-kerja" aria-label="Pelajari alur titip jual dari produsen ke toko mitra">
          <span className="hero-route-icon"><PackageOpen size={21} aria-hidden="true"/></span>
          <div><strong>Produk dititipkan</strong><small>Produsen ke toko mitra</small></div>
          <ArrowRight size={18} className="hero-route-arrow" aria-hidden="true"/>
        </Link>
      </div>
    </div></section>
    <section className="container section paths"><div className="section-title"><h2>Temukan mitra yang kamu butuhkan</h2><p>Satu usaha bisa menitipkan produk sekaligus menerima titipan.</p></div>
      <div className="path-grid">
        <Link className="path-card" to="/umkm?position=retailer"><PackageOpen/><div><h3>Punya produk?</h3><p>Cari toko yang menerima titipan di wilayah tujuanmu.</p></div><ArrowRight className="path-arrow"/></Link>
        <Link className="path-card" to="/umkm?position=producer"><Store/><div><h3>Punya toko?</h3><p>Temukan produsen lokal dengan produk yang sesuai untuk tokomu.</p></div><ArrowRight className="path-arrow"/></Link>
      </div>
      <LandingOpportunities/>
    </section>
    <section className="container section find-band"><div><h2>Jelajahi usaha di sekitarmu</h2><p>Buka peta untuk melihat usaha yang membagikan titik perkiraan lokasinya.</p></div><Link className="button outline" to="/peta"><MapPin size={18}/>Buka Peta UMKM<ArrowRight size={16}/></Link></section>
    <section className="container section"><div className="section-title"><h2>Cara kerja titip jual</h2></div><div className="steps">
      <article><Handshake/><h3>Temukan mitra</h3><p>Lihat profil usaha dan produk yang ditawarkan untuk kemitraan.</p></article>
      <article><PackageOpen/><h3>Sepakati dan kirim</h3><p>Produsen dan toko menyepakati harga, jadwal setoran, serta ketentuan retur sebelum barang dikirim.</p></article>
      <article><ShoppingBag/><h3>Catat dan cocokkan</h3><p>Produk sendiri dan titipan bisa masuk satu struk. Hak produsen dan bagian toko dihitung terpisah.</p></article>
    </div><Link className="text-link" to="/cara-kerja">Pelajari konsinyasi <ArrowRight size={16}/></Link></section>
    <section className="demo-section" id="demo-kasir" aria-labelledby="demo-title" tabIndex={-1}>
      <div className="container demo-grid">
        <div className="demo-copy">
          <h2 id="demo-title">Satu struk, hak tiap mitra tetap jelas.</h2>
          <p>Dalam simulasi ini, Kedai Sore menjual kopi sendiri dan brownies titipan Bu Rina. Ubah jumlah brownies untuk melihat bagaimana total penjualan dan bagian tiap pihak berubah.</p>
          <Link className="text-link" to="/cara-kerja">Pelajari alur titip jual <ArrowRight size={17} aria-hidden="true"/></Link>
        </div>
        <ReceiptDemo/>
      </div>
    </section>
    <section className="container section operating-section">
      <div className="section-title"><h2>Pantau kerja sama setelah barang dikirim</h2><p>Setiap penjualan menghubungkan stok, hak produsen, dan bagian toko.</p></div>
      <div className="operating-grid">
        <div className="editor"><h3>Persediaan dan kesepakatan</h3><p>Catat penerimaan, pantau selisih atau retur, dan cek batch menjelang kedaluwarsa.</p>
          <Link className="text-link" to="/app/stok/kedaluwarsa">Peringatan kedaluwarsa <ArrowRight size={16}/></Link>
          <Link className="text-link" to="/app/kemitraan/kondisi">Kondisi kemitraan <ArrowRight size={16}/></Link>
        </div>
        <div className="editor"><h3>Laporan dan kebutuhan berikutnya</h3><p>Gunakan AI untuk membuat draf stok awal atau meninjau laporan. Ajukan tambahan pasokan saat produk dibutuhkan.</p>
          <Link className="text-link" to="/app/ai">Asisten Lokama <ArrowRight size={16}/></Link>
          <Link className="text-link" to="/app/pasokan">Permintaan pasokan <ArrowRight size={16}/></Link>
        </div>
      </div>
      <div className="find-band"><div><h2>Simulasikan rencana ekspansi</h2><p>Susun target dan anggaran, lalu catat hasil penjajakan dengan calon mitra modal simulasi.</p></div>
        <Link className="button outline" to="/ekspansi">Lihat peluang ekspansi <ArrowRight size={16}/></Link>
      </div>
    </section>
    <section className="container section final-cta"><h2>Daftarkan usahamu di Lokama</h2><Link className="button light" to="/daftar">Mulai buat profil <ArrowRight size={17}/></Link></section>
  </>;
}

const info = {
  'cara-kerja': { title:'Cara kerja konsinyasi', text:'Produsen menitipkan produk di toko mitra. Kepemilikan produk tetap pada produsen sampai produk terjual.', entries:[['Temukan mitra','Cari produsen atau toko melalui direktori dan katalog.'],['Sepakati ketentuan','Diskusikan harga, bagian toko, jadwal setoran, pengiriman, dan retur.'],['Catat penjualan','Pisahkan hak produsen dan bagian toko ketika barang terjual.']] },
  tentang: { title:'Tentang Lokama', text:'Lokama membantu UMKM membangun saluran penjualan melalui kemitraan titip jual.', entries:[['Produsen','Temukan toko untuk menempatkan produk.'],['Toko','Temukan produk lokal yang sesuai dengan kebutuhan tokomu.']] },
  privasi: { title:'Privasi profil usaha', text:'Profil usaha disimpan privat sampai kamu memublikasikannya.', entries:[['Data direktori','Nama, kota, kategori, deskripsi, dan kemampuan kemitraan tampil saat profil diterbitkan.'],['Lokasi perkiraan','Titik perkiraan hanya muncul jika kamu mengisinya dan profil dipublikasikan.']] },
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
    {Object.keys(info).map(name=><Route key={name} path={name} element={<InfoPage name={name as keyof typeof info}/>}/>)}
    <Route path="masuk" element={<AuthPage mode="login"/>}/>
    <Route path="daftar" element={<AuthPage mode="register"/>}/>
    <Route path="lupa-kata-sandi" element={<AuthPage mode="recovery"/>}/>
    <Route path="atur-kata-sandi" element={<AuthPage mode="password"/>}/>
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
    <Route path="mitra-modal/diskusi" element={<CapitalArea/>}/>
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
