import type { Account } from '../../shared/lib/api';

const allowedHomes = new Set(['/admin', '/mitra-modal', '/app', '/onboarding']);

function homeStorageKey(userID: string) {
  return 'lokama:account-home:' + userID;
}

export function accountHome(account: Account) {
  if (account.role === 'admin') return '/admin';
  if (account.role === 'capital_partner') return '/mitra-modal';
  return account.business ? '/app' : '/onboarding';
}

export function rememberAccountHome(userID: string, account: Account) {
  try {
    localStorage.setItem(homeStorageKey(userID), accountHome(account));
  } catch {
    // Storage may be unavailable in restricted browsing contexts.
  }
}

export function readRememberedAccountHome(userID?: string | null) {
  if (!userID) return null;
  try {
    const saved = localStorage.getItem(homeStorageKey(userID));
    return saved && allowedHomes.has(saved) ? saved : null;
  } catch {
    return null;
  }
}

export function safeRedirectTarget(next: string | null, origin: string) {
  if (!next?.startsWith('/') || next.startsWith('//') || next.includes('\\')) return null;
  const url = new URL(next, origin);
  if (url.origin !== origin) return null;
  if (
    !/^\/(?:app(?:\/|$)|onboarding$|umkm\/|ekspansi\/|diskusi\/|mitra-modal(?:\/|$)|admin(?:\/|$))/.test(
      url.pathname,
    )
  ) {
    return null;
  }
  return url.pathname + url.search + url.hash;
}

export function signInDestination(account: Account, next: string | null, origin: string) {
  const home = accountHome(account);
  const safe = safeRedirectTarget(next, origin);
  if (!safe) return home;

  const url = new URL(safe, origin);
  const section = url.pathname.split('/')[1];
  const compatible =
    (section === 'mitra-modal' && account.role === 'capital_partner') ||
    (section === 'admin' && account.role === 'admin') ||
    ((section === 'app' || url.pathname === '/onboarding') &&
      account.role === 'business_manager') ||
    /^\/(?:umkm|ekspansi|diskusi)\//.test(url.pathname);

  return compatible ? safe : home;
}

export function immediateSignInDestination(
  userID: string,
  account: Account | undefined,
  next: string | null,
  origin: string,
) {
  if (account) return signInDestination(account, next, origin);
  const remembered = readRememberedAccountHome(userID);
  const safe = safeRedirectTarget(next, origin);
  if (safe) {
    // If redirected from the generic /app entry before role resolved, prefer the remembered role home.
    if (safe === '/app' && remembered && remembered !== '/app') return remembered;
    return safe;
  }
  return remembered ?? '/app';
}
