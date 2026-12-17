import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Bell, Check, CheckCheck, CircleCheck, Clock3, FileText, Package, X } from 'lucide-react';
import { WorkspacePageHeading } from '../workspace/WorkspacePageHeading';
import { PartnerPageState } from '../partnerships/PartnershipPages';
import { api, ApiError } from '../../shared/lib/api';
import { Notice } from '../../shared/components/Notice';
import { usePrivate } from '../../shared/hooks/usePrivate';
import '../partnerships/partnership-pages.css';

type Notification = {
  event_key: string;
  title: string;
  target: string;
  occurred_at: string;
  read_at?: string;
};
export function NotificationInbox({
  token,
  accountID,
  investor = false,
}: {
  token: string;
  accountID: string;
  investor?: boolean;
}) {
  const query = usePrivate<Notification[]>('/notifications', token, accountID),
    cache = useQueryClient();
  const [filter, setFilter] = useState('all'),
    [error, setError] = useState(''),
    [pending, setPending] = useState('');
  const category = (n: Notification) =>
    investor && n.event_key.startsWith('discussion:')
      ? 'discussions'
      : n.event_key.startsWith('application:')
        ? 'applications'
        : n.event_key.startsWith('agreement:')
          ? 'agreements'
          : 'system';
  const items = query.data?.filter((n) => filter === 'all' || category(n) === filter);
  const relative = (value: string) => {
    const seconds = (new Date(value).getTime() - Date.now()) / 1000;
    const unit: Intl.RelativeTimeFormatUnit =
      Math.abs(seconds) < 3600 ? 'minute' : Math.abs(seconds) < 86400 ? 'hour' : 'day';
    return new Intl.RelativeTimeFormat('id-ID', { numeric: 'auto' }).format(
      Math.round(seconds / (unit === 'minute' ? 60 : unit === 'hour' ? 3600 : 86400)),
      unit,
    );
  };
  const unreadCount = query.data?.filter((n) => !n.read_at).length ?? 0;
  async function mark(n: Notification) {
    if (n.read_at) return;
    setPending(n.event_key);
    setError('');
    try {
      await api('/notifications/read', { method: 'POST', token, body: { event_key: n.event_key } });
      await cache.invalidateQueries({ queryKey: ['trade', accountID, '/notifications'] });
    } catch {
      setError('Notifikasi belum dapat ditandai dibaca. Coba lagi.');
    } finally {
      setPending('');
    }
  }
  async function markAll() {
    const unread = query.data?.filter((n) => !n.read_at) ?? [];
    if (unread.length === 0) return;
    setPending('__all__');
    setError('');
    try {
      try {
        await api('/notifications/read-all', { method: 'POST', token, body: {} });
      } catch (err) {
        if (!(err instanceof ApiError && (err.status === 404 || err.status === 405))) throw err;
        for (let i = 0; i < unread.length; i += 6) {
          await Promise.all(
            unread
              .slice(i, i + 6)
              .map((n) =>
                api('/notifications/read', { method: 'POST', token, body: { event_key: n.event_key } }),
              ),
          );
        }
      }
      await cache.invalidateQueries({ queryKey: ['trade', accountID, '/notifications'] });
    } catch {
      setError('Semua notifikasi belum dapat ditandai dibaca. Coba lagi.');
    } finally {
      setPending('');
    }
  }
  return (
    <>
      {!investor && (
        <WorkspacePageHeading>
          <h1>Notifikasi</h1>
          <p>Pantau pengajuan, kesepakatan, stok, dan setoran usaha Anda.</p>
        </WorkspacePageHeading>
      )}
      <div className="partner-notification-toolbar">
        <nav
          className="partner-notification-tabs"
          aria-label="Jenis notifikasi"
        >
          {(investor
            ? [
                ['all', 'Semua'],
                ['discussions', 'Diskusi'],
                ['system', 'Sistem'],
              ]
            : [
                ['all', 'Semua'],
                ['applications', 'Pengajuan'],
                ['agreements', 'Kesepakatan'],
                ['system', 'Sistem'],
              ]
          ).map(([id, label]) => (
            <button
              type="button"
              aria-pressed={id === filter}
              className={id === filter ? 'active' : ''}
              key={id}
              onClick={() => setFilter(id)}
            >
              {label}
            </button>
          ))}
        </nav>
        {unreadCount > 0 && (
          <button
            type="button"
            className="button outline partner-notification-read-all"
            disabled={pending === '__all__'}
            onClick={() => void markAll()}
          >
            <CheckCheck
              size={16}
              aria-hidden="true"
            />
            {pending === '__all__' ? 'Menandai…' : `Tandai semua dibaca (${unreadCount})`}
          </button>
        )}
      </div>
      {error && <Notice error>{error}</Notice>}
      <section
        className="partner-notifications"
        aria-label="Daftar notifikasi"
      >
        <PartnerPageState
          loading={query.isPending}
          error={query.error}
          retry={() => void query.refetch()}
          empty={items?.length === 0}
          message="Belum ada notifikasi pada kategori ini."
        >
          {items?.map((n) => {
            const key = n.event_key.split(':')[0];
            const rejected = n.title.toLowerCase().includes('ditolak'),
              approved = n.title.toLowerCase().includes('disetujui');
            const Icon = rejected
              ? X
              : approved
                ? CircleCheck
                : key === 'application'
                  ? FileText
                  : key === 'expiry' || key === 'expiry-incoming'
                    ? Package
                    : key === 'payment' || key === 'invoice'
                      ? Clock3
                      : Bell;
            const detail =
              key === 'discussion'
                ? 'Buka percakapan untuk melihat pesan terbaru dari UMKM.'
                : key === 'application'
                  ? 'Lihat pengajuan dan tanggapan calon mitra.'
                  : key === 'agreement'
                    ? 'Tinjau ketentuan dan persetujuan kerja sama.'
                    : key === 'invoice' || key === 'payment'
                      ? 'Periksa tagihan dan perkembangan setoran.'
                      : key.startsWith('expiry')
                        ? 'Periksa tanggal kedaluwarsa dan stok tersisa.'
                        : 'Buka untuk melihat perkembangan terbaru.';
            return (
              <article
                key={n.event_key}
                className="partner-notification-row"
                data-unread={!n.read_at}
              >
                <span
                  className="partner-notification-icon"
                  data-kind={rejected ? 'rejected' : approved ? 'accepted' : key}
                >
                  <Icon size={17} />
                </span>
                <Link
                  to={
                    investor && n.target.startsWith('/diskusi/')
                      ? '/mitra-modal' + n.target
                      : n.target
                  }
                  onClick={() => void mark(n)}
                >
                  <h2>{n.title}</h2>
                  <p>{detail}</p>
                </Link>
                <time
                  dateTime={n.occurred_at}
                  title={new Date(n.occurred_at).toLocaleString('id-ID')}
                >
                  {relative(n.occurred_at)}
                </time>
                {!n.read_at && (
                  <button
                    type="button"
                    className="partner-notification-read"
                    disabled={pending === n.event_key}
                    onClick={() => void mark(n)}
                    aria-label={`Tandai dibaca: ${n.title}`}
                  >
                    <Check size={15} />
                  </button>
                )}
              </article>
            );
          })}
        </PartnerPageState>
      </section>
    </>
  );
}
