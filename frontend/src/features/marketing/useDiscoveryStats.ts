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
      api<DiscoveryStats>('/discovery/stats', { signal, timeoutMs: 15_000 }).then(
        (result) => result.data,
      ),
    staleTime: 60_000,
    retry: 3,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 4000),
  });
}
