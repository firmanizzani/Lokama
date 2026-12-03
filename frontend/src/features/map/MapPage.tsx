import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, LocateFixed, MapPin, Minus, Plus, Search } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import './map.css';
import mapLand from './map-land.json';
import { api, apiURL, type Business } from '../../shared/lib/api';
import { BrowseStatus } from '../../shared/components/BrowseStatus';
import { CatalogImage, isDemoIllustration } from '../../shared/components/Media';
import { shopIllustration } from '../../shared/lib/public-visuals';

type Point = Pick<
  Business,
  'slug' | 'name' | 'city' | 'category' | 'image_id' | 'supplies_products' | 'accepts_consignment'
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

function pointPopup(point: Point) {
  const content = document.createElement('div');
  const photo = document.createElement('img');
  photo.alt = '';
  const fallback = shopIllustration(point);
  photo.src = point.image_id
    ? apiURL('/media/profile/' + encodeURIComponent(point.image_id))
    : fallback;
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
    point.city +
    ' · Lokasi perkiraan' +
    (isDemoIllustration(point.image_id) ? ' · Foto ilustrasi' : '');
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
  directions.setAttribute('aria-label', 'Arahkan ke lokasi perkiraan di Google Maps');
  actions.append(profile, directions);
  content.className = 'map-popup-body';
  content.append(photo, details, actions);
  return content;
}

function MapFilters({
  params,
  filters,
  onChange,
}: {
  params: URLSearchParams;
  filters?: Filters;
  onChange: (params: URLSearchParams) => void;
}) {
  const [filtersOpen, setFiltersOpen] = useState(
    () => window.matchMedia('(min-width: 761px)').matches,
  );
  const city = params.get('city') || '';
  const category = params.get('category') || '';
  const cities = filters?.cities ?? [];
  const categories = filters?.categories ?? [];
  const choices =
    city &&
    !cities.some((option) => option.toLocaleLowerCase('id-ID') === city.toLocaleLowerCase('id-ID'))
      ? [city, ...cities]
      : cities;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams();
    for (const [name, value] of new FormData(event.currentTarget)) {
      const text = String(value).trim();
      if (text) next.set(name, text);
    }
    const bbox = params.get('bbox');
    if (bbox) next.set('bbox', bbox);
    onChange(next);
  }
  return (
    <form
      className="map-explorer-filters"
      key={params.toString()}
      onSubmit={submit}
      onChange={(event) => {
        if (event.target instanceof HTMLInputElement && event.target.type === 'radio')
          event.currentTarget.requestSubmit();
      }}
    >
      <div
        className="map-explorer-search"
        role="search"
      >
        <label
          htmlFor="map-search"
          className="sr-only"
        >
          Cari UMKM di peta
        </label>
        <input
          id="map-search"
          name="q"
          maxLength={100}
          placeholder="Cari nama UMKM"
          defaultValue={params.get('q') || ''}
        />
        <button
          type="submit"
          aria-label="Cari UMKM"
        >
          <Search
            size={18}
            aria-hidden="true"
          />
        </button>
      </div>
      <details
        className="map-filter-options"
        open={filtersOpen}
        onToggle={(e) => setFiltersOpen(e.currentTarget.open)}
      >
        <summary>Filter peta</summary>
        <fieldset>
          <legend>Kategori Usaha</legend>
          <label>
            <input
              type="radio"
              name="category"
              value=""
              defaultChecked={!category}
            />{' '}
            Semua kategori
          </label>
          {categories.map((item) => (
            <label key={item.code}>
              <input
                type="radio"
                name="category"
                value={item.code}
                defaultChecked={category === item.code}
              />
              {item.label}
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend>Kota</legend>
          <label>
            <input
              type="radio"
              name="city"
              value=""
              defaultChecked={!city}
            />{' '}
            Semua kota
          </label>
          {choices.map((option) => (
            <label key={option}>
              <input
                type="radio"
                name="city"
                value={option}
                defaultChecked={
                  city.toLocaleLowerCase('id-ID') === option.toLocaleLowerCase('id-ID')
                }
              />
              {option}
            </label>
          ))}
        </fieldset>
        <label className="map-position">
          Jenis mitra
          <select
            name="position"
            defaultValue={params.get('position') || ''}
            onChange={(e) => e.target.form?.requestSubmit()}
          >
            <option value="">Semua mitra</option>
            <option value="producer">Produsen</option>
            <option value="retailer">Toko penerima</option>
          </select>
        </label>
        {params.size > 0 && (
          <button
            type="button"
            className="text-link map-reset"
            onClick={() => onChange(new URLSearchParams())}
          >
            Reset filter
          </button>
        )}
      </details>
    </form>
  );
}

export default function MapPage() {
  const [params, setParams] = useSearchParams();
  const [tiles, setTiles] = useState<TileState>('loading');
  const [selected, setSelected] = useState('');
  const mapNode = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.MarkerClusterGroup | null>(null);
  const markers = useRef(new Map<string, L.Marker>());
  const requestedMarker = useRef<L.Marker | null>(null);
  const query = params.toString();
  const points = useQuery({
    queryKey: ['discovery', 'map', query],
    queryFn: ({ signal }) =>
      api<Point[]>('/map/businesses?' + query, { signal }).then((result) => result.data),
  });
  const filters = useQuery({
    queryKey: ['discovery', 'map-filters'],
    queryFn: ({ signal }) => api<Filters>('/map/filters', { signal }).then((result) => result.data),
  });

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
    const pins = layer.current;
    if (!instance || !pins) return;
    requestedMarker.current = null;
    instance.closePopup();
    pins.clearLayers();
    markers.current.clear();
    const results = points.data ?? [];
    const icon = L.divIcon({
      className: 'map-store-marker',
      html: '<span></span>',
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
    fitResults(instance, results);
    pins.addLayers([...markers.current.values()]);
    if (results.length === 1 && window.matchMedia('(min-width: 1000px)').matches) {
      markers.current.get(results[0].slug)?.openPopup();
    }
  }, [points.data]);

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

  const rows = points.data ?? [];
  return (
    <section className="container section public-map">
      <div className="page-intro">
        <h1>Peta UMKM</h1>
        <p>
          Jelajahi lokasi UMKM yang membagikan titik perkiraan dan temukan calon mitra di sekitarmu.
        </p>
      </div>
      <div className="map-explorer">
        <MapFilters
          params={params}
          filters={filters.data}
          onChange={setParams}
        />
        <div className="map-explorer-canvas">
          <div
            className="map-canvas"
            ref={mapNode}
            aria-label="Peta lokasi perkiraan UMKM"
          />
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
            <h2 id="map-results-title">UMKM di peta</h2>
            {!points.isPending && !points.isError && (
              <span aria-live="polite">{compactNumber.format(rows.length)}</span>
            )}
          </div>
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
                          {point.city}
                        </small>
                      </span>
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
