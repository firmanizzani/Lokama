import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { indonesiaBounds, validBusinessPoint, type BusinessPoint } from './business-location';

export default function RegistrationLocationMap({
  point,
  onChange,
}: {
  point: BusinessPoint | null;
  onChange: (point: BusinessPoint) => void;
}) {
  const node = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const marker = useRef<L.Marker | null>(null);
  const change = useRef(onChange);
  change.current = onChange;

  function select(position: L.LatLng) {
    const next = { latitude: position.lat, longitude: position.lng };
    if (validBusinessPoint(next)) change.current(next);
  }

  useEffect(() => {
    if (!node.current) return;
    const { south, west, north, east } = indonesiaBounds;
    const instance = L.map(node.current, {
      scrollWheelZoom: false,
      maxBounds: [
        [south, west],
        [north, east],
      ],
      maxBoundsViscosity: 0.9,
      minZoom: 4,
      maxZoom: 19,
    }).setView([-2.55, 118.02], 4);
    map.current = instance;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(instance);
    instance.on('click', (event: L.LeafletMouseEvent) => select(event.latlng));
    return () => {
      instance.remove();
      map.current = null;
      marker.current = null;
    };
  }, []);

  useEffect(() => {
    const instance = map.current;
    if (!instance) return;
    if (!point) {
      marker.current?.remove();
      marker.current = null;
      return;
    }
    const position = L.latLng(point.latitude, point.longitude);
    if (!marker.current) {
      const pin = L.marker(position, {
        draggable: true,
        title: 'Titik lokasi usaha. Seret untuk menyesuaikan.',
        icon: L.divIcon({
          className: 'registration-location-pin',
          iconSize: [24, 24],
          iconAnchor: [12, 21],
        }),
      }).addTo(instance);
      let lastGoodPosition = position;
      pin.on('dragstart', () => {
        lastGoodPosition = pin.getLatLng();
      });
      pin.on('dragend', () => {
        const moved = pin.getLatLng();
        if (!validBusinessPoint({ latitude: moved.lat, longitude: moved.lng })) {
          pin.setLatLng(lastGoodPosition);
          return;
        }
        select(moved);
      });
      marker.current = pin;
      instance.setView(position, Math.max(15, instance.getZoom()), { animate: false });
    } else if (!marker.current.getLatLng().equals(position)) {
      marker.current.setLatLng(position);
      instance.setView(position, Math.max(15, instance.getZoom()), { animate: false });
    }
  }, [point]);

  return (
    <>
      <div
        ref={node}
        className="registration-location-map"
        aria-label="Pilih titik lokasi usaha di peta"
      />
      <button
        type="button"
        className="text-link"
        onClick={() => {
          if (map.current) select(map.current.getCenter());
        }}
      >
        Gunakan titik tengah peta
      </button>
    </>
  );
}
