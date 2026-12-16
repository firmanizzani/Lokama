import { type FormEvent, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowUpDown,
  Boxes,
  CalendarDays,
  ChevronDown,
  Handshake,
  Layers,
  MapPin,
  PackageOpen,
  Search,
  Store,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../shared/lib/api';
import { AddedDate } from '../../shared/components/AddedDate';
import { fallbackCategories, useCategories } from '../../shared/lib/categories';
import { BusinessPhoto } from '../../shared/components/BusinessPhoto';
import { BrowseStatus } from '../../shared/components/BrowseStatus';
import './public-opportunities.css';

type PublicOpportunity = {
  id: string;
  seeking: 'producer' | 'retailer';
  status: string;
  title: string;
  category: string;
  region: string;
  quantity: number;
  unit: string;
  schedule: string;
  requirements: string;
  business_name?: string;
  business_slug?: string;
  business_image_id?: string | null;
  business_image_url?: string | null;
  created_at?: string;
};

const seekingTabs = [
  { id: '', label: 'Semua Peluang', Icon: Handshake },
  { id: 'producer', label: 'Mencari Produk', Icon: PackageOpen },
  { id: 'retailer', label: 'Mencari Toko', Icon: Store },
] as const;

export function PublicOpportunities() {
  const [params, setParams] = useSearchParams();
  const query = params.toString();
  const activeSeeking = params.get('seeking') || '';
  const activeCategory = params.get('category') || '';
  const activeRegion = params.get('region') || '';
  const activeSort = params.get('sort') || '';
  const activeQ = params.get('q') || '';

  const result = useQuery({
    queryKey: ['discovery', 'opportunities', query],
    queryFn: ({ signal }) => api<PublicOpportunity[]>('/opportunities?' + query, { signal }),
  });

  // Unfiltered region index so the region filter stays populated even when filtered.
  const regionIndex = useQuery({
    queryKey: ['discovery', 'opportunities', 'regions'],
    queryFn: ({ signal }) => api<PublicOpportunity[]>('/opportunities', { signal }),
    staleTime: 60_000,
  });

  const categoriesQuery = useCategories();
  const categories = categoriesQuery.data?.length ? categoriesQuery.data : fallbackCategories;

  const categoryLabels = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of categories) map.set(item.code, item.label);
    return map;
  }, [categories]);

  const regions = useMemo(() => {
    const unique = new Set<string>();
    const source = regionIndex.data?.data ?? result.data?.data ?? [];
    for (const item of source) {
      const value = item.region?.trim();
      if (value) unique.add(value);
    }
    if (activeRegion) unique.add(activeRegion);
    return Array.from(unique).sort((a, b) => a.localeCompare(b, 'id'));
  }, [regionIndex.data, result.data, activeRegion]);

  function updateParam(key: string, value: string) {
    const next = new URLSearchParams(params);
    const cleaned = value.trim();
    if (cleaned) next.set(key, cleaned);
    else next.delete(key);
    next.delete('cursor');
    setParams(next);
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next = new URLSearchParams();
    for (const key of ['q', 'category', 'region', 'seeking', 'sort'] as const) {
      const val = String(form.get(key) ?? params.get(key) ?? '').trim();
      if (val) next.set(key, val);
    }
    setParams(next);
  }

  function move(cursor?: string) {
    const next = new URLSearchParams(params);
    if (cursor) next.set('cursor', cursor);
    else next.delete('cursor');
    setParams(next);
  }

  const items = result.data?.data ?? [];
  const hasFilters = Boolean(
    activeQ || activeCategory || activeRegion || activeSeeking || activeSort,
  );

  return (
    <section className="container section opp-pub">
      <header className="opp-pub-head">
        <h1>Peluang Kemitraan</h1>
        <p>
          Temukan toko yang membuka etalase titip jual atau produsen yang mencari titik distribusi
          baru.
        </p>
      </header>

      <form
        className="opp-pub-toolbar"
        onSubmit={submitSearch}
        key={query.replace(/(^|&)cursor=[^&]*/, '')}
        role="search"
        aria-label="Cari peluang kemitraan"
      >
        <input
          type="hidden"
          name="seeking"
          value={activeSeeking}
        />

        <div className="opp-pub-search">
          <label>
            <Search
              size={16}
              aria-hidden="true"
            />
            <span className="sr-only">Cari peluang kemitraan</span>
            <input
              name="q"
              type="search"
              defaultValue={activeQ}
              maxLength={100}
              placeholder="Cari peluang (mis. brownies, kopi, kedai, camilan)..."
            />
          </label>
          <button
            className="button primary opp-pub-search-btn"
            type="submit"
          >
            <Search
              size={15}
              aria-hidden="true"
            />
            Cari
          </button>
        </div>

        <div className="opp-pub-filter-row">
          <div
            className="opp-pub-tabs"
            role="tablist"
            aria-label="Filter kebutuhan kemitraan"
          >
            {seekingTabs.map(({ id, label, Icon }) => {
              const active = activeSeeking === id;
              return (
                <button
                  key={id || 'all'}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={active ? 'opp-pub-tab is-active' : 'opp-pub-tab'}
                  onClick={() => updateParam('seeking', id)}
                >
                  <Icon
                    size={16}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <div className="opp-pub-selects">

        <label className="opp-pub-select">
          <Layers
            size={16}
            aria-hidden="true"
          />
          <span className="sr-only">Filter kategori</span>
          <select
            name="category"
            value={activeCategory}
            onChange={(e) => updateParam('category', e.target.value)}
          >
            <option value="">Semua Kategori</option>
            {categories.map((item) => (
              <option
                key={item.code}
                value={item.code}
              >
                {item.label}
              </option>
            ))}
          </select>
          <ChevronDown
            size={15}
            aria-hidden="true"
          />
        </label>

        <label className="opp-pub-select">
          <MapPin
            size={16}
            aria-hidden="true"
          />
          <span className="sr-only">Filter wilayah</span>
          <select
            name="region"
            value={activeRegion}
            onChange={(e) => updateParam('region', e.target.value)}
          >
            <option value="">Semua Wilayah</option>
            {regions.map((region) => (
              <option
                key={region}
                value={region}
              >
                {region}
              </option>
            ))}
          </select>
          <ChevronDown
            size={15}
            aria-hidden="true"
          />
        </label>

        <label className="opp-pub-select">
          <ArrowUpDown
            size={16}
            aria-hidden="true"
          />
          <span className="sr-only">Urutkan peluang</span>
          <select
            name="sort"
            value={activeSort}
            onChange={(e) => updateParam('sort', e.target.value)}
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
          </div>
        </div>
      </form>

      <BrowseStatus
        error={result.error}
        loading={result.isPending}
        empty={false}
        retry={() => void result.refetch()}
      >
        {items.length === 0 ? (
          <div className="opp-pub-empty">
            <p>
              {hasFilters
                ? 'Tidak ada peluang kemitraan yang sesuai dengan filter Anda.'
                : 'Belum ada peluang kemitraan yang dibuka saat ini.'}
            </p>
            {hasFilters ? (
              <button
                type="button"
                className="button outline"
                onClick={() => setParams({})}
              >
                Reset Filter
              </button>
            ) : (
              <Link
                className="button primary"
                to="/app/peluang"
              >
                Buat Peluang Pertama
              </Link>
            )}
          </div>
        ) : (
          <>
            <div className="opp-pub-grid">
              {items.map((item) => {
                const isSeekingProduct = item.seeking === 'producer';
                const categoryLabel = categoryLabels.get(item.category) || item.category;
                return (
                  <article
                    key={item.id}
                    className="opp-pub-card"
                  >
                    <div className="opp-pub-card-media">
                      <BusinessPhoto
                        name={item.business_name || 'UMKM'}
                        imageID={item.business_image_id}
                        imageURL={item.business_image_url}
                      />
                      <span
                        className={
                          isSeekingProduct
                            ? 'opp-pub-role-badge is-product'
                            : 'opp-pub-role-badge is-store'
                        }
                      >
                        {isSeekingProduct ? 'Mencari Produk' : 'Mencari Toko'}
                      </span>
                    </div>

                    <div className="opp-pub-card-body">
                      <div className="opp-pub-card-top">
                        {categoryLabel && <span className="opp-pub-cat-tag">{categoryLabel}</span>}
                        <AddedDate
                          value={item.created_at}
                          compact
                        />
                      </div>

                      <h2 className="opp-pub-card-title">{item.title}</h2>

                      <div className="opp-pub-card-meta">
                        {item.business_slug ? (
                          <Link
                            className="opp-pub-business-link"
                            to={'/umkm/' + item.business_slug}
                          >
                            <Store
                              size={14}
                              aria-hidden="true"
                            />
                            <span>{item.business_name || 'UMKM'}</span>
                          </Link>
                        ) : (
                          <span>
                            <Store
                              size={14}
                              aria-hidden="true"
                            />
                            <span>{item.business_name || 'UMKM'}</span>
                          </span>
                        )}
                        <span>
                          <MapPin
                            size={14}
                            aria-hidden="true"
                          />
                          <span>{item.region}</span>
                        </span>
                      </div>

                      <dl className="opp-pub-specs">
                        <div>
                          <dt>
                            <Boxes
                              size={14}
                              aria-hidden="true"
                            />
                            {isSeekingProduct ? 'Jumlah dibutuhkan' : 'Siap dititipkan'}
                          </dt>
                          <dd>
                            {item.quantity.toLocaleString('id-ID')} {item.unit}
                          </dd>
                        </div>
                        <div>
                          <dt>
                            <CalendarDays
                              size={14}
                              aria-hidden="true"
                            />
                            Jadwal
                          </dt>
                          <dd>{item.schedule}</dd>
                        </div>
                      </dl>

                      {item.requirements && <p className="opp-pub-req">{item.requirements}</p>}

                      <div className="opp-pub-card-foot">
                        {item.business_slug && (
                          <Link
                            className="opp-pub-profile-link"
                            to={'/umkm/' + item.business_slug}
                          >
                            Lihat profil
                          </Link>
                        )}
                        <Link
                          className="button soft opp-pub-apply"
                          to={
                            '/app/kemitraan?' +
                            new URLSearchParams({
                              target: item.business_slug || '',
                              opportunity: item.id,
                              position: item.seeking,
                            })
                          }
                        >
                          <span>Ajukan Kemitraan</span>
                          <ArrowRight
                            size={15}
                            aria-hidden="true"
                          />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {(params.has('cursor') || result.data?.meta.next_cursor) && (
              <div className="opp-pub-pagination">
                {params.has('cursor') && (
                  <button
                    type="button"
                    className="button outline opp-pub-page-btn"
                    onClick={() => move()}
                  >
                    Halaman awal
                  </button>
                )}
                {result.data?.meta.next_cursor && (
                  <button
                    type="button"
                    className="button outline opp-pub-page-btn"
                    onClick={() => move(result.data!.meta.next_cursor!)}
                  >
                    <span>Halaman berikutnya</span>
                    <ArrowRight
                      size={16}
                      aria-hidden="true"
                    />
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </BrowseStatus>
    </section>
  );
}
