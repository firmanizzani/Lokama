import { queryOptions, useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';

export function privateQueryOptions<T>(path: string, token: string, accountID: string) {
  return queryOptions({
    queryKey: ['trade', accountID, path],
    queryFn: ({ signal }) => api<T>(path, { token, signal }).then((response) => response.data),
  });
}

export function usePrivate<T>(path: string, token: string, accountID: string, enabled = true) {
  const live =
    /^\/(applications|partnerships|shipments|supply-requests|invoices|notifications)(?:[/?]|$)/.test(
      path,
    );
  return useQuery({
    ...privateQueryOptions<T>(path, token, accountID),
    enabled,
    refetchInterval: enabled && live ? 15_000 : false,
    refetchIntervalInBackground: false,
  });
}
