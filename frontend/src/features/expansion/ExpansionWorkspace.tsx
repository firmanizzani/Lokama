export { BusinessExpansion as ExpansionWorkspace } from './BusinessExpansion';
export { ExpansionPublic } from './ExpansionPublic';
import { InvestorRouteState } from './InvestorRouteState';
import { WorkspaceFrame } from '../workspace/WorkspaceFrame';
import { WorkspacePageHeading } from '../workspace/WorkspacePageHeading';
import { type FormEvent, Fragment, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  FileSearch,
  Handshake,
  Info,
  MapPin,
  MessageCircle,
  Send,
  Store,
  Tag,
  X,
} from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api, money } from '../../shared/lib/api';
import { chatDateKey, chatDateLabel } from '../../shared/lib/chat-date';
import { AddedDate } from '../../shared/components/AddedDate';
import { BusinessPhoto } from '../../shared/components/BusinessPhoto';
import { categoryLabel } from '../../shared/lib/categories';
import { Notice } from '../../shared/components/Notice';
import { BrowseStatus } from '../../shared/components/BrowseStatus';
import { InvestorDashboard, ShopPhoto, WatchPlanButton } from './InvestorDashboard';
import { useAccount, useSession } from '../auth/session';
import { accountHome } from '../auth/account-navigation';
import { privateQueryOptions, usePrivate } from '../../shared/hooks/usePrivate';
import { useTradeAction } from '../../shared/hooks/useTradeAction';
import './expansion-detail.css';

type Props = { token: string; accountID: string };
type PublicPlan = {
  id: string;
  title: string;
  public_summary: string;
  funding_need: number;
  business_name: string;
  image_id?: string | null;
  image_url?: string | null;
  city: string;
  category?: string;
  published_at?: string;
  mode: 'simulation';
};
type DiscussionSummary = {
  id: string;
  title: string;
  status: string;
  is_owner: boolean;
  business_name: string;
  investor_name?: string;
};
type Discussion = DiscussionSummary & {
  plan_id?: string;
  funding_need?: number;
  has_report: boolean;
  image_id?: string | null;
  messages: {
    id: string;
    kind: string;
    body: string;
    meeting_at?: string;
    created_at: string;
    is_mine: boolean;
    author_name?: string;
  }[];
  access: { id: string; status: string; purpose: string; expires_at?: string }[];
  outcomes: { id: string; outcome: string; note: string; created_at: string }[];
};
type Report = {
  title: string;
  mode: 'simulation';
  facts: {
    period_start: string;
    period_end: string;
    own_sales: number;
    consignment_gross: number;
    producer_rights: number;
    sales_count: number;
  };
};
const statuses: Record<string, string> = {
  open: 'Terbuka',
  closed: 'Selesai',
  requested: 'Menunggu persetujuan',
  approved: 'Diizinkan',
  rejected: 'Ditolak',
  revoked: 'Dicabut',
  needs_revision: 'Lanjut kajian',
  further_review: 'Lanjut kajian',
  draft: 'Draf',
  published: 'Terbit',
};
const countFormat = new Intl.NumberFormat('id-ID');
const str = (f: FormData, key: string) => String(f.get(key) || '').trim();
const num = (f: FormData, key: string) => Number(f.get(key));

function SimulationNotice() {
  return (
    <Notice>
      Seluruh rencana, data, dan diskusi di halaman ini merupakan simulasi. Penjajakan berakhir pada
      catatan hasil diskusi.
    </Notice>
  );
}

export function ExpansionDetail() {
  const { id = '' } = useParams();
  const account = useAccount();
  const current = useSession();
  const navigate = useNavigate();
  const action = useTradeAction(current.session?.access_token || '');
  const plan = useQuery({
    queryKey: ['discovery', 'expansion', id],
    queryFn: ({ signal }) =>
      api<PublicPlan>('/expansion/plans/' + encodeURIComponent(id), { signal }).then((r) => r.data),
  });
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const intro = str(new FormData(e.currentTarget), 'intro');
    if (
      await action.send(
        '/expansion/plans/' + id + '/interest',
        { intro },
        'Minat berdiskusi dikirim.',
      )
    )
      navigate('/mitra-modal/diskusi');
  }
  return (
    <section className="container section exp-detail-page">
      <div className="exp-detail-topbar">
        <Link
          className="exp-detail-back"
          to="/ekspansi"
        >
          <ArrowLeft
            size={15}
            aria-hidden="true"
          />
          <span>Peluang Ekspansi</span>
        </Link>
        <span className="exp-detail-mode-pill">
          <Info
            size={14}
            aria-hidden="true"
          />
          <span>Mode Simulasi · Tanpa transaksi nyata</span>
        </span>
      </div>

      <BrowseStatus
        error={plan.error}
        loading={plan.isPending}
        empty={false}
        retry={() => void plan.refetch()}
      >
        {plan.data && (
          <div className="exp-detail-layout">
            <article className="exp-detail-main-card">
              <div className="exp-detail-media">
                <BusinessPhoto
                  name={plan.data.business_name}
                  imageID={plan.data.image_id}
                  imageURL={plan.data.image_url}
                />
                <span className="exp-detail-sim-badge">Rencana Simulasi</span>
              </div>

              <div className="exp-detail-body">
                <div className="exp-detail-meta-row">
                  {plan.data.category && (
                    <span className="exp-detail-cat">
                      <Tag
                        size={13}
                        aria-hidden="true"
                      />
                      {categoryLabel(plan.data.category)}
                    </span>
                  )}
                  <AddedDate
                    value={plan.data.published_at}
                    compact
                  />
                </div>

                <h1>{plan.data.title}</h1>

                <div className="exp-detail-biz-meta">
                  <span>
                    <Store
                      size={15}
                      aria-hidden="true"
                    />
                    {plan.data.business_name}
                  </span>
                  <span>
                    <MapPin
                      size={15}
                      aria-hidden="true"
                    />
                    {plan.data.city}
                  </span>
                </div>

                <div className="exp-detail-section">
                  <h2>Ringkasan Rencana</h2>
                  <p className="exp-detail-summary">{plan.data.public_summary}</p>
                </div>

                <div className="exp-detail-section">
                  <h2>Alur Penjajakan Simulasi</h2>
                  <ol className="exp-detail-steps">
                    <li>
                      <span
                        className="exp-detail-step-icon"
                        aria-hidden="true"
                      >
                        <FileSearch size={16} />
                      </span>
                      <strong>1. Nyatakan Minat</strong>
                      <p>
                        Kirim pengantar singkat sebagai calon mitra modal untuk membuka ruang
                        diskusi.
                      </p>
                    </li>
                    <li>
                      <span
                        className="exp-detail-step-icon"
                        aria-hidden="true"
                      >
                        <MessageCircle size={16} />
                      </span>
                      <strong>2. Diskusi &amp; Akses Laporan</strong>
                      <p>
                        Tanyakan rencana pengembangan dan ajukan akses ringkasan laporan ke UMKM.
                      </p>
                    </li>
                    <li>
                      <span
                        className="exp-detail-step-icon"
                        aria-hidden="true"
                      >
                        <Handshake size={16} />
                      </span>
                      <strong>3. Catatan Hasil Diskusi</strong>
                      <p>
                        Penjajakan selesai pada kesepakatan catatan simulasi tanpa pemrosesan dana.
                      </p>
                    </li>
                  </ol>
                </div>
              </div>
            </article>

            <aside
              className="exp-detail-aside"
              aria-label="Ringkasan dan tindakan rencana ekspansi"
            >
              <div className="exp-detail-fund">
                <span className="exp-detail-fund-label">Perkiraan kebutuhan modal</span>
                <strong className="exp-detail-fund-amount">
                  {money.format(plan.data.funding_need)}
                </strong>
                <span className="exp-detail-fund-note">
                  Estimasi rencana pengembangan (simulasi)
                </span>
              </div>

              <dl className="exp-detail-facts">
                <div>
                  <dt>UMKM</dt>
                  <dd>{plan.data.business_name}</dd>
                </div>
                <div>
                  <dt>Lokasi</dt>
                  <dd>{plan.data.city}</dd>
                </div>
                {plan.data.category && (
                  <div>
                    <dt>Kategori</dt>
                    <dd>{categoryLabel(plan.data.category)}</dd>
                  </div>
                )}
                <div>
                  <dt>Status</dt>
                  <dd>Terbuka untuk diskusi</dd>
                </div>
              </dl>

              {!current.session && (
                <div className="exp-detail-cta-stack">
                  <Link
                    className="button primary"
                    to={'/masuk?' + new URLSearchParams({ next: '/ekspansi/' + id })}
                  >
                    <span>Masuk untuk Menyatakan Minat</span>
                    <ArrowRight
                      size={16}
                      aria-hidden="true"
                    />
                  </Link>
                  <Link
                    className="button soft"
                    to="/daftar/investor"
                  >
                    Daftar sebagai Mitra Modal
                  </Link>
                </div>
              )}

              {current.session && account.data?.role === 'capital_partner' && (
                <>
                  <div className="exp-detail-cta-stack">
                    <WatchPlanButton
                      key={plan.data.id + current.session.user.id}
                      accountID={current.session.user.id}
                      plan={plan.data}
                    />
                  </div>
                  <form
                    className="exp-detail-interest-form"
                    onSubmit={submit}
                  >
                    <h2>Minat Berdiskusi</h2>
                    {action.feedback}
                    <label>
                      Pengantar simulasi
                      <textarea
                        name="intro"
                        minLength={3}
                        maxLength={1200}
                        rows={3}
                        placeholder="Perkenalkan diri dan hal yang ingin Anda diskusikan terkait rencana ekspansi ini..."
                        required
                      />
                    </label>
                    <button
                      className="button primary"
                      disabled={Boolean(action.pending)}
                    >
                      <span>Kirim Minat Berdiskusi</span>
                      <Send
                        size={15}
                        aria-hidden="true"
                      />
                    </button>
                  </form>
                </>
              )}

              {current.session && account.data && account.data.role !== 'capital_partner' && (
                <div className="exp-detail-cta-stack">
                  <p className="exp-detail-role-note">
                    Pengajuan minat diskusi pada rencana ekspansi tersedia khusus untuk akun Mitra
                    Modal.
                  </p>
                  {account.data.role === 'business_manager' && (
                    <Link
                      className="button soft"
                      to="/app/ekspansi"
                    >
                      Kelola Rencana Ekspansi Saya
                    </Link>
                  )}
                </div>
              )}

              <div className="exp-detail-disclaimer">
                <Info
                  size={16}
                  aria-hidden="true"
                />
                <p>
                  Seluruh rencana, data, dan diskusi di halaman ini merupakan simulasi. Penjajakan
                  berakhir pada catatan hasil diskusi.
                </p>
              </div>
            </aside>
          </div>
        )}
      </BrowseStatus>
    </section>
  );
}

const authPath = (path: string) => '/masuk?' + new URLSearchParams({ next: path });

export function CapitalArea() {
  const { session, loading, recovery } = useSession();
  const account = useAccount();
  const location = useLocation();
  const { section, id } = useParams();
  if (recovery)
    return (
      <Navigate
        to="/atur-kata-sandi"
        replace
      />
    );
  if (loading) return <InvestorRouteState />;
  if (!session)
    return (
      <Navigate
        replace
        to={authPath(location.pathname + location.search + location.hash)}
      />
    );
  if (account.isPending) return <InvestorRouteState />;
  if (account.isError)
    return (
      <InvestorRouteState
        error={account.error.message}
        retry={() => void account.refetch()}
      />
    );
  if (account.data.role !== 'capital_partner')
    return (
      <Navigate
        to={accountHome(account.data)}
        replace
      />
    );
  if (
    section &&
    ![
      'peluang',
      'pantauan',
      'minat',
      'laporan',
      'diskusi',
      'pertemuan',
      'riwayat',
      'bantuan',
      'pengaturan',
      'notifikasi',
    ].includes(section)
  )
    return (
      <Navigate
        to="/mitra-modal"
        replace
      />
    );
  const token = session.access_token,
    accountID = session.user.id;
  return (
    <InvestorDashboard
      key={accountID}
      token={token}
      accountID={accountID}
      email={account.data.email}
      name={
        typeof session.user.user_metadata.display_name === 'string'
          ? session.user.user_metadata.display_name
          : undefined
      }
      room={
        id ? (
          <DiscussionRoom
            key={id}
            id={id}
            token={token}
            accountID={accountID}
            investor
          />
        ) : undefined
      }
    />
  );
}

export function DiscussionPage() {
  const { session, loading } = useSession();
  const { id = '' } = useParams();
  const loc = useLocation();
  const account = useAccount();
  if (loading || (session && account.isPending))
    return (
      <section className="container section">
        <Notice>Memuat sesi…</Notice>
      </section>
    );
  if (!session)
    return (
      <Navigate
        replace
        to={authPath(loc.pathname)}
      />
    );
  if (account.data?.role === 'capital_partner')
    return (
      <Navigate
        replace
        to={'/mitra-modal/diskusi/' + encodeURIComponent(id)}
      />
    );
  const room = (
    <DiscussionRoom
      id={id}
      token={session.access_token}
      accountID={session.user.id}
    />
  );
  return account.data?.role === 'business_manager' && account.data.business ? (
    <WorkspaceFrame>{room}</WorkspaceFrame>
  ) : (
    room
  );
}

export function DiscussionRoom({
  id,
  token,
  accountID,
  investor = false,
  inbox = false,
}: Props & { id: string; investor?: boolean; inbox?: boolean }) {
  const path = '/expansion/discussions/' + encodeURIComponent(id);
  const query = useQueryClient();
  const room = useQuery({
    ...privateQueryOptions<Discussion>(path, token, accountID),
    refetchInterval: 5_000,
    refetchIntervalInBackground: false,
  });
  const lastRead = useRef('');
  const newest = room.data?.messages.at(-1)?.id;
  const isOwner = room.data?.is_owner;
  useEffect(() => {
    if ((!investor && !isOwner) || !newest || lastRead.current === newest || !document.hasFocus())
      return;
    lastRead.current = newest;
    void api('/chat/investor/' + encodeURIComponent(id) + '/read', {
      method: 'POST',
      body: { through: newest },
      token,
    })
      .then(() => {
        for (const resource of ['/chat/unread', '/expansion/discussions', '/notifications']) {
          void query.invalidateQueries({ queryKey: ['trade', accountID, resource] });
        }
      })
      .catch(() => {
        lastRead.current = '';
      });
  }, [accountID, id, investor, isOwner, newest, query, room.dataUpdatedAt, token]);
  const [openReport, setOpenReport] = useState(false);
  const [meetingOpen, setMeetingOpen] = useState(false);
  const [meetingAt, setMeetingAt] = useState('');
  const report = usePrivate<Report>(path + '/report', token, accountID, openReport);
  const action = useTradeAction(token);
  const data = room.data;
  const canRead =
    data?.has_report &&
    (data.is_owner ||
      data.access.some(
        (r) => r.status === 'approved' && r.expires_at && new Date(r.expires_at) > new Date(),
      ));
  async function submit(
    e: FormEvent<HTMLFormElement>,
    suffix: string,
    notice: string,
    format: (f: FormData) => unknown,
  ) {
    e.preventDefault();
    const form = e.currentTarget;
    try {
      if (await action.send(path + suffix, format(new FormData(form)), notice)) {
        form.reset();
        setMeetingAt('');
        setMeetingOpen(false);
      }
    } catch {
      /* Input datetime-local controls provide validated local timestamps. */
    }
  }
  return (
    <section
      className={
        inbox
          ? 'discussion-page chat-investor-thread'
          : investor
            ? 'discussion-page investor-chat-room'
            : 'container section discussion-page'
      }
    >
      {!investor && !inbox && (
        <>
          <Link
            className="text-link"
            to={data?.is_owner ? '/app/chat?jenis=investor' : '/mitra-modal/diskusi'}
          >
            <ArrowLeft size={17} /> Daftar diskusi
          </Link>
          <SimulationNotice />
        </>
      )}
      {action.feedback}
      <BrowseStatus
        loading={room.isPending}
        error={room.error}
        empty={false}
        retry={() => void room.refetch()}
      >
        {data && (
          <>
            {!investor && !inbox && (
              <WorkspacePageHeading>
                <h1>{data.title}</h1>
                <p>Diskusi {statuses[data.status]?.toLowerCase()}</p>
              </WorkspacePageHeading>
            )}
            <div className="discussion-grid">
              <div className="editor trade-stack">
                {investor ? (
                  <div className="investor-chat-heading">
                    <ShopPhoto
                      name={data.business_name || data.title}
                      image={data.image_id}
                    />
                    <div>
                      <h2>{data.business_name || data.title}</h2>
                      <p>
                        {data.business_name
                          ? data.title
                          : 'Diskusi ' + statuses[data.status]?.toLowerCase()}
                        {typeof data.funding_need === 'number'
                          ? ' · ' + money.format(data.funding_need)
                          : ''}{' '}
                        · Simulasi
                      </p>
                    </div>
                    {data.plan_id && (
                      <Link
                        className="investor-link investor-chat-plan-link"
                        to={'/ekspansi/' + data.plan_id}
                      >
                        Lihat rencana
                        <ArrowRight
                          size={14}
                          aria-hidden="true"
                        />
                      </Link>
                    )}
                  </div>
                ) : !inbox ? (
                  <h2>{data.investor_name || 'Calon investor'}</h2>
                ) : null}
                <div
                  className={
                    inbox ? 'chat-transcript' : investor ? 'investor-chat-messages' : 'trade-stack'
                  }
                  tabIndex={investor ? 0 : undefined}
                  aria-label={investor ? 'Riwayat pesan' : undefined}
                >
                  {data.messages.map((m, index) => {
                    const createdAt = new Date(m.created_at);
                    const compactTime = createdAt.toLocaleTimeString('id-ID', {
                      hour: '2-digit',
                      minute: '2-digit',
                    });
                    const fullTime = createdAt.toLocaleString('id-ID');
                    const showAuthor = !inbox && !investor;
                    const dayKey = chatDateKey(m.created_at);
                    const prevDayKey =
                      index > 0 ? chatDateKey(data.messages[index - 1].created_at) : '';
                    const showDateDivider = Boolean(dayKey && dayKey !== prevDayKey);
                    return (
                      <Fragment key={m.id}>
                        {showDateDivider && (
                          <div
                            className="chat-date-divider"
                            role="separator"
                          >
                            <span>{chatDateLabel(m.created_at)}</span>
                          </div>
                        )}
                        <article
                          className={
                            inbox
                              ? m.is_mine
                                ? 'chat-message mine'
                                : 'chat-message'
                              : 'trade-comment'
                          }
                          data-mine={m.is_mine}
                        >
                        {showAuthor && (
                          <b>
                            {m.is_mine
                              ? 'Anda'
                              : m.author_name ||
                                (data.is_owner
                                  ? data.investor_name || 'Calon investor'
                                  : data.business_name)}
                          </b>
                        )}
                        <p>{m.body}</p>
                        {m.meeting_at && (
                          <p>Usulan pertemuan {new Date(m.meeting_at).toLocaleString('id-ID')}</p>
                        )}
                        {inbox ? (
                          <time
                            dateTime={m.created_at}
                            title={fullTime}
                          >
                            {compactTime}
                          </time>
                        ) : (
                          <small title={fullTime}>{compactTime}</small>
                        )}
                      </article>
                    </Fragment>
                  );
                })}
                </div>
                {data.status === 'open' &&
                  (investor || inbox ? (
                    <div className="investor-compose-wrap">
                      {meetingOpen && (
                        <div className="investor-meeting-bar">
                          <label>
                            <CalendarDays
                              size={15}
                              aria-hidden="true"
                            />
                            <span>Usulkan pertemuan</span>
                            <input
                              type="datetime-local"
                              value={meetingAt}
                              onChange={(event) => setMeetingAt(event.target.value)}
                            />
                          </label>
                          <button
                            type="button"
                            className="investor-meeting-close"
                            aria-label="Tutup usulan pertemuan"
                            onClick={() => {
                              setMeetingAt('');
                              setMeetingOpen(false);
                            }}
                          >
                            <X
                              size={15}
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                      )}
                      <form
                        className="investor-composer"
                        onSubmit={(e) =>
                          void submit(e, '/messages', 'Pesan dikirim.', (f) => ({
                            body: str(f, 'body'),
                            meeting_at: meetingAt ? new Date(meetingAt).toISOString() : '',
                          }))
                        }
                      >
                        <textarea
                          name="body"
                          aria-label="Pesan simulasi"
                          rows={1}
                          placeholder="Ketik pesan…"
                          minLength={2}
                          maxLength={1200}
                          required
                          onKeyDown={(event) => {
                            if (
                              event.key === 'Enter' &&
                              !event.shiftKey &&
                              !event.nativeEvent.isComposing
                            ) {
                              event.preventDefault();
                              event.currentTarget.form?.requestSubmit();
                            }
                          }}
                        />
                        <button
                          type="button"
                          className={
                            meetingOpen || meetingAt
                              ? 'button outline investor-compose-icon active'
                              : 'button outline investor-compose-icon'
                          }
                          title="Usulkan waktu pertemuan"
                          aria-label="Usulkan waktu pertemuan"
                          aria-pressed={meetingOpen || Boolean(meetingAt)}
                          onClick={() => setMeetingOpen((current) => !current)}
                        >
                          <CalendarDays
                            size={18}
                            aria-hidden="true"
                          />
                        </button>
                        <button
                          type="submit"
                          className="button primary"
                          disabled={Boolean(action.pending)}
                          aria-label="Kirim pesan"
                        >
                          <Send
                            size={18}
                            aria-hidden="true"
                          />
                        </button>
                      </form>
                    </div>
                  ) : (
                    <form
                      className="form-stack"
                      onSubmit={(e) =>
                        void submit(e, '/messages', 'Pesan dikirim.', (f) => ({
                          body: str(f, 'body'),
                          meeting_at: str(f, 'meeting')
                            ? new Date(str(f, 'meeting')).toISOString()
                            : '',
                        }))
                      }
                    >
                      <label>
                        Pesan simulasi
                        <textarea
                          name="body"
                          rows={3}
                          minLength={2}
                          maxLength={1200}
                          required
                        />
                      </label>
                      <label>
                        Usulan waktu pertemuan (opsional)
                        <input
                          name="meeting"
                          type="datetime-local"
                        />
                      </label>
                      <button
                        className="button primary"
                        disabled={Boolean(action.pending)}
                      >
                        Kirim pesan
                      </button>
                    </form>
                  ))}
              </div>
              <div className={investor || inbox ? 'investor-conversation-tools' : undefined}>
                <details
                  className="editor"
                  open={!investor && !inbox}
                >
                  <summary>Akses laporan simulasi</summary>
                  {!data.has_report && <p>Rencana ini belum menyiapkan laporan untuk dibagikan.</p>}
                  {data.access.map((r) => (
                    <div
                      className="payment-row"
                      key={r.id}
                    >
                      <p>
                        {statuses[r.status]} · {r.purpose}
                      </p>
                      {r.expires_at && (
                        <p>Berlaku sampai {new Date(r.expires_at).toLocaleString('id-ID')}</p>
                      )}
                      {data.is_owner && data.status === 'open' && r.status === 'requested' && (
                        <form
                          className="form-stack"
                          onSubmit={(e) => {
                            e.preventDefault();
                            void action.send(
                              '/expansion/access/' + r.id + '/approve',
                              { days: num(new FormData(e.currentTarget), 'days') },
                              'Izin laporan diberikan.',
                            );
                          }}
                        >
                          <label>
                            Durasi akses (hari)
                            <input
                              name="days"
                              type="number"
                              min={1}
                              max={14}
                              defaultValue={3}
                              required
                            />
                          </label>
                          <div className="actions">
                            <button
                              className="button outline"
                              disabled={Boolean(action.pending)}
                            >
                              Berikan akses
                            </button>
                            <button
                              type="button"
                              className="button ghost"
                              disabled={Boolean(action.pending)}
                              onClick={() =>
                                void action.send(
                                  '/expansion/access/' + r.id + '/reject',
                                  { days: 0 },
                                  'Permintaan ditolak.',
                                )
                              }
                            >
                              Tolak
                            </button>
                          </div>
                        </form>
                      )}
                      {data.is_owner && data.status === 'open' && r.status === 'approved' && (
                        <button
                          className="button outline"
                          disabled={Boolean(action.pending)}
                          onClick={() =>
                            void action.send(
                              '/expansion/access/' + r.id + '/revoke',
                              { days: 0 },
                              'Izin laporan dicabut.',
                            )
                          }
                        >
                          Cabut akses
                        </button>
                      )}
                    </div>
                  ))}
                  {!data.is_owner &&
                    data.status === 'open' &&
                    data.has_report &&
                    !canRead &&
                    !data.access.some((x) => x.status === 'requested') && (
                      <form
                        className="form-stack"
                        onSubmit={(e) =>
                          void submit(e, '/access', 'Permintaan akses dikirim.', (f) => ({
                            purpose: str(f, 'purpose'),
                          }))
                        }
                      >
                        <label>
                          Tujuan melihat laporan
                          <textarea
                            name="purpose"
                            rows={2}
                            minLength={3}
                            maxLength={500}
                            required
                          />
                        </label>
                        <button
                          className="button outline"
                          disabled={Boolean(action.pending)}
                        >
                          Minta akses
                        </button>
                      </form>
                    )}
                  {canRead && (
                    <button
                      type="button"
                      className="button outline"
                      onClick={() => setOpenReport(!openReport)}
                    >
                      {openReport ? 'Tutup laporan' : 'Buka laporan simulasi'}
                    </button>
                  )}
                  {canRead && openReport && (
                    <BrowseStatus
                      loading={report.isPending}
                      error={report.error}
                      empty={!report.data}
                      retry={() => void report.refetch()}
                    >
                      {report.data && (
                        <dl className="amount-grid">
                          <dt>Periode</dt>
                          <dd>
                            {report.data.facts.period_start} – {report.data.facts.period_end}
                          </dd>
                          <dt>Penjualan sendiri</dt>
                          <dd>{money.format(report.data.facts.own_sales)}</dd>
                          <dt>Penjualan titipan</dt>
                          <dd>{money.format(report.data.facts.consignment_gross)}</dd>
                          <dt>Hak produsen</dt>
                          <dd>{money.format(report.data.facts.producer_rights)}</dd>
                          <dt>Jumlah transaksi</dt>
                          <dd>{countFormat.format(report.data.facts.sales_count)} transaksi</dd>
                        </dl>
                      )}
                    </BrowseStatus>
                  )}
                </details>
                <details
                  className="editor"
                  open={!investor && !inbox}
                >
                  <summary>Hasil penjajakan</summary>
                  {data.outcomes.map((o) => (
                    <div
                      className="payment-row"
                      key={o.id}
                    >
                      <p>
                        <b>{statuses[o.outcome]}</b>
                      </p>
                      <p>{o.note}</p>
                    </div>
                  ))}
                  {data.status === 'open' && (
                    <form
                      className="form-stack"
                      onSubmit={(e) =>
                        void submit(e, '/outcomes', 'Hasil penjajakan dicatat.', (f) => ({
                          outcome: str(f, 'outcome'),
                          note: str(f, 'note'),
                        }))
                      }
                    >
                      <label>
                        Hasil diskusi
                        <select name="outcome">
                          <option value="further_review">Lanjut kajian</option>
                          <option value="closed">Selesai (tutup diskusi)</option>
                        </select>
                      </label>
                      <label>
                        Catatan langkah berikutnya
                        <textarea
                          name="note"
                          minLength={3}
                          maxLength={1000}
                          rows={3}
                          required
                        />
                      </label>
                      <button
                        className="button primary"
                        disabled={Boolean(action.pending)}
                      >
                        Simpan hasil penjajakan
                      </button>
                    </form>
                  )}
                </details>
              </div>
            </div>
          </>
        )}
      </BrowseStatus>
    </section>
  );
}
