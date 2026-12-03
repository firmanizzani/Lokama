import { useQuery } from '@tanstack/react-query';
import { api } from '../../shared/lib/api';

type DiscoveryStats = {
  businesses: number;
  products: number;
  partnerships: number;
  cities: number;
};

export function useDiscoveryStats() {
  return useQuery({
    queryKey: ['discovery', 'stats'],
    queryFn: ({ signal }) =>
      api<DiscoveryStats>('/discovery/stats', { signal }).then((result) => result.data),
  });
}
