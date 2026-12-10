import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  FileText,
  Handshake,
  MessageCircle,
  MoreHorizontal,
  Plus,
  Rocket,
  Search,
  UserRound,
} from 'lucide-react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { BrowseStatus } from '../../shared/components/BrowseStatus';
import { Notice } from '../../shared/components/Notice';
import { usePrivate } from '../../shared/hooks/usePrivate';
import { money } from '../../shared/lib/api';
import { WorkspacePageHeading } from '../workspace/WorkspacePageHeading';
import { useAccount } from '../auth/session';
import { BusinessExpansionPlanForm } from './BusinessExpansionPlanForm';
import { BusinessExpansionPlanDetail } from './BusinessExpansionPlanDetail';
import { BusinessExpansionDiscussion } from './BusinessExpansionDiscussion';
import {
  ExpansionBadge,
  ExpansionMetrics,
  ExpansionPlanImage,
  ExpansionSimulationNotice,
} from './BusinessExpansionUI';
import {
  currentAccess,
  expansionNumber as n,
  planStatus,
  threadState,
  threadStateLabels,
  type ExpansionPlan,
  type ExpansionSession,
  type ExpansionThread,
} from './business-expansion-data';
import './business-expansion.css';

export function BusinessExpansion({ token, accountID }: ExpansionSession) {
  const business = useAccount().data?.business;
  const { hash } = useLocation();
  const [params] = useSearchParams();
  const showThreads = hash === '#diskusi-ekspansi';
  const newPlan = params.get('view') === 'new';
  const planID = params.get('plan');
  const discussionID = params.get('discussion');
  const plans = usePrivate<ExpansionPlan[]>('/expansion/plans/me', token, accountID);
  const discussions = usePrivate<ExpansionThread[]>('/expansion/discussions', token, accountID);
  const owned = discussions.data?.filter((thread) => thread.is_owner) ?? [];
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  useEffect(() => { setSearch(''); setFilter('all'); }, [showThreads]);
  const foundPlan = plans.data?.find((plan) => plan.id === planID);
  const term = search.trim().toLocaleLowerCase('id-ID');
  const visiblePlans =
    plans.data?.filter((plan) =>
      `${plan.title} ${plan.public_summary}`.toLocaleLowerCase('id-ID').includes(term),
    ) ?? [];
  const visibleThreads = owned.filter(
    (thread) =>
      `${thread.investor_name ?? ''} ${thread.title}`.toLocaleLowerCase('id-ID').includes(term) &&
      (filter === 'all' || threadState(thread) === filter),
  );
  const isDetail = newPlan || Boolean(planID) || Boolean(discussionID);
  const title = newPlan
    ? 'Buat Rencana Ekspansi'
    : planID
      ? 'Detail Rencana Ekspansi'
      : discussionID
        ? 'Detail Penjajakan Investor'
        : 'Ekspansi Usaha';
  const subtitle = newPlan
    ? 'Tambahkan rencana pengembangan usaha Anda.'
    : planID
      ? 'Lihat dan kelola informasi rencana pengembangan usaha.'
      : discussionID
        ? 'Informasi penjajakan dan akses laporan untuk calon investor.'
        : 'Kelola rencana pengembangan usaha dan penjajakan investor.';
  return (
    <>
      <WorkspacePageHeading>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </WorkspacePageHeading>
      <div className="business-expansion">
        {!isDetail && (
          <>
            <nav
              className="business-expansion-tabs report-tabs"
              aria-label="Bagian ekspansi"
            >
              <Link
                to="/app/ekspansi"
                aria-current={!showThreads ? 'page' : undefined}
              >
                Rencana Ekspansi
              </Link>
              <Link
                to="/app/ekspansi#diskusi-ekspansi"
                aria-current={showThreads ? 'page' : undefined}
              >
                Penjajakan Investor
              </Link>
            </nav>
            <ExpansionSimulationNotice />
            {showThreads ? (
              <ExpansionMetrics
                items={[
                  {
                    label: 'Permintaan akses',
                    value: discussions.data
                      ? n.format(
                          owned.filter(
                            (thread) =>
                              thread.status === 'open' &&
                              currentAccess(thread.access)?.status === 'requested',
                          ).length,
                        )
                      : undefined,
                    note: 'Menunggu izin laporan',
                    icon: FileText,
                  },
                  {
                    label: 'Penjajakan aktif',
                    value: discussions.data
                      ? n.format(owned.filter((thread) => threadState(thread) === 'active').length)
                      : undefined,
                    note: 'Percakapan terbuka',
                    icon: Handshake,
                  },
                  {
                    label: 'Penjajakan selesai',
                    value: discussions.data
                      ? n.format(owned.filter((thread) => thread.status === 'closed').length)
                      : undefined,
                    note: 'Riwayat tetap tersimpan',
                    icon: CheckCircle2,
                  },
                ]}
              />
            ) : (
              <ExpansionMetrics
                items={[
                  {
                    label: 'Rencana ekspansi',
                    value: plans.data ? n.format(plans.data.length) : undefined,
                    note: 'Rencana tercatat',
                    icon: Rocket,
                  },
                  {
                    label: 'Ringkasan diterbitkan',
                    value: plans.data
                      ? n.format(plans.data.filter((plan) => plan.status === 'published').length)
                      : undefined,
                    note: 'Berstatus terbit',
                    icon: FileText,
                  },
                  {
                    label: 'Laporan disiapkan',
                    value: plans.data
                      ? n.format(plans.data.filter((plan) => plan.has_report).length)
                      : undefined,
                    note: 'Ringkasan simulasi',
                    icon: FileCheck2,
                  },
                ]}
              />
            )}
          </>
        )}
        {newPlan ? (
          <BusinessExpansionPlanForm
            token={token}
            accountID={accountID}
          />
        ) : planID ? (
          <BrowseStatus
            loading={plans.isPending}
            error={plans.error}
            empty={false}
            retry={() => void plans.refetch()}
          >
            {foundPlan ? (
              <BusinessExpansionPlanDetail
                plan={foundPlan}
                token={token}
                accountID={accountID}
              />
            ) : (
              <div className="business-expansion-empty">
                Rencana tidak ditemukan dalam daftar usaha Anda.{' '}
                <Link to="/app/ekspansi">Kembali ke rencana</Link>.
              </div>
            )}
          </BrowseStatus>
        ) : discussionID ? (
          <BusinessExpansionDiscussion
            id={discussionID}
            token={token}
            accountID={accountID}
          />
        ) : showThreads ? (
          <>
            <header className="business-expansion-list-heading">
              <h2>Daftar Penjajakan</h2>
              <span>{discussions.data ? `${n.format(owned.length)} penjajakan` : 'Memuat…'}</span>
            </header>
            <div
              className="business-expansion-state-filters"
              role="group"
              aria-label="Status penjajakan"
            >
              {[
                ['all', 'Semua'],
                ['waiting', 'Menunggu akses'],
                ['active', 'Aktif'],
                ['closed', 'Selesai'],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="business-expansion-search">
              <span className="sr-only">Cari investor atau rencana ekspansi</span>
              <Search
                size={17}
                aria-hidden="true"
              />
              <input
                type="search"
                placeholder="Cari investor atau rencana ekspansi…"
                maxLength={100}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <BrowseStatus
              loading={discussions.isPending}
              error={discussions.error}
              empty={false}
              retry={() => void discussions.refetch()}
            >
              {visibleThreads.length ? (
                <div className="business-expansion-thread-list">
                  {visibleThreads.map((thread) => (
                    <article
                      className="business-expansion-panel business-expansion-thread-card"
                      key={thread.id}
                    >
                      <header>
                        <span className="business-expansion-avatar">
                          <UserRound
                            size={24}
                            aria-hidden="true"
                          />
                        </span>
                        <Link
                          className="business-expansion-investor-name"
                          to={'/app/ekspansi?discussion=' + thread.id + '#diskusi-ekspansi'}
                        >
                          <h3>{thread.investor_name || 'Calon investor'}</h3>
                          <p>Calon investor</p>
                        </Link>
                        <ExpansionBadge
                          tone={
                            threadState(thread) === 'waiting'
                              ? 'amber'
                              : thread.status === 'open'
                                ? 'green'
                                : 'neutral'
                          }
                        >
                          {threadStateLabels[threadState(thread)]}
                        </ExpansionBadge>
                      </header>
                      <footer>
                        <p>
                          Rencana: <strong>{thread.title}</strong>
                        </p>
                        <div>
                          <Link
                            className="button outline"
                            to={'/app/ekspansi?discussion=' + thread.id + '#diskusi-ekspansi'}
                          >
                            Tinjau
                            <ArrowRight size={15} />
                          </Link>
                          <Link
                            className="button outline"
                            to={'/app/chat?jenis=investor&diskusi=' + thread.id}
                          >
                            <MessageCircle size={16} />
                            Buka Chat
                          </Link>
                        </div>
                      </footer>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="business-expansion-empty">
                  {term || filter !== 'all'
                    ? 'Tidak ada penjajakan yang sesuai dengan pencarian atau filter.'
                    : 'Belum ada penjajakan masuk. Calon investor dapat memulai diskusi dari ringkasan rencana yang diterbitkan.'}
                </div>
              )}
            </BrowseStatus>
          </>
        ) : (
          <>
            {params.get('saved') === '1' && (
              <Notice>
                Draf rencana berhasil disimpan. Buka detail untuk meninjau dan menerbitkan
                ringkasannya.
              </Notice>
            )}
            <header className="business-expansion-list-heading">
              <h2>Rencana Ekspansi Saya</h2>
              <Link
                className="button primary"
                to="/app/ekspansi?view=new"
              >
                <Plus size={17} />
                Buat Rencana
              </Link>
            </header>
            <label className="business-expansion-search">
              <span className="sr-only">Cari rencana ekspansi</span>
              <Search
                size={17}
                aria-hidden="true"
              />
              <input
                type="search"
                maxLength={100}
                placeholder="Cari rencana ekspansi…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <BrowseStatus
              loading={plans.isPending}
              error={plans.error}
              empty={false}
              retry={() => void plans.refetch()}
            >
              {visiblePlans.length ? (
                <div className="business-expansion-plan-list">
                  {visiblePlans.map((plan) => (
                    <article
                      className="business-expansion-panel business-expansion-plan-card"
                      key={plan.id}
                    >
                      <Link
                        className="business-expansion-plan-link"
                        to={'/app/ekspansi?plan=' + plan.id}
                      >
                        <ExpansionPlanImage
                          imageID={business?.image_id}
                          token={token}
                        />
                        <div>
                          <h3>{plan.title}</h3>
                          <p>{plan.public_summary}</p>
                          <small>
                            {money.format(plan.funding_need)} · Kebutuhan modal simulasi
                          </small>
                        </div>
                      </Link>
                      <ExpansionBadge tone={plan.status === 'published' ? 'green' : 'neutral'}>
                        {planStatus[plan.status]}
                      </ExpansionBadge>
                      <Link
                        className="business-expansion-icon-button"
                        to={'/app/ekspansi?plan=' + plan.id}
                        title="Lihat dan kelola rencana"
                        aria-label={'Lihat detail ' + plan.title}
                      >
                        <MoreHorizontal size={20} />
                      </Link>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="business-expansion-empty">
                  {term
                    ? 'Rencana tidak ditemukan. Coba kata pencarian lain.'
                    : 'Belum ada rencana ekspansi. Buat rencana pertama untuk mulai menyusun pengembangan usaha.'}
                </div>
              )}
            </BrowseStatus>
          </>
        )}
      </div>
    </>
  );
}
