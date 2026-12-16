import { type FormEvent, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowUpDown,
  Box,
  Check,
  ChevronDown,
  Handshake,
  Layers,
  LocateFixed,
  MapPin,
  Search,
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
import { Notice } from '../../shared/components/Notice';
import './directory.css';

type DirectoryBusiness = Business & {
  product_count: number;
  partner_count: number;
  open_for_partnership: boolean;
  distance_km?: number | null;
};

const kmFormat = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });

function formatDistance(distanceKm?: number | null) {
  if (typeof distanceKm !== 'number' || !Number.isFinite(distanceKm)) return '';
  if (distanceKm < 1) return `${Math.max(50, Math.round((distanceKm * 1000) / 50) * 50)} m`;
  if (distanceKm < 10) return `${kmFormat.format(distanceKm)} km`;
  return `${Math.round(distanceKm)} km`;
}

const positions = [
  { value: '', label: 'Semua UMKM', Icon: Store },
  { value: 'producer', label: 'Menitipkan Produk', Icon: Box },
  { value: 'retailer', label: 'Menerima Titipan', Icon: Handshake },
];

function DirectoryCard({ business }: { business: DirectoryBusiness }) {
  return (
    <article className="directory-card">
      <CatalogImage
        kind="profile"
        imageID={business.image_id}
        imageURL={business.image_url}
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
        <div className="directory-card-top">
          <span className="directory-category">
            <Tag
              size={14}
              aria-hidden="true"
            />
            {categoryLabel(business.category)}
          </span>
          <AddedDate
            value={business.created_at}
            compact
          />
        </div>
        <h2>{business.name}</h2>
        <p className="directory-city">
          <MapPin
            size={17}
            aria-hidden="true"
          />
          <span>{business.city}</span>
          {business.distance_km != null && (
            <span className="directory-distance">· {formatDistance(business.distance_km)}</span>
          )}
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
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const query = params.toString();
  const isNearest = params.get('sort') === 'nearest' && params.has('lat') && params.has('lng');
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
  const hasFilters = ['q', 'city', 'position', 'category', 'sort'].some((key) => params.has(key));

  function applyNearest(lat: number, lng: number) {
    const next = new URLSearchParams(params);
    next.set('sort', 'nearest');
    next.set('lat', lat.toFixed(4));
    next.set('lng', lng.toFixed(4));
    next.delete('city');
    next.delete('cursor');
    setLocationError('');
    setParams(next);
  }

  function toggleNearest() {
    if (isNearest) {
      const next = new URLSearchParams(params);
      next.delete('sort');
      next.delete('lat');
      next.delete('lng');
      next.delete('cursor');
      setLocationError('');
      setParams(next);
      return;
    }
    if (coords) {
      applyNearest(coords.lat, coords.lng);
      return;
    }
    if (!('geolocation' in navigator)) {
      setLocationError('Browser tidak mendukung deteksi lokasi. Pilih kota secara manual.');
      return;
    }
    setLocating(true);
    setLocationError('');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextCoords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        setCoords(nextCoords);
        setLocating(false);
        applyNearest(nextCoords.lat, nextCoords.lng);
      },
      (geoError) => {
        setLocating(false);
        setLocationError(
          geoError.code === geoError.PERMISSION_DENIED
            ? 'Izin lokasi ditolak. Aktifkan izin lokasi di browser atau pilih kota secara manual.'
            : 'Lokasi belum bisa dideteksi saat ini. Coba lagi atau pilih kota secara manual.',
        );
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) {
      const cleaned = String(value).trim();
      if (cleaned) next.set(key, cleaned);
    }
    if (next.get('sort') === 'nearest' && params.get('lat') && params.get('lng')) {
      next.set('lat', params.get('lat')!);
      next.set('lng', params.get('lng')!);
    } else if (next.get('sort') === 'nearest') {
      next.delete('sort');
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
              size={17}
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
              size={16}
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
                  size={16}
                  aria-hidden="true"
                />
                {label}
              </Link>
            ))}
            <button
              type="button"
              disabled={locating}
              aria-pressed={isNearest}
              title="Urutkan UMKM dari jarak terdekat dengan lokasi Anda"
              onClick={toggleNearest}
            >
              <LocateFixed
                size={16}
                aria-hidden="true"
              />
              {locating ? 'Mencari lokasi…' : 'Terdekat'}
            </button>
          </nav>
          <input
            type="hidden"
            name="position"
            value={params.get('position') || ''}
          />
          <div className="directory-selects">
            <label className="directory-filter-pill">
              <Layers
                size={16}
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
                size={16}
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
              <ArrowUpDown
                size={16}
                aria-hidden="true"
              />
              <span className="sr-only">Urutkan UMKM</span>
              <select
                name="sort"
                defaultValue={isNearest ? 'nearest' : params.get('sort') || ''}
              >
                {isNearest && <option value="nearest">Terdekat</option>}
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
          </div>
        </div>
      </form>
      {locationError && (
        <Notice
          error
          onClose={() => setLocationError('')}
        >
          {locationError}
        </Notice>
      )}
      <div className="directory-results-heading">
        <p aria-live="polite">
          {result.isPending
            ? 'Memuat UMKM…'
            : result.isError
              ? 'Hasil belum tersedia'
              : isNearest
                ? `Menampilkan ${result.data?.data.length ?? 0} UMKM terdekat dari lokasi Anda`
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
