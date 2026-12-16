import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Handshake,
  LocateFixed,
  MapPin,
  Minus,
  Plus,
  Search,
  Store,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import './map.css';
import './map-redesign.css';
import mapLand from './map-land.json';
import { api, apiURL, type Business } from '../../shared/lib/api';
import { AddedDate } from '../../shared/components/AddedDate';
import { BrowseStatus } from '../../shared/components/BrowseStatus';
import { CatalogImage, isDemoIllustration } from '../../shared/components/Media';
import { shopIllustration } from '../../shared/lib/public-visuals';

type Point = Pick<
  Business,
  | 'slug'
  | 'name'
  | 'city'
  | 'public_street_address'
  | 'category'
  | 'image_id'
  | 'image_url'
  | 'supplies_products'
  | 'accepts_consignment'
  | 'created_at'
> & {
  public_latitude: number;
  public_longitude: number;
};
type Filters = { cities: string[]; categories: { code: string; label: string }[] };
type TileState = 'loading' | 'ready' | 'fallback';

const indonesia: L.LatLngTuple = [-2.55, 118.02];
const compactNumber = new Intl.NumberFormat('id-ID');
const locationOf = (point: Point): L.LatLngTuple => [point.public_latitude, point.public_longitude];
const profilePath = (point: Point) => '/umkm/' + encodeURIComponent(point.slug);
const addressOf = (point: Point) =>
  [point.public_street_address, point.city].filter(Boolean).join(', ');

function pointPopup(point: Point) {
  const content = document.createElement('div');
  const photo = document.createElement('img');
  photo.alt = '';
  const fallback = shopIllustration(point);
  photo.src =
    point.image_url ||
    (point.image_id ? apiURL('/media/profile/' + encodeURIComponent(point.image_id)) : fallback);
  photo.addEventListener(
    'error',
    () => {
      photo.src = fallback;
    },
    { once: true },
  );

  const details = document.createElement('div');
  const name = document.createElement('strong');
  name.textContent = point.name;
  const city = document.createElement('small');
  city.textContent =
    addressOf(point) + (isDemoIllustration(point.image_id) ? ' · Foto ilustrasi' : '');
  const type = document.createElement('span');
  type.className = 'map-popup-role';
  type.textContent = point.accepts_consignment ? 'Menerima titipan' : 'Produsen';
  details.append(name, city, type);

  const actions = document.createElement('div');
  actions.className = 'map-popup-actions';
  const profile = document.createElement('a');
  profile.className = 'map-popup-profile';
  profile.href = profilePath(point);
  profile.textContent = 'Lihat detail';
  const directions = document.createElement('a');
  directions.href =
    'https://www.google.com/maps/dir/?' +
    new URLSearchParams({
      api: '1',
      destination: locationOf(point).join(','),
    });
  directions.target = '_blank';
  directions.rel = 'noopener noreferrer';
  directions.textContent = 'Arahkan';
  directions.setAttribute('aria-label', 'Petunjuk arah ke ' + point.name + ' di Google Maps');
  actions.append(profile, directions);
  content.className = 'map-popup-body';
  content.append(photo, details, actions);
  return content;
}

function MapFilters({
  params,
  filters,
  onChange,
  onLocate,
  locating,
  radius,
  onRadius,
}: {
  params: URLSearchParams;
  filters?: Filters;
  onChange: (params: URLSearchParams) => void;
  onLocate: () => void;
  locating: boolean;
  radius: number;
  onRadius: (radius: number) => void;
}) {
  const city = params.get('city') || '';
  const choices = filters?.cities ?? [];
  const cities = city && !choices.includes(city) ? [city, ...choices] : choices;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams();
    for (const [name, value] of new FormData(event.currentTarget)) {
      const text = String(value).trim();
      if (text) next.set(name, text);
    }
    onChange(next);
  }
  return (
    <form
      className="map-explorer-filters"
      key={params.toString()}
      onSubmit={submit}
      onChange={(event) => {
        if (event.target instanceof HTMLSelectElement && event.target.name)
          event.currentTarget.requestSubmit();
      }}
    >
      <div className="map-search-row">
        <div
          className="map-explorer-search"
          role="search"
        >
          <label
            htmlFor="map-search"
            className="sr-only"
          >
            Cari UMKM atau lokasi
          </label>
          <input
            id="map-search"
            name="q"
            maxLength={100}
            placeholder="Cari UMKM atau lokasi..."
            defaultValue={params.get('q') || ''}
          />
          <button
            type="submit"
            aria-label="Cari UMKM"
          >
            <Search
              size={24}
              aria-hidden="true"
            />
          </button>
        </div>
        <button
          type="button"
          className="button primary map-my-location"
          onClick={onLocate}
          disabled={locating}
        >
          <LocateFixed
            size={23}
            aria-hidden="true"
          />
          {locating ? 'Mencari lokasi…' : 'Lokasi Saya'}
        </button>
      </div>
      <div className="map-filter-row">
        <label className="map-filter-pill">
          <Store
            size={16}
            aria-hidden="true"
          />
          <span className="sr-only">Kategori usaha</span>
          <select
            name="category"
            defaultValue={params.get('category') || ''}
          >
            <option value="">Semua kategori</option>
            {filters?.categories.map((item) => (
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
        <label className="map-filter-pill">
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
            {cities.map((item) => (
              <option
                key={item}
                value={item}
              >
                {item}
              </option>
            ))}
          </select>
          <ChevronDown
            size={15}
            aria-hidden="true"
          />
        </label>
        <label className="map-filter-pill">
          <LocateFixed
            size={16}
            aria-hidden="true"
          />
          <span className="sr-only">Radius dari lokasi saya</span>
          <select
            value={radius}
            onChange={(event) => onRadius(Number(event.target.value))}
          >
            {[5, 10, 25, 50, 100].map((value) => (
              <option
                key={value}
                value={value}
              >
                Radius: {value} km
              </option>
            ))}
          </select>
          <ChevronDown
            size={15}
            aria-hidden="true"
          />
        </label>
        <label className="map-filter-pill">
          <Handshake
            size={16}
            aria-hidden="true"
          />
          <span className="sr-only">Jenis mitra</span>
          <select
            name="position"
            defaultValue={params.get('position') || ''}
          >
            <option value="">Jenis mitra</option>
            <option value="producer">Menitipkan produk</option>
            <option value="retailer">Menerima titipan</option>
          </select>
          <ChevronDown
            size={15}
            aria-hidden="true"
          />
        </label>
        {['q', 'city', 'category', 'position'].some((key) => params.has(key)) && (
          <button
            className="text-link map-reset"
            type="button"
            onClick={() => onChange(new URLSearchParams())}
          >
            Reset filter
          </button>
        )}
        {params.has('bbox') && (
          <button
            type="button"
            className="text-link map-area-reset"
            onClick={() => {
              const next = new URLSearchParams(params);
              next.delete('bbox');
              onChange(next);
            }}
          >
            Hapus batas area
          </button>
        )}
      </div>
    </form>
  );
}

export default function MapPage() {
  const [params, setParams] = useSearchParams();
  const [tiles, setTiles] = useState<TileState>('loading');
  const [selected, setSelected] = useState('');
  const [origin, setOrigin] = useState<L.LatLngTuple | null>(null);
  const [radius, setRadius] = useState(10);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');
  const mapNode = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.MarkerClusterGroup | null>(null);
  const markers = useRef(new Map<string, L.Marker>());
  const requestedMarker = useRef<L.Marker | null>(null);
  const mapPointsCacheKey = 'lokama:map:points:v1';
  const mapFiltersCacheKey = 'lokama:map:filters:v1';
  const mapSessionTTL = 5 * 60 * 1000;

  function readSessionCache<T>(key: string): { data: T; updatedAt: number } | undefined {
    try {
      const raw = localStorage.getItem(key) ?? sessionStorage.getItem(key);
      if (!raw) return undefined;
      const parsed = JSON.parse(raw) as { data?: T; updatedAt?: number };
      if (
        parsed?.data === undefined ||
        typeof parsed.updatedAt !== 'number' ||
        Date.now() - parsed.updatedAt > mapSessionTTL
      )
        return undefined;
      return { data: parsed.data, updatedAt: parsed.updatedAt };
    } catch {
      return undefined;
    }
  }

  function writeSessionCache(key: string, data: unknown) {
    const payload = JSON.stringify({ data, updatedAt: Date.now() });
    try {
      localStorage.setItem(key, payload);
    } catch {
      // Ignore storage quota or privacy-mode failures.
    }
    try {
      sessionStorage.setItem(key, payload);
    } catch {
      // Ignore storage quota or privacy-mode failures.
    }
  }

  const query = params.toString();
  const cachedPoints = query === '' ? readSessionCache<Point[]>(mapPointsCacheKey) : undefined;
  const cachedFilters = readSessionCache<Filters>(mapFiltersCacheKey);
  const points = useQuery({
    queryKey: ['discovery', 'map', query],
    queryFn: async ({ signal }) => {
      const data = await api<Point[]>('/map/businesses?' + query, { signal }).then(
        (result) => result.data,
      );
      if (query === '') writeSessionCache(mapPointsCacheKey, data);
      return data;
    },
    initialData: cachedPoints?.data,
    initialDataUpdatedAt: cachedPoints?.updatedAt,
    staleTime: 60_000,
  });
  const filters = useQuery({
    queryKey: ['discovery', 'map-filters'],
    queryFn: async ({ signal }) => {
      const data = await api<Filters>('/map/filters', { signal }).then((result) => result.data);
      writeSessionCache(mapFiltersCacheKey, data);
      return data;
    },
    initialData: cachedFilters?.data,
    initialDataUpdatedAt: cachedFilters?.updatedAt,
    staleTime: 60_000,
  });
  const rows = useMemo(() => {
    const results = (points.data ?? []).map((point) => ({
      ...point,
      distance: origin ? L.latLng(origin).distanceTo(locationOf(point)) : undefined,
    }));
    return origin
      ? results
          .filter((point) => (point.distance ?? 0) <= radius * 1000)
          .sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0))
      : results;
  }, [points.data, origin, radius]);
  const areaSearch = params.has('bbox');

  function locateMe() {
    if (!navigator.geolocation) {
      setLocationError(
        'Browser ini belum mendukung lokasi. Anda tetap dapat mencari UMKM berdasarkan kota.',
      );
      return;
    }
    setLocating(true);
    setLocationError('');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setOrigin([position.coords.latitude, position.coords.longitude]);
        const next = new URLSearchParams(params);
        next.delete('bbox');
        setParams(next);
        setLocating(false);
      },
      (error) => {
        setLocating(false);
        setLocationError(
          error.code === 1
            ? 'Izin lokasi belum diberikan. Izinkan akses lokasi atau pilih kota secara manual.'
            : 'Lokasi belum dapat ditemukan. Coba lagi atau pilih kota secara manual.',
        );
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 },
    );
  }

  function fitResults(instance: L.Map, results: Point[]) {
    instance.closePopup();
    if (!results.length) instance.setView(indonesia, 5, { animate: false });
    else
      instance.fitBounds(L.latLngBounds(results.map(locationOf)), {
        padding: [47, 47],
        maxZoom: 14,
        animate: false,
      });
  }

  useEffect(() => {
    const node = mapNode.current;
    if (!node) return;
    const animate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const instance = L.map(node, {
      scrollWheelZoom: false,
      zoomControl: false,
      maxZoom: 19,
      fadeAnimation: animate,
      zoomAnimation: animate,
    }).setView(indonesia, 5);
    map.current = instance;
    const land = instance.createPane('lokama-land');
    land.style.zIndex = '190';
    L.geoJSON(mapLand as GeoJSON.FeatureCollection, {
      pane: 'lokama-land',
      style: {
        color: '#aabdaf',
        weight: 1,
        fillColor: '#e2edda',
        fillOpacity: 1,
        interactive: false,
      },
      attribution:
        '<a href="https://www.naturalearthdata.com/about/terms-of-use/">Natural Earth</a>',
    }).addTo(instance);
    const roads = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    });
    let loaded = false;
    roads.on('loading', () => {
      loaded = false;
      setTiles('loading');
    });
    roads.on('tileload', () => {
      loaded = true;
      setTiles('ready');
    });
    roads.on('load', () => {
      if (!loaded) setTiles('fallback');
    });
    roads.addTo(instance);
    layer.current = L.markerClusterGroup({
      maxClusterRadius: 52,
      showCoverageOnHover: false,
      animate,
      iconCreateFunction(cluster) {
        const count = cluster.getChildCount();
        const label = compactNumber.format(count);
        const badge = document.createElement('span');
        badge.textContent = label;
        badge.setAttribute('aria-hidden', 'true');
        const accessibleName = document.createElement('span');
        accessibleName.className = 'sr-only';
        accessibleName.textContent =
          'Kelompok ' + label + ' UMKM. Tekan Enter untuk melihat lokasi.';
        const icon = document.createElement('div');
        icon.append(badge, accessibleName);
        return L.divIcon({
          className: 'map-cluster-marker',
          html: icon,
          iconSize: [46, 46],
        });
      },
    }).addTo(instance);
    const resize = new ResizeObserver(() => instance.invalidateSize({ debounceMoveend: true }));
    resize.observe(node);
    return () => {
      resize.disconnect();
      instance.remove();
      map.current = null;
      layer.current = null;
    };
  }, []);

  useEffect(() => {
    const instance = map.current;
    if (!instance || !origin) return;
    const locationLayer = L.layerGroup().addTo(instance);
    L.circle(origin, {
      radius: radius * 1000,
      color: '#9066ee',
      weight: 1.5,
      dashArray: '7 6',
      fillColor: '#aa84f4',
      fillOpacity: 0.16,
      interactive: false,
    }).addTo(locationLayer);
    L.marker(origin, {
      icon: L.divIcon({
        className: 'map-user-location',
        html: '<span></span>',
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      }),
      zIndexOffset: 1000,
      title: 'Lokasi Anda',
      alt: 'Lokasi Anda',
    })
      .bindTooltip('Lokasi Anda', {
        permanent: true,
        direction: 'bottom',
        offset: [0, 16],
        className: 'map-user-tooltip',
      })
      .addTo(locationLayer);
    return () => {
      locationLayer.remove();
    };
  }, [origin, radius]);

  useEffect(() => {
    const instance = map.current;
    const pins = layer.current;
    if (!instance || !pins) return;
    requestedMarker.current = null;
    instance.closePopup();
    pins.clearLayers();
    markers.current.clear();
    const results = rows;
    const icon = L.divIcon({
      className: 'map-store-marker',
      html: '<span><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 10v10h16V10M3 10l2-6h14l2 6M3 10c0 3 4 3 4 0 0 3 5 3 5 0 0 3 5 3 5 0 0 3 4 3 4 0M9 20v-6h6v6"/></svg></span>',
      iconSize: [34, 40],
      iconAnchor: [17, 36],
      popupAnchor: [0, -32],
    });
    for (const point of results) {
      const marker = L.marker(locationOf(point), { title: point.name, alt: point.name, icon })
        .bindPopup(() => pointPopup(point), {
          className: 'lokama-map-popup',
          maxWidth: 265,
          minWidth: 205,
          autoPanPadding: L.point(16, 16),
          autoPanPaddingTopLeft: L.point(16, 76),
        })
        .on('popupopen', () => {
          setSelected(point.slug);
          marker.getElement()?.classList.add('is-selected');
        })
        .on('popupclose', () => {
          setSelected((current) => (current === point.slug ? '' : current));
          marker.getElement()?.classList.remove('is-selected');
        });
      markers.current.set(point.slug, marker);
    }
    if (origin)
      instance.fitBounds(L.latLng(origin).toBounds(radius * 2000), {
        padding: [25, 25],
        animate: false,
      });
    else if (!areaSearch) fitResults(instance, results);
    pins.addLayers([...markers.current.values()]);
    if (results.length === 1 && window.matchMedia('(min-width: 1000px)').matches) {
      markers.current.get(results[0].slug)?.openPopup();
    }
  }, [rows, origin, radius, areaSearch]);

  function selectPoint(point: Point) {
    const instance = map.current;
    const pins = layer.current;
    const marker = markers.current.get(point.slug);
    if (!instance || !pins || !marker) return;
    requestedMarker.current = marker;
    if (!instance.hasLayer(marker) || !instance.getBounds().contains(marker.getLatLng())) {
      instance.setView(locationOf(point), Math.max(16, instance.getZoom()), { animate: false });
    }
    const visibleParent = pins.getVisibleParent(marker);
    if (visibleParent instanceof L.MarkerCluster) {
      pins.once('spiderfied', () => {
        if (requestedMarker.current === marker && instance.hasLayer(marker)) marker.openPopup();
      });
      visibleParent.spiderfy();
    } else {
      marker.openPopup();
    }
    mapNode.current?.scrollIntoView({ block: 'nearest' });
  }

  return (
    <section className="container section public-map">
      <div className="page-intro">
        <h1>Peta UMKM</h1>
        <p>Temukan UMKM dan peluang kemitraan di sekitar Anda.</p>
      </div>
      <MapFilters
        params={params}
        filters={filters.data}
        onChange={setParams}
        onLocate={locateMe}
        locating={locating}
        radius={radius}
        onRadius={setRadius}
      />
      <div
        className="map-location-status"
        role="status"
      >
        {locationError ||
          (origin
            ? 'Jarak dihitung dari lokasi Anda ke titik perkiraan UMKM.'
            : 'Aktifkan Lokasi Saya untuk filter radius UMKM.')}
        {origin && (
          <button
            type="button"
            className="text-link"
            onClick={() => setOrigin(null)}
          >
            Tampilkan semua lokasi
          </button>
        )}
      </div>
      <div className="map-explorer">
        <div className="map-explorer-canvas">
          <div
            className="map-canvas"
            ref={mapNode}
            aria-label="Peta lokasi perkiraan UMKM"
          />
          {origin && (
            <div
              className="map-legend"
              aria-label="Keterangan penanda peta"
            >
              <span>
                <i
                  className="map-legend-user"
                  aria-hidden="true"
                />
                Lokasi Anda
              </span>
              <span>
                <i
                  className="map-legend-shop"
                  aria-hidden="true"
                />
                Lokasi UMKM
              </span>
            </div>
          )}
          <div
            className="map-explorer-controls"
            role="group"
            aria-label="Kontrol peta"
          >
            <button
              type="button"
              title="Lihat semua titik"
              aria-label="Lihat semua titik"
              onClick={() => {
                if (map.current) fitResults(map.current, rows);
              }}
            >
              <LocateFixed
                size={19}
                aria-hidden="true"
              />
            </button>
            <div>
              <button
                type="button"
                title="Perbesar peta"
                aria-label="Perbesar peta"
                onClick={() => map.current?.zoomIn()}
              >
                <Plus
                  size={20}
                  aria-hidden="true"
                />
              </button>
              <button
                type="button"
                title="Perkecil peta"
                aria-label="Perkecil peta"
                onClick={() => map.current?.zoomOut()}
              >
                <Minus
                  size={20}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>
          {tiles === 'fallback' && (
            <p
              className="map-basemap-note"
              role="status"
            >
              Peta dasar ditampilkan. Detail jalan belum tersedia.
            </p>
          )}
        </div>
        <aside
          className="map-explorer-results"
          aria-labelledby="map-results-title"
        >
          <div className="map-results-heading">
            <h2 id="map-results-title">{origin ? 'UMKM Terdekat' : 'UMKM di Peta'}</h2>
            {!points.isPending && !points.isError && (
              <span aria-live="polite">{compactNumber.format(rows.length)} hasil</span>
            )}
          </div>
          <p className="map-results-subtitle">
            {origin ? 'Diurutkan berdasarkan jarak' : 'Pilih UMKM untuk melihat lokasinya'}
          </p>
          <BrowseStatus
            loading={points.isPending}
            error={points.error}
            empty={false}
            retry={() => void points.refetch()}
          >
            {rows.length === 0 ? (
              <p className="map-empty">Tidak ada titik UMKM yang cocok dengan filter ini.</p>
            ) : (
              <ul className="map-results-list">
                {rows.map((point) => (
                  <li key={point.slug}>
                    <button
                      type="button"
                      aria-pressed={selected === point.slug}
                      onClick={() => selectPoint(point)}
                    >
                      <CatalogImage
                        kind="profile"
                        imageID={point.image_id}
                        imageURL={point.image_url}
                        className="map-result-photo"
                        fallback={
                          <img
                            src={shopIllustration(point)}
                            alt=""
                            width={54}
                            height={54}
                            loading="lazy"
                          />
                        }
                      />
                      <span>
                        <strong>{point.name}</strong>
                        <small>
                          <MapPin
                            size={13}
                            aria-hidden="true"
                          />
                          <span>{addressOf(point)}</span>
                        </small>
                        {point.distance !== undefined && (
                          <small>
                            {point.distance < 1000
                              ? `${Math.round(point.distance)} m`
                              : `${(point.distance / 1000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} km`}
                            {' dari lokasi Anda'}
                          </small>
                        )}
                        <AddedDate
                          value={point.created_at}
                          compact
                        />
                      </span>
                      <ChevronRight
                        size={21}
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Link
              className="text-link map-results-directory"
              to={'/umkm?' + params}
            >
              Lihat direktori{' '}
              <ArrowRight
                size={16}
                aria-hidden="true"
              />
            </Link>
          </BrowseStatus>
        </aside>
      </div>
    </section>
  );
}
