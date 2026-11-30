import { lazy, type FormEvent, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, MapPin, Package, Search, Store } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api, type Business, type Product } from './api';
import { Notice } from './app';
const ReportBusinessForm = lazy(() => import('./platform').then(m => ({default:m.ReportBusinessForm})));

type Category = { code: string; label: string };
const fallbackCategories: Category[] = [
  {code:'makanan',label:'Makanan'},{code:'minuman',label:'Minuman'},
  {code:'kerajinan',label:'Kerajinan'},{code:'fesyen',label:'Fesyen'},
  {code:'rumah-tangga',label:'Rumah Tangga'},{code:'lainnya',label:'Lainnya'},
];
function useCategories() {
  return useQuery({queryKey:['discovery','categories'],queryFn:({signal})=>api<Category[]>('/categories',{signal}).then(r=>r.data),staleTime:600_000});
}
function categoryLabel(code?:string) {
  return fallbackCategories.find(cat=>cat.code===code)?.label || 'Lainnya';
}

export function CategorySelect({name,defaultValue='',optional=true}: {name:string;defaultValue?:string;optional?:boolean}) {
  const {data}=useCategories();
  return <label>Kategori<select name={name} defaultValue={defaultValue} required={!optional}>
    {optional&&<option value="">Semua kategori</option>}
    {(data||fallbackCategories).map(category=><option key={category.code} value={category.code}>{category.label}</option>)}
  </select></label>;
}

export function DiscoverFilters({mode='business'}:{mode?:'business'|'product'}) {
  const [search,setSearch]=useSearchParams();
  function filter(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const next=new URLSearchParams();
    new FormData(e.currentTarget).forEach((value,key)=>{if(String(value).trim())next.set(key,String(value).trim());});
    const owner=search.get('business');
    if(owner)next.set('business',owner);
    setSearch(next);
  }
  return <form key={search.toString().replace(/(^|&)cursor=[^&]*/,'')} className="filter-bar" onSubmit={filter} role="search">
    <label className="filter-search">Pencarian<input name="q" maxLength={100} placeholder={mode==='product'?'Cari produk atau produsen':'Cari usaha, produk, atau kota'} defaultValue={search.get('q')||''}/></label>
    {mode==='business'&&<><label>Kota<input name="city" maxLength={70} placeholder="Semua kota" defaultValue={search.get('city')||''}/></label>
    <label>Jenis mitra<select name="position" defaultValue={search.get('position')||''}><option value="">Semua jenis</option><option value="producer">Produsen</option><option value="retailer">Toko penerima</option></select></label></>}
    <CategorySelect name="category" defaultValue={search.get('category')||''}/>
    <div className="actions"><button type="submit" className="button primary"><Search size={16}/> Cari</button>
    {search.size>0&&<button className="button ghost" type="button" onClick={()=>setSearch({})}>Reset</button>}</div>
  </form>;
}

export function BrowseStatus({error,loading,empty,retry,children}: {error:Error|null;loading:boolean;empty:boolean;retry:()=>void;children:ReactNode}) {
  if(loading) return <Notice>Memuat hasil…</Notice>;
  if(error)return <><Notice error>{error.message}</Notice><button type="button" className="button outline" onClick={retry}>Coba lagi</button></>;
  if(empty)return <Notice>Belum ada hasil. Coba ubah pencarian atau filter.</Notice>;
  return <>{children}</>;
}

function Pager({next}:{next?:string}) {
  const [params,setParams]=useSearchParams();
  function move(cursor?:string) {
    const values=new URLSearchParams(params);
    if(cursor)values.set('cursor',cursor);else values.delete('cursor');
    setParams(values);
  }
  return <div className="actions pager">{params.has('cursor')&&<button className="button outline" onClick={()=>move()}>Halaman awal</button>}
  {next&&<button className="button outline" onClick={()=>move(next)}>Halaman berikutnya <ArrowRight size={16}/></button>}</div>;
}

export function BusinessCard({business}: {business: Business}) {
  return <Link to={'/umkm/'+business.slug} className="result-card">
    <span className="result-icon"><Store size={24}/></span>
    <div className="result-content"><h2>{business.name}</h2><p className="result-meta"><MapPin size={15}/>{business.city} · {categoryLabel(business.category)}</p>
    {business.description&&<p>{business.description}</p>}
    <div className="tags">{business.supplies_products&&<span>Produsen</span>}{business.accepts_consignment&&<span>Toko penerima</span>}</div></div><ArrowRight size={19} className="result-arrow"/>
  </Link>;
}

export function useDirectory(params:URLSearchParams) {
  const query=params.toString();
  return useQuery({queryKey:['discovery','businesses',query],queryFn:({signal})=>api<Business[]>('/businesses?'+query,{signal})});
}

export function Directory() {
  const [params]=useSearchParams();
  const result=useDirectory(params);
  return <section className="container section">
    <div className="page-intro"><h1>Direktori UMKM</h1><p>Temukan produsen dan toko yang terbuka untuk kemitraan titip jual.</p><Link className="text-link" to={'/peta?'+params}><MapPin size={17}/> Buka di peta</Link></div>
    <DiscoverFilters/>
    <BrowseStatus error={result.error} loading={result.isPending} empty={result.data?.data.length===0} retry={()=>void result.refetch()}>
      <div className="results">{result.data?.data.map(b=><BusinessCard key={b.slug} business={b}/>)}</div>
      <Pager next={result.data?.meta.next_cursor}/>
    </BrowseStatus>
  </section>;
}

function useCatalog(params: URLSearchParams) {
  const query=params.toString();
  return useQuery({queryKey:['discovery','catalog',query],queryFn:({signal})=>api<Product[]>('/products/public?'+query,{signal})});
}

function ProductCards({products}: {products:Product[]}) {
  return <div className="results">{products.map(p=><Link to={'/umkm/'+p.business_slug} className="result-card" key={p.id}>
  <span className="result-icon"><Package size={24}/></span><div className="result-content"><h2>{p.name}</h2><p>{p.business_name}</p><div className="tags"><span>{categoryLabel(p.category)}</span><span>{p.unit}</span></div></div><ArrowRight size={19} className="result-arrow"/></Link>)}</div>;
}

export function Catalog() {
  const [params]=useSearchParams();
  const result=useCatalog(params);
  return <section className="container section">
    <div className="page-intro"><h1>Katalog produk</h1><p>Lihat produk yang ditawarkan produsen untuk kerja sama titip jual.</p></div>
    <DiscoverFilters mode="product"/>
    <BrowseStatus error={result.error} loading={result.isPending} empty={result.data?.data.length===0} retry={()=>void result.refetch()}>
      <ProductCards products={result.data?.data||[]}/><Pager next={result.data?.meta.next_cursor}/>
    </BrowseStatus>
  </section>;
}

export function BusinessDetail() {
  const {slug=''}=useParams();
  const business=useQuery({queryKey:['discovery','detail',slug],queryFn:({signal})=>api<Business>('/businesses/'+encodeURIComponent(slug),{signal}).then(r=>r.data)});
  const products=useCatalog(new URLSearchParams({business:slug}));
  return <section className="container section detail-page">
    <Link className="text-link" to="/umkm"><ArrowLeft size={17}/> Direktori UMKM</Link>
    <BrowseStatus loading={business.isPending} error={business.error} empty={false} retry={()=>void business.refetch()}>
      {business.data&&<><div className="page-intro"><h1>{business.data.name}</h1><p><MapPin size={16}/>{business.data.city} · {categoryLabel(business.data.category)}</p>
      <p>{business.data.description}</p><div className="tags">{business.data.supplies_products&&<span>Produsen</span>}{business.data.accepts_consignment&&<span>Toko penerima</span>}</div></div>
      <div className="actions"><Link className="button primary" to={'/app/kemitraan?'+new URLSearchParams({target:slug,position:business.data.accepts_consignment?'producer':'retailer'})}>Ajukan kemitraan <ArrowRight size={16}/></Link></div>
      <h2 className="workspace-heading">Produk untuk kemitraan</h2>
      <BrowseStatus loading={products.isPending} error={products.error} empty={products.data?.data.length===0} retry={()=>void products.refetch()}>
        <ProductCards products={products.data?.data||[]}/>
        {products.data?.meta.next_cursor&&<Link className="text-link" to={'/produk?'+new URLSearchParams({business:slug})}>Lihat seluruh katalog <ArrowRight size={16}/></Link>}
      </BrowseStatus><ReportBusinessForm slug={slug}/></>}
    </BrowseStatus>
  </section>;
}
