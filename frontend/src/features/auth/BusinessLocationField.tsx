import { lazy, Suspense, useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { MapPin } from 'lucide-react';
import { indonesiaBounds, validBusinessPoint, type BusinessPoint } from './business-location';
import { streetMatchScore, streetSearchParts, streetAreaMatches } from './street-search';

const RegistrationLocationMap = lazy(() => import('./RegistrationLocationMap'));
const customGeocoder = import.meta.env.VITE_GEOCODER_URL?.trim();
const photonSearch = 'https://photon.komoot.io/api/';
const nominatimBase = 'https://nominatim.openstreetmap.org/';

type NominatimFeature = {
  geometry?: { type?: string; coordinates?: number[] };
  properties?: {
    name?: string;
    display_name?: string;
    address?: {
      road?: string;
      pedestrian?: string;
      suburb?: string;
      village?: string;
      city?: string;
      town?: string;
      municipality?: string;
      county?: string;
      regency?: string;
      state?: string;
      country_code?: string;
    };
  };
};

function normalizeNominatimFeatures(features: NominatimFeature[]): PhotonFeature[] {
  return features.map(({ geometry, properties }) => {
    const addr = properties?.address;
    const road = addr?.road || addr?.pedestrian || properties?.name;
    const city = addr?.city || addr?.town || addr?.municipality || addr?.suburb || addr?.village;
    const county = addr?.county || addr?.regency;
    return {
      geometry,
      properties: {
        name: properties?.name || road,
        street: road,
        city,
        county,
        state: addr?.state,
        countrycode: (addr?.country_code || 'id').toUpperCase(),
      },
    };
  });
}

async function fetchNominatim(
  operation: 'search' | 'reverse',
  params: URLSearchParams,
  signal: AbortSignal,
): Promise<{ features?: PhotonFeature[] }> {
  const endpoint = new URL(operation, nominatimBase);
  endpoint.searchParams.set('format', 'geojson');
  endpoint.searchParams.set('addressdetails', '1');
  endpoint.searchParams.set('accept-language', 'id');
  if (operation === 'search') {
    endpoint.searchParams.set('q', params.get('q') || '');
    endpoint.searchParams.set('countrycodes', 'id');
    endpoint.searchParams.set('limit', params.get('limit') || '15');
  } else {
    endpoint.searchParams.set('lat', params.get('lat') || '');
    endpoint.searchParams.set('lon', params.get('lon') || '');
  }
  const response = await fetch(endpoint, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.any([signal, AbortSignal.timeout(4500)]),
  });
  if (!response.ok) throw new Error('Pencarian lokasi belum tersedia.');
  const data: { features?: NominatimFeature[] } = await response.json();
  if (!Array.isArray(data.features)) throw new Error('Respons pencarian lokasi tidak valid.');
  return { features: normalizeNominatimFeatures(data.features) };
}

async function fetchGeocoder(
  operation: 'search' | 'reverse',
  params: URLSearchParams,
  signal: AbortSignal,
): Promise<{ features?: PhotonFeature[] }> {
  const direct = new URL(customGeocoder || photonSearch);
  if (operation === 'reverse') {
    direct.pathname = direct.pathname.replace(/\/api\/?$/, '/reverse');
  }
  const proxy = new URL('/api/geocoding/' + operation, window.location.origin);
  const endpoints = customGeocoder
    ? [direct]
    : import.meta.env.DEV
      ? [direct, proxy]
      : [proxy, direct];
  let lastError: unknown;
  for (let i = 0; i < endpoints.length; i++) {
    const endpoint = endpoints[i];
    signal.throwIfAborted();
    for (const [key, value] of params) endpoint.searchParams.set(key, value);
    try {
      const response = await fetch(endpoint, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(2500)]),
      });
      if (!response.ok) throw new Error('Pencarian lokasi belum tersedia.');
      const data: { features?: PhotonFeature[] } = await response.json();
      if (!Array.isArray(data.features)) throw new Error('Respons pencarian lokasi tidak valid.');
      return data;
    } catch (error) {
      signal.throwIfAborted();
      lastError = error;
      if (i === 0 && !customGeocoder) {
        try {
          return await fetchNominatim(operation, params, signal);
        } catch (nomErr) {
          signal.throwIfAborted();
          lastError = nomErr;
        }
      }
    }
  }
  throw lastError ?? new Error('Pencarian lokasi belum tersedia.');
}

type PhotonFeature = {
  geometry?: { type?: string; coordinates?: number[] };
  properties?: {
    name?: string;
    street?: string;
    city?: string;
    county?: string;
    state?: string;
    countrycode?: string;
  };
};

export async function searchStreet(query: string, signal: AbortSignal) {
  const { road, area, context, query: fullQuery } = streetSearchParts(query);
  if (road.length < 3) return [];
  const requests = [...new Set([fullQuery, road])];
  const collected: ReturnType<typeof collect>[] = [];
  function collect(features: PhotonFeature[]) {
    return features
      .flatMap(({ geometry, properties }) => {
        if (
          !properties ||
          properties.countrycode?.toUpperCase() !== 'ID' ||
          geometry?.type !== 'Point'
        )
          return [];
        const [longitude, latitude] = geometry.coordinates ?? [];
        const point = { latitude, longitude };
        const street = properties.street || properties.name;
        if (!street || !validBusinessPoint(point)) return [];
        const score = streetMatchScore(road, street);
        const inCity = streetAreaMatches(context, [properties.city, properties.county]);
        if (area && !inCity) return [];
        if (score < (inCity ? 0.45 : 0.72)) return [];
        const city = properties.county || properties.city || '';
        const label = [
          ...new Set(
            [
              properties.name,
              properties.street,
              properties.city,
              properties.county,
              properties.state,
            ].filter(Boolean),
          ),
        ].join(', ');
        return [
          {
            street,
            label,
            point,
            city,
            approximate: score < 0.72,
            inCity,
            score: score + (inCity ? 0.6 : 0),
          },
        ];
      })
      .sort((a, b) => b.score - a.score);
  }
  let lastError: unknown;
  let received = false;
  for (const text of requests) {
    if (signal.aborted) signal.throwIfAborted();
    try {
      const { west, south, east, north } = indonesiaBounds;
      const { features } = await fetchGeocoder(
        'search',
        new URLSearchParams({ q: text, bbox: [west, south, east, north].join(','), limit: '15' }),
        signal,
      );
      received = true;
      const candidates = collect(features ?? []);
      collected.push(candidates);
      if (candidates.some((candidate) => candidate.inCity)) break;
    } catch (error) {
      if (signal.aborted) signal.throwIfAborted();
      lastError = error;
      if (!received) break;
    }
  }
  if (!received) throw lastError ?? new Error('Pencarian lokasi belum tersedia.');
  const candidates = collected.flat().sort((a, b) => b.score - a.score);
  const local = candidates.filter((candidate) => candidate.inCity);
  const unique = new Map<string, (typeof candidates)[number]>();
  for (const candidate of local.length ? local : candidates) {
    const key =
      candidate.street.toLocaleLowerCase('id-ID') + '|' + candidate.city.toLocaleLowerCase('id-ID');
    if (!unique.has(key)) unique.set(key, candidate);
  }
  return [...unique.values()]
    .slice(0, 8)
    .map((candidate) => ({ ...candidate, autoLocate: !context || candidate.inCity }));
}

export async function reverseStreet(point: BusinessPoint, signal: AbortSignal) {
  const data = await fetchGeocoder(
    'reverse',
    new URLSearchParams({ lat: String(point.latitude), lon: String(point.longitude), limit: '1' }),
    signal,
  );
  const properties = data.features?.[0]?.properties;
  if (properties?.countrycode?.toUpperCase() !== 'ID') return null;
  return {
    street: properties.street || properties.name || '',
    city: properties.city || properties.county || '',
  };
}

export function BusinessLocationField({
  city,
  street,
  point,
  onStreet,
  onPoint,
  onChoose,
}: {
  city: string;
  street: string;
  point: BusinessPoint | null;
  onStreet: (street: string) => void;
  onPoint: (point: BusinessPoint) => void;
  onChoose: (street: string, point: BusinessPoint) => void;
}) {
  const [mapOpen, setMapOpen] = useState(false);
  const [debounced, setDebounced] = useState('');
  const canSearch = !point && street.trim().length >= 4 && city.trim().length >= 2;
  const term = canSearch ? street.trim() + ', ' + city.trim() : '';
  useEffect(() => {
    if (!term) return;
    const timer = window.setTimeout(() => setDebounced(term), 550);
    return () => window.clearTimeout(timer);
  }, [term]);
  const showSearch = Boolean(term && term === debounced);
  const results = useQuery({
    queryKey: ['registration-street', debounced],
    enabled: showSearch,
    queryFn: ({ signal }) => searchStreet(debounced, signal),
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
  const suggestions = showSearch ? (results.data ?? []) : [];

  return (
    <div className="registration-location">
      <label htmlFor="registration-street">
        Nama jalan{' '}
        <span
          className="registration-required"
          aria-hidden="true"
        >
          *
        </span>
      </label>
      <input
        id="registration-street"
        name="street_address"
        value={street}
        onChange={(event) => onStreet(event.target.value)}
        placeholder="Contoh Jalan Malioboro"
        autoComplete="off"
        minLength={3}
        maxLength={180}
        aria-describedby="registration-location-help"
        required
      />
      <p id="registration-location-help">
        Isi kota dan alamat usaha untuk melihat saran. Alamat dan titik usaha tampil di profil
        publik setelah profil diterbitkan.
      </p>
      {canSearch && (!showSearch || results.isFetching) && <p role="status">Mencari jalan…</p>}
      {showSearch && results.isError && (
        <p role="status">Saran jalan belum tersedia. Pilih titik di peta.</p>
      )}
      {showSearch && results.data?.length === 0 && (
        <p role="status">Jalan belum ditemukan. Coba ejaan lain atau pilih titik di peta.</p>
      )}
      {suggestions.length > 0 && (
        <ul
          className="registration-location-suggestions"
          aria-label="Saran nama jalan"
        >
          {suggestions.map(({ street, label, point }) => (
            <li key={label + point.latitude + point.longitude}>
              <button
                type="button"
                onClick={() => {
                  onChoose(street, point);
                  setMapOpen(true);
                }}
              >
                <MapPin
                  size={16}
                  aria-hidden="true"
                />{' '}
                {label}
              </button>
            </li>
          ))}
        </ul>
      )}
      {point && (
        <p role="status">
          Titik lokasi: {point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}
        </p>
      )}
      <button
        type="button"
        className="text-link"
        aria-expanded={mapOpen}
        onClick={() => setMapOpen(!mapOpen)}
      >
        {mapOpen
          ? 'Sembunyikan peta'
          : point
            ? 'Lihat atau sesuaikan titik'
            : 'Pilih titik di peta'}
      </button>
      {mapOpen && (
        <div className="registration-location-preview">
          <p>Klik peta atau geser pin untuk menyesuaikan titik.</p>
          <Suspense fallback={<p role="status">Memuat peta…</p>}>
            <RegistrationLocationMap
              point={point}
              onChange={onPoint}
            />
          </Suspense>
        </div>
      )}
      <p>
        Data jalan ©{' '}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          OpenStreetMap
        </a>
        .
      </p>
    </div>
  );
}
