import type { Account } from '../../shared/lib/api';

export function accountHome(account: Account) {
  if (account.role === 'admin') return '/admin';
  if (account.role === 'capital_partner') return '/mitra-modal';
  return account.business ? '/app' : '/onboarding';
}

export function signInDestination(account: Account, next: string | null, origin: string) {
  const home = accountHome(account);
  if (!next?.startsWith('/') || next.startsWith('//') || next.includes('\\')) return home;

  const url = new URL(next, origin);
  if (url.origin !== origin) return home;

  const section = url.pathname.split('/')[1];
  const compatible =
    (section === 'mitra-modal' && account.role === 'capital_partner') ||
    (section === 'admin' && account.role === 'admin') ||
    ((section === 'app' || url.pathname === '/onboarding') &&
      account.role === 'business_manager') ||
    /^\/(?:umkm|ekspansi|diskusi)\//.test(url.pathname);

  return compatible ? url.pathname + url.search + url.hash : home;
}
