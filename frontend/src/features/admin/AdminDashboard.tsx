import { AdminEntityPhoto } from './AdminUiPrimitives';
import { type FormEvent, useMemo, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { usePrivate } from '../../shared/hooks/usePrivate';
import { useTradeAction } from '../../shared/hooks/useTradeAction';
import {
  ADMIN_SECTION_META,
  mapBackendActivityLogToRow,
  mapBackendExpansionToRow,
  mapBackendInvestorToRow,
  mapBackendPartnershipToRow,
  mapBackendProductToRow,
  mapBackendReportToRow,
  mapBackendSettings,
  mapBackendTicketToRow,
  mapBackendUmkmToRow,
  type ActivityLogRow,
  type AdminNotificationPrefs,
  type AdminProfileSettings,
  type AdminSectionId,
  type AdminSystemPrefs,
  type BackendAdminActivityLog,
  type BackendAdminExpansion,
  type BackendAdminInvestor,
  type BackendAdminOverview,
  type BackendAdminPartnership,
  type BackendAdminProduct,
  type BackendAdminSettings,
  type BackendAdminTicket,
  type BackendAdminUmkm,
  type BackendReport,
  type ExpansionRow,
  type InvestorRow,
  type PartnershipRow,
  type ProductRow,
  type SupportTicketRow,
  type UmkmRow,
  type UserReportRow,
} from './admin-data';
import {
  AdminExpansionsSection,
  AdminInvestorSection,
  AdminPartnershipsSection,
  AdminProductsSection,
  AdminUmkmSection,
} from './AdminEntitiesSections';
import { AdminFrame } from './AdminFrame';
import {
  AdminActivitySection,
  AdminReportsSection,
  AdminSettingsSection,
  AdminTicketsSection,
} from './AdminOperationsSections';
import { AdminOverviewSection } from './AdminOverviewSection';
import { AdminModal, StatusPill } from './AdminUiPrimitives';

type ActiveModal =
  | { kind: 'umkm-detail'; row: UmkmRow }
  | { kind: 'umkm-moderate'; row: UmkmRow }
  | { kind: 'investor-detail'; row: InvestorRow }
  | { kind: 'investor-moderate'; row: InvestorRow }
  | { kind: 'product-detail'; row: ProductRow }
  | { kind: 'product-moderate'; row: ProductRow }
  | { kind: 'partnership-detail'; row: PartnershipRow }
  | { kind: 'partnership-review'; row: PartnershipRow }
  | { kind: 'expansion-detail'; row: ExpansionRow }
  | { kind: 'expansion-action'; row: ExpansionRow }
  | { kind: 'report-review'; row: UserReportRow }
  | { kind: 'ticket-reply'; row: SupportTicketRow }
  | { kind: 'add-note'; contextLabel: string }
  | { kind: 'add-expansion' }
  | null;

const VALID_SECTIONS = new Set<string>(Object.keys(ADMIN_SECTION_META));

export function AdminDashboard({
  token,
  accountID,
  adminEmail,
}: {
  token: string;
  accountID: string;
  adminEmail?: string;
}) {
  const { section } = useParams();
  const activeSection: AdminSectionId | null = !section
    ? 'ringkasan'
    : VALID_SECTIONS.has(section)
      ? (section as AdminSectionId)
      : null;

  const overviewQuery = usePrivate<BackendAdminOverview>(
    '/admin/overview',
    token,
    accountID,
    activeSection === 'ringkasan',
  );
  const umkmQuery = usePrivate<BackendAdminUmkm[]>(
    '/admin/umkm',
    token,
    accountID,
    activeSection === 'umkm' ||
      activeSection === 'ringkasan' ||
      activeSection === 'kemitraan' ||
      activeSection === 'ekspansi',
  );
  const investorsQuery = usePrivate<BackendAdminInvestor[]>(
    '/admin/investors',
    token,
    accountID,
    activeSection === 'investor' || activeSection === 'ringkasan',
  );
  const productsQuery = usePrivate<BackendAdminProduct[]>(
    '/admin/products',
    token,
    accountID,
    activeSection === 'produk',
  );
  const partnershipsQuery = usePrivate<BackendAdminPartnership[]>(
    '/admin/partnerships',
    token,
    accountID,
    activeSection === 'kemitraan',
  );
  const expansionsQuery = usePrivate<BackendAdminExpansion[]>(
    '/admin/expansions',
    token,
    accountID,
    activeSection === 'ekspansi' || activeSection === 'ringkasan',
  );
  const liveReportsQuery = usePrivate<BackendReport[]>('/admin/reports', token, accountID);
  const ticketsQuery = usePrivate<BackendAdminTicket[]>('/admin/tickets', token, accountID);
  const logsQuery = usePrivate<BackendAdminActivityLog[]>(
    '/admin/activity-logs',
    token,
    accountID,
    activeSection === 'aktivitas' || activeSection === 'ringkasan',
  );
  const settingsQuery = usePrivate<BackendAdminSettings>('/admin/settings', token, accountID);
  const moderationAction = useTradeAction(token);

  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
  const [modal, setModal] = useState<ActiveModal>(null);

  const umkmRows = useMemo(
    () => (umkmQuery.data ? umkmQuery.data.map(mapBackendUmkmToRow) : []),
    [umkmQuery.data],
  );
  const umkmPhotoMap = useMemo(() => {
    const map: Record<string, string | null | undefined> = {};
    for (const item of umkmRows) {
      if (item.code) map[item.code] = item.imageId;
      if (item.name) map[item.name.trim().toLowerCase()] = item.imageId;
    }
    return map;
  }, [umkmRows]);
  const investorRows = useMemo(
    () => (investorsQuery.data ? investorsQuery.data.map(mapBackendInvestorToRow) : []),
    [investorsQuery.data],
  );
  const productRows = useMemo(
    () => (productsQuery.data ? productsQuery.data.map(mapBackendProductToRow) : []),
    [productsQuery.data],
  );
  const partnershipRows = useMemo(
    () => (partnershipsQuery.data ? partnershipsQuery.data.map(mapBackendPartnershipToRow) : []),
    [partnershipsQuery.data],
  );
  const expansionRows = useMemo(
    () => (expansionsQuery.data ? expansionsQuery.data.map(mapBackendExpansionToRow) : []),
    [expansionsQuery.data],
  );
  const mergedReports = useMemo(
    () => (liveReportsQuery.data ? liveReportsQuery.data.map(mapBackendReportToRow) : []),
    [liveReportsQuery.data],
  );
  const tickets = useMemo(
    () => (ticketsQuery.data ? ticketsQuery.data.map(mapBackendTicketToRow) : []),
    [ticketsQuery.data],
  );
  const logs = useMemo(
    () => (logsQuery.data ? logsQuery.data.map(mapBackendActivityLogToRow) : []),
    [logsQuery.data],
  );

  const settingsState = useMemo(() => {
    if (settingsQuery.data) {
      return mapBackendSettings(settingsQuery.data, adminEmail);
    }
    return {
      profile: {
        fullName: 'Admin Internal',
        roleTitle: 'Administrator Lokama',
        email: adminEmail || 'admin@lokama.id',
        phone: '+62 812-3456-7890',
        bio: 'Akun admin utama untuk pengelolaan dan moderasi platform Lokama.',
      } satisfies AdminProfileSettings,
      notifications: {
        newReports: true,
        urgentTickets: true,
        expansionSubmissions: true,
        dailyDigest: false,
      } satisfies AdminNotificationPrefs,
      systemPrefs: {
        autoFlagThreshold: '3',
        productModerationMode: 'manual' as const,
        logRetentionDays: '365',
        maintenanceBanner: false,
      } satisfies AdminSystemPrefs,
      lastLoginAt: 'Hari Ini',
      createdAt: '01 Jan 2025',
    };
  }, [settingsQuery.data, adminEmail]);

  const { profile, notifications: notificationPrefs, systemPrefs } = settingsState;

  if (!activeSection) {
    return (
      <Navigate
        to="/admin"
        replace
      />
    );
  }

  function showNotice(text: string, error = false) {
    setToast({ text, error });
  }

  function appendLog(
    _activity: string,
    _activityType: ActivityLogRow['activityType'],
    _targetId: string,
    _detail: string,
    _shortSentence: string,
    _shortTarget: string,
  ) {
    // Activity logs are recorded atomically on the backend and refreshed via query invalidation.
  }

  function exportLogsCsv(rowsToExport: ActivityLogRow[]) {
    const header = ['Waktu', 'Admin', 'Aktivitas', 'Target / ID', 'Detail'];
    const escapeCell = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const csv = [
      header.join(','),
      ...rowsToExport.map((row) =>
        [row.time, row.admin, row.activity, row.targetId, row.detail].map(escapeCell).join(','),
      ),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'lokama-admin-audit-log.csv';
    link.click();
    URL.revokeObjectURL(url);
    showNotice(`Berhasil mengekspor ${rowsToExport.length} baris log aktivitas ke CSV.`);
  }

  const overviewCounts = overviewQuery.data ?? {
    total_umkm: umkmRows.length,
    total_investors: investorRows.length,
    total_reports: liveReportsQuery.data?.length ?? 0,
    suspended_accounts:
      umkmRows.filter((u) => u.accountStatus === 'Ditangguhkan').length +
      investorRows.filter((i) => i.profileStatus === 'Ditangguhkan').length,
  };

  const unreadAlerts = [
    ...mergedReports
      .filter((r) => r.status === 'Baru')
      .slice(0, 2)
      .map((r) => ({
        id: r.id,
        title: `Laporan ${r.reportCode}: ${r.targetName}`,
        time: r.reportedAt,
        target: '/admin/laporan',
      })),
    ...tickets
      .filter((t) => t.status === 'Baru' || t.status === 'Menunggu Respon')
      .slice(0, 2)
      .map((t) => ({
        id: t.id,
        title: `Tiket ${t.ticketCode}: ${t.subject}`,
        time: t.createdAt,
        target: '/admin/bantuan',
      })),
  ];

  async function saveAdminSettings(
    nextProfile: AdminProfileSettings,
    nextNotif: AdminNotificationPrefs,
    nextSystem: AdminSystemPrefs,
    successMessage: string,
  ) {
    const ok = await moderationAction.send(
      '/admin/settings',
      {
        full_name: nextProfile.fullName,
        role_title: nextProfile.roleTitle,
        email: nextProfile.email,
        phone: nextProfile.phone,
        bio: nextProfile.bio,
        photo_data: nextProfile.photoPreview || '',
        notifications: nextNotif,
        system_prefs: nextSystem,
      },
      successMessage,
    );
    if (ok) showNotice(successMessage);
    else showNotice('Gagal menyimpan pengaturan admin ke server.', true);
  }

  async function handleBackendReportModeration(
    event: FormEvent<HTMLFormElement>,
    report: UserReportRow,
  ) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const note = String(formData.get('note') || '').trim();
    const chosenAction = String(formData.get('action') || 'dismiss');

    const ok = await moderationAction.send(
      '/admin/reports/' + report.id + '/actions',
      { action: chosenAction, note: note || 'Ditindaklanjuti melalui Dashboard Admin.' },
      'Tindakan moderasi tercatat.',
    );
    if (ok) {
      showNotice(`Tindakan moderasi untuk ${report.reportCode} berhasil disimpan.`);
      setModal(null);
    } else {
      showNotice('Gagal menyimpan tindakan moderasi ke server.', true);
    }
  }

  return (
    <AdminFrame
      activeSection={activeSection}
      profile={profile}
      unreadAlerts={unreadAlerts}
    >
      {toast && (
        <div
          className={toast.error ? 'admin-toast error' : 'admin-toast'}
          role="status"
        >
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
          >
            Tutup
          </button>
        </div>
      )}

      {activeSection === 'ringkasan' && (
        <>
          {[overviewQuery, liveReportsQuery, ticketsQuery, logsQuery]
            .filter((item) => item.isError)
            .map((item, index) => (
              <div
                className="admin-toast error"
                role="alert"
                key={index}
              >
                <span>{item.error?.message || 'Gagal memuat ringkasan platform.'}</span>
                <button
                  type="button"
                  onClick={() => void item.refetch()}
                >
                  Coba lagi
                </button>
              </div>
            ))}
          <AdminOverviewSection
            pending={{
              metrics: overviewQuery.isPending,
              reports: liveReportsQuery.isPending,
              queue: umkmQuery.isPending || investorsQuery.isPending || expansionsQuery.isPending,
              tickets: ticketsQuery.isPending,
              logs: logsQuery.isPending,
            }}
            totalUmkm={overviewCounts.total_umkm}
            totalInvestor={overviewCounts.total_investors}
            totalReports={overviewCounts.total_reports}
            suspendedCount={overviewCounts.suspended_accounts}
            reports={mergedReports}
            tickets={tickets}
            logs={logs}
            pendingUmkm={umkmRows.filter((u) => u.verificationStatus === 'Perlu Verifikasi')}
            pendingInvestors={investorRows.filter((i) => i.verificationStatus === 'Perlu Verifikasi')}
            pendingExpansions={expansionRows.filter(
              (e) => e.reviewStatus === 'Dalam Review' || e.reviewStatus === 'Perlu Revisi',
            )}
            searchQuery=""
            onReviewReport={(row) => setModal({ kind: 'report-review', row })}
            onOpenTicket={(row) => setModal({ kind: 'ticket-reply', row })}
            onModerateUmkm={(row) => setModal({ kind: 'umkm-moderate', row })}
            onModerateInvestor={(row) => setModal({ kind: 'investor-moderate', row })}
            onModerateExpansion={(row) => setModal({ kind: 'expansion-action', row })}
          />
        </>
      )}

      {activeSection === 'umkm' && (
        <AdminUmkmSection
          token={token}
          rows={umkmRows}
          globalSearch=""
          loading={umkmQuery.isPending}
          error={umkmQuery.error?.message || null}
          onRetry={() => void umkmQuery.refetch()}
          onOpenDetail={(row) => setModal({ kind: 'umkm-detail', row })}
          onOpenModerate={(row) => setModal({ kind: 'umkm-moderate', row })}
          onAddNote={() => setModal({ kind: 'add-note', contextLabel: 'UMKM' })}
        />
      )}

      {activeSection === 'investor' && (
        <AdminInvestorSection
          rows={investorRows}
          globalSearch=""
          loading={investorsQuery.isPending}
          error={investorsQuery.error?.message || null}
          onRetry={() => void investorsQuery.refetch()}
          onOpenDetail={(row) => setModal({ kind: 'investor-detail', row })}
          onOpenModerate={(row) => setModal({ kind: 'investor-moderate', row })}
          onAddNote={() => setModal({ kind: 'add-note', contextLabel: 'Investor' })}
        />
      )}

      {activeSection === 'produk' && (
        <AdminProductsSection
          rows={productRows}
          globalSearch=""
          token={token}
          loading={productsQuery.isPending}
          error={productsQuery.error?.message || null}
          onRetry={() => void productsQuery.refetch()}
          onOpenDetail={(row) => setModal({ kind: 'product-detail', row })}
          onOpenModerate={(row) => setModal({ kind: 'product-moderate', row })}
          onAddNote={() => setModal({ kind: 'add-note', contextLabel: 'Katalog Produk' })}
        />
      )}

      {activeSection === 'kemitraan' && (
        <AdminPartnershipsSection
          rows={partnershipRows}
          globalSearch=""
          token={token}
          umkmPhotoMap={umkmPhotoMap}
          loading={partnershipsQuery.isPending}
          error={partnershipsQuery.error?.message || null}
          onRetry={() => void partnershipsQuery.refetch()}
          onOpenDetail={(row) => setModal({ kind: 'partnership-detail', row })}
          onOpenReview={(row) => setModal({ kind: 'partnership-review', row })}
          onAddNote={() => setModal({ kind: 'add-note', contextLabel: 'Kemitraan' })}
        />
      )}

      {activeSection === 'ekspansi' && (
        <AdminExpansionsSection
          rows={expansionRows}
          globalSearch=""
          token={token}
          umkmPhotoMap={umkmPhotoMap}
          loading={expansionsQuery.isPending}
          error={expansionsQuery.error?.message || null}
          onRetry={() => void expansionsQuery.refetch()}
          onOpenDetail={(row) => setModal({ kind: 'expansion-detail', row })}
          onOpenAction={(row) => setModal({ kind: 'expansion-action', row })}
          onAddExpansion={() => setModal({ kind: 'add-expansion' })}
        />
      )}

      {activeSection === 'laporan' && (
        <AdminReportsSection
          rows={mergedReports}
          globalSearch=""
          loading={liveReportsQuery.isPending}
          error={liveReportsQuery.error?.message || null}
          onRetry={() => void liveReportsQuery.refetch()}
          onReviewReport={(row) => setModal({ kind: 'report-review', row })}
        />
      )}

      {activeSection === 'bantuan' && (
        <AdminTicketsSection
          rows={tickets}
          globalSearch=""
          loading={ticketsQuery.isPending}
          error={ticketsQuery.error?.message || null}
          onRetry={() => void ticketsQuery.refetch()}
          onOpenTicket={(row) => setModal({ kind: 'ticket-reply', row })}
        />
      )}

      {activeSection === 'aktivitas' && (
        <AdminActivitySection
          rows={logs}
          globalSearch=""
          loading={logsQuery.isPending}
          error={logsQuery.error?.message || null}
          onRetry={() => void logsQuery.refetch()}
          onExportCsv={exportLogsCsv}
        />
      )}

      {activeSection === 'pengaturan' && (
        <AdminSettingsSection
          profile={profile}
          notifications={notificationPrefs}
          systemPrefs={systemPrefs}
          lastLoginAt={settingsState.lastLoginAt}
          createdAt={settingsState.createdAt}
          saving={Boolean(moderationAction.pending)}
          onSaveProfile={(next) =>
            void saveAdminSettings(
              next,
              notificationPrefs,
              systemPrefs,
              'Perubahan profil admin berhasil disimpan.',
            )
          }
          onSaveNotifications={(next) =>
            void saveAdminSettings(
              profile,
              next,
              systemPrefs,
              'Preferensi notifikasi admin diperbarui.',
            )
          }
          onSaveSystemPrefs={(next) =>
            void saveAdminSettings(
              profile,
              notificationPrefs,
              next,
              'Preferensi sistem Lokama berhasil disimpan.',
            )
          }
        />
      )}

      {/* MODALS */}
      {modal?.kind === 'umkm-detail' && (
        <AdminModal
          title={modal.row.name}
          subtitle={`${modal.row.code} · ${modal.row.category}`}
          onClose={() => setModal(null)}
          footer={
            <>
              <button
                type="button"
                className="admin-btn-soft"
                onClick={() => setModal(null)}
              >
                Tutup
              </button>
              <button
                type="button"
                className="admin-btn-primary"
                onClick={() => setModal({ kind: 'umkm-moderate', row: modal.row })}
              >
                Moderasi Akun
              </button>
            </>
          }
        >
          <div className="admin-detail-photo">
            <AdminEntityPhoto
              kind="profile"
              imageID={modal.row.imageId}
              name={modal.row.name}
              token={token}
              detail
            />
            <span>Foto kedai {modal.row.name}</span>
          </div>
          <dl className="admin-detail-grid">
            <div>
              <dt>Pemilik</dt>
              <dd>{modal.row.owner}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{modal.row.email}</dd>
            </div>
            <div>
              <dt>Wilayah</dt>
              <dd>{modal.row.region}</dd>
            </div>
            <div>
              <dt>Terdaftar</dt>
              <dd>{modal.row.createdAt}</dd>
            </div>
            <div>
              <dt>Status Akun</dt>
              <dd>
                <StatusPill label={modal.row.accountStatus} />
              </dd>
            </div>
            <div>
              <dt>Status Verifikasi</dt>
              <dd>
                <StatusPill label={modal.row.verificationStatus} />
              </dd>
            </div>
          </dl>
          {modal.row.note && (
            <p style={{ fontSize: '0.82rem', color: '#453c6c' }}>
              <strong>Catatan Admin:</strong> {modal.row.note}
            </p>
          )}
        </AdminModal>
      )}

      {modal?.kind === 'umkm-moderate' && (
        <AdminModal
          title={`Moderasi UMKM · ${modal.row.name}`}
          subtitle={modal.row.code}
          onClose={() => setModal(null)}
        >
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              const fd = new FormData(event.currentTarget);
              const nextAccount = fd.get('accountStatus') as UmkmRow['accountStatus'];
              const nextVerif = fd.get('verificationStatus') as UmkmRow['verificationStatus'];
              const note = String(fd.get('note') || '').trim();
              const ok = await moderationAction.send(
                '/admin/umkm/' + modal.row.id + '/moderate',
                {
                  status: nextAccount === 'Ditangguhkan' ? 'suspended' : 'active',
                  verification_status: nextVerif === 'Perlu Verifikasi' ? 'pending' : 'verified',
                  note,
                },
                `Moderasi akun ${modal.row.name} berhasil diperbarui.`,
              );
              if (ok) {
                appendLog(
                  nextAccount === 'Ditangguhkan'
                    ? 'Menangguhkan akun UMKM'
                    : 'Memperbarui moderasi UMKM',
                  'Moderasi Akun',
                  modal.row.code,
                  note ||
                    `Status akun ${modal.row.name}: ${nextAccount}, verifikasi: ${nextVerif}.`,
                  nextAccount === 'Ditangguhkan' ? 'menangguhkan akun' : 'memperbarui status',
                  modal.row.name,
                );
                showNotice(`Moderasi akun ${modal.row.name} berhasil diperbarui.`);
                setModal(null);
              } else {
                showNotice('Gagal menyimpan moderasi UMKM ke server.', true);
              }
            }}
          >
            <div className="admin-form-grid">
              <label className="admin-field">
                <span>Status Akun</span>
                <select
                  name="accountStatus"
                  defaultValue={modal.row.accountStatus}
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Ditangguhkan">Ditangguhkan</option>
                </select>
              </label>
              <label className="admin-field">
                <span>Status Verifikasi</span>
                <select
                  name="verificationStatus"
                  defaultValue={modal.row.verificationStatus}
                >
                  <option value="Terverifikasi">Terverifikasi</option>
                  <option value="Perlu Verifikasi">Perlu Verifikasi</option>
                </select>
              </label>
              <label className="admin-field full">
                <span>Catatan Moderasi</span>
                <textarea
                  name="note"
                  rows={3}
                  defaultValue={modal.row.note || ''}
                  placeholder="Tuliskan alasan perubahan status atau catatan verifikasi..."
                />
              </label>
            </div>
            <div className="admin-modal-footer">
              <button
                type="button"
                className="admin-btn-soft"
                onClick={() => setModal(null)}
              >
                Batal
              </button>
              <button
                type="submit"
                className="admin-btn-primary"
                disabled={Boolean(moderationAction.pending)}
              >
                {moderationAction.pending ? 'Menyimpan…' : 'Simpan Moderasi'}
              </button>
            </div>
          </form>
        </AdminModal>
      )}

      {modal?.kind === 'investor-detail' && (
        <AdminModal
          title={modal.row.handle}
          subtitle={`${modal.row.fullName} · ${modal.row.investorType}`}
          onClose={() => setModal(null)}
          footer={
            <>
              <button
                type="button"
                className="admin-btn-soft"
                onClick={() => setModal(null)}
              >
                Tutup
              </button>
              <button
                type="button"
                className="admin-btn-primary"
                onClick={() => setModal({ kind: 'investor-moderate', row: modal.row })}
              >
                Moderasi Profil
              </button>
            </>
          }
        >
          <dl className="admin-detail-grid">
            <div>
              <dt>Email</dt>
              <dd>{modal.row.email}</dd>
            </div>
            <div>
              <dt>Wilayah</dt>
              <dd>{modal.row.region}</dd>
            </div>
            <div>
              <dt>Tipe Investor</dt>
              <dd>{modal.row.investorType}</dd>
            </div>
            <div>
              <dt>Bergabung</dt>
              <dd>{modal.row.joinedAt}</dd>
            </div>
            <div>
              <dt>Status Profil</dt>
              <dd>
                <StatusPill label={modal.row.profileStatus} />
              </dd>
            </div>
            <div>
              <dt>Verifikasi</dt>
              <dd>
                <StatusPill label={modal.row.verificationStatus} />
              </dd>
            </div>
          </dl>
        </AdminModal>
      )}

      {modal?.kind === 'investor-moderate' && (
        <AdminModal
          title={`Moderasi Investor · ${modal.row.handle}`}
          subtitle={modal.row.fullName}
          onClose={() => setModal(null)}
        >
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              const fd = new FormData(event.currentTarget);
              const nextProfile = fd.get('profileStatus') as InvestorRow['profileStatus'];
              const nextVerif = fd.get('verificationStatus') as InvestorRow['verificationStatus'];
              const note = String(fd.get('note') || '').trim();
              const ok = await moderationAction.send(
                '/admin/investors/' + modal.row.id + '/moderate',
                {
                  status: nextProfile === 'Ditangguhkan' ? 'suspended' : 'active',
                  verification_status: nextVerif === 'Perlu Verifikasi' ? 'pending' : 'verified',
                  note,
                },
                `Status investor ${modal.row.handle} berhasil diperbarui.`,
              );
              if (ok) {
                appendLog(
                  nextProfile === 'Ditangguhkan'
                    ? 'Menangguhkan akun pengguna'
                    : 'Memperbarui verifikasi investor',
                  'Moderasi Akun',
                  modal.row.handle,
                  note || `Profil ${modal.row.handle} diubah ke ${nextProfile} (${nextVerif}).`,
                  nextProfile === 'Ditangguhkan' ? 'menangguhkan akun' : 'memperbarui akun',
                  modal.row.handle,
                );
                showNotice(`Status investor ${modal.row.handle} berhasil diperbarui.`);
                setModal(null);
              } else {
                showNotice('Gagal menyimpan moderasi investor ke server.', true);
              }
            }}
          >
            <div className="admin-form-grid">
              <label className="admin-field">
                <span>Status Profil</span>
                <select
                  name="profileStatus"
                  defaultValue={modal.row.profileStatus}
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Ditangguhkan">Ditangguhkan</option>
                </select>
              </label>
              <label className="admin-field">
                <span>Status Verifikasi</span>
                <select
                  name="verificationStatus"
                  defaultValue={modal.row.verificationStatus}
                >
                  <option value="Terverifikasi">Terverifikasi</option>
                  <option value="Perlu Verifikasi">Perlu Verifikasi</option>
                </select>
              </label>
              <label className="admin-field full">
                <span>Catatan Admin</span>
                <textarea
                  name="note"
                  rows={3}
                  defaultValue={modal.row.note || ''}
                  placeholder="Catatan moderasi untuk investor..."
                />
              </label>
            </div>
            <div className="admin-modal-footer">
              <button
                type="button"
                className="admin-btn-soft"
                onClick={() => setModal(null)}
              >
                Batal
              </button>
              <button
                type="submit"
                className="admin-btn-primary"
                disabled={Boolean(moderationAction.pending)}
              >
                {moderationAction.pending ? 'Menyimpan…' : 'Simpan Perubahan'}
              </button>
            </div>
          </form>
        </AdminModal>
      )}

      {modal?.kind === 'product-detail' && (
        <AdminModal
          title={modal.row.name}
          subtitle={`${modal.row.sku} · ${modal.row.umkmName}`}
          onClose={() => setModal(null)}
          footer={
            <>
              <button
                type="button"
                className="admin-btn-soft"
                onClick={() => setModal(null)}
              >
                Tutup
              </button>
              <button
                type="button"
                className="admin-btn-primary"
                onClick={() => setModal({ kind: 'product-moderate', row: modal.row })}
              >
                Moderasi Produk
              </button>
            </>
          }
        >
          <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
            <AdminEntityPhoto
              kind="product"
              imageID={modal.row.imageId}
              name={modal.row.name}
              token={token}
              detail
            />
            <dl
              className="admin-detail-grid"
              style={{ flex: 1 }}
            >
              <div>
                <dt>Kategori</dt>
                <dd>{modal.row.category}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>
                  <StatusPill label={modal.row.status} />
                </dd>
              </div>
              <div>
                <dt>Pemilik UMKM</dt>
                <dd>{modal.row.umkmName}</dd>
              </div>
              <div>
                <dt>Terakhir Ditinjau</dt>
                <dd>{modal.row.reviewedAt}</dd>
              </div>
            </dl>
          </div>
          {modal.row.rejectionReason && (
            <p style={{ fontSize: '0.82rem', color: '#a5263d', margin: 0 }}>
              <strong>Alasan Penolakan:</strong> {modal.row.rejectionReason}
            </p>
          )}
        </AdminModal>
      )}

      {modal?.kind === 'product-moderate' && (
        <AdminModal
          title={`Moderasi Produk · ${modal.row.name}`}
          subtitle={`${modal.row.sku} · ${modal.row.umkmName}`}
          onClose={() => setModal(null)}
        >
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              const fd = new FormData(event.currentTarget);
              const nextStatus = fd.get('status') as ProductRow['status'];
              const reason = String(fd.get('reason') || '').trim();
              const statusCode =
                nextStatus === 'Dipublikasikan'
                  ? 'published'
                  : nextStatus === 'Ditolak'
                    ? 'rejected'
                    : 'review';
              const ok = await moderationAction.send(
                '/admin/products/' + modal.row.id + '/moderate',
                { status: statusCode, reason },
                `Produk "${modal.row.name}" diperbarui menjadi ${nextStatus}.`,
              );
              if (ok) {
                appendLog(
                  nextStatus === 'Dipublikasikan'
                    ? 'Menyetujui listing produk'
                    : `Memperbarui status produk (${nextStatus})`,
                  'Moderasi Produk',
                  modal.row.sku.replace('SKU: ', ''),
                  reason || `Produk "${modal.row.name}" diperbarui ke ${nextStatus}.`,
                  nextStatus === 'Dipublikasikan' ? 'menyetujui listing' : 'memoderasi produk',
                  modal.row.name,
                );
                showNotice(`Produk "${modal.row.name}" diperbarui menjadi ${nextStatus}.`);
                setModal(null);
              } else {
                showNotice('Gagal menyimpan moderasi produk ke server.', true);
              }
            }}
          >
            <div className="admin-form-grid">
              <label className="admin-field full">
                <span>Keputusan Moderasi</span>
                <select
                  name="status"
                  defaultValue={modal.row.status}
                >
                  <option value="Dipublikasikan">Dipublikasikan</option>
                  <option value="Perlu Peninjauan">Perlu Peninjauan</option>
                  <option value="Ditolak">Ditolak</option>
                </select>
              </label>
              <label className="admin-field full">
                <span>Alasan / Catatan Peninjauan</span>
                <textarea
                  name="reason"
                  rows={3}
                  defaultValue={modal.row.rejectionReason || ''}
                  placeholder="Tuliskan alasan penolakan atau catatan kurasi produk..."
                />
              </label>
            </div>
            <div className="admin-modal-footer">
              <button
                type="button"
                className="admin-btn-soft"
                onClick={() => setModal(null)}
              >
                Batal
              </button>
              <button
                type="submit"
                className="admin-btn-primary"
                disabled={Boolean(moderationAction.pending)}
              >
                {moderationAction.pending ? 'Menyimpan…' : 'Simpan Keputusan'}
              </button>
            </div>
          </form>
        </AdminModal>
      )}

      {modal?.kind === 'partnership-detail' && (
        <AdminModal
          title={`Kemitraan ${modal.row.code}`}
          subtitle={`${modal.row.umkmName} × ${modal.row.partnerName}`}
          onClose={() => setModal(null)}
          footer={
            <button
              type="button"
              className="admin-btn-primary"
              onClick={() => setModal(null)}
            >
              Tutup
            </button>
          }
        >
          <dl className="admin-detail-grid">
            <div>
              <dt>UMKM</dt>
              <dd>{modal.row.umkmName}</dd>
            </div>
            <div>
              <dt>Mitra UMKM</dt>
              <dd>{modal.row.partnerName}</dd>
            </div>
            <div>
              <dt>Tipe Kemitraan</dt>
              <dd>{modal.row.partnershipType}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>
                <StatusPill label={modal.row.status} />
              </dd>
            </div>
            <div>
              <dt>Isu / Flag</dt>
              <dd>{modal.row.flagLabel}</dd>
            </div>
            <div>
              <dt>Terakhir Diperbarui</dt>
              <dd>{modal.row.updatedAt}</dd>
            </div>
          </dl>
        </AdminModal>
      )}

      {modal?.kind === 'partnership-review' && (
        <AdminModal
          title={`Tinjau Kemitraan ${modal.row.code}`}
          subtitle={`${modal.row.umkmName} · ${modal.row.partnerName}`}
          onClose={() => setModal(null)}
        >
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              const fd = new FormData(event.currentTarget);
              const nextStatus = fd.get('status') as PartnershipRow['status'];
              const clearFlag = fd.get('clearFlag') === 'yes';
              const statusCode =
                nextStatus === 'Selesai'
                  ? 'ended'
                  : nextStatus === 'Dalam Proses'
                    ? 'negotiating'
                    : 'active';
              const adminFlag =
                nextStatus === 'Bermasalah'
                  ? 'complaint'
                  : clearFlag
                    ? 'none'
                    : modal.row.flagType === 'complaint'
                      ? 'complaint'
                      : modal.row.flagType === 'review'
                        ? 'review'
                        : 'none';
              const ok = await moderationAction.send(
                '/admin/partnerships/' + modal.row.id + '/moderate',
                {
                  status: statusCode,
                  admin_flag: adminFlag,
                  note: `Status diperbarui ke ${nextStatus}`,
                },
                `Kemitraan ${modal.row.code} berhasil ditinjau.`,
              );
              if (ok) {
                appendLog(
                  'Meninjau isu kemitraan',
                  'Moderasi Akun',
                  modal.row.code,
                  `Kemitraan ${modal.row.code} (${modal.row.umkmName}) diperbarui ke status ${nextStatus}.`,
                  'meninjau kemitraan',
                  modal.row.code,
                );
                showNotice(`Kemitraan ${modal.row.code} berhasil ditinjau.`);
                setModal(null);
              } else {
                showNotice('Gagal menyimpan tinjauan kemitraan ke server.', true);
              }
            }}
          >
            <div className="admin-form-grid">
              <label className="admin-field">
                <span>Status Kemitraan</span>
                <select
                  name="status"
                  defaultValue={modal.row.status}
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Dalam Proses">Dalam Proses</option>
                  <option value="Bermasalah">Bermasalah</option>
                  <option value="Selesai">Selesai</option>
                </select>
              </label>
              <label className="admin-field">
                <span>Status Flag Isu</span>
                <select
                  name="clearFlag"
                  defaultValue="yes"
                >
                  <option value="yes">Selesaikan / Hapus Flag</option>
                  <option value="no">Pertahankan Flag</option>
                </select>
              </label>
            </div>
            <div className="admin-modal-footer">
              <button
                type="button"
                className="admin-btn-soft"
                onClick={() => setModal(null)}
              >
                Batal
              </button>
              <button
                type="submit"
                className="admin-btn-primary"
                disabled={Boolean(moderationAction.pending)}
              >
                {moderationAction.pending ? 'Menyimpan…' : 'Simpan Tinjauan'}
              </button>
            </div>
          </form>
        </AdminModal>
      )}

      {modal?.kind === 'expansion-detail' && (
        <AdminModal
          title={modal.row.title}
          subtitle={`${modal.row.code} · ${modal.row.umkmName}`}
          onClose={() => setModal(null)}
          footer={
            <>
              <button
                type="button"
                className="admin-btn-soft"
                onClick={() => setModal(null)}
              >
                Tutup
              </button>
              <button
                type="button"
                className="admin-btn-primary"
                onClick={() => setModal({ kind: 'expansion-action', row: modal.row })}
              >
                Tinjau Peluang
              </button>
            </>
          }
        >
          <dl className="admin-detail-grid">
            <div>
              <dt>UMKM Pengaju</dt>
              <dd>
                {modal.row.umkmName} ({modal.row.umkmCode})
              </dd>
            </div>
            <div>
              <dt>Sektor</dt>
              <dd>{modal.row.sector}</dd>
            </div>
            <div>
              <dt>Wilayah Target</dt>
              <dd>{modal.row.targetRegion}</dd>
            </div>
            <div>
              <dt>Status Review</dt>
              <dd>
                <StatusPill label={modal.row.reviewStatus} />
              </dd>
            </div>
          </dl>
          {modal.row.reason && (
            <p style={{ fontSize: '0.82rem', color: '#a5263d', margin: 0 }}>
              <strong>Catatan Review:</strong> {modal.row.reason}
            </p>
          )}
        </AdminModal>
      )}

      {modal?.kind === 'expansion-action' && (
        <AdminModal
          title={`Moderasi Ekspansi · ${modal.row.code}`}
          subtitle={modal.row.title}
          onClose={() => setModal(null)}
        >
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              const fd = new FormData(event.currentTarget);
              const nextStatus = fd.get('reviewStatus') as ExpansionRow['reviewStatus'];
              const publish = fd.has('publish');
              const reason = String(fd.get('reason') || '').trim();
              const reviewCode =
                nextStatus === 'Disetujui'
                  ? 'approved'
                  : nextStatus === 'Perlu Revisi'
                    ? 'needs_revision'
                    : nextStatus === 'Ditolak'
                      ? 'rejected'
                      : 'in_review';
              const ok = await moderationAction.send(
                '/admin/expansions/' + modal.row.id + '/moderate',
                { review_status: reviewCode, publish, reason },
                `Peluang ${modal.row.code} diperbarui menjadi ${nextStatus}.`,
              );
              if (ok) {
                appendLog(
                  `Memperbarui peluang ekspansi (${nextStatus})`,
                  'Moderasi Produk',
                  modal.row.code,
                  reason || `Peluang "${modal.row.title}" ditetapkan sebagai ${nextStatus}.`,
                  `memperbarui peluang ${modal.row.code} menjadi`,
                  nextStatus,
                );
                showNotice(`Peluang ${modal.row.code} diperbarui menjadi ${nextStatus}.`);
                setModal(null);
              } else {
                showNotice('Gagal menyimpan status peluang ekspansi ke server.', true);
              }
            }}
          >
            <div className="admin-form-grid">
              <label className="admin-field full">
                <span>Status Review</span>
                <select
                  name="reviewStatus"
                  defaultValue={modal.row.reviewStatus}
                >
                  <option value="Disetujui">Disetujui</option>
                  <option value="Dalam Review">Dalam Review</option>
                  <option value="Perlu Revisi">Perlu Revisi</option>
                  <option value="Ditolak">Ditolak</option>
                </select>
              </label>
              <label className="check full">
                <input
                  type="checkbox"
                  name="publish"
                  defaultChecked={
                    modal.row.planStatus === 'published' || modal.row.reviewStatus === 'Disetujui'
                  }
                />
                <span>Publikasikan ke halaman Peluang Ekspansi & Investor jika Disetujui</span>
              </label>
              <label className="admin-field full">
                <span>Catatan / Alasan</span>
                <textarea
                  name="reason"
                  rows={3}
                  defaultValue={modal.row.reason || ''}
                  placeholder="Catatan kelayakan atau permintaan revisi untuk UMKM..."
                />
              </label>
            </div>
            <div className="admin-modal-footer">
              <button
                type="button"
                className="admin-btn-soft"
                onClick={() => setModal(null)}
              >
                Batal
              </button>
              <button
                type="submit"
                className="admin-btn-primary"
                disabled={Boolean(moderationAction.pending)}
              >
                {moderationAction.pending ? 'Menyimpan…' : 'Simpan Status'}
              </button>
            </div>
          </form>
        </AdminModal>
      )}

      {modal?.kind === 'report-review' && (
        <AdminModal
          title={`Tinjau Laporan ${modal.row.reportCode}`}
          subtitle={`${modal.row.targetLabel} · Pelapor: ${modal.row.reporterName}`}
          onClose={() => setModal(null)}
        >
          <dl className="admin-detail-grid">
            <div>
              <dt>Kategori</dt>
              <dd>
                <StatusPill label={modal.row.category} />
              </dd>
            </div>
            <div>
              <dt>Status Saat Ini</dt>
              <dd>
                <StatusPill label={modal.row.status} />
              </dd>
            </div>
            <div>
              <dt>Bukti</dt>
              <dd>{modal.row.hasEvidence ? 'Lampiran bukti tersedia' : 'Tidak ada lampiran'}</dd>
            </div>
            <div>
              <dt>Dilaporkan</dt>
              <dd>{modal.row.reportedAt}</dd>
            </div>
          </dl>
          <p style={{ fontSize: '0.82rem', color: '#2b2452', lineHeight: 1.5, margin: 0 }}>
            <strong>Ringkasan Laporan:</strong> {modal.row.summary}
          </p>
          {modal.row.rejectionReason && (
            <p style={{ fontSize: '0.82rem', color: '#a5263d', margin: 0 }}>
              <strong>Alasan Penolakan:</strong> {modal.row.rejectionReason}
            </p>
          )}
          <form onSubmit={(event) => void handleBackendReportModeration(event, modal.row)}>
            <div className="admin-form-grid">
              <label className="admin-field full">
                <span>Tindakan Moderasi</span>
                <select
                  name="action"
                  defaultValue="dismiss"
                >
                  <option value="process">Tandai Diproses</option>
                  <option value="dismiss">Tutup / Tolak Laporan</option>
                  <option value="suspend">Batasi Akun Terlapor</option>
                  <option value="restore">Pulihkan Akun Terlapor</option>
                </select>
              </label>
              <label className="admin-field full">
                <span>Alasan / Catatan Tindakan</span>
                <textarea
                  name="note"
                  rows={3}
                  required
                  minLength={3}
                  placeholder="Tuliskan catatan tindak lanjut moderasi..."
                />
              </label>
            </div>
            <div className="admin-modal-footer">
              <button
                type="button"
                className="admin-btn-soft"
                onClick={() => setModal(null)}
              >
                Batal
              </button>
              <button
                type="submit"
                className="admin-btn-primary"
                disabled={Boolean(moderationAction.pending)}
              >
                {moderationAction.pending ? 'Menyimpan…' : 'Simpan Tindakan'}
              </button>
            </div>
          </form>
        </AdminModal>
      )}

      {modal?.kind === 'ticket-reply' && (
        <AdminModal
          title={`Tiket ${modal.row.ticketCode} · ${modal.row.subject}`}
          subtitle={`${modal.row.userName} · ${modal.row.category}`}
          onClose={() => setModal(null)}
        >
          <div className="admin-ticket-thread">
            <div className="admin-ticket-bubble">
              <strong>{modal.row.userName}</strong>
              <p style={{ margin: '4px 0 0' }}>{modal.row.message}</p>
              <small>{modal.row.createdAt}</small>
            </div>
            {modal.row.replies.map((reply, idx) => (
              <div
                key={idx}
                className="admin-ticket-bubble admin"
              >
                <strong>{reply.sender}</strong>
                <p style={{ margin: '4px 0 0' }}>{reply.body}</p>
                <small>{reply.time}</small>
              </div>
            ))}
          </div>

          <form
            onSubmit={async (event) => {
              event.preventDefault();
              const fd = new FormData(event.currentTarget);
              const replyText = String(fd.get('reply') || '').trim();
              const nextStatus = fd.get('status') as SupportTicketRow['status'];
              if (!replyText) return;
              const statusCode = nextStatus === 'Selesai' ? 'resolved' : 'in_progress';
              const ok = await moderationAction.send(
                '/admin/tickets/' + modal.row.id + '/reply',
                { body: replyText, status: statusCode },
                `Tanggapan untuk tiket ${modal.row.ticketCode} terkirim.`,
              );
              if (ok) {
                showNotice(`Tanggapan untuk tiket ${modal.row.ticketCode} terkirim.`);
                setModal(null);
              } else {
                showNotice('Gagal mengirim tanggapan tiket ke server.', true);
              }
            }}
          >
            <div className="admin-form-grid">
              <label className="admin-field full">
                <span>Balasan Admin</span>
                <textarea
                  name="reply"
                  rows={3}
                  required
                  minLength={2}
                  placeholder="Tulis tanggapan untuk pengguna..."
                />
              </label>
              <label className="admin-field full">
                <span>Perbarui Status Tiket</span>
                <select
                  name="status"
                  defaultValue="Selesai"
                >
                  <option value="Diproses">Diproses</option>
                  <option value="Selesai">Selesai</option>
                </select>
              </label>
            </div>
            <div className="admin-modal-footer">
              <button
                type="button"
                className="admin-btn-soft"
                onClick={() => setModal(null)}
              >
                Batal
              </button>
              <button
                type="submit"
                className="admin-btn-primary"
                disabled={Boolean(moderationAction.pending)}
              >
                {moderationAction.pending ? 'Mengirim…' : 'Kirim Tanggapan'}
              </button>
            </div>
          </form>
        </AdminModal>
      )}

      {modal?.kind === 'add-note' && (
        <AdminModal
          title={`Tambah Catatan · ${modal.contextLabel}`}
          subtitle="Catatan internal admin akan tercatat di Log Aktivitas."
          onClose={() => setModal(null)}
        >
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              const fd = new FormData(event.currentTarget);
              const target = String(fd.get('target') || '').trim();
              const detail = String(fd.get('detail') || '').trim();
              if (!target || !detail) return;
              const ok = await moderationAction.send(
                '/admin/activity-logs',
                { context_label: modal.contextLabel, target_id: target, detail },
                `Catatan internal untuk ${target} berhasil disimpan.`,
              );
              if (ok) {
                showNotice(`Catatan internal untuk ${target} berhasil disimpan.`);
                setModal(null);
              } else {
                showNotice('Gagal menyimpan catatan internal ke server.', true);
              }
            }}
          >
            <div className="admin-form-grid">
              <label className="admin-field full">
                <span>Target / ID Terkait</span>
                <input
                  name="target"
                  type="text"
                  required
                  placeholder="Contoh: UMKM-00124 atau KMT-00287"
                />
              </label>
              <label className="admin-field full">
                <span>Isi Catatan Internal</span>
                <textarea
                  name="detail"
                  rows={3}
                  required
                  minLength={2}
                  placeholder="Tuliskan catatan monitoring atau moderasi..."
                />
              </label>
            </div>
            <div className="admin-modal-footer">
              <button
                type="button"
                className="admin-btn-soft"
                onClick={() => setModal(null)}
              >
                Batal
              </button>
              <button
                type="submit"
                className="admin-btn-primary"
                disabled={Boolean(moderationAction.pending)}
              >
                {moderationAction.pending ? 'Menyimpan…' : 'Simpan Catatan'}
              </button>
            </div>
          </form>
        </AdminModal>
      )}

      {modal?.kind === 'add-expansion' && (
        <AdminModal
          title="Tambah Peluang Ekspansi"
          subtitle="Buat entri peluang ekspansi UMKM baru untuk proses review."
          onClose={() => setModal(null)}
        >
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              const fd = new FormData(event.currentTarget);
              const title = String(fd.get('title') || '').trim();
              const businessId = String(fd.get('businessId') || '').trim();
              const fundingNeed = Number(fd.get('fundingNeed') || 50000000);
              const publicSummary = String(fd.get('publicSummary') || '').trim();
              if (!title || !businessId) return;
              const selectedUmkm = umkmRows.find((u) => u.id === businessId);
              const ok = await moderationAction.send(
                '/admin/expansions',
                {
                  business_id: businessId,
                  title,
                  funding_need:
                    Number.isFinite(fundingNeed) && fundingNeed > 0 ? fundingNeed : 50000000,
                  public_summary: publicSummary,
                },
                `Peluang ekspansi "${title}" berhasil ditambahkan.`,
              );
              if (ok) {
                appendLog(
                  'Menambahkan peluang ekspansi',
                  'Moderasi Produk',
                  'EXP-BARU',
                  `Peluang "${title}" dari ${selectedUmkm?.name || 'UMKM'} ditambahkan untuk ditinjau.`,
                  'menambahkan peluang ekspansi',
                  title,
                );
                showNotice(`Peluang ekspansi "${title}" berhasil ditambahkan.`);
                setModal(null);
              } else {
                showNotice('Gagal menambahkan peluang ekspansi ke server.', true);
              }
            }}
          >
            <div className="admin-form-grid">
              <label className="admin-field full">
                <span>Judul Peluang Ekspansi</span>
                <input
                  name="title"
                  type="text"
                  required
                  minLength={3}
                  placeholder="Contoh: Pembukaan Cabang Baru di Bandung"
                />
              </label>
              <label className="admin-field full">
                <span>UMKM Pengaju</span>
                <select
                  name="businessId"
                  required
                  defaultValue={umkmRows[0]?.id || ''}
                >
                  {umkmRows.length === 0 ? (
                    <option value="">Memuat daftar UMKM…</option>
                  ) : (
                    umkmRows.map((item) => (
                      <option
                        key={item.id}
                        value={item.id}
                      >
                        {item.name} ({item.region})
                      </option>
                    ))
                  )}
                </select>
              </label>
              <label className="admin-field full">
                <span>Kebutuhan Dana Simulasi (IDR)</span>
                <input
                  name="fundingNeed"
                  type="number"
                  min={1000000}
                  defaultValue={50000000}
                />
              </label>
              <label className="admin-field full">
                <span>Ringkasan Publik</span>
                <textarea
                  name="publicSummary"
                  rows={2}
                  placeholder="Ringkasan singkat rencana ekspansi..."
                />
              </label>
            </div>
            <div className="admin-modal-footer">
              <button
                type="button"
                className="admin-btn-soft"
                onClick={() => setModal(null)}
              >
                Batal
              </button>
              <button
                type="submit"
                className="admin-btn-primary"
                disabled={Boolean(moderationAction.pending) || umkmRows.length === 0}
              >
                {moderationAction.pending ? 'Menyimpan…' : 'Simpan Peluang'}
              </button>
            </div>
          </form>
        </AdminModal>
      )}
    </AdminFrame>
  );
}
