import { type FormEvent, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  Flag,
  HelpCircle,
  MessageSquareText,
  Send,
} from 'lucide-react';
import { api } from '../../shared/lib/api';
import { Notice } from '../../shared/components/Notice';
import './support-center.css';

export type SupportTicketCategory =
  | 'Akun & Profil'
  | 'Verifikasi'
  | 'Fitur & Layanan'
  | 'Peluang Ekspansi';

type SupportTicketReply = {
  sender: string;
  body: string;
  created_at: string;
};

export type UserSupportTicket = {
  id: string;
  ticket_code: string;
  user_name: string;
  subject: string;
  category: SupportTicketCategory | string;
  status: 'Baru' | 'Diproses' | 'Menunggu Respon' | 'Selesai' | string;
  message: string;
  created_at: string;
  last_replied_at?: string;
  replies: SupportTicketReply[];
};

type PublicBusinessOption = {
  id: string;
  slug: string;
  name: string;
  city: string;
};

const TICKET_CATEGORIES: SupportTicketCategory[] = [
  'Akun & Profil',
  'Verifikasi',
  'Fitur & Layanan',
  'Peluang Ekspansi',
];

const dateFormatter = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

function formatTimestamp(value?: string) {
  if (!value) return '-';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : dateFormatter.format(parsed);
}

const TICKET_STATUS_MAP: Record<
  string,
  { label: 'Baru' | 'Diproses' | 'Menunggu Respon' | 'Selesai'; tone: 'new' | 'progress' | 'waiting' | 'done' }
> = {
  open: { label: 'Baru', tone: 'new' },
  in_progress: { label: 'Diproses', tone: 'progress' },
  waiting_response: { label: 'Menunggu Respon', tone: 'waiting' },
  resolved: { label: 'Selesai', tone: 'done' },
  Baru: { label: 'Baru', tone: 'new' },
  Diproses: { label: 'Diproses', tone: 'progress' },
  'Menunggu Respon': { label: 'Menunggu Respon', tone: 'waiting' },
  Selesai: { label: 'Selesai', tone: 'done' },
};

function resolveTicketStatus(status: string) {
  return TICKET_STATUS_MAP[status] ?? { label: 'Baru' as const, tone: 'new' as const };
}

export function SupportCenter({
  token,
  accountID,
  defaultTab = 'tickets',
}: {
  token: string;
  accountID: string;
  defaultTab?: 'tickets' | 'report';
}) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'tickets' | 'report'>(defaultTab);

  // Ticket form state
  const [category, setCategory] = useState<SupportTicketCategory>('Akun & Profil');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [ticketPending, setTicketPending] = useState(false);
  const [ticketError, setTicketError] = useState('');
  const [ticketSuccess, setTicketSuccess] = useState('');

  // Report form state
  const [businessSlug, setBusinessSlug] = useState('');
  const [reportReason, setReportReason] = useState('');
  const [reportPending, setReportPending] = useState(false);
  const [reportError, setReportError] = useState('');
  const [reportSuccess, setReportSuccess] = useState('');

  const ticketsQuery = useQuery({
    queryKey: ['support-tickets', accountID],
    queryFn: () => api<UserSupportTicket[]>('/support/tickets', { token }),
    enabled: Boolean(token),
  });

  const businessesQuery = useQuery({
    queryKey: ['support-public-businesses'],
    queryFn: () => api<PublicBusinessOption[]>('/businesses'),
    enabled: activeTab === 'report',
  });

  async function submitTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanSubject = subject.trim();
    const cleanMessage = message.trim();
    if (cleanSubject.length < 3) {
      setTicketError('Isi subjek bantuan minimal 3 karakter.');
      return;
    }
    if (cleanMessage.length < 3) {
      setTicketError('Jelaskan kendala Anda minimal 3 karakter.');
      return;
    }
    setTicketPending(true);
    setTicketError('');
    setTicketSuccess('');
    try {
      await api('/support/tickets', {
        method: 'POST',
        token,
        body: {
          subject: cleanSubject,
          category,
          message: cleanMessage,
        },
      });
      setSubject('');
      setMessage('');
      setTicketSuccess('Tiket bantuan terkirim. Tim admin akan meninjau dan membalas tiket Anda.');
      await queryClient.invalidateQueries({ queryKey: ['support-tickets', accountID] });
    } catch (error) {
      setTicketError(
        error instanceof Error ? error.message : 'Gagal mengirim tiket bantuan. Coba lagi.',
      );
    } finally {
      setTicketPending(false);
    }
  }

  async function submitReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanSlug = businessSlug.trim();
    const cleanReason = reportReason.trim();
    if (!cleanSlug) {
      setReportError('Pilih profil UMKM yang ingin dilaporkan.');
      return;
    }
    if (cleanReason.length < 10) {
      setReportError('Jelaskan alasan laporan minimal 10 karakter.');
      return;
    }
    setReportPending(true);
    setReportError('');
    setReportSuccess('');
    try {
      await api('/moderation/reports', {
        method: 'POST',
        token,
        body: {
          business_slug: cleanSlug,
          reason: cleanReason,
        },
      });
      setBusinessSlug('');
      setReportReason('');
      setReportSuccess('Laporan dikirim ke tim moderasi admin untuk ditinjau.');
    } catch (error) {
      setReportError(
        error instanceof Error
          ? error.message
          : 'Laporan gagal dikirim. Pastikan Anda tidak melaporkan usaha sendiri.',
      );
    } finally {
      setReportPending(false);
    }
  }

  const tickets = ticketsQuery.data?.data ?? [];
  const businesses = businessesQuery.data?.data ?? [];

  return (
    <div className="support-center">
      <div className="support-toolbar">
        <div
          className="support-tabs"
          role="tablist"
          aria-label="Layanan bantuan dan pelaporan"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'tickets'}
            className="support-tab"
            onClick={() => setActiveTab('tickets')}
          >
            <HelpCircle
              size={16}
              aria-hidden="true"
            />
            Tiket Bantuan
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'report'}
            className="support-tab"
            onClick={() => setActiveTab('report')}
          >
            <Flag
              size={16}
              aria-hidden="true"
            />
            Laporkan UMKM
          </button>
        </div>

        {activeTab === 'tickets' && !ticketsQuery.isPending && (
          <span className="support-summary-pill">
            {tickets.length} {tickets.length === 1 ? 'tiket tercatat' : 'tiket tercatat'}
          </span>
        )}
      </div>

      {activeTab === 'tickets' ? (
        <div className="support-grid">
          <section
            className="support-card"
            aria-labelledby="support-ticket-form-title"
          >
            <div className="support-card-head">
              <div>
                <h2 id="support-ticket-form-title">Ajukan Tiket Bantuan</h2>
                <p>Kirim pertanyaan atau kendala akun, verifikasi, maupun kemitraan ke admin.</p>
              </div>
            </div>

            {ticketError && <Notice error>{ticketError}</Notice>}
            {ticketSuccess && <Notice>{ticketSuccess}</Notice>}

            <form
              className="support-form"
              onSubmit={submitTicket}
            >
              <div className="support-field">
                <span>Kategori</span>
                <div
                  className="support-category-pills"
                  role="group"
                  aria-label="Kategori tiket bantuan"
                >
                  {TICKET_CATEGORIES.map((item) => (
                    <button
                      key={item}
                      type="button"
                      className="support-category-pill"
                      aria-pressed={category === item}
                      onClick={() => setCategory(item)}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <label className="support-field">
                Subjek
                <input
                  type="text"
                  value={subject}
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
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Ceritakan kronologi atau kendala yang Anda alami..."
                  minLength={3}
                  maxLength={2000}
                  required
                />
                <div className="support-field-footer">
                  <span className="support-hint">Jelaskan sedetail mungkin agar cepat ditangani.</span>
                  <span className="support-hint">{message.length} / 2.000</span>
                </div>
              </label>

              <button
                type="submit"
                className="button primary support-submit"
                disabled={ticketPending}
              >
                <Send
                  size={15}
                  aria-hidden="true"
                />
                {ticketPending ? 'Mengirim tiket…' : 'Kirim Tiket Bantuan'}
              </button>
            </form>
          </section>

          <section
            className="support-card"
            aria-labelledby="support-ticket-list-title"
          >
            <div className="support-card-head">
              <div>
                <h2 id="support-ticket-list-title">Riwayat Tiket Saya</h2>
                <p>Pantau status penanganan dan balasan dari tim admin Lokama.</p>
              </div>
            </div>

            {ticketsQuery.isPending ? (
              <Notice>Memuat riwayat tiket bantuan…</Notice>
            ) : ticketsQuery.isError ? (
              <Notice error>
                Gagal memuat riwayat tiket. Muat ulang halaman untuk mencoba lagi.
              </Notice>
            ) : tickets.length === 0 ? (
              <div className="support-empty">
                <div className="support-empty-icon">
                  <MessageSquareText
                    size={22}
                    aria-hidden="true"
                  />
                </div>
                <strong>Belum ada tiket bantuan</strong>
                <p>
                  Jika Anda mengalami kendala akun, verifikasi, atau transaksi kemitraan, pilih
                  kategori dan kirim tiket melalui formulir di samping.
                </p>
              </div>
            ) : (
              <div className="support-ticket-list">
                {tickets.map((ticket) => {
                  const { label: statusLabel, tone } = resolveTicketStatus(ticket.status);
                  return (
                    <article
                      key={ticket.id}
                      className="support-ticket-item"
                    >
                      <div className="support-ticket-top">
                        <div className="support-ticket-meta">
                          <span className="support-ticket-code">{ticket.ticket_code}</span>
                          <span>{ticket.category}</span>
                          <span>{formatTimestamp(ticket.created_at)}</span>
                        </div>
                        <span
                          className="support-status"
                          data-tone={tone}
                        >
                          {tone === 'done' ? (
                            <CheckCircle2
                              size={13}
                              aria-hidden="true"
                            />
                          ) : (
                            <Clock
                              size={13}
                              aria-hidden="true"
                            />
                          )}
                          {statusLabel}
                        </span>
                      </div>

                      <h3 className="support-ticket-subject">{ticket.subject}</h3>
                      <p className="support-ticket-body">{ticket.message}</p>

                      {ticket.replies && ticket.replies.length > 0 && (
                        <div className="support-replies">
                          {ticket.replies.map((reply, idx) => (
                            <div
                              key={`${ticket.id}-reply-${idx}`}
                              className="support-reply"
                            >
                              <div className="support-reply-head">
                                <strong>{reply.sender}</strong>
                                <span>{formatTimestamp(reply.created_at)}</span>
                              </div>
                              <p>{reply.body}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="support-grid">
          <section
            className="support-card"
            aria-labelledby="support-report-form-title"
          >
            <div className="support-card-head">
              <div>
                <h2 id="support-report-form-title">Laporkan Profil UMKM</h2>
                <p>
                  Laporkan profil UMKM publik yang bermasalah agar segera ditinjau tim moderasi.
                </p>
              </div>
            </div>

            {reportError && <Notice error>{reportError}</Notice>}
            {reportSuccess && <Notice>{reportSuccess}</Notice>}

            <form
              className="support-form"
              onSubmit={submitReport}
            >
              <label className="support-field">
                Pilih UMKM yang dilaporkan
                <select
                  value={businessSlug}
                  onChange={(e) => setBusinessSlug(e.target.value)}
                  required
                >
                  <option value="">
                    {businessesQuery.isPending
                      ? 'Memuat daftar UMKM publik…'
                      : '— Pilih profil UMKM publik —'}
                  </option>
                  {businesses.map((biz) => (
                    <option
                      key={biz.id}
                      value={biz.slug}
                    >
                      {biz.name} ({biz.city})
                    </option>
                  ))}
                </select>
              </label>

              <label className="support-field">
                Alasan laporan
                <textarea
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="Jelaskan pelanggaran atau ketidaksesuaian yang Anda temukan (minimal 10 karakter)..."
                  minLength={10}
                  maxLength={700}
                  required
                />
                <div className="support-field-footer">
                  <span className="support-hint">Minimal 10 karakter.</span>
                  <span className="support-hint">{reportReason.length} / 700</span>
                </div>
              </label>

              <button
                type="submit"
                className="button primary support-submit"
                disabled={reportPending}
              >
                <Flag
                  size={15}
                  aria-hidden="true"
                />
                {reportPending ? 'Mengirim laporan…' : 'Kirim Laporan ke Admin'}
              </button>
            </form>
          </section>

          <section
            className="support-card"
            aria-labelledby="support-report-guide-title"
          >
            <div className="support-card-head">
              <div>
                <h2 id="support-report-guide-title">Alur Peninjauan Moderasi</h2>
                <p>Setiap laporan yang masuk akan diverifikasi langsung oleh tim admin Lokama.</p>
              </div>
            </div>

            <ul className="support-guide-list">
              <li className="support-guide-item">
                <strong>Informasi Menyesatkan atau Spam</strong>
                <p>
                  Laporkan jika nama usaha, deskripsi produk, atau lokasi usaha tidak sesuai
                  kenyataan atau berisi promosi spam.
                </p>
              </li>
              <li className="support-guide-item">
                <strong>Indikasi Penyalahgunaan Akun</strong>
                <p>
                  Sertakan kronologi singkat bila menemukan aktivitas mencurigakan atau penipuan
                  dalam penjajakan kemitraan.
                </p>
              </li>
              <li className="support-guide-item">
                <strong>Pelaporan Langsung dari Halaman UMKM</strong>
                <p>
                  Anda juga dapat menekan tombol Laporkan profil usaha langsung di bagian bawah
                  halaman detail UMKM publik.
                </p>
              </li>
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
