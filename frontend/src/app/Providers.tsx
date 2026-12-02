import type { ReactNode } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SessionProvider } from '../features/auth/session';

const query = new QueryClient({
  defaultOptions: { queries: { staleTime: 20_000, retry: false, networkMode: 'always' } },
});

export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={query}>
      <SessionProvider>
        <BrowserRouter>{children}</BrowserRouter>
      </SessionProvider>
    </QueryClientProvider>
  );
}
