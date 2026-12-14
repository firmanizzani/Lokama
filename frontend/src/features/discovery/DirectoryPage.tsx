import { type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Box,
  Check,
  ChevronDown,
  Handshake,
  Layers,
  MapPin,
  Search,
  SlidersHorizontal,
  Store,
  Tag,
  Users,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, type Business } from '../../shared/lib/api';
import { categoryLabel, fallbackCategories, useCategories } from '../../shared/lib/categories';
import { shopIllustration } from '../../shared/lib/public-visuals';
import { CatalogImage } from '../../shared/components/Media';
import { BrowseStatus } from '../../shared/components/BrowseStatus';
import { AddedDate } from '../../shared/components/AddedDate';
import './directory.css';

type DirectoryBusiness = Business & {
  product_count: number;
  partner_count: number;
  open_for_partnership: boolean;
};

const positions = [
  { value: '', label: 'Semua UMKM', Icon: Store },
  { value: 'producer', label: 'Mencari Mitra Titip Jual', Icon: Handshake },
  { value: 'retailer', label: 'Menerima Produk Titipan', Icon: Box },
];

function DirectoryCard({ business }: { business: DirectoryBusiness }) {
  return (
    <article className="directory-card">
      <CatalogImage
        kind="profile"
        imageID={business.image_id}
        className="directory-cover"
        illustrationLabel
        alt={`Foto usaha ${business.name}`}
        fallback={
          <>
            <img
              src={shopIllustration(business)}
              width={760}
              height={504}
              alt=""
              loading="lazy"
            />
            <small className="illustration-label">Ilustrasi</small>
          </>
        }
      />
      <div className="directory-card-body">
        <span className="directory-category">
          <Tag
            size={16}
            aria-hidden="true"
          />
          {categoryLabel(business.category)}
        </span>
        <h2>{business.name}</h2>
        <p className="directory-city">
          <MapPin
            size={17}
            aria-hidden="true"
          />
          {business.city}
        </p>
        <p className="directory-description">
          {business.description ||
            'Kenali produk dan peluang kerja sama usaha ini melalui profilnya.'}
        </p>
        <span
          className={
            business.open_for_partnership ? 'directory-status is-open' : 'directory-status'
          }
        >
          {business.open_for_partnership ? (
            <Check
              size={16}
              aria-hidden="true"
            />
          ) : (
            <Store
              size={16}
              aria-hidden="true"
            />
          )}
          {business.open_for_partnership ? 'Terbuka untuk kemitraan' : 'Profil usaha publik'}
        </span>
        <AddedDate value={business.created_at} />
        <div className="directory-card-footer">
          <div className="directory-card-stats">
            <span>
              <Box
                size={19}
                aria-hidden="true"
              />
              {business.product_count ?? '—'} produk
            </span>
            <span>
              <Users
                size={19}
                aria-hidden="true"
              />
              {business.partner_count ?? '—'} mitra aktif
            </span>
          </div>
          <Link
            className="directory-profile"
            to={'/umkm/' + business.slug}
            aria-label={`Lihat profil ${business.name}`}
          >
            Lihat Profil{' '}
            <ArrowRight
              size={17}
              aria-hidden="true"
            />
          </Link>
        </div>
      </div>
    </article>
  );
}

export function Directory() {
  const [params, setParams] = useSearchParams();
  const query = params.toString();
  const result = useQuery({
    queryKey: ['discovery', 'businesses', query],
    queryFn: ({ signal }) => api<DirectoryBusiness[]>('/businesses?' + query, { signal }),
  });
  const cities = useQuery({
    queryKey: ['discovery', 'cities'],
    queryFn: ({ signal }) =>
      api<string[]>('/discovery/cities', { signal }).then((result) => result.data),
    staleTime: 60000,
  });
  const { data: categories } = useCategories();
  const city = params.get('city') || '';
  const cityChoices = cities.data ?? [];
  const cityOptions = city && !cityChoices.includes(city) ? [city, ...cityChoices] : cityChoices;
  const mapParams = new URLSearchParams(params);
  mapParams.delete('cursor');
  mapParams.delete('sort');
  const hasFilters = ['q', 'city', 'position', 'category'].some((key) => params.has(key));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) {
      if (String(value).trim()) next.set(key, String(value).trim());
    }
    setParams(next);
  }
  function positionLink(position: string) {
    const next = new URLSearchParams(params);
    next.delete('cursor');
    if (position) next.set('position', position);
    else next.delete('position');
    return '/umkm' + (next.size ? '?' + next : '');
  }
  function page(cursor?: string) {
    const next = new URLSearchParams(params);
    if (cursor) next.set('cursor', cursor);
    else next.delete('cursor');
    setParams(next);
  }
  return (
    <section className="container section directory-page">
      <header className="directory-intro">
        <h1>Jelajahi UMKM</h1>
        <p>
          Temukan UMKM lokal, kenali produknya, dan bangun peluang kolaborasi yang saling
          menguntungkan.
        </p>
      </header>
      <form
        className="directory-filters"
        key={query}
        onSubmit={submit}
        aria-label="Pencarian dan filter UMKM"
        onChange={(event) => {
          if (event.target instanceof HTMLSelectElement) event.currentTarget.requestSubmit();
        }}
      >
        <div className="directory-search">
          <label>
            <Search
              size={24}
              aria-hidden="true"
            />
            <span className="sr-only">Cari UMKM, produk, atau kota</span>
            <input
              name="q"
              defaultValue={params.get('q') || ''}
              placeholder="Cari UMKM, produk, atau kota..."
              maxLength={100}
            />
          </label>
          <button
            className="button primary"
            type="submit"
          >
            <Search
              size={20}
              aria-hidden="true"
            />
            Cari
          </button>
        </div>
        <div className="directory-filter-row">
          <nav
            className="directory-positions"
            aria-label="Kemampuan kemitraan UMKM"
          >
            {positions.map(({ value, label, Icon }) => (
              <Link
                key={value}
                to={positionLink(value)}
                aria-current={(params.get('position') || '') === value ? 'page' : undefined}
              >
                <Icon
                  size={19}
                  aria-hidden="true"
                />
                {label}
              </Link>
            ))}
            <Link
              to={'/peta' + (mapParams.size ? '?' + mapParams : '')}
              title="Temukan UMKM terdekat melalui peta"
            >
              <MapPin
                size={19}
                aria-hidden="true"
              />
              Terdekat
            </Link>
          </nav>
          <input
            type="hidden"
            name="position"
            value={params.get('position') || ''}
          />
          <div className="directory-selects">
            <label className="directory-filter-pill">
              <Layers
                size={19}
                aria-hidden="true"
              />
              <span className="sr-only">Kategori usaha</span>
              <select
                name="category"
                defaultValue={params.get('category') || ''}
              >
                <option value="">Semua kategori</option>
                {(categories?.length ? categories : fallbackCategories).map((category) => (
                  <option
                    key={category.code}
                    value={category.code}
                  >
                    {category.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={15}
                aria-hidden="true"
              />
            </label>
            <label className="directory-filter-pill">
              <MapPin
                size={19}
                aria-hidden="true"
              />
              <span className="sr-only">Kota</span>
              <select
                name="city"
                defaultValue={city}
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
            <label className="directory-filter-pill">
              <SlidersHorizontal
                size={19}
                aria-hidden="true"
              />
              <span className="sr-only">Urutkan UMKM</span>
              <select
                name="sort"
                defaultValue={params.get('sort') || ''}
              >
                <option value="">Urutkan: A–Z</option>
                <option value="newest">Urutkan: Terbaru</option>
              </select>
              <ChevronDown
                size={15}
                aria-hidden="true"
              />
            </label>
          </div>
        </div>
      </form>
      <div className="directory-results-heading">
        <p aria-live="polite">
          {result.isPending
            ? 'Memuat UMKM…'
            : result.isError
              ? 'Hasil belum tersedia'
              : `Menampilkan ${result.data?.data.length ?? 0} UMKM`}
        </p>
        {hasFilters && (
          <button
            type="button"
            className="text-link"
            onClick={() => setParams({})}
          >
            Reset filter
          </button>
        )}
      </div>
      <BrowseStatus
        loading={result.isPending}
        error={result.error}
        empty={result.data?.data.length === 0}
        retry={() => void result.refetch()}
      >
        <div className="directory-grid">
          {result.data?.data.map((business) => (
            <DirectoryCard
              key={business.slug}
              business={business}
            />
          ))}
        </div>
        <div className="actions pager directory-pager">
          {params.has('cursor') && (
            <button
              type="button"
              className="button outline"
              onClick={() => page()}
            >
              Halaman awal
            </button>
          )}
          {result.data?.meta.next_cursor && (
            <button
              type="button"
              className="button outline"
              onClick={() => page(result.data?.meta.next_cursor)}
            >
              Halaman berikutnya{' '}
              <ArrowRight
                size={17}
                aria-hidden="true"
              />
            </button>
          )}
        </div>
      </BrowseStatus>
    </section>
  );
}
