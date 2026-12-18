import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError, registerAuthRefreshHandler, type Account } from '../../shared/lib/api';
import { rememberAccountHome } from './account-navigation';

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key } = import.meta.env;
const authConfigured = Boolean(url && key);
export let supabase: SupabaseClient | null = null;
let pendingClient: Promise<SupabaseClient> | undefined;
function loadClient() {
  pendingClient ??= import('@supabase/supabase-js')
    .then(({ createClient }) => createClient(url, key, { auth: { flowType: 'pkce' } }))
    .catch((error) => {
      pendingClient = undefined;
      throw error;
    });
  return pendingClient;
}
type SessionState = {
  session: Session | null;
  loading: boolean;
  recovery: boolean;
  finishRecovery: () => void;
};
const SessionContext = createContext<SessionState | null>(null);

const recoveryDoneKey = 'lokama.recovery-finished';

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(authConfigured);
  const [recovery, setRecovery] = useState(false);
  const query = useQueryClient();

  function finishRecovery() {
    setRecovery(false);
    try {
      localStorage.setItem(recoveryDoneKey, String(Date.now()));
    } catch {
      // Ignore storage errors when syncing recovery state across tabs.
    }
  }

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === recoveryDoneKey) setRecovery(false);
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!authConfigured) return;
    let active = true;
    let unsubscribe: (() => void) | undefined;
    void loadClient()
      .then((client) => {
        if (!active) return;
        supabase = client;
        registerAuthRefreshHandler(async () => {
          const { data, error } = await client.auth.refreshSession();
          if (error || !data.session?.access_token) {
            await client.auth.signOut().catch(() => undefined);
            return null;
          }
          return data.session.access_token;
        });
        const { data } = client.auth.onAuthStateChange((event, next) => {
          setSession(next);
          setLoading(false);
          if (event === 'PASSWORD_RECOVERY') setRecovery(true);
          if (event === 'USER_UPDATED' || event === 'SIGNED_OUT') setRecovery(false);
          if (event === 'SIGNED_OUT') query.clear();
        });
        unsubscribe = () => data.subscription.unsubscribe();
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [query]);

  return (
    <SessionContext.Provider
      value={{ session, loading, recovery, finishRecovery }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('Session provider required');
  return ctx;
}

export function useAccount() {
  const { session } = useSession();
  return useQuery({
    queryKey: ['account', session?.user.id],
    enabled: Boolean(session),
    retry: (failureCount, error) =>
      failureCount < 2 && error instanceof ApiError && error.status >= 500 && error.status < 600,
    retryDelay: (attempt) => Math.min(500 * 2 ** attempt, 2_000),
    queryFn: ({ signal }) =>
      api<Account>('/me', { token: session?.access_token, signal }).then((r) => {
        if (session?.user.id) rememberAccountHome(session.user.id, r.data);
        return r.data;
      }),
  });
}
