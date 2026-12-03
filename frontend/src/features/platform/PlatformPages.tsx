import { WorkspacePageHeading } from '../workspace/WorkspacePageHeading';
import type { FormEvent } from 'react';
import { Bell } from 'lucide-react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../../shared/lib/api';
import { Notice } from '../../shared/components/Notice';
import { BrowseStatus } from '../../shared/components/BrowseStatus';
import { supabase, useAccount, useSession } from '../auth/session';
import { usePrivate } from '../../shared/hooks/usePrivate';
import { useTradeAction } from '../../shared/hooks/useTradeAction';

type Props = { token: string; accountID: string };
type Notification = {
  event_key: string;
  title: string;
  target: string;
  occurred_at: string;
  read_at?: string;
};
type Report = {
  id: string;
  business_name: string;
  reason: string;
  status: string;
  account_status: string;
  created_at: string;
  actions: { id: string; action: string; note: string; created_at: string }[];
};
const adminActions: Record<string, string> = {
  suspend: 'Batasi akun',
  restore: 'Pulihkan akun',
  dismiss: 'Tutup laporan',
};
const reportStates: Record<string, string> = {
  open: 'Perlu ditinjau',
  resolved: 'Ditangani',
  dismissed: 'Ditutup',
};

export function NotificationsWorkspace({ token, accountID }: Props) {
  const result = usePrivate<Notification[]>('/notifications', token, accountID);
  const query = useQueryClient();
  async function mark(key: string) {
    await api('/notifications/read', { method: 'POST', body: { event_key: key }, token });
    await query.invalidateQueries({ queryKey: ['trade', accountID, '/notifications'] });
  }
  return (
    <>
      <div className="page-intro compact">
        <WorkspacePageHeading>
          <h1>Notifikasi</h1>
          <p>Pantau perubahan kemitraan, stok, tagihan, dan diskusi.</p>
        </WorkspacePageHeading>
      </div>
      <BrowseStatus
        loading={result.isPending}
        error={result.error}
        empty={result.data?.length === 0}
        retry={() => void result.refetch()}
      >
        <div className="workspace-list">
          {result.data?.map((n) => (
            <article key={n.event_key}>
              <div>
                <h2>{n.title}</h2>
                <p>
                  {new Date(n.occurred_at).toLocaleString('id-ID')} ·{' '}
                  {n.read_at ? 'Sudah dibaca' : 'Baru'}
                </p>
              </div>
              <div className="actions">
                {!n.read_at && (
                  <button
                    className="button ghost"
                    onClick={() =>
                      void mark(n.event_key).catch(() => {
                        void result.refetch();
                      })
                    }
                  >
                    Tandai dibaca
                  </button>
                )}
                <Link
                  className="button outline"
                  to={n.target}
                >
                  <Bell size={16} /> Buka
                </Link>
              </div>
            </article>
          ))}
        </div>
      </BrowseStatus>
    </>
  );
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
    <AdminReports
      token={session.access_token}
      accountID={session.user.id}
    />
  );
}

function AdminReports({ token, accountID }: Props) {
  const result = usePrivate<Report[]>('/admin/reports', token, accountID);
  const action = useTradeAction(token);
  async function moderate(e: FormEvent<HTMLFormElement>, id: string) {
    e.preventDefault();
    const form = e.currentTarget;
    const fields = new FormData(form);
    if (
      await action.send(
        '/admin/reports/' + id + '/actions',
        { action: fields.get('action'), note: String(fields.get('note') || '').trim() },
        'Tindakan moderasi tercatat.',
      )
    )
      form.reset();
  }
  return (
    <section className="container section">
      <div className="page-intro">
        <h1>Moderasi Lokama</h1>
        <p>Tinjau laporan pengguna, kelola akses, dan lihat riwayat tindakan.</p>
      </div>
      <div className="actions">
        <button
          className="button outline"
          onClick={() => void supabase?.auth.signOut()}
        >
          Keluar
        </button>
      </div>
      {action.feedback}
      <BrowseStatus
        loading={result.isPending}
        error={result.error}
        empty={result.data?.length === 0}
        retry={() => void result.refetch()}
      >
        <div className="trade-stack">
          {result.data?.map((report) => (
            <article
              key={report.id}
              className="editor"
            >
              <h2>
                {report.business_name} · {reportStates[report.status]}
              </h2>
              <p>{report.reason}</p>
              <p>
                {new Date(report.created_at).toLocaleString('id-ID')} ·{' '}
                {report.account_status === 'suspended' ? 'Akun dibatasi' : 'Akun aktif'}
              </p>
              {(report.status === 'open' || report.account_status === 'suspended') && (
                <form
                  className="form-stack"
                  onSubmit={(e) => void moderate(e, report.id)}
                >
                  <label>
                    Tindakan
                    <select name="action">
                      {report.account_status === 'suspended' && (
                        <option value="restore">Pulihkan akun</option>
                      )}
                      {report.status === 'open' && (
                        <>
                          <option value="dismiss">Tutup laporan</option>
                          {report.account_status !== 'suspended' && (
                            <option value="suspend">Batasi akun</option>
                          )}
                        </>
                      )}
                    </select>
                  </label>
                  <label>
                    Alasan tindakan
                    <textarea
                      name="note"
                      required
                      rows={2}
                      minLength={3}
                      maxLength={700}
                    />
                  </label>
                  <button
                    className="button primary"
                    disabled={Boolean(action.pending)}
                  >
                    Simpan tindakan
                  </button>
                </form>
              )}
              {report.actions.map((entry) => (
                <div
                  className="payment-row"
                  key={entry.id}
                >
                  <strong>{adminActions[entry.action]}</strong>
                  <p>
                    {entry.note} · {new Date(entry.created_at).toLocaleString('id-ID')}
                  </p>
                </div>
              ))}
            </article>
          ))}
        </div>
      </BrowseStatus>
    </section>
  );
}
