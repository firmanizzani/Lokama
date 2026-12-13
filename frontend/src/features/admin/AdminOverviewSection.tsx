import {
  LoadingRows,
  LoadingValue,
  LoadingTableRows,
} from '../../shared/components/DashboardSkeleton';
import {
  ArrowRight,
  BriefcaseBusiness,
  Clock3,
  Flag,
  Headphones,
  ShieldBan,
  ShieldCheck,
  Store,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ActivityLogRow, SupportTicketRow, UserReportRow } from './admin-data';
import { EntityAvatar, StatusPill } from './AdminUiPrimitives';

const formatNum = (value: number) => new Intl.NumberFormat('id-ID').format(value);

export function AdminOverviewSection({
  pending = {},
  totalUmkm,
  totalInvestor,
  totalReports,
  suspendedCount,
  reports,
  tickets,
  logs,
  searchQuery,
  onReviewReport,
  onOpenTicket,
}: {
  pending?: Partial<Record<'metrics' | 'reports' | 'tickets' | 'logs', boolean>>;
  totalUmkm: number;
  totalInvestor: number;
  totalReports: number;
  suspendedCount: number;
  reports: UserReportRow[];
  tickets: SupportTicketRow[];
  logs: ActivityLogRow[];
  searchQuery: string;
  onReviewReport: (report: UserReportRow) => void;
  onOpenTicket: (ticket: SupportTicketRow) => void;
}) {
  const q = searchQuery.trim().toLowerCase();
  const visibleReports = (
    q
      ? reports.filter((item) =>
          [item.reporterName, item.targetLabel, item.category, item.status, item.reportCode]
            .join(' ')
            .toLowerCase()
            .includes(q),
        )
      : reports
  ).slice(0, 3);

  const visibleTickets = (
    q
      ? tickets.filter((item) =>
          [item.ticketCode, item.subject, item.userName, item.status]
            .join(' ')
            .toLowerCase()
            .includes(q),
        )
      : tickets
  ).slice(0, 3);

  const visibleLogs = (
    q
      ? logs.filter((item) =>
          [item.admin, item.activity, item.targetId, item.detail]
            .join(' ')
            .toLowerCase()
            .includes(q),
        )
      : logs
  ).slice(0, 3);

  const tones: ('indigo' | 'violet' | 'amber' | 'emerald')[] = [
    'indigo',
    'violet',
    'amber',
    'emerald',
  ];

  return (
    <>
      <div className="admin-kpi-grid">
        <article
          className="admin-kpi-card"
          aria-busy={pending.metrics}
        >
          <span className="admin-kpi-icon purple">
            <Store
              size={20}
              aria-hidden="true"
            />
          </span>
          <div className="admin-kpi-body">
            <span className="admin-kpi-label">Total UMKM</span>
            <div className="admin-kpi-value-row">
              <strong className="admin-kpi-value">
                {pending.metrics ? <LoadingValue /> : formatNum(totalUmkm)}
              </strong>
              <span className="admin-kpi-trend up-good">
                <TrendingUp
                  size={11}
                  aria-hidden="true"
                />
                +6,2%
              </span>
            </div>
            <span className="admin-kpi-sub">Dibanding 30 hari terakhir</span>
          </div>
        </article>

        <article
          className="admin-kpi-card"
          aria-busy={pending.metrics}
        >
          <span className="admin-kpi-icon indigo">
            <BriefcaseBusiness
              size={20}
              aria-hidden="true"
            />
          </span>
          <div className="admin-kpi-body">
            <span className="admin-kpi-label">Total Investor</span>
            <div className="admin-kpi-value-row">
              <strong className="admin-kpi-value">
                {pending.metrics ? <LoadingValue /> : formatNum(totalInvestor)}
              </strong>
              <span className="admin-kpi-trend up-good">
                <TrendingUp
                  size={11}
                  aria-hidden="true"
                />
                +4,8%
              </span>
            </div>
            <span className="admin-kpi-sub">Dibanding 30 hari terakhir</span>
          </div>
        </article>

        <article
          className="admin-kpi-card"
          aria-busy={pending.metrics}
        >
          <span className="admin-kpi-icon rose">
            <Flag
              size={20}
              aria-hidden="true"
            />
          </span>
          <div className="admin-kpi-body">
            <span className="admin-kpi-label">Laporan Masuk</span>
            <div className="admin-kpi-value-row">
              <strong className="admin-kpi-value">
                {pending.metrics ? <LoadingValue /> : formatNum(totalReports)}
              </strong>
              <span className="admin-kpi-trend up-bad">
                <TrendingUp
                  size={11}
                  aria-hidden="true"
                />
                +18,8%
              </span>
            </div>
            <span className="admin-kpi-sub">Dibanding 30 hari terakhir</span>
          </div>
        </article>

        <article
          className="admin-kpi-card"
          aria-busy={pending.metrics}
        >
          <span className="admin-kpi-icon crimson">
            <ShieldBan
              size={20}
              aria-hidden="true"
            />
          </span>
          <div className="admin-kpi-body">
            <span className="admin-kpi-label">Akun Ditangguhkan</span>
            <div className="admin-kpi-value-row">
              <strong className="admin-kpi-value">
                {pending.metrics ? <LoadingValue /> : formatNum(suspendedCount)}
              </strong>
              <span className="admin-kpi-trend down-good">
                <TrendingDown
                  size={11}
                  aria-hidden="true"
                />
                -12,5%
              </span>
            </div>
            <span className="admin-kpi-sub">Dibanding 30 hari terakhir</span>
          </div>
        </article>
      </div>

      <div className="admin-summary-grid">
        <section
          className="admin-card"
          aria-label="Laporan Pengguna Terbaru"
        >
          <div className="admin-card-header">
            <div className="admin-card-title">
              <span className="admin-card-title-icon">
                <Flag
                  size={14}
                  aria-hidden="true"
                />
              </span>
              <h2>Laporan Pengguna Terbaru</h2>
            </div>
            <Link
              className="admin-card-link"
              to="/admin/laporan"
            >
              Lihat Semua Laporan
              <ArrowRight
                size={13}
                aria-hidden="true"
              />
            </Link>
          </div>
          <div className="admin-mini-table-wrap">
            <table className="admin-mini-table">
              <thead>
                <tr>
                  <th>Pelapor / Target</th>
                  <th>Kategori</th>
                  <th>Status</th>
                  <th>Waktu</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody aria-busy={pending.reports}>
                {pending.reports ? (
                  <LoadingTableRows columns={5} />
                ) : visibleReports.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="admin-empty-cell"
                    >
                      Tidak ada laporan yang cocok dengan pencarian.
                    </td>
                  </tr>
                ) : (
                  visibleReports.map((report, idx) => (
                    <tr key={report.id}>
                      <td>
                        <div className="admin-cell-entity">
                          <EntityAvatar
                            name={report.reporterName}
                            tone={tones[idx % tones.length]}
                            size="sm"
                          />
                          <div className="admin-cell-stack">
                            <strong>{report.reporterName}</strong>
                            <small>{report.targetLabel}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <StatusPill label={report.category} />
                      </td>
                      <td>
                        <StatusPill label={report.status} />
                      </td>
                      <td className="admin-date-cell">{report.reportedAt}</td>
                      <td>
                        <button
                          type="button"
                          className="admin-btn-xs-primary"
                          onClick={() => onReviewReport(report)}
                        >
                          Tinjau
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section
          className="admin-card"
          aria-label="Moderasi Cepat"
        >
          <div className="admin-card-header">
            <div className="admin-card-title">
              <span className="admin-card-title-icon">
                <ShieldCheck
                  size={14}
                  aria-hidden="true"
                />
              </span>
              <h2>Moderasi Cepat</h2>
            </div>
            <Link
              className="admin-card-link"
              to="/admin/laporan"
            >
              Lihat Semua
              <ArrowRight
                size={13}
                aria-hidden="true"
              />
            </Link>
          </div>
          <div className="admin-quick-list">
            {pending.reports ? (
              <LoadingRows />
            ) : visibleReports.length === 0 ? (
              <p className="admin-empty-cell">Tidak ada antrean moderasi cepat.</p>
            ) : (
              visibleReports.map((report, idx) => (
                <div
                  key={'quick-' + report.id}
                  className="admin-quick-item"
                >
                  <div className="admin-quick-item-left">
                    <EntityAvatar
                      name={report.targetName}
                      tone={tones[idx % tones.length]}
                      size="sm"
                    />
                    <div className="admin-quick-item-info">
                      <strong>{report.targetName}</strong>
                      <small>
                        {report.targetType === 'UMKM' ? 'UMKM' : 'Investor'} · Laporan:{' '}
                        {report.category}
                      </small>
                    </div>
                  </div>
                  <div className="admin-quick-item-right">
                    <StatusPill label={report.status} />
                    <button
                      type="button"
                      className="admin-btn-xs-primary"
                      onClick={() => onReviewReport(report)}
                    >
                      Lihat Detail
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section
          className="admin-card"
          aria-label="Bantuan Pengguna"
        >
          <div className="admin-card-header">
            <div className="admin-card-title">
              <span className="admin-card-title-icon">
                <Headphones
                  size={14}
                  aria-hidden="true"
                />
              </span>
              <h2>Bantuan Pengguna</h2>
            </div>
            <Link
              className="admin-card-link"
              to="/admin/bantuan"
            >
              Lihat Semua Tiket
              <ArrowRight
                size={13}
                aria-hidden="true"
              />
            </Link>
          </div>
          <div className="admin-mini-table-wrap">
            <table className="admin-mini-table">
              <thead>
                <tr>
                  <th>No. Tiket</th>
                  <th>Subjek</th>
                  <th>Status</th>
                  <th>Waktu</th>
                </tr>
              </thead>
              <tbody aria-busy={pending.tickets}>
                {pending.tickets ? (
                  <LoadingTableRows columns={4} />
                ) : visibleTickets.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="admin-empty-cell"
                    >
                      Tidak ada tiket bantuan yang cocok.
                    </td>
                  </tr>
                ) : (
                  visibleTickets.map((ticket) => (
                    <tr
                      key={ticket.id}
                      style={{ cursor: 'pointer' }}
                      onClick={() => onOpenTicket(ticket)}
                    >
                      <td className="admin-code-cell">{ticket.ticketCode}</td>
                      <td>
                        <strong style={{ fontWeight: 680 }}>{ticket.subject}</strong>
                      </td>
                      <td>
                        <StatusPill label={ticket.status} />
                      </td>
                      <td className="admin-date-cell">{ticket.createdAt}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section
          className="admin-card"
          aria-label="Log Aktivitas Admin"
        >
          <div className="admin-card-header">
            <div className="admin-card-title">
              <span className="admin-card-title-icon">
                <Clock3
                  size={14}
                  aria-hidden="true"
                />
              </span>
              <h2>Log Aktivitas Admin</h2>
            </div>
            <Link
              className="admin-card-link"
              to="/admin/aktivitas"
            >
              Lihat Semua
              <ArrowRight
                size={13}
                aria-hidden="true"
              />
            </Link>
          </div>
          <div className="admin-feed-list">
            {pending.logs ? (
              <LoadingRows />
            ) : visibleLogs.length === 0 ? (
              <p className="admin-empty-cell">Belum ada aktivitas tercatat.</p>
            ) : (
              visibleLogs.map((entry, idx) => (
                <div
                  key={entry.id}
                  className="admin-feed-item"
                >
                  <div className="admin-feed-left">
                    <EntityAvatar
                      name={entry.admin}
                      tone={tones[idx % tones.length]}
                      size="sm"
                    />
                    <span className="admin-feed-text">
                      <strong>{entry.admin}</strong> {entry.shortSentence}{' '}
                      <strong>{entry.shortTarget}</strong>
                    </span>
                  </div>
                  <span className="admin-feed-time">{entry.time}</span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </>
  );
}
