import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/plus-jakarta-sans';
import { App } from './app/App';
import { Providers } from './app/Providers';
import './styles/base.css';
import './features/workspace/workspace.css';
import './styles/public.css';
import './styles/navigation-tabs.css';
import './styles/public-pages-system.css';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Providers>
      <App />
    </Providers>
  </React.StrictMode>,
);
