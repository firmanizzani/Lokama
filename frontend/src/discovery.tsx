import { publicImages, shopIllustration } from './public-visuals';
import { CatalogImage } from './media';
import { lazy, type FormEvent, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, MapPin, Search, SlidersHorizontal, Store } from 'lucide-react';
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
    {(data?.length ? data : fallbackCategories).map(category=><option key={category.code} value={category.code}>{category.label}</option>)}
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

function BrowseCover({ kind, imageID, source, name }: {
  kind: 'profile' | 'product'; imageID?: string | null; source: string; name: string;
}) {
  return <CatalogImage kind={kind} imageID={imageID} className="browse-cover"
    alt={(kind === 'profile' ? 'Foto usaha ' : 'Foto produk ') + name}
    fallback={<><img src={source} width={760} height={504} alt="" loading="lazy" decoding="async"/><small className="illustration-label">Ilustrasi</small></>}/>;
}

function BrowseLayout({ mode, children }: { mode: 'business' | 'product'; children: ReactNode }) {
  const [params, setParams] = useSearchParams();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) {
      if (String(value).trim()) next.set(key, String(value).trim());
    }
    const owner = params.get('business');
    if (owner) next.set('business', owner);
    setParams(next);
  }
  const positions = [{ label: 'Semua UMKM', value: '' }, { label: 'Produsen', value: 'producer' }, { label: 'Toko penerima', value: 'retailer' }];
  function linkFor(position: string) {
    const next = new URLSearchParams(params);
    next.delete('cursor');
    if (position) next.set('position', position); else next.delete('position');
    return '/umkm' + (next.size ? '?' + next : '');
  }

  return <div className="browse-layout">
    <form className="browse-filters" onSubmit={submit} key={params.toString()} aria-label="Pencarian dan filter">
      <div className="browse-search">
        <label><Search size={20} aria-hidden="true"/><span className="sr-only">Pencarian</span>
          <input name="q" maxLength={100} defaultValue={params.get('q') || ''} placeholder={mode === 'business' ? 'Cari UMKM, produk, kota' : 'Cari produk atau usaha'}/>
        </label>
        <button className="button primary" type="submit">Cari</button>
      </div>
      {mode === 'business' && <nav className="browse-roles" aria-label="Jenis UMKM">{positions.map(({ label, value }) =>
        <Link key={value} aria-current={(params.get('position') || '') === value ? 'page' : undefined} to={linkFor(value)}>{label}</Link>,
      )}</nav>}
      <div className="browse-sidebar">
        <div className="browse-filter-title"><SlidersHorizontal size={17} aria-hidden="true"/><h2>Filter {mode === 'business' ? 'usaha' : 'produk'}</h2></div>
        <CategorySelect name="category" defaultValue={params.get('category') || ''}/>
        {mode === 'business' && <>
          <input type="hidden" name="position" value={params.get('position') || ''}/>
          <label>Kota<input name="city" maxLength={70} defaultValue={params.get('city') || ''} placeholder="Semua kota"/></label>
        </>}
        <div className="actions"><button className="button outline" type="submit">Terapkan</button>
          {params.size > 0 && <button className="button ghost" type="button" onClick={() => setParams({})}>Reset</button>}</div>
      </div>
    </form>
    <div className="browse-results">{children}</div>
  </div>;
}


export function BusinessCard({ business, illustrated = false }: { business: Business; illustrated?: boolean }) {
  return <Link to={'/umkm/' + business.slug} className={'result-card' + (illustrated ? ' browse-card' : '')}>
    {illustrated
      ? <BrowseCover kind="profile" imageID={business.image_id} source={shopIllustration(business)} name={business.name}/>
      : <CatalogImage kind="profile" imageID={business.image_id} className="result-icon" fallback={<Store size={24} aria-hidden="true"/>}/>}
    <div className="result-content"><h2>{business.name}</h2>
      <p className="result-meta"><MapPin size={15} aria-hidden="true"/>{business.city} · {categoryLabel(business.category)}</p>
      {!illustrated && business.description && <p>{business.description}</p>}
      <div className="tags">{business.supplies_products && <span>Produsen</span>}{business.accepts_consignment && <span>Toko penerima</span>}</div>
    </div>
    {!illustrated && <ArrowRight size={19} className="result-arrow" aria-hidden="true"/>}
  </Link>;
}


export function useDirectory(params:URLSearchParams) {
  const query=params.toString();
  return useQuery({queryKey:['discovery','businesses',query],queryFn:({signal})=>api<Business[]>('/businesses?'+query,{signal})});
}

export function Directory() {
  const [params] = useSearchParams();
  const result = useDirectory(params);
  return <section className="container section browse-page">
    <div className="page-intro browse-intro"><div><h1>Jelajahi UMKM</h1><p>Temukan produsen dan toko di seluruh Indonesia yang terbuka untuk kemitraan titip jual.</p></div>
      <Link className="button outline" to={'/peta?' + params}><MapPin size={17} aria-hidden="true"/> Buka peta</Link></div>
    <BrowseLayout mode="business">
      <BrowseStatus error={result.error} loading={result.isPending} empty={result.data?.data.length === 0} retry={() => void result.refetch()}>
        <p className="browse-summary">{result.data?.data.length || 0} usaha di halaman ini</p>
        <div className="results browse-cards">{result.data?.data.map(business => <BusinessCard key={business.slug} business={business} illustrated/>)}</div>
        <Pager next={result.data?.meta.next_cursor}/>
      </BrowseStatus>
    </BrowseLayout>
  </section>;
}


function useCatalog(params: URLSearchParams) {
  const query=params.toString();
  return useQuery({queryKey:['discovery','catalog',query],queryFn:({signal})=>api<Product[]>('/products/public?'+query,{signal})});
}

function ProductCards({ products }: { products: Product[] }) {
  return <div className="results browse-cards">{products.map(product => <Link to={'/umkm/' + product.business_slug} className="result-card browse-card" key={product.id}>
    <BrowseCover kind="product" imageID={product.image_id} name={product.name}
      source={product.category === 'makanan' ? publicImages.food : publicImages.consignment}/>
    <div className="result-content"><h2>{product.name}</h2><p>{product.business_name}</p>
      <div className="tags"><span>{categoryLabel(product.category)}</span><span>{product.unit}</span></div>
    </div>
  </Link>)}</div>;
}

export function Catalog() {
  const [params] = useSearchParams();
  const result = useCatalog(params);
  return <section className="container section browse-page">
    <div className="page-intro browse-intro"><div><h1>Katalog produk</h1><p>Lihat produk yang ditawarkan produsen untuk kerja sama titip jual.</p></div>
      <Link className="button outline" to="/umkm"><Store size={17} aria-hidden="true"/> Jelajahi UMKM</Link></div>
    <BrowseLayout mode="product">
      <BrowseStatus error={result.error} loading={result.isPending} empty={result.data?.data.length === 0} retry={() => void result.refetch()}>
        <p className="browse-summary">{result.data?.data.length || 0} produk di halaman ini</p>
        <ProductCards products={result.data?.data || []}/><Pager next={result.data?.meta.next_cursor}/>
      </BrowseStatus>
    </BrowseLayout>
  </section>;
}


export function BusinessDetail() {
  const {slug=''}=useParams();
  const business=useQuery({queryKey:['discovery','detail',slug],queryFn:({signal})=>api<Business>('/businesses/'+encodeURIComponent(slug),{signal}).then(r=>r.data)});
  const products=useCatalog(new URLSearchParams({business:slug}));
  return <section className="container section detail-page">
    <Link className="text-link" to="/umkm"><ArrowLeft size={17}/> Direktori UMKM</Link>
    <BrowseStatus loading={business.isPending} error={business.error} empty={false} retry={()=>void business.refetch()}>
      {business.data&&<><div className="page-intro business-photo-lead"><BrowseCover kind="profile" imageID={business.data.image_id} source={shopIllustration(business.data)} name={business.data.name}/><div><h1>{business.data.name}</h1><p><MapPin size={16}/>{business.data.city} · {categoryLabel(business.data.category)}</p>
      <p>{business.data.description}</p><div className="tags">{business.data.supplies_products&&<span>Produsen</span>}{business.data.accepts_consignment&&<span>Toko penerima</span>}</div></div></div>
      <div className="actions"><Link className="button primary" to={'/app/kemitraan?'+new URLSearchParams({target:slug,position:business.data.accepts_consignment?'producer':'retailer'})}>Ajukan kemitraan <ArrowRight size={16}/></Link></div>
      <h2 className="workspace-heading">Produk untuk kemitraan</h2>
      <BrowseStatus loading={products.isPending} error={products.error} empty={products.data?.data.length===0} retry={()=>void products.refetch()}>
        <ProductCards products={products.data?.data||[]}/>
        {products.data?.meta.next_cursor&&<Link className="text-link" to={'/produk?'+new URLSearchParams({business:slug})}>Lihat seluruh katalog <ArrowRight size={16}/></Link>}
      </BrowseStatus><ReportBusinessForm slug={slug}/></>}
    </BrowseStatus>
  </section>;
}
