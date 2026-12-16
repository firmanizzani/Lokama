import { productIllustration, shopIllustration } from '../../shared/lib/public-visuals';
import { CatalogImage } from '../../shared/components/Media';
import { lazy, type FormEvent, type ReactNode, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  ChevronDown,
  LayoutGrid,
  List,
  Map,
  MapPin,
  Package,
  Phone,
  Search,
  SlidersHorizontal,
  Store,
  Tag,
  User,
} from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api, money, type Business, type Product } from '../../shared/lib/api';
import { AddedDate } from '../../shared/components/AddedDate';
import { fallbackCategories, useCategories, categoryLabel } from '../../shared/lib/categories';
import { BrowseStatus } from '../../shared/components/BrowseStatus';
import { CategorySelect } from '../../shared/components/CategorySelect';
import { useSession } from '../auth/session';
import './business-detail.css';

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
  imageURL,
  source,
  name,
  priority = false,
}: {
  kind: 'profile' | 'product';
  imageID?: string | null;
  imageURL?: string | null;
  source: string;
  name: string;
  priority?: boolean;
}) {
  return (
    <CatalogImage
      kind={kind}
      imageID={imageID}
      imageURL={imageURL}
      priority={priority}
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
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) {
      if (String(value).trim()) next.set(key, String(value).trim());
    }
    const owner = params.get('business');
    if (owner) next.set('business', owner);
    const cityParam = params.get('city');
    if (cityParam) next.set('city', cityParam);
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
    ? []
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
            <Search
              size={15}
              aria-hidden="true"
            />
            Cari
          </button>
        </div>
        {!productMode && (
          <nav
            className="browse-roles"
            aria-label="Jenis UMKM"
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
        )}
        <div className={mobileFilterOpen ? 'browse-sidebar is-open' : 'browse-sidebar'}>
          <div className="browse-filter-title">
            <SlidersHorizontal
              size={17}
              aria-hidden="true"
            />
            <h2>Filter {productMode ? 'produk' : 'usaha'}</h2>
            <button
              type="button"
              className="browse-filter-toggle"
              aria-expanded={mobileFilterOpen}
              aria-label={mobileFilterOpen ? 'Tutup filter' : 'Buka filter'}
              onClick={() => setMobileFilterOpen((v) => !v)}
            >
              <span>{mobileFilterOpen ? 'Tutup' : 'Buka'}</span>
              <ChevronDown
                size={15}
                aria-hidden="true"
              />
            </button>
          </div>
          <div className="browse-sidebar-body">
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
          imageURL={business.image_url}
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
  const cities = useQuery({
    queryKey: ['discovery', 'cities'],
    queryFn: ({ signal }) =>
      api<string[]>('/discovery/cities', { signal }).then((res) => res.data),
    staleTime: 60000,
    enabled: sortable,
  });
  const selectedCity = params.get('city') || '';
  const cityChoices = cities.data ?? [];
  const cityOptions =
    selectedCity && !cityChoices.includes(selectedCity)
      ? [selectedCity, ...cityChoices]
      : cityChoices;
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
          <>
            <label className="browse-sort-pill">
              <MapPin
                size={16}
                aria-hidden="true"
              />
              <span className="sr-only">Kota usaha</span>
              <select
                value={selectedCity}
                onChange={(event) => {
                  const next = new URLSearchParams(params);
                  next.delete('cursor');
                  if (event.target.value) next.set('city', event.target.value);
                  else next.delete('city');
                  setParams(next);
                }}
              >
                <option value="">Semua kota</option>
                {cityOptions.map((city) => (
                  <option
                    key={city}
                    value={city}
                  >
                    {city}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={15}
                aria-hidden="true"
              />
            </label>
            <label className="browse-sort-pill">
              <ArrowUpDown
                size={16}
                aria-hidden="true"
              />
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
                <option value="">Urutkan</option>
                <option value="newest">Terbaru</option>
                <option value="oldest">Terlama</option>
                <option value="name">A–Z</option>
              </select>
              <ChevronDown
                size={15}
                aria-hidden="true"
              />
            </label>
          </>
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
            imageURL={product.image_url}
            name={product.name}
            source={productIllustration(product.name, product.category)}
          />
          <div className="result-content">
            <div className="browse-card-top">
              <div className="tags">
                <span>{categoryLabel(product.category)}</span>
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
        {businessSlug && (
          <Link
            className="button outline"
            to={'/umkm/' + encodeURIComponent(businessSlug)}
          >
            <Store
              size={17}
              aria-hidden="true"
            />{' '}
            Lihat profil usaha
          </Link>
        )}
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
  const productCount = products.data?.data.length ?? 0;
  const hasCoordinates =
    business.data?.public_latitude != null && business.data?.public_longitude != null;

  return (
    <section className="container section detail-page">
      <div className="biz-detail-topbar">
        <Link
          className="biz-detail-back"
          to="/umkm"
        >
          <ArrowLeft
            size={15}
            aria-hidden="true"
          />
          <span>Direktori UMKM</span>
        </Link>
      </div>

      <BrowseStatus
        loading={business.isPending}
        error={business.error}
        empty={false}
        retry={() => void business.refetch()}
      >
        {business.data && (
          <>
            <article className="biz-detail-hero">
              <div className="biz-detail-media">
                <BrowseCover
                  kind="profile"
                  imageID={business.data.image_id}
                  imageURL={business.data.image_url}
                  source={shopIllustration(business.data)}
                  name={business.data.name}
                  priority
                />
                {(business.data.supplies_products || business.data.accepts_consignment) && (
                  <div className="biz-detail-role-badges">
                    {business.data.supplies_products && (
                      <span className="biz-detail-role-badge is-producer">
                        <Package
                          size={12}
                          aria-hidden="true"
                        />
                        Produsen
                      </span>
                    )}
                    {business.data.accepts_consignment && (
                      <span className="biz-detail-role-badge is-retailer">
                        <Store
                          size={12}
                          aria-hidden="true"
                        />
                        Toko Penerima
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="biz-detail-main">
                <div className="biz-detail-meta-top">
                  {business.data.category && (
                    <span className="biz-detail-cat">
                      <Tag
                        size={13}
                        aria-hidden="true"
                      />
                      {categoryLabel(business.data.category)}
                    </span>
                  )}
                  <span className="biz-detail-city">
                    <MapPin
                      size={14}
                      aria-hidden="true"
                    />
                    {business.data.city}
                  </span>
                </div>

                <h1>{business.data.name}</h1>
                {business.data.description && (
                  <p className="biz-detail-desc">{business.data.description}</p>
                )}

                <dl className="biz-detail-specs">
                  <div>
                    <dt>
                      <MapPin
                        size={13}
                        aria-hidden="true"
                      />
                      Alamat usaha
                    </dt>
                    <dd>
                      {business.data.public_street_address
                        ? `${business.data.public_street_address}, ${business.data.city}`
                        : business.data.city}
                    </dd>
                  </div>
                  <div>
                    <dt>
                      <User
                        size={13}
                        aria-hidden="true"
                      />
                      Nama pemilik
                    </dt>
                    <dd>{ownerName || <span className="biz-detail-muted">Belum diisi</span>}</dd>
                  </div>
                  <div>
                    <dt>
                      <Phone
                        size={13}
                        aria-hidden="true"
                      />
                      Nomor telepon
                    </dt>
                    <dd>
                      {ownerPhone ? (
                        <a
                          className="biz-detail-phone"
                          href={
                            'tel:' +
                            (ownerPhone.startsWith('62') ? '+' : '') +
                            ownerPhone.replace(/[^+\d]/g, '')
                          }
                        >
                          {ownerPhone}
                        </a>
                      ) : contact.isFetching ? (
                        <span className="biz-detail-muted">Memuat kontak…</span>
                      ) : (
                        <span className="biz-detail-muted">Tidak ditampilkan</span>
                      )}
                    </dd>
                  </div>
                </dl>

                <div className="biz-detail-actions">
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
                    <span>Ajukan Kemitraan</span>
                    <ArrowRight
                      size={16}
                      aria-hidden="true"
                    />
                  </Link>
                  {hasCoordinates && (
                    <Link
                      className="button outline"
                      to={'/peta?' + new URLSearchParams({ q: business.data.name })}
                    >
                      <Map
                        size={15}
                        aria-hidden="true"
                      />
                      <span>Lihat di Peta</span>
                    </Link>
                  )}
                </div>
              </div>
            </article>

            <section
              className="biz-detail-catalog"
              aria-labelledby="biz-catalog-heading"
            >
              <div className="biz-detail-catalog-head">
                <div>
                  <div className="biz-detail-catalog-title">
                    <h2 id="biz-catalog-heading">Katalog {business.data.name}</h2>
                    {!products.isPending && productCount > 0 && (
                      <span className="biz-detail-count">{productCount} produk</span>
                    )}
                  </div>
                  <p>Daftar produk lokal yang tersedia untuk katalog publik dan titip jual.</p>
                </div>
              </div>

              <BrowseStatus
                loading={products.isPending}
                error={products.error}
                empty={products.data?.data.length === 0}
                retry={() => void products.refetch()}
              >
                <ProductCards products={products.data?.data || []} />
              </BrowseStatus>
            </section>

            <div className="biz-detail-footer">
              <ReportBusinessForm slug={slug} />
            </div>
          </>
        )}
      </BrowseStatus>
    </section>
  );
}
