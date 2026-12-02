import { queryOptions, useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';

export function privateQueryOptions<T>(path: string, token: string, accountID: string) {
  return queryOptions({
    queryKey: ['trade', accountID, path],
    queryFn: ({ signal }) => api<T>(path, { token, signal }).then((response) => response.data),
  });
}

export function usePrivate<T>(path: string, token: string, accountID: string, enabled = true) {
  return useQuery({ ...privateQueryOptions<T>(path, token, accountID), enabled });
}
