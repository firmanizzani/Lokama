import { type FormEvent, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  ClipboardList,
  FileText,
  Flag,
  Headphones,
  HelpCircle,
  MessageSquareText,
  MoreHorizontal,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { api } from '../../shared/lib/api';
import { Notice } from '../../shared/components/Notice';
import { LoadingRows } from '../../shared/components/DashboardSkeleton';
import { ConsignmentDialog } from '../partnerships/ConsignmentUI';
import { useAccount } from '../auth/session';
import './support-center.css';

export type SupportTicketCategory =
  'Akun & Profil' | 'Verifikasi' | 'Fitur & Layanan' | 'Peluang Ekspansi';
type SupportTicketReply = { sender: string; body: string; created_at: string };
export type UserSupportTicket = {
  id: string;
  ticket_code: string;
  user_name: string;
  subject: string;
  category: string;
  status: string;
  message: string;
  created_at: string;
  last_replied_at?: string;
  replies: SupportTicketReply[];
};
type UserReport = {
  id: string;
  business_name: string;
  business_slug: string;
  category: string;
  reason: string;
  status: string;
  created_at: string;
  actions: { id: string; action: string; note: string; created_at: string }[];
};
type PublicBusinessOption = { slug: string; name: string; city: string };
type Tab = 'tickets' | 'report';
const categories: SupportTicketCategory[] = [
  'Akun & Profil',
  'Verifikasi',
  'Fitur & Layanan',
  'Peluang Ekspansi',
];
const reportCategories = [
  ['Konten Menyesatkan', 'Informasi menyesatkan'],
  ['Spam', 'Spam'],
  ['Penyalahgunaan Akun', 'Penyalahgunaan akun'],
  ['Lainnya', 'Lainnya'],
] as const;
const ticketStates: Record<string, { label: string; tone: string }> = {
  open: { label: 'Menunggu balasan', tone: 'waiting' },
  Baru: { label: 'Menunggu balasan', tone: 'waiting' },
  in_progress: { label: 'Diproses', tone: 'progress' },
  Diproses: { label: 'Diproses', tone: 'progress' },
  waiting_response: { label: 'Menunggu respons', tone: 'waiting' },
  'Menunggu Respon': { label: 'Menunggu respons', tone: 'waiting' },
  resolved: { label: 'Selesai', tone: 'done' },
  Selesai: { label: 'Selesai', tone: 'done' },
};
const reportStates: Record<string, { label: string; tone: string }> = {
  open: { label: 'Diterima', tone: 'done' },
  in_progress: { label: 'Ditinjau', tone: 'progress' },
  resolved: { label: 'Selesai', tone: 'done' },
  dismissed: { label: 'Ditolak', tone: 'rejected' },
};
const date = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' });
const time = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' });
function timestamp(value: string) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? '—' : date.format(parsed) + ', ' + time.format(parsed);
}
function DateCell({ value }: { value: string }) {
  const parsed = new Date(value);
  return (
    <time dateTime={value}>
      {Number.isNaN(parsed.getTime()) ? (
        '—'
      ) : (
        <>
          {date.format(parsed)}
          <small>{time.format(parsed)}</small>
        </>
      )}
    </time>
  );
}
function Status({ status, report = false }: { status: string; report?: boolean }) {
  const state = (report ? reportStates : ticketStates)[status] ?? {
    label: status,
    tone: 'neutral',
  };
  return (
    <span
      className="support-status"
      data-tone={state.tone}
    >
      {state.label}
    </span>
  );
}
export function SupportCenter({
  token,
  accountID,
  defaultTab = 'tickets',
}: {
  token: string;
  accountID: string;
  defaultTab?: Tab;
}) {
  const cache = useQueryClient();
  const account = useAccount();
  const [activeTab, setActiveTab] = useState<Tab>(defaultTab);
  const [form, setForm] = useState<Tab | null>(null);
  const [selected, setSelected] = useState<
    { kind: 'tickets'; item: UserSupportTicket } | { kind: 'report'; item: UserReport } | null
  >(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState<SupportTicketCategory>('Akun & Profil');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [businessSlug, setBusinessSlug] = useState('');
  const [reportCategory, setReportCategory] = useState<string>('Konten Menyesatkan');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const tickets = useQuery({
    queryKey: ['support-tickets', accountID],
    queryFn: ({ signal }) =>
      api<UserSupportTicket[]>('/support/tickets', { token, signal }).then((r) => r.data),
    enabled: !!token,
  });
  const reports = useQuery({
    queryKey: ['support-reports', accountID],
    queryFn: ({ signal }) =>
      api<UserReport[]>('/moderation/reports/me', { token, signal }).then((r) => r.data),
    enabled: !!token && activeTab === 'report',
  });
  const businesses = useQuery({
    queryKey: ['support-public-businesses', 'all'],
    queryFn: async ({ signal }) => {
      const items = new Map<string, PublicBusinessOption>();
      const visited = new Set<string>();
      let cursor = '';
      do {
        const response = await api<PublicBusinessOption[]>(
          '/businesses' + (cursor ? '?' + new URLSearchParams({ cursor }) : ''),
          { signal },
        );
        for (const business of response.data) items.set(business.slug, business);
        cursor = response.meta.next_cursor ?? '';
        if (cursor && visited.has(cursor))
          throw Error('Daftar UMKM belum dapat dimuat lengkap. Coba lagi.');
        visited.add(cursor);
      } while (cursor);
      return [...items.values()];
    },
    enabled: form === 'report',
  });
  const isTicket = activeTab === 'tickets';
  const query = isTicket ? tickets : reports;
  const states = isTicket ? ticketStates : reportStates;
  const options = [...new Set(Object.values(states).map((s) => s.label))];
  const matches = (values: string[], itemStatus: string) =>
    values
      .join(' ')
      .toLocaleLowerCase('id-ID')
      .includes(search.trim().toLocaleLowerCase('id-ID')) &&
    (status === 'all' || states[itemStatus]?.label === status);
  const filteredTickets = (tickets.data ?? []).filter((t) =>
    matches([t.subject, t.ticket_code, t.category], t.status),
  );
  const filteredReports = (reports.data ?? []).filter((r) =>
    matches([r.business_name, r.category, r.reason], r.status),
  );
  const total = isTicket ? filteredTickets.length : filteredReports.length;
  const pageCount = Math.max(1, Math.ceil(total / 10));
  const current = Math.min(page, pageCount);
  const start = (current - 1) * 10;
  function changeTab(tab: Tab) {
    setActiveTab(tab);
    setSearch('');
    setStatus('all');
    setPage(1);
    setSuccess('');
  }
  function openForm() {
    setError('');
    setSuccess('');
    setForm(activeTab);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !form) return;
    const kind = form;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      if (kind === 'tickets') {
        if (subject.trim().length < 3 || message.trim().length < 3)
          throw Error('Isi subjek dan detail kendala minimal 3 karakter.');
        await api('/support/tickets', {
          method: 'POST',
          token,
          body: { subject: subject.trim(), category, message: message.trim() },
        });
        setSubject('');
        setMessage('');
        setCategory('Akun & Profil');
      } else {
        if (!businessSlug || reason.trim().length < 10)
          throw Error('Pilih UMKM dan jelaskan laporan minimal 10 karakter.');
        await api('/moderation/reports', {
          method: 'POST',
          token,
          body: { business_slug: businessSlug, category: reportCategory, reason: reason.trim() },
        });
        setBusinessSlug('');
        setReason('');
        setReportCategory('Konten Menyesatkan');
      }
      setForm(null);
      setPage(1);
      setSearch('');
      setStatus('all');
      setSuccess(
        kind === 'tickets'
          ? 'Tiket bantuan terkirim. Pantau balasan admin melalui detail tiket.'
          : 'Laporan terkirim. Pantau perkembangannya melalui detail laporan.',
      );
      await cache.invalidateQueries({
        queryKey: [kind === 'tickets' ? 'support-tickets' : 'support-reports', accountID],
      });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Belum dapat mengirim. Coba lagi.');
    } finally {
      setBusy(false);
    }
  }
  const openDetail = (value: NonNullable<typeof selected>) => {
    setSelected(value);
  };
  return (
    <div className="support-center">
      <nav
        className="support-tabs"
        aria-label="Layanan bantuan dan pelaporan"
      >
        <button
          type="button"
          aria-pressed={isTicket}
          onClick={() => changeTab('tickets')}
        >
          <HelpCircle size={16} />
          Tiket Bantuan
        </button>
        <button
          type="button"
          aria-pressed={!isTicket}
          onClick={() => changeTab('report')}
        >
          <Flag size={16} />
          Laporkan UMKM
        </button>
      </nav>
      {success && <Notice>{success}</Notice>}
      <section
        className="support-history"
        aria-label={isTicket ? 'Riwayat tiket bantuan' : 'Riwayat laporan UMKM'}
      >
        <div className="support-callout">
          <span className="support-callout-icon">
            {isTicket ? <Headphones size={23} /> : <Flag size={23} />}
          </span>
          <div>
            <h2>
              {isTicket ? 'Butuh bantuan dari tim Lokama?' : 'Temukan profil UMKM yang bermasalah?'}
            </h2>
            <p>
              {isTicket
                ? 'Buat tiket untuk melaporkan kendala atau pertanyaan Anda.'
                : 'Laporkan agar ditinjau oleh tim moderasi Lokama.'}
            </p>
          </div>
          <button
            type="button"
            className="button primary"
            aria-haspopup="dialog"
            onClick={openForm}
          >
            <Plus size={16} />
            {isTicket ? 'Buat Tiket' : 'Buat Laporan'}
          </button>
        </div>
        <div className="support-list-filters">
          <label className="support-search">
            <Search size={18} />
            <input
              type="search"
              aria-label={isTicket ? 'Cari tiket bantuan' : 'Cari laporan'}
              placeholder={isTicket ? 'Cari tiket bantuan…' : 'Cari laporan…'}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <select
            aria-label="Filter status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">Semua status</option>
            {options.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        {query.isPending ? (
          <LoadingRows />
        ) : query.isError ? (
          <div className="support-load-error">
            <Notice error>Riwayat belum dapat dimuat.</Notice>
            <button
              type="button"
              className="button outline"
              onClick={() => void query.refetch()}
            >
              Coba lagi
            </button>
          </div>
        ) : (
          <>
            <div
              className="support-table-scroll"
              tabIndex={0}
              role="region"
              aria-label={isTicket ? 'Tabel tiket bantuan' : 'Tabel laporan UMKM'}
            >
              <table className="support-table">
                <thead>
                  <tr>
                    {(isTicket
                      ? ['Subjek', 'Tanggal', 'Status', 'Aksi']
                      : ['UMKM dilaporkan', 'Tanggal', 'Alasan', 'Status', 'Aksi']
                    ).map((h) => (
                      <th
                        key={h}
                        scope="col"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {isTicket
                    ? filteredTickets.slice(start, start + 10).map((ticket) => (
                        <tr key={ticket.id}>
                          <td>
                            <button
                              type="button"
                              className="support-subject"
                              aria-haspopup="dialog"
                              onClick={() => openDetail({ kind: 'tickets', item: ticket })}
                            >
                              <FileText size={17} />
                              <span>
                                {ticket.subject}
                                <small>{ticket.ticket_code}</small>
                              </span>
                            </button>
                          </td>
                          <td>
                            <DateCell value={ticket.created_at} />
                          </td>
                          <td>
                            <Status status={ticket.status} />
                          </td>
                          <td>
                            <button
                              type="button"
                              className="support-detail-button"
                              aria-label={'Detail tiket: ' + ticket.subject}
                              aria-haspopup="dialog"
                              onClick={() => openDetail({ kind: 'tickets', item: ticket })}
                            >
                              <MoreHorizontal size={20} />
                            </button>
                          </td>
                        </tr>
                      ))
                    : filteredReports.slice(start, start + 10).map((report) => (
                        <tr key={report.id}>
                          <td>
                            <button
                              type="button"
                              className="support-subject"
                              aria-haspopup="dialog"
                              onClick={() => openDetail({ kind: 'report', item: report })}
                            >
                              <Store size={17} />
                              <span>{report.business_name}</span>
                            </button>
                          </td>
                          <td>
                            <DateCell value={report.created_at} />
                          </td>
                          <td>{report.category}</td>
                          <td>
                            <Status
                              status={report.status}
                              report
                            />
                          </td>
                          <td>
                            <button
                              type="button"
                              className="support-detail-button"
                              aria-label={'Detail laporan: ' + report.business_name}
                              aria-haspopup="dialog"
                              onClick={() => openDetail({ kind: 'report', item: report })}
                            >
                              <MoreHorizontal size={20} />
                            </button>
                          </td>
                        </tr>
                      ))}
                </tbody>
              </table>
            </div>
            {total === 0 && (
              <div className="support-empty">
                {isTicket ? <MessageSquareText size={26} /> : <Flag size={26} />}
                <h3>
                  {search || status !== 'all'
                    ? 'Tidak ada hasil yang cocok'
                    : isTicket
                      ? 'Belum ada tiket bantuan'
                      : 'Belum ada laporan UMKM'}
                </h3>
                <p>
                  {search || status !== 'all'
                    ? 'Coba kata kunci atau status lainnya.'
                    : isTicket
                      ? 'Tiket yang Anda kirim dan balasan admin akan muncul di sini.'
                      : 'Laporan yang Anda kirim dan status peninjauannya akan muncul di sini.'}
                </p>
              </div>
            )}
            {total > 0 && (
              <footer className="support-table-footer">
                <span>
                  Menampilkan {start + 1}–{Math.min(start + 10, total)} dari {total}{' '}
                  {isTicket ? 'tiket' : 'laporan'}
                </span>
                {pageCount > 1 && (
                  <div>
                    <button
                      type="button"
                      aria-label="Halaman sebelumnya"
                      disabled={current === 1}
                      onClick={() => setPage(current - 1)}
                    >
                      ‹
                    </button>
                    <span>
                      {current} / {pageCount}
                    </span>
                    <button
                      type="button"
                      aria-label="Halaman berikutnya"
                      disabled={current === pageCount}
                      onClick={() => setPage(current + 1)}
                    >
                      ›
                    </button>
                  </div>
                )}
              </footer>
            )}
          </>
        )}
      </section>
      {form && (
        <ConsignmentDialog
          className="support-dialog"
          title={form === 'tickets' ? 'Buat Tiket Bantuan' : 'Laporkan Profil UMKM'}
          busy={busy}
          onClose={() => {
            setForm(null);
            setError('');
          }}
        >
          <form
            className="support-form"
            onSubmit={submit}
          >
            <p className="support-dialog-intro">
              {form === 'tickets'
                ? 'Ajukan pertanyaan atau laporkan kendala yang Anda alami.'
                : 'Laporkan profil UMKM yang bermasalah agar ditinjau oleh tim moderasi Lokama.'}
            </p>
            {error && <Notice error>{error}</Notice>}
            {form === 'tickets' ? (
              <>
                <label className="support-field">
                  Kategori
                  <select
                    value={category}
                    disabled={busy}
                    onChange={(e) => setCategory(e.target.value as SupportTicketCategory)}
                    required
                  >
                    {categories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label className="support-field">
                  Subjek
                  <input
                    autoFocus
                    type="text"
                    value={subject}
                    disabled={busy}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Contoh: Kendala verifikasi profil usaha"
                    minLength={3}
                    maxLength={160}
                    required
                  />
                </label>
                <label className="support-field">
                  Detail kendala
                  <textarea
                    value={message}
                    disabled={busy}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Jelaskan kendala yang Anda alami secara singkat dan jelas…"
                    minLength={3}
                    maxLength={2000}
                    required
                  />
                  <small className="support-counter">
                    {message.length.toLocaleString('id-ID')} / 2.000
                  </small>
                </label>
              </>
            ) : (
              <>
                <label className="support-field">
                  Pilih UMKM yang dilaporkan
                  <select
                    autoFocus
                    value={businessSlug}
                    disabled={busy || businesses.isPending || businesses.isError}
                    onChange={(e) => setBusinessSlug(e.target.value)}
                    required
                  >
                    <option value="">
                      {businesses.isPending ? 'Memuat daftar UMKM…' : '— Pilih UMKM —'}
                    </option>
                    {businesses.data
                      ?.filter((b) => b.slug !== account.data?.business?.slug)
                      .map((b) => (
                        <option
                          key={b.slug}
                          value={b.slug}
                        >
                          {b.name} ({b.city})
                        </option>
                      ))}
                  </select>
                </label>
                {businesses.isError && (
                  <div>
                    <Notice error>Daftar UMKM belum dapat dimuat.</Notice>
                    <button
                      type="button"
                      className="button outline"
                      onClick={() => void businesses.refetch()}
                    >
                      Coba lagi
                    </button>
                  </div>
                )}
                <fieldset
                  className="support-reason-options"
                  disabled={busy}
                >
                  <legend>Alasan laporan</legend>
                  <div>
                    {reportCategories.map(([value, label]) => (
                      <label key={value}>
                        <input
                          type="radio"
                          name="report-category"
                          value={value}
                          checked={reportCategory === value}
                          onChange={() => setReportCategory(value)}
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <label className="support-field">
                  Detail laporan
                  <textarea
                    value={reason}
                    disabled={busy}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Jelaskan kronologi atau ketidaksesuaian yang Anda temukan…"
                    minLength={10}
                    maxLength={700}
                    required
                  />
                  <small className="support-counter">{reason.length} / 700</small>
                </label>
              </>
            )}
            <footer className="support-form-actions">
              <button
                type="button"
                className="button outline"
                disabled={busy}
                onClick={() => {
                  setForm(null);
                  setError('');
                }}
              >
                Batal
              </button>
              <button
                type="submit"
                className="button primary"
                disabled={
                  busy || (form === 'report' && (!businesses.data?.length || businesses.isError))
                }
              >
                {form === 'tickets' ? <Send size={16} /> : <Flag size={16} />}
                {busy ? 'Mengirim…' : form === 'tickets' ? 'Kirim Tiket' : 'Kirim Laporan'}
              </button>
            </footer>
          </form>
        </ConsignmentDialog>
      )}
      {selected && (
        <ConsignmentDialog
          className="support-dialog support-detail"
          title={selected.kind === 'tickets' ? 'Detail Tiket' : 'Detail Laporan'}
          drawer
          onClose={() => setSelected(null)}
        >
          {selected.kind === 'tickets' ? (
            <>
              <h3 className="support-detail-title">{selected.item.subject}</h3>
              <p className="support-detail-code">{selected.item.ticket_code}</p>
              <dl className="support-detail-fields">
                <div>
                  <dt>
                    <ClipboardList size={16} />
                    Kategori
                  </dt>
                  <dd>{selected.item.category}</dd>
                </div>
                <div>
                  <dt>
                    <CalendarDays size={16} />
                    Tanggal
                  </dt>
                  <dd>{timestamp(selected.item.created_at)}</dd>
                </div>
                <div>
                  <dt>
                    <ShieldCheck size={16} />
                    Status
                  </dt>
                  <dd>
                    <Status status={selected.item.status} />
                  </dd>
                </div>
              </dl>
              <section className="support-detail-section">
                <h3>Deskripsi</h3>
                <p>{selected.item.message}</p>
              </section>
              <section className="support-detail-section">
                <h3>Balasan Admin</h3>
                {selected.item.replies?.length ? (
                  selected.item.replies.map((reply, i) => (
                    <article
                      className="support-reply"
                      key={i}
                    >
                      <header>
                        <MessageSquareText size={16} />
                        <strong>{reply.sender}</strong>
                      </header>
                      <time dateTime={reply.created_at}>{timestamp(reply.created_at)}</time>
                      <p>{reply.body}</p>
                    </article>
                  ))
                ) : (
                  <p className="support-muted">
                    Belum ada balasan admin. Pantau status tiket secara berkala.
                  </p>
                )}
              </section>
            </>
          ) : (
            <>
              <dl className="support-detail-fields">
                <div>
                  <dt>
                    <Store size={16} />
                    UMKM dilaporkan
                  </dt>
                  <dd>{selected.item.business_name}</dd>
                </div>
                <div>
                  <dt>
                    <CalendarDays size={16} />
                    Tanggal laporan
                  </dt>
                  <dd>{timestamp(selected.item.created_at)}</dd>
                </div>
                <div>
                  <dt>
                    <Flag size={16} />
                    Alasan
                  </dt>
                  <dd>{selected.item.category}</dd>
                </div>
                <div>
                  <dt>
                    <ShieldCheck size={16} />
                    Status
                  </dt>
                  <dd>
                    <Status
                      status={selected.item.status}
                      report
                    />
                  </dd>
                </div>
              </dl>
              <section className="support-detail-section">
                <h3>Detail Laporan</h3>
                <p>{selected.item.reason}</p>
              </section>
              <section className="support-detail-section">
                <h3>Update Admin</h3>
                {selected.item.actions?.length ? (
                  selected.item.actions.map((action) => (
                    <article
                      className="support-reply"
                      key={action.id}
                    >
                      <header>
                        <MessageSquareText size={16} />
                        <strong>Tim Moderasi Lokama</strong>
                      </header>
                      <time dateTime={action.created_at}>{timestamp(action.created_at)}</time>
                      <p>{action.note}</p>
                    </article>
                  ))
                ) : (
                  <p className="support-muted">
                    {selected.item.status === 'in_progress'
                      ? 'Laporan sedang ditinjau oleh tim moderasi Lokama.'
                      : selected.item.status === 'open'
                        ? 'Laporan Anda telah diterima dan menunggu peninjauan tim moderasi.'
                        : 'Belum ada catatan dari tim moderasi.'}
                  </p>
                )}
              </section>
              <section className="support-detail-section">
                <h3>Riwayat Penanganan</h3>
                <ol className="support-timeline">
                  <li>
                    <strong>Laporan diterima</strong>
                    <time dateTime={selected.item.created_at}>
                      {timestamp(selected.item.created_at)}
                    </time>
                  </li>
                  {selected.item.actions?.map((action) => (
                    <li key={action.id}>
                      <strong>
                        {action.action === 'dismiss'
                          ? 'Laporan ditolak'
                          : action.action === 'restore'
                            ? 'Pembatasan akun dipulihkan'
                            : 'Laporan ditindaklanjuti'}
                      </strong>
                      <time dateTime={action.created_at}>{timestamp(action.created_at)}</time>
                    </li>
                  ))}
                </ol>
              </section>
            </>
          )}
        </ConsignmentDialog>
      )}
    </div>
  );
}
