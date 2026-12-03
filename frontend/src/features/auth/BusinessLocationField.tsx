import { lazy, Suspense, useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { MapPin } from 'lucide-react';
import { indonesiaBounds, validBusinessPoint, type BusinessPoint } from './business-location';

const RegistrationLocationMap = lazy(() => import('./RegistrationLocationMap'));
const geocoder = import.meta.env.VITE_GEOCODER_URL || 'https://photon.komoot.io/api/';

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

async function searchStreet(query: string, signal: AbortSignal) {
  const url = new URL(geocoder);
  const { west, south, east, north } = indonesiaBounds;
  url.searchParams.set('q', query);
  url.searchParams.set('bbox', [west, south, east, north].join(','));
  url.searchParams.set('limit', '5');
  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(7000)]),
  });
  if (!response.ok) throw new Error('Pencarian lokasi belum tersedia.');
  const { features }: { features?: PhotonFeature[] } = await response.json();
  return (features ?? []).flatMap(({ geometry, properties }) => {
    if (!properties || properties.countrycode?.toUpperCase() !== 'ID' || geometry?.type !== 'Point')
      return [];
    const [longitude, latitude] = geometry.coordinates ?? [];
    const point = { latitude, longitude };
    const street = properties.street || properties.name;
    if (!street || !validBusinessPoint(point)) return [];
    const label = [
      ...new Set(
        [
          properties.name,
          properties.street,
          properties.city || properties.county,
          properties.state,
        ].filter(Boolean),
      ),
    ].join(', ');
    return [{ street, label, point }];
  });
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
        Isi kota dan nama jalan untuk melihat saran. Nama jalan tersimpan privat. Titik usaha tampil
        setelah profil diterbitkan.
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
