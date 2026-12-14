import { productIllustration, shopIllustration } from '../../shared/lib/public-visuals';
import { CatalogImage } from '../../shared/components/Media';
import { lazy, type FormEvent, type ReactNode, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  LayoutGrid,
  List,
  MapPin,
  Search,
  SlidersHorizontal,
  Store,
} from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api, money, type Business, type Product } from '../../shared/lib/api';
import { AddedDate } from '../../shared/components/AddedDate';
import { fallbackCategories, useCategories, categoryLabel } from '../../shared/lib/categories';
import { BrowseStatus } from '../../shared/components/BrowseStatus';
import { CategorySelect } from '../../shared/components/CategorySelect';
import { useSession } from '../auth/session';

const ReportBusinessForm = lazy(() =>
  import('../platform/PlatformPages').then((m) => ({ default: m.ReportBusinessForm })),
);

export function DiscoverFilters({ mode = 'business' }: { mode?: 'business' | 'product' }) {
  const [search, setSearch] = useSearchParams();
  function filter(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const next = new URLSearchParams();
    new FormData(e.currentTarget).forEach((value, key) => {
      if (String(value).trim()) next.set(key, String(value).trim());
    });
    const owner = search.get('business');
    if (owner) next.set('business', owner);
    setSearch(next);
  }
  return (
    <form
      key={search.toString().replace(/(^|&)cursor=[^&]*/, '')}
      className="filter-bar"
      onSubmit={filter}
      role="search"
    >
      <label className="filter-search">
        Pencarian
        <input
          name="q"
          maxLength={100}
          placeholder={
            mode === 'product' ? 'Cari produk atau produsen' : 'Cari usaha, produk, atau kota'
          }
          defaultValue={search.get('q') || ''}
        />
      </label>
      {mode === 'business' && (
        <>
          <label>
            Kota
            <input
              name="city"
              maxLength={70}
              placeholder="Semua kota"
              defaultValue={search.get('city') || ''}
            />
          </label>
          <label>
            Jenis mitra
            <select
              name="position"
              defaultValue={search.get('position') || ''}
            >
              <option value="">Semua jenis</option>
              <option value="producer">Produsen</option>
              <option value="retailer">Toko penerima</option>
            </select>
          </label>
        </>
      )}
      <CategorySelect
        name="category"
        defaultValue={search.get('category') || ''}
      />
      <div className="actions">
        <button
          type="submit"
          className="button primary"
        >
          <Search size={16} /> Cari
        </button>
        {search.size > 0 && (
          <button
            className="button ghost"
            type="button"
            onClick={() => setSearch({})}
          >
            Reset
          </button>
        )}
      </div>
    </form>
  );
}

function Pager({ next }: { next?: string }) {
  const [params, setParams] = useSearchParams();
  function move(cursor?: string) {
    const values = new URLSearchParams(params);
    if (cursor) values.set('cursor', cursor);
    else values.delete('cursor');
    setParams(values);
  }
  return (
    <div className="actions pager">
      {params.has('cursor') && (
        <button
          className="button outline"
          onClick={() => move()}
        >
          Halaman awal
        </button>
      )}
      {next && (
        <button
          className="button outline"
          onClick={() => move(next)}
        >
          Halaman berikutnya <ArrowRight size={16} />
        </button>
      )}
    </div>
  );
}

function BrowseCover({
  kind,
  imageID,
  source,
  name,
}: {
  kind: 'profile' | 'product';
  imageID?: string | null;
  source: string;
  name: string;
}) {
  return (
    <CatalogImage
      kind={kind}
      imageID={imageID}
      className="browse-cover"
      illustrationLabel
      alt={(kind === 'profile' ? 'Foto usaha ' : 'Foto produk ') + name}
      fallback={
        <>
          <img
            src={source}
            width={760}
            height={504}
            alt=""
            loading="lazy"
            decoding="async"
          />
          <small className="illustration-label">Ilustrasi</small>
        </>
      }
    />
  );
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
    const sort = params.get('sort');
    if (sort) next.set('sort', sort);
    setParams(next);
  }
  const productMode = mode === 'product';
  const businessSlug = params.get('business');
  const hasFilters = [...params.keys()].some((key) => key !== 'business');
  const { data: categories } = useCategories();
  const activeCategory = params.get('category') || '';
  const filterKey = productMode ? 'category' : 'position';
  const roles = productMode
    ? [
        { label: 'Semua produk', value: '' },
        { label: 'Makanan', value: 'makanan' },
        { label: 'Minuman', value: 'minuman' },
        { label: 'Kerajinan', value: 'kerajinan' },
      ]
    : [
        { label: 'Semua UMKM', value: '' },
        { label: 'Produsen', value: 'producer' },
        { label: 'Toko penerima', value: 'retailer' },
      ];
  function linkFor(value: string) {
    const next = new URLSearchParams(params);
    next.delete('cursor');
    if (value) next.set(filterKey, value);
    else next.delete(filterKey);
    const path = productMode ? '/produk' : '/umkm';
    return path + (next.size ? '?' + next : '');
  }

  return (
    <div className="browse-layout">
      <form
        className="browse-filters"
        onSubmit={submit}
        key={params.toString()}
        aria-label="Pencarian dan filter"
      >
        <div className="browse-search">
          <label>
            <Search
              size={17}
              aria-hidden="true"
            />
            <span className="sr-only">Pencarian</span>
            <input
              name="q"
              maxLength={100}
              defaultValue={params.get('q') || ''}
              placeholder={productMode ? 'Cari produk atau usaha' : 'Cari UMKM, produk, kota'}
            />
          </label>
          <button
            className="button primary"
            type="submit"
          >
            Cari
          </button>
        </div>
        <nav
          className="browse-roles"
          aria-label={productMode ? 'Kategori produk' : 'Jenis UMKM'}
        >
          {roles.map(({ label, value }) => (
            <Link
              key={value}
              aria-current={(params.get(filterKey) || '') === value ? 'page' : undefined}
              to={linkFor(value)}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="browse-sidebar">
          <div className="browse-filter-title">
            <SlidersHorizontal
              size={17}
              aria-hidden="true"
            />
            <h2>Filter {productMode ? 'produk' : 'usaha'}</h2>
          </div>
          <fieldset className="browse-category-options">
            <legend>Kategori</legend>
            <label>
              <input
                type="radio"
                name="category"
                value=""
                defaultChecked={!activeCategory}
                onChange={(e) => e.target.form?.requestSubmit()}
              />{' '}
              Semua kategori
            </label>
            {(categories?.length ? categories : fallbackCategories).map((item) => (
              <label key={item.code}>
                <input
                  type="radio"
                  name="category"
                  value={item.code}
                  defaultChecked={activeCategory === item.code}
                  onChange={(e) => e.target.form?.requestSubmit()}
                />
                {item.label}
              </label>
            ))}
          </fieldset>
          {!productMode && (
            <>
              <input
                type="hidden"
                name="position"
                value={params.get('position') || ''}
              />
              <label>
                Kota
                <input
                  name="city"
                  maxLength={70}
                  defaultValue={params.get('city') || ''}
                  placeholder="Semua kota"
                />
              </label>
            </>
          )}
          {productMode && (
            <fieldset className="browse-price-filter">
              <legend>Harga jual</legend>
              <label>
                Minimum (Rp)
                <input
                  type="number"
                  name="min_price"
                  min={0}
                  max={1000000000}
                  step={1}
                  defaultValue={params.get('min_price') || ''}
                  placeholder="0"
                />
              </label>
              <label>
                Maksimum (Rp)
                <input
                  type="number"
                  name="max_price"
                  min={1}
                  max={1000000000}
                  step={1}
                  defaultValue={params.get('max_price') || ''}
                  placeholder="Tanpa batas"
                />
              </label>
            </fieldset>
          )}
          <div className="actions">
            <button
              className="button outline"
              type="submit"
            >
              Terapkan
            </button>
            {hasFilters && (
              <button
                className="button ghost"
                type="button"
                onClick={() => setParams(businessSlug ? { business: businessSlug } : {})}
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </form>
      <div className="browse-results">{children}</div>
    </div>
  );
}

export function BusinessCard({
  business,
  illustrated = false,
}: {
  business: Business;
  illustrated?: boolean;
}) {
  return (
    <Link
      to={'/umkm/' + business.slug}
      className={'result-card' + (illustrated ? ' browse-card' : '')}
    >
      {illustrated ? (
        <BrowseCover
          kind="profile"
          imageID={business.image_id}
          source={shopIllustration(business)}
          name={business.name}
        />
      ) : (
        <CatalogImage
          kind="profile"
          imageID={business.image_id}
          className="result-icon"
          fallback={
            <Store
              size={24}
              aria-hidden="true"
            />
          }
        />
      )}
      <div className="result-content">
        <h2>{business.name}</h2>
        <p className="result-meta">
          <MapPin
            size={15}
            aria-hidden="true"
          />
          {business.city} · {categoryLabel(business.category)}
        </p>
        {!illustrated && business.description && <p>{business.description}</p>}
        <div className="tags">
          {business.supplies_products && <span>Produsen</span>}
          {business.accepts_consignment && <span>Toko penerima</span>}
        </div>
      </div>
      {!illustrated && (
        <ArrowRight
          size={19}
          className="result-arrow"
          aria-hidden="true"
        />
      )}
    </Link>
  );
}

export function useDirectory(params: URLSearchParams) {
  const query = params.toString();
  return useQuery({
    queryKey: ['discovery', 'businesses', query],
    queryFn: ({ signal }) => api<Business[]>('/businesses?' + query, { signal }),
  });
}

type BrowseView = 'grid' | 'list';

function BrowseToolbar({
  count,
  noun,
  view,
  setView,
  sortable = false,
}: {
  count: number;
  noun: string;
  view: BrowseView;
  setView: (view: BrowseView) => void;
  sortable?: boolean;
}) {
  const [params, setParams] = useSearchParams();
  return (
    <div className="browse-toolbar">
      <p className="browse-summary">
        {count} {noun} di halaman ini
      </p>
      <div className="browse-toolbar-controls">
        <div
          className="browse-view"
          role="group"
          aria-label="Tampilan hasil"
        >
          <button
            type="button"
            aria-pressed={view === 'grid'}
            onClick={() => setView('grid')}
          >
            <LayoutGrid
              size={16}
              aria-hidden="true"
            />{' '}
            Grid
          </button>
          <button
            type="button"
            aria-pressed={view === 'list'}
            onClick={() => setView('list')}
          >
            <List
              size={17}
              aria-hidden="true"
            />{' '}
            Daftar
          </button>
        </div>
        {sortable && (
          <label>
            <span className="sr-only">Urutkan produk</span>
            <select
              value={params.get('sort') || ''}
              onChange={(event) => {
                const next = new URLSearchParams(params);
                next.delete('cursor');
                if (event.target.value) next.set('sort', event.target.value);
                else next.delete('sort');
                setParams(next);
              }}
            >
              <option value="">Urutan bawaan</option>
              <option value="newest">Produk terbaru</option>
              <option value="name">Nama A–Z</option>
            </select>
          </label>
        )}
      </div>
    </div>
  );
}

function useCatalog(params: URLSearchParams) {
  const query = params.toString();
  return useQuery({
    queryKey: ['discovery', 'catalog', query],
    queryFn: ({ signal }) => api<Product[]>('/products/public?' + query, { signal }),
  });
}

function ProductCards({ products, view = 'grid' }: { products: Product[]; view?: BrowseView }) {
  return (
    <div className={'results browse-cards' + (view === 'list' ? ' browse-cards-list' : '')}>
      {products.map((product) => (
        <Link
          to={'/umkm/' + product.business_slug}
          className="result-card browse-card"
          key={product.id}
        >
          <BrowseCover
            kind="product"
            imageID={product.image_id}
            name={product.name}
            source={productIllustration(product.name, product.category)}
          />
          <div className="result-content">
            <div className="browse-card-top">
              <div className="tags">
                <span>{categoryLabel(product.category)}</span>
                <span>{product.unit}</span>
              </div>
              <AddedDate
                value={product.created_at}
                compact
              />
            </div>
            <h2>{product.name}</h2>
            <p>{product.business_name}</p>
            {product.public_price != null && (
              <p className="catalog-price">
                <strong>{money.format(product.public_price)}</strong>
                <span> / {product.unit}</span>
              </p>
            )}
          </div>
        </Link>
      ))}
    </div>
  );
}

function useBusiness(slug: string) {
  return useQuery({
    queryKey: ['discovery', 'detail', slug],
    enabled: Boolean(slug),
    queryFn: ({ signal }) =>
      api<Business>('/businesses/' + encodeURIComponent(slug), { signal }).then(
        (response) => response.data,
      ),
  });
}

export function Catalog() {
  const [params] = useSearchParams();
  const result = useCatalog(params);
  const businessSlug = params.get('business') ?? '';
  const business = useBusiness(businessSlug);
  const businessName = businessSlug ? business.data?.name : undefined;
  const [view, setView] = useState<BrowseView>('grid');
  return (
    <section className="container section browse-page">
      <div className="page-intro browse-intro">
        <div>
          <h1>{businessName ? 'Katalog ' + businessName : 'Katalog Produk'}</h1>
          <p>Lihat produk yang ditawarkan untuk kerja sama titip jual.</p>
        </div>
        <Link
          className="button outline"
          to={businessSlug ? '/umkm/' + encodeURIComponent(businessSlug) : '/umkm'}
        >
          <Store
            size={17}
            aria-hidden="true"
          />{' '}
          {businessSlug ? 'Lihat profil usaha' : 'Jelajahi UMKM'}
        </Link>
      </div>
      <BrowseLayout mode="product">
        <BrowseStatus
          error={result.error}
          loading={result.isPending}
          empty={result.data?.data.length === 0}
          retry={() => void result.refetch()}
        >
          <BrowseToolbar
            count={result.data?.data.length || 0}
            noun="produk"
            view={view}
            setView={setView}
            sortable
          />
          <ProductCards
            products={result.data?.data || []}
            view={view}
          />
          <Pager next={result.data?.meta.next_cursor} />
        </BrowseStatus>
      </BrowseLayout>
    </section>
  );
}

export function BusinessDetail() {
  const { slug = '' } = useParams();
  const { session } = useSession();
  const business = useBusiness(slug);
  const products = useCatalog(new URLSearchParams({ business: slug }));
  const contact = useQuery({
    queryKey: ['business-contact', slug, session?.user.id],
    queryFn: ({ signal }) =>
      api<Pick<Business, 'owner_name' | 'owner_phone'>>(
        '/businesses/' + encodeURIComponent(slug) + '/contact',
        { token: session?.access_token, signal },
      ).then((result) => result.data),
    enabled: Boolean(session && business.data),
    staleTime: 0,
    gcTime: 0,
  });
  const ownerName = business.data?.owner_name;
  const ownerPhone =
    (session ? contact.data?.owner_phone : undefined) || business.data?.owner_phone;
  return (
    <section className="container section detail-page">
      <Link
        className="text-link"
        to="/umkm"
      >
        <ArrowLeft size={17} /> Direktori UMKM
      </Link>
      <BrowseStatus
        loading={business.isPending}
        error={business.error}
        empty={false}
        retry={() => void business.refetch()}
      >
        {business.data && (
          <>
            <div className="page-intro business-photo-lead">
              <BrowseCover
                kind="profile"
                imageID={business.data.image_id}
                source={shopIllustration(business.data)}
                name={business.data.name}
              />
              <div>
                <h1>{business.data.name}</h1>
                <p>
                  <MapPin size={16} />
                  {business.data.city} · {categoryLabel(business.data.category)}
                </p>
                <p>{business.data.description}</p>
                <dl className="business-owner-contact">
                  <div>
                    <dt>Alamat usaha</dt>
                    <dd>
                      {business.data.public_street_address
                        ? `${business.data.public_street_address}, ${business.data.city}`
                        : business.data.city}
                    </dd>
                  </div>
                  <div>
                    <dt>Nama pemilik</dt>
                    <dd>{ownerName || 'Belum diisi'}</dd>
                  </div>
                  <div>
                    <dt>Nomor telepon</dt>
                    <dd>
                      {ownerPhone ? (
                        <a
                          href={
                            'tel:' +
                            (ownerPhone.startsWith('62') ? '+' : '') +
                            ownerPhone.replace(/[^+\d]/g, '')
                          }
                        >
                          {ownerPhone}
                        </a>
                      ) : contact.isFetching ? (
                        'Memuat kontak…'
                      ) : (
                        'Tidak ditampilkan'
                      )}
                    </dd>
                  </div>
                </dl>
                <div className="tags">
                  {business.data.supplies_products && <span>Produsen</span>}
                  {business.data.accepts_consignment && <span>Toko penerima</span>}
                </div>
              </div>
            </div>
            <div className="actions">
              <Link
                className="button primary"
                to={
                  '/app/kemitraan?' +
                  new URLSearchParams({
                    target: slug,
                    position: business.data.accepts_consignment ? 'producer' : 'retailer',
                  })
                }
              >
                Ajukan kemitraan <ArrowRight size={16} />
              </Link>
              {business.data.public_latitude != null && business.data.public_longitude != null && (
                <a
                  className="button outline"
                  href={
                    'https://www.google.com/maps/dir/?' +
                    new URLSearchParams({
                      api: '1',
                      destination: `${business.data.public_latitude},${business.data.public_longitude}`,
                    })
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={'Petunjuk arah ke ' + business.data.name + ' di Google Maps'}
                >
                  <MapPin
                    size={16}
                    aria-hidden="true"
                  />{' '}
                  Petunjuk arah
                </a>
              )}
            </div>
            <h2 className="workspace-heading">Katalog {business.data.name}</h2>
            <BrowseStatus
              loading={products.isPending}
              error={products.error}
              empty={products.data?.data.length === 0}
              retry={() => void products.refetch()}
            >
              <ProductCards products={products.data?.data || []} />
              {Boolean(products.data?.data.length) && (
                <Link
                  className="text-link"
                  to={'/produk?' + new URLSearchParams({ business: slug })}
                >
                  Lihat seluruh katalog <ArrowRight size={16} />
                </Link>
              )}
            </BrowseStatus>
            <ReportBusinessForm slug={slug} />
          </>
        )}
      </BrowseStatus>
    </section>
  );
}
