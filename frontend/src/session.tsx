import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { createClient, type Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type Account } from './api';

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key } = import.meta.env;
export const supabase = url && key ? createClient(url, key, { auth: { flowType: 'pkce' } }) : null;
type SessionState = { session: Session | null; loading: boolean; recovery: boolean; finishRecovery: () => void };
const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [recovery, setRecovery] = useState(false);
  const query = useQueryClient();

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      setLoading(false);
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      if (event === 'SIGNED_OUT') query.clear();
    });
    return () => data.subscription.unsubscribe();
  }, [query]);

  return <SessionContext.Provider value={{ session, loading, recovery, finishRecovery: () => setRecovery(false) }}>{children}</SessionContext.Provider>;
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
    retry: false,
    queryFn: ({ signal }) => api<Account>('/me', { token: session?.access_token, signal }).then(r => r.data),
  });
}
