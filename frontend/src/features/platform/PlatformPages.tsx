import { NotificationInbox } from './NotificationInbox';
import { AdminDashboard } from '../admin/AdminDashboard';
import { AdminRouteState } from '../admin/AdminRouteState';

import { Flag } from 'lucide-react';
import type { FormEvent } from 'react';

import { Navigate, useLocation } from 'react-router-dom';

import { useAccount, useSession } from '../auth/session';
import { useTradeAction } from '../../shared/hooks/useTradeAction';

type Props = { token: string; accountID: string };

export function NotificationsWorkspace(props: Props) {
  return <NotificationInbox {...props} />;
}

export function ReportBusinessForm({ slug }: { slug: string }) {
  const { session } = useSession();
  const action = useTradeAction(session?.access_token || '');
  if (!session) return null;
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fields = new FormData(form);
    if (
      await action.send(
        '/moderation/reports',
        { business_slug: slug, reason: String(fields.get('reason') || '').trim() },
        'Laporan dikirim ke admin.',
      )
    )
      form.reset();
  }
  return (
    <details className="editor report-business">
      <summary>
        <Flag
          size={15}
          aria-hidden="true"
        />{' '}
        Laporkan profil usaha
      </summary>
      <form
        className="form-stack"
        onSubmit={send}
      >
        {action.feedback}
        <label>
          Alasan laporan
          <textarea
            name="reason"
            rows={3}
            placeholder="Jelaskan ketidaksesuaian, spam, atau indikasi pelanggaran (min. 10 karakter)..."
            required
            minLength={10}
            maxLength={700}
          />
        </label>
        <button
          className="button outline"
          disabled={Boolean(action.pending)}
        >
          Kirim laporan
        </button>
      </form>
    </details>
  );
}

export function AdminArea() {
  const { session, loading } = useSession();
  const account = useAccount();
  const loc = useLocation();
  if (loading || (session && account.isPending)) return <AdminRouteState />;
  if (!session)
    return (
      <Navigate
        replace
        to={'/masuk?' + new URLSearchParams({ next: loc.pathname })}
      />
    );
  if (account.isError)
    return (
      <AdminRouteState
        error={account.error.message}
        retry={() => void account.refetch()}
      />
    );
  if (account.data?.role !== 'admin')
    return (
      <Navigate
        replace
        to={
          account.data?.role === 'capital_partner'
            ? '/mitra-modal'
            : account.data?.business
              ? '/app'
              : '/onboarding'
        }
      />
    );
  return (
    <AdminDashboard
      token={session.access_token}
      accountID={session.user.id}
      adminEmail={session.user.email}
    />
  );
}
