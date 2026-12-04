import { type FormEvent, useMemo, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { usePrivate } from '../../shared/hooks/usePrivate';
import { useTradeAction } from '../../shared/hooks/useTradeAction';
import {
  ADMIN_SECTION_META,
  INITIAL_ACTIVITY_LOGS,
  INITIAL_EXPANSION_ROWS,
  INITIAL_INVESTOR_ROWS,
  INITIAL_PARTNERSHIP_ROWS,
  INITIAL_PRODUCT_ROWS,
  INITIAL_REPORT_ROWS,
  INITIAL_TICKET_ROWS,
  INITIAL_UMKM_ROWS,
  mapBackendReportToRow,
  type ActivityLogRow,
  type AdminNotificationPrefs,
  type AdminProfileSettings,
  type AdminSectionId,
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

function nowLabel() {
  return (
    'Hari Ini, ' +
    new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
  );
}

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

  const liveReportsQuery = usePrivate<BackendReport[]>('/admin/reports', token, accountID);
  const moderationAction = useTradeAction(token);

  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
  const [modal, setModal] = useState<ActiveModal>(null);

  const [umkmRows, setUmkmRows] = useState<UmkmRow[]>(INITIAL_UMKM_ROWS);
  const [investorRows, setInvestorRows] = useState<InvestorRow[]>(INITIAL_INVESTOR_ROWS);
  const [productRows, setProductRows] = useState<ProductRow[]>(INITIAL_PRODUCT_ROWS);
  const [partnershipRows, setPartnershipRows] =
    useState<PartnershipRow[]>(INITIAL_PARTNERSHIP_ROWS);
  const [expansionRows, setExpansionRows] = useState<ExpansionRow[]>(INITIAL_EXPANSION_ROWS);
  const [localReports, setLocalReports] = useState<UserReportRow[]>(INITIAL_REPORT_ROWS);
  const [tickets, setTickets] = useState<SupportTicketRow[]>(INITIAL_TICKET_ROWS);
  const [logs, setLogs] = useState<ActivityLogRow[]>(INITIAL_ACTIVITY_LOGS);

  const [profile, setProfile] = useState<AdminProfileSettings>({
    fullName: 'Admin Internal',
    roleTitle: 'Administrator Lokama',
    email: adminEmail || 'admin@lokama.id',
    phone: '+62 812-3456-7890',
    bio: 'Akun admin utama untuk pengelolaan dan moderasi platform Lokama.',
  });
  const [notificationPrefs, setNotificationPrefs] = useState<AdminNotificationPrefs>({
    newReports: true,
    urgentTickets: true,
    expansionSubmissions: true,
    dailyDigest: false,
  });
  const [systemPrefs, setSystemPrefs] = useState({
    autoFlagThreshold: '3',
    productModerationMode: 'manual' as 'manual' | 'semi' | 'auto',
    logRetentionDays: '365',
    maintenanceBanner: false,
  });

  const mergedReports = useMemo(() => {
    const liveMapped = (liveReportsQuery.data ?? []).map((item, idx) =>
      mapBackendReportToRow(item, idx + 1),
    );
    return [...liveMapped, ...localReports];
  }, [liveReportsQuery.data, localReports]);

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
    activity: string,
    activityType: ActivityLogRow['activityType'],
    targetId: string,
    detail: string,
    shortSentence: string,
    shortTarget: string,
  ) {
    const entry: ActivityLogRow = {
      id: 'log-' + Date.now(),
      time: nowLabel(),
      admin: profile.fullName || 'Admin Internal',
      activity,
      activityType,
      targetId,
      detail,
      shortSentence,
      shortTarget,
    };
    setLogs((prev) => [entry, ...prev]);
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

  const initialSuspendedCount =
    INITIAL_UMKM_ROWS.filter((u) => u.accountStatus === 'Ditangguhkan').length +
    INITIAL_INVESTOR_ROWS.filter((i) => i.profileStatus === 'Ditangguhkan').length;

  const suspendedDelta =
    umkmRows.filter((u) => u.accountStatus === 'Ditangguhkan').length +
    investorRows.filter((i) => i.profileStatus === 'Ditangguhkan').length -
    initialSuspendedCount;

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

  async function handleBackendReportModeration(
    event: FormEvent<HTMLFormElement>,
    report: UserReportRow,
  ) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const note = String(formData.get('note') || '').trim();
    const chosenAction = String(formData.get('action') || 'review');

    if (report.backendReport) {
      const ok = await moderationAction.send(
        '/admin/reports/' + report.backendReport.id + '/actions',
        { action: chosenAction, note: note || 'Ditindaklanjuti melalui Dashboard Admin.' },
        'Tindakan moderasi tercatat.',
      );
      if (ok) {
        appendLog(
          'Menindaklanjuti laporan pengguna',
          'Laporan Pengguna',
          report.reportCode,
          note || `Aksi ${chosenAction} diterapkan pada ${report.targetName}.`,
          `menindaklanjuti laporan ${report.reportCode} untuk`,
          report.targetName,
        );
        showNotice(`Tindakan moderasi untuk ${report.reportCode} berhasil disimpan.`);
        setModal(null);
      } else {
        showNotice('Gagal menyimpan tindakan moderasi ke server.', true);
      }
      return;
    }

    const nextStatus: UserReportRow['status'] =
      chosenAction === 'dismiss' ? 'Ditolak' : chosenAction === 'process' ? 'Diproses' : 'Ditinjau';

    setLocalReports((prev) =>
      prev.map((item) =>
        item.id === report.id
          ? {
              ...item,
              status: nextStatus,
              rejectionReason: nextStatus === 'Ditolak' ? note || item.rejectionReason : undefined,
            }
          : item,
      ),
    );
    appendLog(
      `Menandai laporan sebagai ${nextStatus}`,
      'Laporan Pengguna',
      report.reportCode,
      note || `Status laporan ${report.reportCode} diperbarui menjadi ${nextStatus}.`,
      `menandai laporan ${report.reportCode} sebagai`,
      nextStatus,
    );
    showNotice(`Laporan ${report.reportCode} diperbarui menjadi ${nextStatus}.`);
    setModal(null);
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
        <AdminOverviewSection
          totalUmkm={3248 + Math.max(0, umkmRows.length - INITIAL_UMKM_ROWS.length)}
          totalInvestor={1187 + Math.max(0, investorRows.length - INITIAL_INVESTOR_ROWS.length)}
          totalReports={76 + (liveReportsQuery.data?.length ?? 0)}
          suspendedCount={Math.max(0, 24 + suspendedDelta)}
          reports={mergedReports}
          tickets={tickets}
          logs={logs}
          searchQuery=""
          onReviewReport={(row) => setModal({ kind: 'report-review', row })}
          onOpenTicket={(row) => setModal({ kind: 'ticket-reply', row })}
        />
      )}

      {activeSection === 'umkm' && (
        <AdminUmkmSection
          rows={umkmRows}
          globalSearch=""
          onOpenDetail={(row) => setModal({ kind: 'umkm-detail', row })}
          onOpenModerate={(row) => setModal({ kind: 'umkm-moderate', row })}
          onAddNote={() => setModal({ kind: 'add-note', contextLabel: 'UMKM' })}
        />
      )}

      {activeSection === 'investor' && (
        <AdminInvestorSection
          rows={investorRows}
          globalSearch=""
          onOpenDetail={(row) => setModal({ kind: 'investor-detail', row })}
          onOpenModerate={(row) => setModal({ kind: 'investor-moderate', row })}
          onAddNote={() => setModal({ kind: 'add-note', contextLabel: 'Investor' })}
        />
      )}

      {activeSection === 'produk' && (
        <AdminProductsSection
          rows={productRows}
          globalSearch=""
          onOpenDetail={(row) => setModal({ kind: 'product-detail', row })}
          onOpenModerate={(row) => setModal({ kind: 'product-moderate', row })}
          onAddNote={() => setModal({ kind: 'add-note', contextLabel: 'Katalog Produk' })}
        />
      )}

      {activeSection === 'kemitraan' && (
        <AdminPartnershipsSection
          rows={partnershipRows}
          globalSearch=""
          onOpenDetail={(row) => setModal({ kind: 'partnership-detail', row })}
          onOpenReview={(row) => setModal({ kind: 'partnership-review', row })}
          onAddNote={() => setModal({ kind: 'add-note', contextLabel: 'Kemitraan' })}
        />
      )}

      {activeSection === 'ekspansi' && (
        <AdminExpansionsSection
          rows={expansionRows}
          globalSearch=""
          onOpenDetail={(row) => setModal({ kind: 'expansion-detail', row })}
          onOpenAction={(row) => setModal({ kind: 'expansion-action', row })}
          onAddExpansion={() => setModal({ kind: 'add-expansion' })}
        />
      )}

      {activeSection === 'laporan' && (
        <AdminReportsSection
          rows={mergedReports}
          globalSearch=""
          onReviewReport={(row) => setModal({ kind: 'report-review', row })}
        />
      )}

      {activeSection === 'bantuan' && (
        <AdminTicketsSection
          rows={tickets}
          globalSearch=""
          onOpenTicket={(row) => setModal({ kind: 'ticket-reply', row })}
        />
      )}

      {activeSection === 'aktivitas' && (
        <AdminActivitySection
          rows={logs}
          globalSearch=""
          onExportCsv={exportLogsCsv}
        />
      )}

      {activeSection === 'pengaturan' && (
        <AdminSettingsSection
          profile={profile}
          notifications={notificationPrefs}
          systemPrefs={systemPrefs}
          onSaveProfile={(next) => {
            setProfile(next);
            showNotice('Perubahan profil admin berhasil disimpan.');
          }}
          onSaveNotifications={(next) => {
            setNotificationPrefs(next);
            showNotice('Preferensi notifikasi admin diperbarui.');
          }}
          onSaveSystemPrefs={(next) => {
            setSystemPrefs(next);
            showNotice('Preferensi sistem Lokama berhasil disimpan.');
          }}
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
            onSubmit={(event) => {
              event.preventDefault();
              const fd = new FormData(event.currentTarget);
              const nextAccount = fd.get('accountStatus') as UmkmRow['accountStatus'];
              const nextVerif = fd.get('verificationStatus') as UmkmRow['verificationStatus'];
              const note = String(fd.get('note') || '').trim();
              setUmkmRows((prev) =>
                prev.map((item) =>
                  item.id === modal.row.id
                    ? {
                        ...item,
                        accountStatus: nextAccount,
                        verificationStatus: nextVerif,
                        note: note || item.note,
                      }
                    : item,
                ),
              );
              appendLog(
                nextAccount === 'Ditangguhkan'
                  ? 'Menangguhkan akun UMKM'
                  : 'Memperbarui moderasi UMKM',
                'Moderasi Akun',
                modal.row.code,
                note || `Status akun ${modal.row.name}: ${nextAccount}, verifikasi: ${nextVerif}.`,
                nextAccount === 'Ditangguhkan' ? 'menangguhkan akun' : 'memperbarui status',
                modal.row.name,
              );
              showNotice(`Moderasi akun ${modal.row.name} berhasil diperbarui.`);
              setModal(null);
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
              >
                Simpan Moderasi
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
            onSubmit={(event) => {
              event.preventDefault();
              const fd = new FormData(event.currentTarget);
              const nextProfile = fd.get('profileStatus') as InvestorRow['profileStatus'];
              const nextVerif = fd.get('verificationStatus') as InvestorRow['verificationStatus'];
              const note = String(fd.get('note') || '').trim();
              setInvestorRows((prev) =>
                prev.map((item) =>
                  item.id === modal.row.id
                    ? {
                        ...item,
                        profileStatus: nextProfile,
                        verificationStatus: nextVerif,
                        note: note || item.note,
                      }
                    : item,
                ),
              );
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
              >
                Simpan Perubahan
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
            <img
              src={modal.row.image}
              alt={modal.row.name}
              style={{
                width: 72,
                height: 72,
                borderRadius: 12,
                objectFit: 'cover',
                border: '1px solid #e5dff6',
              }}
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
            onSubmit={(event) => {
              event.preventDefault();
              const fd = new FormData(event.currentTarget);
              const nextStatus = fd.get('status') as ProductRow['status'];
              const reason = String(fd.get('reason') || '').trim();
              setProductRows((prev) =>
                prev.map((item) =>
                  item.id === modal.row.id
                    ? {
                        ...item,
                        status: nextStatus,
                        reviewedAt: 'Hari Ini',
                        rejectionReason:
                          nextStatus === 'Ditolak' ? reason || item.rejectionReason : undefined,
                      }
                    : item,
                ),
              );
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
              >
                Simpan Keputusan
              </button>
            </div>
          </form>
        </AdminModal>
      )}

      {modal?.kind === 'partnership-detail' && (
        <AdminModal
          title={`Kemitraan ${modal.row.code}`}
          subtitle={`${modal.row.umkmName} × ${modal.row.investorHandle}`}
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
              <dt>Investor</dt>
              <dd>{modal.row.investorHandle}</dd>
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
          subtitle={`${modal.row.umkmName} · ${modal.row.investorHandle}`}
          onClose={() => setModal(null)}
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const fd = new FormData(event.currentTarget);
              const nextStatus = fd.get('status') as PartnershipRow['status'];
              const clearFlag = fd.get('clearFlag') === 'yes';
              setPartnershipRows((prev) =>
                prev.map((item) =>
                  item.id === modal.row.id
                    ? {
                        ...item,
                        status: nextStatus,
                        flagType: clearFlag ? 'none' : item.flagType,
                        flagLabel: clearFlag ? '–' : item.flagLabel,
                        updatedAt: 'Hari Ini',
                      }
                    : item,
                ),
              );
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
              >
                Simpan Tinjauan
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
            onSubmit={(event) => {
              event.preventDefault();
              const fd = new FormData(event.currentTarget);
              const nextStatus = fd.get('reviewStatus') as ExpansionRow['reviewStatus'];
              const reason = String(fd.get('reason') || '').trim();
              setExpansionRows((prev) =>
                prev.map((item) =>
                  item.id === modal.row.id
                    ? { ...item, reviewStatus: nextStatus, reason: reason || item.reason }
                    : item,
                ),
              );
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
              >
                Simpan Status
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
                  defaultValue={modal.row.backendReport ? 'dismiss' : 'review'}
                >
                  {modal.row.backendReport ? (
                    <>
                      <option value="dismiss">Tutup Laporan</option>
                      <option value="suspend">Batasi Akun Terlapor</option>
                      <option value="restore">Pulihkan Akun Terlapor</option>
                    </>
                  ) : (
                    <>
                      <option value="review">Tandai Ditinjau</option>
                      <option value="process">Tandai Diproses</option>
                      <option value="dismiss">Tolak Laporan</option>
                    </>
                  )}
                </select>
              </label>
              <label className="admin-field full">
                <span>Alasan / Catatan Tindakan</span>
                <textarea
                  name="note"
                  rows={3}
                  required={Boolean(modal.row.backendReport)}
                  minLength={modal.row.backendReport ? 3 : 0}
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
            onSubmit={(event) => {
              event.preventDefault();
              const fd = new FormData(event.currentTarget);
              const replyText = String(fd.get('reply') || '').trim();
              const nextStatus = fd.get('status') as SupportTicketRow['status'];
              if (!replyText) return;
              const stamp = nowLabel();
              setTickets((prev) =>
                prev.map((item) =>
                  item.id === modal.row.id
                    ? {
                        ...item,
                        status: nextStatus,
                        lastRepliedAt: stamp,
                        replies: [
                          ...item.replies,
                          { sender: profile.fullName, body: replyText, time: stamp },
                        ],
                      }
                    : item,
                ),
              );
              appendLog(
                nextStatus === 'Selesai'
                  ? 'Menyelesaikan tiket bantuan'
                  : 'Menanggapi tiket bantuan',
                'Bantuan Pengguna',
                modal.row.ticketCode,
                `Balasan dikirim ke ${modal.row.userName}: "${replyText.slice(0, 72)}"`,
                nextStatus === 'Selesai'
                  ? 'menyelesaikan tiket bantuan'
                  : 'menanggapi tiket bantuan',
                modal.row.ticketCode,
              );
              showNotice(`Tanggapan untuk tiket ${modal.row.ticketCode} terkirim.`);
              setModal(null);
            }}
          >
            <div className="admin-form-grid">
              <label className="admin-field full">
                <span>Balasan Admin</span>
                <textarea
                  name="reply"
                  rows={3}
                  required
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
              >
                Kirim Tanggapan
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
            onSubmit={(event) => {
              event.preventDefault();
              const fd = new FormData(event.currentTarget);
              const target = String(fd.get('target') || '').trim();
              const detail = String(fd.get('detail') || '').trim();
              if (!target || !detail) return;
              appendLog(
                `Menambahkan catatan ${modal.contextLabel}`,
                'Moderasi Akun',
                target,
                detail,
                `menambahkan catatan ${modal.contextLabel} untuk`,
                target,
              );
              showNotice(`Catatan internal untuk ${target} berhasil disimpan.`);
              setModal(null);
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
              >
                Simpan Catatan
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
            onSubmit={(event) => {
              event.preventDefault();
              const fd = new FormData(event.currentTarget);
              const title = String(fd.get('title') || '').trim();
              const umkmName = String(fd.get('umkmName') || '').trim();
              const sector = String(fd.get('sector') || 'Minuman');
              const targetRegion = String(fd.get('targetRegion') || '').trim();
              if (!title || !umkmName || !targetRegion) return;
              const code = `EXP-0${143 + expansionRows.length}`;
              const created: ExpansionRow = {
                id: 'exp-' + Date.now(),
                code,
                title,
                umkmName,
                umkmCode: 'UMKM-00350',
                sector,
                targetRegion,
                reviewStatus: 'Dalam Review',
                submittedAt: 'Hari Ini',
              };
              setExpansionRows((prev) => [created, ...prev]);
              appendLog(
                'Menambahkan peluang ekspansi',
                'Moderasi Produk',
                code,
                `Peluang "${title}" dari ${umkmName} ditambahkan untuk ditinjau.`,
                'menambahkan peluang ekspansi',
                code,
              );
              showNotice(`Peluang ekspansi ${code} berhasil ditambahkan.`);
              setModal(null);
            }}
          >
            <div className="admin-form-grid">
              <label className="admin-field full">
                <span>Judul Peluang Ekspansi</span>
                <input
                  name="title"
                  type="text"
                  required
                  placeholder="Contoh: Pembukaan Cabang Baru di Bandung"
                />
              </label>
              <label className="admin-field">
                <span>Nama UMKM Pengaju</span>
                <input
                  name="umkmName"
                  type="text"
                  required
                  placeholder="Contoh: Kopi Langit"
                />
              </label>
              <label className="admin-field">
                <span>Sektor</span>
                <select
                  name="sector"
                  defaultValue="Minuman"
                >
                  <option value="Minuman">Minuman</option>
                  <option value="Makanan & Minuman">Makanan & Minuman</option>
                  <option value="Fashion & Kriya">Fashion & Kriya</option>
                  <option value="Olahan Pangan">Olahan Pangan</option>
                </select>
              </label>
              <label className="admin-field full">
                <span>Wilayah Target</span>
                <input
                  name="targetRegion"
                  type="text"
                  required
                  placeholder="Contoh: Bandung / Nasional"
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
              >
                Simpan Peluang
              </button>
            </div>
          </form>
        </AdminModal>
      )}
    </AdminFrame>
  );
}
