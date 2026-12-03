export type BusinessPoint = { latitude: number; longitude: number };

export const indonesiaBounds = { south: -11.5, west: 94.8, north: 6.1, east: 141.2 };

export function validBusinessPoint(value: unknown): value is BusinessPoint {
  if (!value || typeof value !== 'object') return false;
  const { latitude, longitude } = value as Partial<BusinessPoint>;
  const { south, west, north, east } = indonesiaBounds;
  return (
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    latitude >= south &&
    latitude <= north &&
    longitude >= west &&
    longitude <= east
  );
}
