import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';

export function usePrivate<T>(path: string, token: string, accountID: string, enabled = true) {
  return useQuery({
    queryKey: ['trade', accountID, path],
    enabled,
    queryFn: ({ signal }) => api<T>(path, { token, signal }).then((r) => r.data),
  });
}
