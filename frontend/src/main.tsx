import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@fontsource-variable/plus-jakarta-sans';
import { SessionProvider } from './session';
import { App } from './app';
import './styles.css';
import './workspace.css';
import './public.css';

const query = new QueryClient({ defaultOptions: { queries: { staleTime: 20_000, retry: false } } });
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={query}>
      <SessionProvider><BrowserRouter><App /></BrowserRouter></SessionProvider>
    </QueryClientProvider>
  </React.StrictMode>,
);
