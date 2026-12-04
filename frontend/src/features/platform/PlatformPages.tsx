import { NotificationInbox } from './NotificationInbox';
import { AdminDashboard } from '../admin/AdminDashboard';

import type { FormEvent } from 'react';

import { Navigate, useLocation } from 'react-router-dom';

import { Notice } from '../../shared/components/Notice';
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
      <summary>Laporkan profil usaha</summary>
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
  if (loading || (session && account.isPending))
    return (
      <section className="container section">
        <Notice>Memuat akun…</Notice>
      </section>
    );
  if (!session)
    return (
      <Navigate
        replace
        to={'/masuk?' + new URLSearchParams({ next: loc.pathname })}
      />
    );
  if (account.data?.role !== 'admin')
    return (
      <section className="container section">
        <Notice error>{account.error?.message || 'Halaman ini khusus admin internal.'}</Notice>
      </section>
    );
  return (
    <AdminDashboard
      token={session.access_token}
      accountID={session.user.id}
      adminEmail={session.user.email}
    />
  );
}
