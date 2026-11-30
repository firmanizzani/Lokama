import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpRight, BarChart3, Bell, ChevronDown, ChevronRight, Handshake, LayoutDashboard,
  LogOut, Package, PanelLeft, ReceiptText, Settings, ShoppingCart, Sparkles, Store, TrendingUp, Truck, Wallet, Warehouse, type LucideIcon,
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { api, money, type OwnedBusiness } from './api';
import { Notice } from './app';
import { supabase, useAccount, useSession } from './session';

type Destination = {title:string;path:string};
type NavigationItem = Destination & { icon:LucideIcon; sections?: Destination[] };

const groups: {title:string;items:NavigationItem[]}[] = [
  {title:'Penjualan',items:[
    {title:'Ringkasan',path:'/app',icon:LayoutDashboard},
    {title:'Kasir',path:'/app/kasir',icon:ShoppingCart},
    {title:'Riwayat transaksi',path:'/app/kasir/riwayat',icon:ReceiptText,sections:[
      {title:'Riwayat dan struk',path:'/app/kasir/riwayat'},
      {title:'Koreksi',path:'/app/kasir/koreksi'},
    ]},
  ]},
  {title:'Inventori',items:[
    {title:'Produk',path:'/app/produk',icon:Package,sections:[
      {title:'Produk sendiri',path:'/app/produk'},
      {title:'Impor produk',path:'/app/produk/impor'},
    ]},
    {title:'Persediaan',path:'/app/stok',icon:Warehouse,sections:[
      {title:'Stok dan batch',path:'/app/stok'},
      {title:'Kedaluwarsa',path:'/app/stok/kedaluwarsa'},
      {title:'Rekonsiliasi',path:'/app/konsinyasi/rekonsiliasi'},
    ]},
  ]},
  {title:'Kemitraan',items:[
    {title:'Kemitraan',path:'/app/kemitraan',icon:Handshake,sections:[
      {title:'Pengajuan',path:'/app/kemitraan'},
      {title:'Peluang',path:'/app/peluang'},
      {title:'Rekomendasi',path:'/app/kemitraan/rekomendasi'},
      {title:'Kondisi mitra',path:'/app/kemitraan/kondisi'},
    ]},
    {title:'Konsinyasi',path:'/app/konsinyasi/pengiriman',icon:Truck,sections:[
      {title:'Pengiriman',path:'/app/konsinyasi/pengiriman'},
      {title:'Retur',path:'/app/konsinyasi/retur'},
      {title:'Pasokan',path:'/app/pasokan'},
    ]},
    {title:'Setoran',path:'/app/setoran',icon:Wallet,sections:[
      {title:'Terbitkan tagihan',path:'/app/setoran'},
      {title:'Riwayat tagihan',path:'/app/setoran#riwayat-setoran'},
    ]},
  ]},
  {title:'Analisis & Pertumbuhan',items:[
    {title:'Laporan',path:'/app/laporan',icon:BarChart3,sections:[
      {title:'Ringkasan penjualan',path:'/app/laporan'},
      {title:'Rincian penjualan',path:'/app/laporan#rincian-laporan'},
    ]},
    {title:'Asisten AI',path:'/app/ai',icon:Sparkles},
    {title:'Ekspansi',path:'/app/ekspansi',icon:TrendingUp,sections:[
      {title:'Rencana ekspansi',path:'/app/ekspansi'},
      {title:'Diskusi simulasi',path:'/app/ekspansi#diskusi-ekspansi'},
    ]},
  ]},
];

const navigation=groups.flatMap(group=>group.items);

function resolveEntry(location:ReturnType<typeof useLocation>) {
  const {pathname,search,hash}=location;
  if(pathname==='/app/notifikasi') return {parent:null,entry:{title:'Notifikasi',path:pathname}};
  if(pathname==='/app/pengaturan') return {parent:null,entry:{title:'Pengaturan',path:pathname}};
  let current={parent:navigation[0],entry:navigation[0] as Destination};
  for(const parent of navigation){
    for(const entry of parent.sections??[parent]){
      const [path,fragment]=entry.path.split('#');
      const matches=pathname===path || (path!=='/app'&&pathname.startsWith(path+'/'));
      if(matches&&(!fragment||hash==='#'+fragment)&&entry.path.length>=current.entry.path.length){
        current={parent,entry};
      }
    }
  }
  if(pathname==='/app/ai'&&new URLSearchParams(search).get('mode')==='record'){
    return {parent:current.parent,entry:{title:'AI Pencatatan',path:'/app/ai?mode=record'}};
  }
  return current;
}

export function WorkspaceHeaderActions() {
  const {session}=useSession();
  const account=useAccount();
  const location=useLocation();
  const menu=useRef<HTMLDetailsElement>(null);
  const [error,setError]=useState('');
  const [pending,setPending]=useState(false);
  useEffect(()=>{ if(menu.current)menu.current.open=false; },[location]);

  async function signOut(){
    setError('');
    setPending(true);
    try {
      const result=await supabase?.auth.signOut();
      if(result?.error)setError('Belum bisa keluar. Coba lagi.');
    } finally {setPending(false);}
  }

  if(!session||account.data?.role!=='business_manager'){
    return <Link className="button ghost" to="/umkm">Direktori UMKM <ArrowUpRight size={16} aria-hidden="true"/></Link>;
  }
  return <div className="workspace-account-actions">
    <Link className="icon-button workspace-bell" to="/app/notifikasi" title="Notifikasi" aria-label="Notifikasi"
      aria-current={location.pathname==='/app/notifikasi'?'page':undefined}><Bell size={19} aria-hidden="true"/></Link>
    <details ref={menu} className="workspace-account" onBlur={event=>{
      if(!event.currentTarget.contains(event.relatedTarget))event.currentTarget.open=false;
    }} onKeyDown={event=>{
      if(event.key==='Escape'&&event.currentTarget.open){
        event.currentTarget.open=false;
        event.currentTarget.querySelector('summary')?.focus();
      }
    }}>
      <summary className="button outline" aria-label="Menu akun"><span className="workspace-account-initial" aria-hidden="true">
        {(account.data.business?.name||session.user.email||'L').trim().charAt(0).toLocaleUpperCase('id-ID')}
      </span><span>Akun</span><ChevronDown size={14} aria-hidden="true"/></summary>
      <div className="workspace-account-links">
        <Link to="/app/pengaturan"><Settings size={16} aria-hidden="true"/> Profil usaha</Link>
        <Link to="/umkm"><Store size={16} aria-hidden="true"/> Direktori UMKM</Link>
        <button type="button" disabled={pending} onClick={()=>void signOut()}><LogOut size={16} aria-hidden="true"/> Keluar</button>
        {error&&<Notice error>{error}</Notice>}
      </div>
    </details>
  </div>;
}

export function WorkspaceFrame({business,children}:{business:OwnedBusiness;children:ReactNode}) {
  const location=useLocation();
  const {parent,entry}=resolveEntry(location);
  const menu=useRef<HTMLButtonElement>(null);
  const [open,setOpen]=useState(false);
  useEffect(()=>setOpen(false),[location.pathname,location.search,location.hash]);
  useEffect(()=>{
    if(!location.hash)return;
    const target=document.getElementById(location.hash.slice(1));
    if(!target)return;
    target.scrollIntoView({block:'start'});
    target.focus({preventScroll:true});
  },[location.hash,location.pathname]);

  return <section className="workspace simple-workspace" onKeyDown={event=>{
    if(event.key==='Escape'&&open){setOpen(false);menu.current?.focus();}
  }}>
    <aside className="workspace-nav" aria-label="Navigasi usaha">
      <div className="workspace-identity">
        <span className="workspace-avatar" aria-hidden="true">{business.name.trim().charAt(0).toLocaleUpperCase('id-ID')||'L'}</span>
        <div><strong>{business.name}</strong><small>{business.city}</small></div>
        <button className="button outline workspace-toggle" ref={menu} type="button" aria-expanded={open} aria-controls="workspace-links"
          aria-label={open?'Tutup menu usaha':'Buka menu usaha'} onClick={()=>setOpen(!open)}>
          <PanelLeft size={17} aria-hidden="true"/><span>Menu</span><ChevronDown size={13} aria-hidden="true"/>
        </button>
      </div>
      <div className={open?'workspace-links open':'workspace-links'} id="workspace-links">
        <nav aria-label="Menu usaha">
          {groups.map(group=><div className="simple-nav-group" role="group" aria-label={group.title} key={group.title}>
            <p className="simple-nav-label" aria-hidden="true">{group.title}</p>
            {group.items.map(({title,path,icon:Icon})=><Link className="workspace-nav-entry" key={path} to={path}
              aria-current={parent?.path===path?(location.pathname===path?'page':'location'):undefined}
              onClick={()=>setOpen(false)}><Icon size={17} aria-hidden="true"/><span>{title}</span></Link>)}
          </div>)}
        </nav>
      </div>
    </aside>
    <div className="workspace-main" id="workspace-content" tabIndex={-1}>
      <div className="workspace-breadcrumb" aria-label="Lokasi halaman">
        <span>{parent?.title||'Akun'}</span>
        {parent?.title!==entry.title&&<><ChevronRight size={14} aria-hidden="true"/><span>{entry.title}</span></>}
      </div>
      {parent?.sections&&<nav className="workspace-section-nav" aria-label={'Bagian '+parent.title}>
        {parent.sections.map(section=><Link key={section.path} to={section.path}
          aria-current={entry.path===section.path?'page':undefined}>{section.title}</Link>)}
      </nav>}
      {children}
    </div>
  </section>;
}

type OverviewData = {
  own_sales:number; consignment_gross:number; retailer_share:number;
  sales_count:number; period_start:string; period_end:string;
};

const dateLabel=new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',timeZone:'UTC'});
const dateDisplay=(value:string)=>dateLabel.format(new Date(value+'T00:00:00Z'));

const shortcuts=[
  {title:'Kelola persediaan',description:'Cek stok sendiri dan barang titipan.',path:'/app/stok',icon:Warehouse},
  {title:'Lihat kemitraan',description:'Pantau pengajuan dan kesepakatan aktif.',path:'/app/kemitraan',icon:Handshake},
  {title:'Tagihan dan setoran',description:'Periksa kewajiban serta pembayaran.',path:'/app/setoran',icon:Wallet},
];

export function WorkspaceOverview({business,token,accountID,publishing,error,onPublish}:{
  business:OwnedBusiness;token:string;accountID:string;publishing:boolean;error:string;onPublish:()=>void;
}) {
  const summary=useQuery({queryKey:['trade',accountID,'/reports/summary'],
    queryFn:({signal})=>api<OverviewData>('/reports/summary',{token,signal}).then(response=>response.data)});
  const data=summary.data;
  const metrics=[
    ['Penjualan sendiri',data?money.format(data.own_sales):'—'],
    ['Penjualan titipan',data?money.format(data.consignment_gross):'—'],
    ['Bagian toko dari titipan',data?money.format(data.retailer_share):'—'],
    ['Transaksi tercatat',data?new Intl.NumberFormat('id-ID').format(data.sales_count):'—'],
  ];
  const isPublic=business.visibility==='public';

  return <>
    <div className="page-intro compact overview-title">
      <div><h1>Ringkasan usaha</h1><p>Pantau penjualan, stok, dan kemitraan {business.name}.</p></div>
      <Link className="button primary" to="/app/kasir"><ShoppingCart size={17} aria-hidden="true"/> Buka kasir</Link>
    </div>
    <section className="overview-metrics" aria-labelledby="overview-metrics-title" aria-busy={summary.isPending}>
      <div className="overview-section-heading">
        <div><h2 id="overview-metrics-title">Penjualan toko</h2><p>{data?dateDisplay(data.period_start)+' – '+dateDisplay(data.period_end):'Periode laporan'}</p></div>
        <Link className="text-link" to="/app/laporan">Lihat laporan <ArrowUpRight size={15} aria-hidden="true"/></Link>
      </div>
      <dl>{metrics.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {summary.isError&&<div className="overview-feedback"><Notice error>Ringkasan penjualan belum dapat dimuat.</Notice>
        <button className="button outline" type="button" onClick={()=>void summary.refetch()}>Coba lagi</button></div>}
    </section>
    <div className="overview-grid">
      <section className="overview-panel" aria-labelledby="overview-shortcuts-title">
        <h2 id="overview-shortcuts-title">Operasional usaha</h2>
        <div className="overview-shortcuts">{shortcuts.map(({title,description,path,icon:Icon})=><Link key={path} to={path}>
          <Icon size={21} aria-hidden="true"/><div><strong>{title}</strong><small>{description}</small></div>
          <ChevronRight size={17} aria-hidden="true"/>
        </Link>)}</div>
      </section>
      <section className="overview-panel overview-profile" aria-labelledby="overview-profile-title">
        <div className="overview-section-heading"><h2 id="overview-profile-title">Profil usaha</h2><span className={isPublic?'status-pill positive':'status-pill'}>{isPublic?'Publik':'Privat'}</span></div>
        <p>{isPublic?'Profilmu dapat ditemukan di direktori UMKM.':'Terbitkan profil agar calon mitra dapat menemukan usahamu.'}</p>
        {error&&<Notice error>{error}</Notice>}
        <div className="actions">
          <button className="button outline" type="button" onClick={onPublish} disabled={publishing}>
            {publishing?'Menyimpan…':isPublic?'Sembunyikan profil':'Publikasikan profil'}
          </button>
          {isPublic?<Link className="text-link" to={'/umkm/'+business.slug}>Buka profil publik <ArrowUpRight size={15} aria-hidden="true"/></Link>:
            <Link className="text-link" to="/app/pengaturan">Edit profil</Link>}
        </div>
      </section>
    </div>
  </>;
}
