import { type FormEvent, useRef, useState, lazy } from 'react';
import { ArrowLeft, ArrowRight, LogOut, Package, Settings, Store } from 'lucide-react';
import { Link, NavLink, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, money, type OwnedBusiness, type Product } from './api';
import { supabase, useAccount, useSession } from './session';
import { Notice } from './app';
import { CategorySelect } from './discovery';
import { TradeWorkspace } from './trade';
import { SalesWorkspace, type SalesSection } from './pos';
import { ExceptionsWorkspace, type ExceptionSection } from './exceptions';
import type { InsightSection } from './insights';
const InsightWorkspace = lazy(() => import('./insights').then(m => ({default:m.InsightWorkspace})));
const ExpansionWorkspace = lazy(() => import('./expansion').then(m => ({default:m.ExpansionWorkspace})));
const NotificationsWorkspace = lazy(() => import('./platform').then(m => ({default:m.NotificationsWorkspace})));

type Mode = 'login' | 'register' | 'recovery' | 'password';
const authCopy = {
  login: ['Masuk ke Lokama','Akses profil usaha dan katalogmu.','Masuk'],
  register: ['Daftar UMKM','Buat akun pengelola untuk mulai mengisi profil usaha.','Buat akun'],
  recovery: ['Lupa kata sandi?','Minta tautan pemulihan untuk alamat email akunmu.','Kirim tautan'],
  password: ['Atur kata sandi baru','Gunakan kata sandi yang mudah kamu ingat dan sulit ditebak.','Simpan kata sandi'],
};
const errorText = (error: unknown) => error instanceof Error ? error.message : 'Permintaan gagal. Coba lagi.';

function safeTarget(value: string|null) {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '/app';
  const parsed = new URL(value, window.location.origin);
  return parsed.origin === window.location.origin && /^\/(?:app(?:\/|$)|onboarding$|umkm\/|ekspansi\/|diskusi\/|mitra-modal(?:\/|$)|admin$)/.test(parsed.pathname)
    ? parsed.pathname + parsed.search : '/app';
}

export function AuthPage({mode}: {mode: Mode}) {
  const { session, loading, recovery, finishRecovery } = useSession();
  const [search]=useSearchParams();
  const navigate=useNavigate();
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const [title,subtitle,button]=authCopy[mode];
  const target=safeTarget(search.get('next'));

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase || (mode==='password'&&!recovery)) return;
    const form=new FormData(e.currentTarget);
    const email=String(form.get('email')||'').trim();
    const password=String(form.get('password')||'');
    setPending(true); setError(''); setMessage('');
    try {
      if (mode==='recovery') {
        await supabase.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+'/atur-kata-sandi'});
        setMessage('Jika alamat email terdaftar, tautan pemulihan akan dikirim.');
      } else if (mode==='password') {
        const {error}=await supabase.auth.updateUser({password});
        if (error) throw new Error('Kata sandi belum dapat diperbarui. Coba minta tautan baru.');
        finishRecovery();
        navigate('/app',{replace:true});
      } else if (mode==='login') {
        const {error}=await supabase.auth.signInWithPassword({email,password});
        if (error) throw new Error('Gagal masuk. Periksa email, kata sandi, dan status verifikasi email.');
        navigate(target,{replace:true});
      } else {
        const {data,error}=await supabase.auth.signUp({email,password,options:{emailRedirectTo:window.location.origin+'/app'}});
        if (error) throw new Error('Pendaftaran belum berhasil. Periksa email dan pastikan kata sandi minimal 8 karakter.');
        if (data.session) navigate('/app',{replace:true});
        else setMessage('Periksa kotak masuk dan buka tautan verifikasi untuk melanjutkan.');
      }
    } catch(error) { setError(errorText(error)); }
    finally { setPending(false); }
  }

  if (session && recovery && mode!=='password') return <Navigate to="/atur-kata-sandi" replace/>;
  if (session && (mode==='login'||mode==='register')) return <Navigate to={target} replace/>;
  return <section className="container section auth-page"><div className="auth-aside">
    <Store size={37}/><p>Bangun saluran penjualan baru melalui kemitraan titip jual.</p><Link to="/umkm">Lihat direktori <ArrowRight size={17}/></Link>
  </div><div className="auth-form">
    <h1>{title}</h1><p>{subtitle}</p>
    {!supabase && <Notice error>Konfigurasi layanan akun belum tersedia.</Notice>}
    {mode==='password'&&!loading&&!recovery&&<Notice error>Tautan pemulihan tidak aktif. Minta tautan baru untuk melanjutkan.</Notice>}
    {message && <Notice>{message}</Notice>}{error && <Notice error>{error}</Notice>}
    <form className="form-stack" onSubmit={submit}>
      {mode!=='password' && <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>}
      {mode!=='recovery' && <label>Kata sandi<input name="password" type="password" autoComplete={mode==='login'?'current-password':'new-password'} required minLength={mode==='login'?1:8}/></label>}
      {mode==='login'&&<Link className="text-link" to="/lupa-kata-sandi">Lupa kata sandi?</Link>}
      <button className="button primary" type="submit" disabled={!supabase||loading||pending||(mode==='password'&&!recovery)}>{pending?'Memproses…':button}<ArrowRight size={17}/></button>
    </form>
    {mode==='login'?<p>Baru di Lokama? <Link to="/daftar">Daftar UMKM</Link> · <Link to="/mitra-modal">Akun simulasi</Link></p>:<Link className="text-link" to="/masuk"><ArrowLeft size={16}/> Kembali ke masuk</Link>}
  </div></section>;
}

function ProfileForm({ business, token, userID }: { business?: OwnedBusiness; token: string; userID: string }) {
  const query=useQueryClient();
  const navigate=useNavigate();
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const requestKey=useRef({payload:'',key:''});

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form=new FormData(e.currentTarget);
    const core={name:String(form.get('name')).trim(),city:String(form.get('city')).trim(),description:String(form.get('description')).trim(),supplies_products:form.has('producer'),accepts_consignment:form.has('retailer')};
    if (!core.supplies_products&&!core.accepts_consignment) {setError('Pilih minimal satu jenis kemitraan.');return;}
    setPending(true);setError('');setMessage('');
    try {
      if (business) {
        const latitude=String(form.get('latitude')||'').trim(), longitude=String(form.get('longitude')||'').trim();
        if (Boolean(latitude)!==Boolean(longitude)) throw new Error('Isi kedua koordinat atau kosongkan keduanya.');
        const body={...core,category:form.get('category'),expected_version:business.version,public_latitude:latitude?Number(latitude):null,public_longitude:longitude?Number(longitude):null};
        await api('/businesses/me',{method:'PATCH',body,token});
        setMessage('Profil usaha tersimpan.');
      } else {
        const payload=JSON.stringify(core);
        if (requestKey.current.payload!==payload) requestKey.current={payload,key:crypto.randomUUID()};
        await api('/businesses',{method:'POST',body:core,token,key:requestKey.current.key});
      }
      await Promise.all([query.invalidateQueries({queryKey:['account',userID]}),query.invalidateQueries({queryKey:['discovery']})]);
      if(!business) navigate('/app',{replace:true});
    } catch(error) {setError(errorText(error));}
    finally {setPending(false);}
  }

  return <form className="form-stack editor" onSubmit={save}>
    <div className="form-grid"><label>Nama usaha<input name="name" required minLength={2} maxLength={90} defaultValue={business?.name}/></label>
    <label>Kota atau kabupaten<input name="city" required minLength={2} maxLength={70} defaultValue={business?.city}/></label></div>
    <label>Deskripsi usaha<textarea name="description" maxLength={500} rows={4} defaultValue={business?.description}/></label>
    <fieldset><legend>Jenis kemitraan</legend><label className="check"><input name="producer" type="checkbox" defaultChecked={business?.supplies_products}/> Menitipkan produk ke toko</label>
    <label className="check"><input name="retailer" type="checkbox" defaultChecked={business?.accepts_consignment}/> Menerima titipan dari produsen</label></fieldset>
    {business&&<><CategorySelect name="category" defaultValue={business.category||'lainnya'} optional={false}/>
      <fieldset><legend>Titik perkiraan lokasi publik</legend><p>Kosongkan keduanya untuk menyembunyikan titik dari peta. Gunakan titik umum di sekitar wilayah usaha.</p>
      <div className="form-grid"><label>Lintang<input name="latitude" type="number" min={-11.5} max={6.1} step="any" defaultValue={business.public_latitude??''}/></label>
      <label>Bujur<input name="longitude" type="number" min={94.8} max={141.2} step="any" defaultValue={business.public_longitude??''}/></label></div></fieldset>
    </>}
    {error&&<Notice error>{error}</Notice>}{message&&<Notice>{message}</Notice>}
    <button className="button primary" type="submit" disabled={pending}>{pending?'Menyimpan…':business?'Simpan profil':'Simpan profil privat'}</button>
  </form>;
}

function ProductEditor({product,token,close}: {product?: Product;token:string;close:()=>void}) {
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');
  const query=useQueryClient();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields=new FormData(e.currentTarget);
    const body={name:fields.get('name'),sku:fields.get('sku'),unit:fields.get('unit'),category:fields.get('category'),price_amount:Number(fields.get('price_amount')),visibility:fields.get('visibility'),expected_version:product?.version||0};
    setError('');setPending(true);
    try {
      await api(product?'/products/'+product.id:'/products',{method:product?'PATCH':'POST',token,body});
      await Promise.all([query.invalidateQueries({queryKey:['own-products']}),query.invalidateQueries({queryKey:['discovery']})]);
      close();
    } catch(error) {setError(errorText(error));}
    finally {setPending(false);}
  }
  return <form className="form-stack editor" onSubmit={submit}>
    <div className="form-grid"><label>Nama produk<input name="name" required minLength={2} maxLength={90} defaultValue={product?.name}/></label>
    <label>SKU<input name="sku" required maxLength={40} defaultValue={product?.sku}/></label></div>
    <div className="form-grid"><CategorySelect name="category" defaultValue={product?.category||'lainnya'} optional={false}/><label>Satuan<input name="unit" maxLength={20} placeholder="Contoh kotak" required defaultValue={product?.unit}/></label></div>
    <div className="form-grid"><label>Harga jual sendiri (Rp)<input name="price_amount" type="number" required min={0} max={1000000000} step={1} defaultValue={product?.price_amount}/></label>
    <label>Visibilitas<select name="visibility" defaultValue={product?.visibility||'private'}><option value="private">Privat</option><option value="public">Tampilkan di katalog mitra</option></select></label></div>
    {error&&<Notice error>{error}</Notice>}
    <div className="actions"><button className="button primary" disabled={pending}>Simpan produk</button><button className="button outline" type="button" onClick={close}>Batal</button></div>
  </form>;
}

function Products({ token, userID }: {token:string;userID:string}) {
  const [selected,setSelected]=useState<Product|null|undefined>();
  const [cursor,setCursor]=useState('');
  const [archiving,setArchiving]=useState('');
  const [error,setError]=useState('');
  const query=useQueryClient();
  const products=useQuery({queryKey:['own-products',userID,cursor],queryFn:({signal})=>api<Product[]>('/products?'+new URLSearchParams({cursor}),{token,signal})});
  async function archive(product:Product) {
    if (!window.confirm('Arsipkan '+product.name+' dari katalog aktif?')) return;
    setArchiving(product.id);setError('');
    try {
      await api('/products/'+product.id+'/archive',{method:'POST',token,body:{expected_version:product.version}});
      await Promise.all([query.invalidateQueries({queryKey:['own-products']}),query.invalidateQueries({queryKey:['discovery']})]);
    } catch(error) {setError(errorText(error));}
    finally {setArchiving('');}
  }
  return <>
    <div className="page-intro compact"><h1>Produk sendiri</h1><p>Kelola produk milik usahamu dan pilih yang boleh muncul di katalog mitra.</p><Link className="text-link" to="/app/produk/impor">Impor banyak produk</Link></div>
    {selected!==undefined?<ProductEditor key={selected?.id||'new'} product={selected||undefined} token={token} close={()=>setSelected(undefined)}/>:<button className="button primary" onClick={()=>setSelected(null)}>Tambah produk</button>}
    {products.isPending&&<Notice>Memuat produk…</Notice>}{(products.isError||error)&&<Notice error>{error||errorText(products.error)}</Notice>}
    {products.data?.data.length===0&&<Notice>Belum ada produk di halaman ini.</Notice>}
    <div className="workspace-list">{products.data?.data.map(p=><article key={p.id}>
      <div><h2>{p.name}</h2><p>{p.sku} · {p.unit} · {money.format(p.price_amount??0)}</p></div>
      <span>{p.archived?'Diarsipkan':p.visibility==='public'?'Publik':'Privat'}</span>
      {!p.archived&&<div className="actions"><button className="button outline" onClick={()=>setSelected(p)}>Edit</button><button className="button ghost" disabled={archiving===p.id} onClick={()=>void archive(p)}>Arsipkan</button></div>}
    </article>)}</div>
    <div className="actions">{cursor&&<button className="button outline" onClick={()=>setCursor('')}>Halaman awal</button>}{products.data?.meta.next_cursor&&<button className="button outline" onClick={()=>setCursor(products.data!.meta.next_cursor!)}>Halaman berikutnya</button>}</div>
  </>;
}

export function AccountArea({section}: {section:'onboarding'|'home'|'products'|'settings'|'opportunities'|'partnerships'|'stock'|'shipments'|SalesSection|ExceptionSection|InsightSection|'expansion'|'notifications'}) {
  const {session,loading,recovery}=useSession();
  const account=useAccount();
  const query=useQueryClient();
  const location=useLocation();
  const [error,setError]=useState('');
  const [publishing,setPublishing]=useState(false);

  if (loading) return <div className="container section"><Notice>Memuat sesi akun…</Notice></div>;
  if (recovery) return <Navigate to="/atur-kata-sandi" replace/>;
  if (!session) return <Navigate to={'/masuk?'+new URLSearchParams({next:location.pathname+location.search})} replace/>;
  const token=session.access_token;
  if (account.isPending) return <div className="container section"><Notice>Memuat profil…</Notice></div>;
  if (account.isError) return <div className="container section"><Notice error>{errorText(account.error)}</Notice><button className="button outline" onClick={()=>void account.refetch()}>Coba lagi</button> <button className="button ghost" onClick={()=>void supabase?.auth.signOut()}>Keluar</button></div>;
  const business=account.data.business;
  const userID=session.user.id;
  if (account.data.role==='capital_partner') return <Navigate to="/mitra-modal" replace/>;
  if (account.data.role==='admin') return <Navigate to="/admin" replace/>;
  if (!business&&section!=='onboarding') return <Navigate to="/onboarding" replace/>;
  if (business&&section==='onboarding') return <Navigate to="/app" replace/>;
  if (!business) return <section className="container section editor-page"><div className="page-intro compact"><h1>Buat profil usaha</h1><p>Profilmu tersimpan privat sampai kamu memilih untuk menerbitkannya.</p></div><ProfileForm token={token} userID={userID}/></section>;

  async function publish() {
    if(!business) return;
    const makePublic=business.visibility==='private';
    if(!window.confirm(makePublic?'Publikasikan profil ini agar tampil di direktori?':'Sembunyikan profil usaha dari direktori dan peta?')) return;
    setPublishing(true);setError('');
    try {
      await api('/businesses/me/'+(makePublic?'publish':'hide'),{method:'POST',token,body:{expected_version:business.version}});
      await Promise.all([query.invalidateQueries({queryKey:['account',userID]}),query.invalidateQueries({queryKey:['discovery']})]);
    } catch(error) {setError(errorText(error));}
    finally {setPublishing(false);}
  }

  return <section className="container section workspace">
    <aside className="workspace-nav"><strong>{business.name}</strong>
      <nav aria-label="Ruang kerja"><NavLink end to="/app"><Store size={17}/>Ringkasan</NavLink><NavLink to="/app/produk"><Package size={17}/>Produk</NavLink><NavLink to="/app/kasir">Kasir</NavLink><NavLink to="/app/stok">Persediaan</NavLink><NavLink to="/app/peluang">Peluang usaha</NavLink><NavLink to="/app/kemitraan">Kemitraan</NavLink><NavLink to="/app/konsinyasi/pengiriman">Pengiriman</NavLink><NavLink to="/app/konsinyasi/retur">Retur</NavLink><NavLink to="/app/konsinyasi/rekonsiliasi">Rekonsiliasi</NavLink><NavLink to="/app/setoran">Tagihan dan setoran</NavLink><NavLink to="/app/laporan">Laporan</NavLink><NavLink to="/app/stok/kedaluwarsa">Kedaluwarsa</NavLink><NavLink to="/app/kemitraan/kondisi">Kondisi kemitraan</NavLink><NavLink to="/app/kemitraan/rekomendasi">Rekomendasi</NavLink><NavLink to="/app/pasokan">Permintaan pasokan</NavLink><NavLink to="/app/ai">Asisten Lokama</NavLink><NavLink to="/app/ekspansi">Ekspansi simulasi</NavLink><NavLink to="/app/notifikasi">Notifikasi</NavLink><NavLink to="/app/pengaturan"><Settings size={17}/>Profil usaha</NavLink></nav>
      <button className="button ghost" onClick={()=>void supabase?.auth.signOut()}><LogOut size={16}/> Keluar</button>
    </aside>
    <div className="workspace-main">
      {section==='expansion'?<ExpansionWorkspace token={token} accountID={userID}/>:section==='notifications'?<NotificationsWorkspace token={token} accountID={userID}/>:section==='reports'||section==='expiry'||section==='health'||section==='recommendations'||section==='supply'||section==='assistant'||section==='import'?<InsightWorkspace section={section} token={token} accountID={userID}/>:section==='returns'||section==='reconciliation'||section==='corrections'?<ExceptionsWorkspace section={section} token={token} accountID={userID}/>:section==='cashier'||section==='sales'||section==='receipt'||section==='settlement'?<SalesWorkspace section={section} token={token} accountID={userID}/>:section==='products'?<Products token={token} userID={userID}/>:section==='opportunities'||section==='partnerships'||section==='stock'||section==='shipments'?<TradeWorkspace section={section} token={token} accountID={userID}/>:section==='settings'?
        <><div className="page-intro compact"><h1>Profil usaha</h1><p>Atur informasi yang kamu bagikan ke calon mitra.</p></div><ProfileForm key={business.id} token={token} userID={userID} business={business}/></>:
        <><div className="page-intro compact"><h1>Ringkasan usaha</h1><p>Kelola profil dan produk {business.name}.</p></div><div className="editor">
        <h2>Visibilitas profil</h2><p>{business.visibility==='public'?'Profil tampil di direktori UMKM.':'Profil tersimpan privat.'}</p>
        {error&&<Notice error>{error}</Notice>}<div className="actions">
        <button className="button primary" onClick={()=>void publish()} disabled={publishing}>{business.visibility==='public'?'Sembunyikan profil':'Publikasikan profil'}</button>
        {business.visibility==='public'&&<Link className="button outline" to={'/umkm/'+business.slug}>Buka profil publik</Link>}
        </div></div></>}
    </div>
  </section>;
}
