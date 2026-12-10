import { InvestorRouteState } from './InvestorRouteState';
import { WorkspaceFrame } from '../workspace/WorkspaceFrame';
import { WorkspacePageHeading } from '../workspace/WorkspacePageHeading';
import { CatalogImage } from '../../shared/components/Media';
import { BusinessPhoto } from '../../shared/components/BusinessPhoto';
import { OperationsStatus, OperationsSummary } from '../workspace/OperationsSummary';
import { FileText, Rocket } from 'lucide-react';
import { publicImages } from '../../shared/lib/public-visuals';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, MessageSquare, Send } from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api, money } from '../../shared/lib/api';
import { Notice } from '../../shared/components/Notice';
import { BrowseStatus } from '../../shared/components/BrowseStatus';
import { InvestorDashboard, ShopPhoto, WatchPlanButton } from './InvestorDashboard';
import { useAccount, useSession } from '../auth/session';
import { privateQueryOptions, usePrivate } from '../../shared/hooks/usePrivate';
import { useTradeAction } from '../../shared/hooks/useTradeAction';

type Props = { token: string; accountID: string };
type PublicPlan = {
  id: string;
  title: string;
  public_summary: string;
  funding_need: number;
  business_name: string;
  image_id?: string | null;
  city: string;
  mode: 'simulation';
};
type OwnPlan = PublicPlan & { revision: number; status: string; has_report: boolean };
type DiscussionSummary = {
  id: string;
  title: string;
  status: string;
  is_owner: boolean;
  business_name: string;
  investor_name?: string;
};
type Discussion = DiscussionSummary & {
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
  closed: 'Ditutup',
  requested: 'Menunggu persetujuan',
  approved: 'Diizinkan',
  rejected: 'Ditolak',
  revoked: 'Dicabut',
  needs_revision: 'Perlu revisi',
  further_review: 'Dilanjutkan untuk kajian',
  draft: 'Draf',
  published: 'Terbit',
};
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

const expansionViews = [
  { id: 'plans', label: 'Rencana ekspansi' },
  { id: 'projection', label: 'Simulasi proyeksi' },
  { id: 'partners', label: 'Mitra ekspansi' },
] as const;

function ExpansionProjection() {
  const [result, setResult] = useState<{ current: number; target: number }>();
  function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const price = num(data, 'price');
    setResult({ current: num(data, 'current') * price, target: num(data, 'target') * price });
  }
  return (
    <div className="expansion-projection">
      <form
        className="editor form-stack"
        onSubmit={calculate}
      >
        <h2>Simulasi omzet bulanan</h2>
        <p>Isi perkiraan unit terjual per bulan dan harga jual rata-rata per unit.</p>
        <div className="form-grid">
          <label>
            Unit terjual sekarang
            <input
              name="current"
              type="number"
              min={0}
              max={1000000}
              required
            />
          </label>
          <label>
            Target unit terjual
            <input
              name="target"
              type="number"
              min={0}
              max={1000000}
              required
            />
          </label>
        </div>
        <label>
          Harga jual per unit (Rp)
          <input
            name="price"
            type="number"
            min={0}
            max={1000000000}
            required
          />
        </label>
        <button
          className="button primary"
          type="submit"
        >
          Hitung proyeksi
        </button>
      </form>
      <section
        className="editor projection-result"
        aria-live="polite"
      >
        <h2>Perkiraan omzet bruto</h2>
        {result ? (
          <dl>
            <div>
              <dt>Saat ini</dt>
              <dd>{money.format(result.current)}</dd>
            </div>
            <div>
              <dt>Sesuai target</dt>
              <dd>{money.format(result.target)}</dd>
            </div>
          </dl>
        ) : (
          <p>Hasil muncul setelah asumsi diisi.</p>
        )}
        <p className="muted-note">
          Perhitungan mengalikan unit terjual dengan harga rata-rata, sebelum biaya dan retur.
        </p>
      </section>
    </div>
  );
}

export function ExpansionPublic() {
  const [view, setView] = useState<(typeof expansionViews)[number]['id']>('plans');
  const plans = useQuery({
    queryKey: ['discovery', 'expansion'],
    queryFn: ({ signal }) => api<PublicPlan[]>('/expansion/plans', { signal }).then((r) => r.data),
  });
  return (
    <section className="container section public-opportunities">
      <div className="page-intro public-listing-intro">
        <div>
          <h1>Peluang Ekspansi</h1>
          <p>
            Pelajari rencana pengembangan UMKM dan ajukan minat berdiskusi melalui akun calon mitra
            modal simulasi.
          </p>
        </div>
        <Link
          className="button outline"
          to="/app/ekspansi"
        >
          Susun rencana{' '}
          <ArrowRight
            size={16}
            aria-hidden="true"
          />
        </Link>
      </div>
      <div
        className="public-listing-tabs"
        role="group"
        aria-label="Bagian peluang ekspansi"
      >
        {expansionViews.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={view === item.id}
            onClick={() => setView(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <SimulationNotice />
      {view === 'plans' &&
        (plans.data?.length === 0 ? (
          <Notice>Belum ada rencana simulasi yang diterbitkan.</Notice>
        ) : (
          <BrowseStatus
            error={plans.error}
            loading={plans.isPending}
            empty={false}
            retry={() => void plans.refetch()}
          >
            <div className="public-deal-list">
              {plans.data?.map((plan) => (
                <article
                  key={plan.id}
                  className="editor opportunity public-visual-card"
                >
                  <BusinessPhoto
                    name={plan.business_name}
                    imageID={plan.image_id}
                  />
                  <div>
                    <div className="tags">
                      <span>Rencana simulasi</span>
                    </div>
                    <h2>{plan.title}</h2>
                    <p>
                      {plan.business_name} · {plan.city}
                    </p>
                    <p>{plan.public_summary}</p>
                    <div className="public-deal-actions">
                      <div>
                        <span>Perkiraan kebutuhan modal</span>
                        <strong>{money.format(plan.funding_need)}</strong>
                      </div>
                      <Link
                        className="button primary"
                        to={'/ekspansi/' + plan.id}
                      >
                        Lihat rencana{' '}
                        <ArrowRight
                          size={16}
                          aria-hidden="true"
                        />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </BrowseStatus>
        ))}
      {view === 'projection' && <ExpansionProjection />}
      {view === 'partners' && (
        <div className="lokama-editorial-feature">
          <img
            alt=""
            loading="lazy"
            width={760}
            height={504}
            src={publicImages.market}
          />
          <div>
            <h2>Penjajakan bersama calon mitra modal</h2>
            <p>
              Buka rencana ekspansi yang diminati untuk memulai diskusi. Pemilik usaha dapat memberi
              izin akses ke ringkasan laporan simulasi.
            </p>
            <Link
              className="button primary"
              to="/mitra-modal"
            >
              Buka ruang mitra modal{' '}
              <ArrowRight
                size={16}
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>
      )}
    </section>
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
    <section className="container section info-page">
      <Link
        className="text-link"
        to="/ekspansi"
      >
        <ArrowLeft size={17} /> Peluang Ekspansi
      </Link>
      <SimulationNotice />
      <BrowseStatus
        error={plan.error}
        loading={plan.isPending}
        empty={false}
        retry={() => void plan.refetch()}
      >
        {plan.data && (
          <div className="page-intro expansion-detail-visual">
            <img
              alt=""
              width={760}
              height={504}
              src={publicImages.consignment}
            />
            <div>
              <h1>{plan.data.title}</h1>
              <p>
                {plan.data.business_name} · {plan.data.city}
              </p>
              <p>{plan.data.public_summary}</p>
              <p>Perkiraan kebutuhan modal {money.format(plan.data.funding_need)}</p>
              {!current.session && (
                <Link
                  className="button primary"
                  to={'/masuk?' + new URLSearchParams({ next: '/ekspansi/' + id })}
                >
                  Masuk untuk menyatakan minat
                </Link>
              )}
            </div>
          </div>
        )}
      </BrowseStatus>
      {plan.data && current.session && account.data?.role === 'capital_partner' && (
        <WatchPlanButton
          key={plan.data.id + current.session.user.id}
          accountID={current.session.user.id}
          plan={plan.data}
        />
      )}
      {plan.data && account.data?.role === 'capital_partner' && (
        <form
          className="editor form-stack"
          onSubmit={submit}
        >
          <h2>Minat berdiskusi</h2>
          {action.feedback}
          <label>
            Pengantar simulasi
            <textarea
              name="intro"
              minLength={3}
              maxLength={1200}
              rows={3}
              required
            />
          </label>
          <button
            className="button primary"
            disabled={Boolean(action.pending)}
          >
            Kirim minat berdiskusi
          </button>
        </form>
      )}
    </section>
  );
}

function DiscussionList({ token, accountID }: Props) {
  const result = usePrivate<DiscussionSummary[]>('/expansion/discussions', token, accountID);
  return (
    <BrowseStatus
      error={result.error}
      loading={result.isPending}
      empty={result.data?.length === 0}
      retry={() => void result.refetch()}
    >
      <div className="workspace-list">
        {result.data?.map((d) => (
          <article key={d.id}>
            <div>
              <h2>{d.title}</h2>
              <p>
                {d.business_name} · {statuses[d.status]}
              </p>
            </div>
            <Link
              className="button outline"
              to={'/app/diskusi/' + d.id}
            >
              <MessageSquare size={17} /> Buka diskusi
            </Link>
          </article>
        ))}
      </div>
    </BrowseStatus>
  );
}

export function ExpansionWorkspace({ token, accountID }: Props) {
  const business = useAccount().data?.business;
  const showDiscussions = useLocation().hash === '#diskusi-ekspansi';
  const list = usePrivate<OwnPlan[]>('/expansion/plans/me', token, accountID);
  const action = useTradeAction(token);
  const [budgetCount, setBudgetCount] = useState(2);
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      f = new FormData(form);
    const budget = Array.from({ length: budgetCount }, (_, i) => ({
      label: str(f, 'label-' + i),
      amount: num(f, 'amount-' + i),
    }));
    if (
      await action.send(
        '/expansion/plans',
        {
          title: str(f, 'title'),
          objective: str(f, 'objective'),
          public_summary: str(f, 'summary'),
          funding_need: budget.reduce((sum, line) => sum + line.amount, 0),
          budget,
          current_capacity: num(f, 'current'),
          target_capacity: num(f, 'target'),
          capacity_unit: str(f, 'unit'),
          assumptions: str(f, 'assumptions'),
          risks: str(f, 'risks'),
        },
        'Draf rencana simulasi tersimpan.',
      )
    )
      form.reset();
  }
  async function publish(e: FormEvent<HTMLFormElement>, plan: OwnPlan) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (window.confirm('Terbitkan ringkasan rencana simulasi?'))
      await action.send(
        '/expansion/plans/' + plan.id + '/publish',
        {
          expected_version: plan.revision,
          include_report: f.has('share'),
        },
        'Ringkasan simulasi diterbitkan.',
      );
  }
  return (
    <>
      <div className="page-intro compact">
        <WorkspacePageHeading>
          <h1>{showDiscussions ? 'Diskusi simulasi' : 'Rencana ekspansi'}</h1>
          <p>
            {showDiscussions
              ? 'Lihat dan buka percakapan dengan calon mitra modal.'
              : 'Susun tujuan, anggaran, dan proyeksi kapasitas usaha untuk simulasi penjajakan.'}
          </p>
        </WorkspacePageHeading>
      </div>
      <SimulationNotice />
      {action.feedback}
      <div hidden={showDiscussions}>
        <OperationsSummary
          items={[
            { label: 'Rencana ekspansi', value: list.data?.length, icon: Rocket },
            {
              label: 'Ringkasan diterbitkan',
              value: list.data?.filter((item) => item.status === 'published').length,
              icon: FileText,
              tone: 'green',
            },
            {
              label: 'Laporan disiapkan',
              value: list.data?.filter((item) => item.has_report).length,
              icon: FileText,
            },
          ]}
        />
      </div>
      <div className="workspace-tab-panel">
        <section
          className="operations-panel"
          aria-label="Rencana usaha"
          hidden={showDiscussions}
        >
          <h2 className="workspace-heading">Rencana usaha</h2>
          {list.isPending && <Notice>Memuat rencana…</Notice>}
          <div className="trade-stack">
            {list.data?.map((p) => (
              <article
                className="editor"
                key={p.id}
              >
                <h2>
                  {p.title}{' '}
                  <OperationsStatus tone={p.status === 'published' ? 'green' : 'purple'}>
                    {statuses[p.status]}
                  </OperationsStatus>
                </h2>
                <div className="expansion-plan-summary">
                  <CatalogImage
                    kind="profile"
                    imageID={business?.image_id}
                    token={token}
                    className="expansion-plan-cover"
                    fallback={
                      <Rocket
                        size={24}
                        aria-hidden="true"
                      />
                    }
                  />
                  <div>
                    <p>{p.public_summary}</p>
                    <strong>{money.format(p.funding_need)}</strong>
                    <small>Kebutuhan modal simulasi</small>
                  </div>
                </div>
                {p.status === 'draft' ? (
                  <form
                    className="form-stack"
                    onSubmit={(e) => void publish(e, p)}
                  >
                    <label className="check">
                      <input
                        type="checkbox"
                        name="share"
                      />{' '}
                      Siapkan ringkasan laporan simulasi untuk diminta calon mitra
                    </label>
                    <button
                      className="button outline"
                      disabled={Boolean(action.pending)}
                    >
                      Terbitkan ringkasan
                    </button>
                  </form>
                ) : (
                  <Link
                    className="text-link"
                    to={'/ekspansi/' + p.id}
                  >
                    Buka ringkasan publik
                  </Link>
                )}
              </article>
            ))}
          </div>
          {list.data?.length === 0 && <Notice>Belum ada rencana ekspansi.</Notice>}
          <details className="editor expansion-form">
            <summary>Buat draf rencana</summary>
            {list.isError ? (
              <Notice error>{list.error.message}</Notice>
            ) : (
              <form
                className="editor form-stack"
                onSubmit={create}
              >
                <label>
                  Judul
                  <input
                    name="title"
                    required
                    minLength={3}
                    maxLength={120}
                  />
                </label>
                <label>
                  Tujuan usaha
                  <textarea
                    name="objective"
                    required
                    minLength={3}
                    maxLength={800}
                    rows={2}
                  />
                </label>
                <label>
                  Ringkasan yang akan tampil publik
                  <textarea
                    name="summary"
                    required
                    minLength={3}
                    maxLength={500}
                    rows={2}
                  />
                </label>
                <div className="form-grid">
                  <label>
                    Kapasitas sekarang
                    <input
                      name="current"
                      type="number"
                      required
                      min={0}
                      max={1000000000}
                    />
                  </label>
                  <label>
                    Target kapasitas
                    <input
                      name="target"
                      type="number"
                      required
                      min={1}
                      max={1000000000}
                    />
                  </label>
                </div>
                <label>
                  Satuan dan periode
                  <input
                    name="unit"
                    required
                    maxLength={40}
                    placeholder="Contoh kotak per minggu"
                  />
                </label>
                <fieldset>
                  <legend>Rincian anggaran simulasi</legend>
                  {Array.from({ length: budgetCount }, (_, i) => (
                    <div
                      className="form-grid budget-line"
                      key={i}
                    >
                      <label>
                        Penggunaan {i + 1}
                        <input
                          name={'label-' + i}
                          minLength={2}
                          maxLength={90}
                          required
                        />
                      </label>
                      <label>
                        Biaya {i + 1} (Rp)
                        <input
                          name={'amount-' + i}
                          type="number"
                          min={1}
                          max={1000000000000}
                          required
                        />
                      </label>
                    </div>
                  ))}
                  <div className="actions">
                    <button
                      className="button ghost"
                      type="button"
                      disabled={budgetCount === 20}
                      onClick={() => setBudgetCount(budgetCount + 1)}
                    >
                      Tambah rincian
                    </button>
                    <button
                      className="button ghost"
                      type="button"
                      disabled={budgetCount === 1}
                      onClick={() => setBudgetCount(budgetCount - 1)}
                    >
                      Kurangi rincian
                    </button>
                  </div>
                </fieldset>
                <label>
                  Asumsi proyeksi
                  <textarea
                    name="assumptions"
                    required
                    minLength={3}
                    maxLength={800}
                    rows={2}
                  />
                </label>
                <label>
                  Risiko dan mitigasi
                  <textarea
                    name="risks"
                    required
                    minLength={3}
                    maxLength={800}
                    rows={2}
                  />
                </label>
                <button
                  className="button primary"
                  disabled={Boolean(action.pending)}
                >
                  Simpan draf
                </button>
              </form>
            )}
          </details>
        </section>
        <section
          className="editor expansion-discussions"
          aria-label="Diskusi simulasi"
          hidden={!showDiscussions}
        >
          <h2
            className="workspace-heading"
            id="diskusi-ekspansi"
            tabIndex={-1}
          >
            Diskusi simulasi
          </h2>
          <DiscussionList
            token={token}
            accountID={accountID}
          />
        </section>
      </div>
    </>
  );
}

const authPath = (path: string) => '/masuk?' + new URLSearchParams({ next: path });

export function CapitalArea() {
  const { session, loading } = useSession();
  const account = useAccount();
  const location = useLocation();
  const { section, id } = useParams();
  if (loading || (session && account.isPending)) return <InvestorRouteState />;
  if (!session)
    return (
      <Navigate
        replace
        to={authPath(location.pathname)}
      />
    );
  if (account.data?.role !== 'capital_partner')
    return (
      <InvestorRouteState
        error={account.error?.message || 'Halaman ini khusus akun calon mitra modal simulasi.'}
        retry={account.error ? () => void account.refetch() : undefined}
      />
    );
  if (
    section &&
    ![
      'pantauan',
      'minat',
      'laporan',
      'diskusi',
      'pertemuan',
      'riwayat',
      'bantuan',
      'pengaturan',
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
    refetchInterval: inbox ? 8_000 : false,
  });
  const lastRead = useRef('');
  const newest = room.data?.messages.at(-1)?.id;
  const isOwner = room.data?.is_owner;
  useEffect(() => {
    if (investor || !isOwner || !newest || lastRead.current === newest || !document.hasFocus())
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
  const report = usePrivate<Report>(path + '/report', token, accountID, openReport);
  const action = useTradeAction(token);
  const data = room.data;
  const canRead =
    data?.status === 'open' &&
    data.has_report &&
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
      if (await action.send(path + suffix, format(new FormData(form)), notice)) form.reset();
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
              <div className="page-intro">
                <WorkspacePageHeading>
                  <h1>{data.title}</h1>
                  <p>Diskusi {statuses[data.status]?.toLowerCase()}</p>
                </WorkspacePageHeading>
              </div>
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
                          : 'Diskusi ' + statuses[data.status]?.toLowerCase()}{' '}
                        · Simulasi
                      </p>
                    </div>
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
                  {data.messages.map((m) => (
                    <article
                      className={
                        inbox ? (m.is_mine ? 'chat-message mine' : 'chat-message') : 'trade-comment'
                      }
                      data-mine={m.is_mine}
                      key={m.id}
                    >
                      <b>
                        {m.is_mine
                          ? 'Kamu'
                          : m.author_name ||
                            (data.is_owner
                              ? data.investor_name || 'Calon investor'
                              : data.business_name)}
                      </b>
                      <p>{m.body}</p>
                      {inbox ? (
                        <time dateTime={m.created_at}>
                          {new Date(m.created_at).toLocaleString('id-ID')}
                        </time>
                      ) : (
                        <small>{new Date(m.created_at).toLocaleString('id-ID')}</small>
                      )}
                      {m.meeting_at && (
                        <p>Usulan pertemuan {new Date(m.meeting_at).toLocaleString('id-ID')}</p>
                      )}
                    </article>
                  ))}
                </div>
                {data.status === 'open' && (
                  <form
                    className={investor || inbox ? 'form-stack investor-composer' : 'form-stack'}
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
                        rows={investor || inbox ? 2 : 3}
                        placeholder={investor || inbox ? 'Ketik pesan…' : undefined}
                        minLength={2}
                        maxLength={1200}
                        required
                      />
                    </label>
                    {investor || inbox ? (
                      <details className="investor-meeting-option">
                        <summary>Usulkan waktu pertemuan</summary>
                        <label>
                          Waktu pertemuan
                          <input
                            name="meeting"
                            type="datetime-local"
                          />
                        </label>
                      </details>
                    ) : (
                      <label>
                        Usulan waktu pertemuan (opsional)
                        <input
                          name="meeting"
                          type="datetime-local"
                        />
                      </label>
                    )}
                    <button
                      className="button primary"
                      disabled={Boolean(action.pending)}
                    >
                      {investor || inbox ? (
                        <>
                          <Send
                            size={19}
                            aria-hidden="true"
                          />
                          <span className="sr-only">Kirim pesan</span>
                        </>
                      ) : (
                        'Kirim pesan'
                      )}
                    </button>
                  </form>
                )}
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
                          <option value="needs_revision">Perlu revisi</option>
                          <option value="further_review">Dilanjutkan untuk kajian</option>
                          <option value="closed">Penjajakan ditutup</option>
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
