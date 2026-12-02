import { useQuery } from '@tanstack/react-query';
import { api } from './api';

export type Category = { code: string; label: string };
export const fallbackCategories: Category[] = [
  { code: 'makanan', label: 'Makanan' },
  { code: 'minuman', label: 'Minuman' },
  { code: 'kerajinan', label: 'Kerajinan' },
  { code: 'fesyen', label: 'Fesyen' },
  { code: 'rumah-tangga', label: 'Rumah Tangga' },
  { code: 'lainnya', label: 'Lainnya' },
];
export function useCategories() {
  return useQuery({
    queryKey: ['discovery', 'categories'],
    queryFn: ({ signal }) => api<Category[]>('/categories', { signal }).then((r) => r.data),
    staleTime: 600_000,
  });
}
export function categoryLabel(code?: string) {
  return fallbackCategories.find((cat) => cat.code === code)?.label || 'Lainnya';
}
