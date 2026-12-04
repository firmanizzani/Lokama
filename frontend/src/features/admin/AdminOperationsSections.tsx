import { type ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Download,
  Filter,
  Search,
  Shield,
  SlidersHorizontal,
  User,
  UserCog,
  UserRound,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type {
  ActivityLogRow,
  AdminNotificationPrefs,
  AdminProfileSettings,
  AdminSystemPrefs,
  SupportTicketRow,
  UserReportRow,
} from './admin-data';
import { AdminPagination, StatusPill, useResponsivePageSize } from './AdminUiPrimitives';

export function AdminReportsSection({
  rows,
  globalSearch,
  loading,
  error,
  onRetry,
  onReviewReport,
}: {
  rows: UserReportRow[];
  globalSearch: string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onReviewReport: (row: UserReportRow) => void;
}) {
  const [localSearch, setLocalSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [status, setStatus] = useState('all');
  const [targetType, setTargetType] = useState('all');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const pageSize = useResponsivePageSize(52);

  const combinedQuery = (localSearch || globalSearch).trim().toLowerCase();

  const filtered = useMemo(
    () =>
      rows.filter((row) => {
        if (category !== 'all' && row.category !== category) return false;
        if (status !== 'all' && row.status !== status) return false;
        if (targetType !== 'all' && row.targetType !== targetType) return false;
        if (combinedQuery) {
          const hay =
            `${row.reportCode} ${row.reporterName} ${row.targetLabel} ${row.category} ${row.summary}`.toLowerCase();
          if (!hay.includes(combinedQuery)) return false;
        }
        return true;
      }),
    [rows, category, status, targetType, combinedQuery],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const displayRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const allChecked = displayRows.length > 0 && displayRows.every((r) => selected.includes(r.id));

  return (
    <section
      className="admin-card admin-table-card"
      aria-label="Laporan Pengguna"
    >
      <div className="admin-toolbar">
        <label className="admin-search-box">
          <Search
            size={15}
            aria-hidden="true"
          />
          <input
            type="search"
            value={localSearch}
            onChange={(e) => {
              setLocalSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari ID laporan, pelapor, atau target..."
          />
        </label>
        <select
          className="admin-select"
          aria-label="Filter kategori laporan"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">Semua Kategori</option>
          <option value="Spam Listing">Spam Listing</option>
          <option value="Penyalahgunaan Akun">Penyalahgunaan Akun</option>
          <option value="Konten Menyesatkan">Konten Menyesatkan</option>
          <option value="Pelanggaran Hak Cipta">Pelanggaran Hak Cipta</option>
        </select>
        <select
          className="admin-select"
          aria-label="Filter status laporan"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">Semua Status</option>
          <option value="Baru">Baru</option>
          <option value="Diproses">Diproses</option>
          <option value="Ditinjau">Ditinjau</option>
          <option value="Ditolak">Ditolak</option>
        </select>
        <select
          className="admin-select"
          aria-label="Filter jenis target laporan"
          value={targetType}
          onChange={(e) => {
            setTargetType(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">Semua Jenis Target</option>
          <option value="UMKM">UMKM</option>
          <option value="Akun">Akun</option>
        </select>
        <button
          type="button"
          className="admin-btn-primary"
          onClick={() => setPage(1)}
        >
          <Filter
            size={14}
            aria-hidden="true"
          />
          Filter
        </button>
      </div>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox"
                  aria-label="Pilih semua laporan"
                  checked={allChecked}
                  onChange={() => setSelected(allChecked ? [] : displayRows.map((r) => r.id))}
                />
              </th>
              <th>ID Laporan</th>
              <th>Pelapor</th>
              <th>Target</th>
              <th>Kategori</th>
              <th>Bukti</th>
              <th>Status</th>
              <th>Dilaporkan</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td
                  colSpan={9}
                  className="admin-empty-cell"
                >
                  Memuat laporan pengguna dari server…
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td
                  colSpan={9}
                  className="admin-empty-cell"
                >
                  {error}{' '}
                  {onRetry && (
                    <button
                      type="button"
                      className="admin-btn-xs-soft"
                      style={{ marginLeft: 8 }}
                      onClick={onRetry}
                    >
                      Coba lagi
                    </button>
                  )}
                </td>
              </tr>
            ) : displayRows.length === 0 ? (
              <tr>
                <td
                  colSpan={9}
                  className="admin-empty-cell"
                >
                  Tidak ada laporan yang sesuai dengan filter.
                </td>
              </tr>
            ) : (
              displayRows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Pilih ${row.reportCode}`}
                      checked={selected.includes(row.id)}
                      onChange={() =>
                        setSelected((prev) =>
                          prev.includes(row.id)
                            ? prev.filter((id) => id !== row.id)
                            : [...prev, row.id],
                        )
                      }
                    />
                  </td>
                  <td className="admin-code-cell">{row.reportCode}</td>
                  <td>
                    <strong>{row.reporterName}</strong>
                  </td>
                  <td>{row.targetLabel}</td>
                  <td>
                    <StatusPill label={row.category} />
                  </td>
                  <td>
                    {row.hasEvidence ? (
                      <StatusPill
                        label="Ada"
                        tone="green"
                        icon="check"
                      />
                    ) : (
                      <StatusPill
                        label="Tidak Ada"
                        tone="muted"
                      />
                    )}
                  </td>
                  <td>
                    <StatusPill label={row.status} />
                  </td>
                  <td className="admin-date-cell">{row.reportedAt}</td>
                  <td>
                    {row.status === 'Ditolak' ? (
                      <button
                        type="button"
                        className="admin-btn-xs-danger"
                        onClick={() => onReviewReport(row)}
                      >
                        Lihat Alasan
                      </button>
                    ) : row.status === 'Diproses' ? (
                      <button
                        type="button"
                        className="admin-btn-xs-soft"
                        onClick={() => onReviewReport(row)}
                      >
                        Lihat Detail
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="admin-btn-xs-primary"
                        onClick={() => onReviewReport(row)}
                      >
                        Tinjau
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <AdminPagination
        page={safePage}
        totalPages={totalPages}
        displayTotal={filtered.length}
        showingCount={displayRows.length}
        pageSize={pageSize}
        noun="laporan"
        onPageChange={setPage}
      />
    </section>
  );
}

export function AdminTicketsSection({
  rows,
  globalSearch,
  loading,
  error,
  onRetry,
  onOpenTicket,
}: {
  rows: SupportTicketRow[];
  globalSearch: string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onOpenTicket: (row: SupportTicketRow) => void;
}) {
  const [localSearch, setLocalSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState('all');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const pageSize = useResponsivePageSize(52);

  const combinedQuery = (localSearch || globalSearch).trim().toLowerCase();

  const filtered = useMemo(
    () =>
      rows.filter((row) => {
        if (status !== 'all' && row.status !== status) return false;
        if (category !== 'all' && row.category !== category) return false;
        if (combinedQuery) {
          const hay =
            `${row.ticketCode} ${row.userName} ${row.subject} ${row.category}`.toLowerCase();
          if (!hay.includes(combinedQuery)) return false;
        }
        return true;
      }),
    [rows, status, category, combinedQuery],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const displayRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const allChecked = displayRows.length > 0 && displayRows.every((r) => selected.includes(r.id));

  return (
    <section
      className="admin-card admin-table-card"
      aria-label="Bantuan Pengguna"
    >
      <div className="admin-toolbar">
        <label className="admin-search-box">
          <Search
            size={15}
            aria-hidden="true"
          />
          <input
            type="search"
            value={localSearch}
            onChange={(e) => {
              setLocalSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nomor tiket, subjek, atau pengaju..."
          />
        </label>
        <select
          className="admin-select"
          aria-label="Filter status tiket"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">Semua Status</option>
          <option value="Baru">Baru</option>
          <option value="Diproses">Diproses</option>
          <option value="Menunggu Respon">Menunggu Respon</option>
          <option value="Selesai">Selesai</option>
        </select>
        <select
          className="admin-select"
          aria-label="Filter kategori tiket"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">Semua Kategori</option>
          <option value="Akun & Profil">Akun & Profil</option>
          <option value="Verifikasi">Verifikasi</option>
          <option value="Fitur & Layanan">Fitur & Layanan</option>
          <option value="Peluang Ekspansi">Peluang Ekspansi</option>
        </select>
        <button
          type="button"
          className="admin-btn-primary"
          onClick={() => setPage(1)}
        >
          <Filter
            size={14}
            aria-hidden="true"
          />
          Filter
        </button>
      </div>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox"
                  aria-label="Pilih semua tiket"
                  checked={allChecked}
                  onChange={() => setSelected(allChecked ? [] : displayRows.map((r) => r.id))}
                />
              </th>
              <th>No. Tiket</th>
              <th>Pengguna</th>
              <th>Subjek</th>
              <th>Kategori</th>
              <th>Status</th>
              <th>Waktu Dibuat</th>
              <th>Terakhir Dibalas</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td
                  colSpan={9}
                  className="admin-empty-cell"
                >
                  Memuat tiket bantuan dari server…
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td
                  colSpan={9}
                  className="admin-empty-cell"
                >
                  {error}{' '}
                  {onRetry && (
                    <button
                      type="button"
                      className="admin-btn-xs-soft"
                      style={{ marginLeft: 8 }}
                      onClick={onRetry}
                    >
                      Coba lagi
                    </button>
                  )}
                </td>
              </tr>
            ) : displayRows.length === 0 ? (
              <tr>
                <td
                  colSpan={9}
                  className="admin-empty-cell"
                >
                  Tidak ada tiket bantuan yang sesuai dengan filter.
                </td>
              </tr>
            ) : (
              displayRows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Pilih ${row.ticketCode}`}
                      checked={selected.includes(row.id)}
                      onChange={() =>
                        setSelected((prev) =>
                          prev.includes(row.id)
                            ? prev.filter((id) => id !== row.id)
                            : [...prev, row.id],
                        )
                      }
                    />
                  </td>
                  <td className="admin-code-cell">{row.ticketCode}</td>
                  <td>
                    <strong>{row.userName}</strong>
                  </td>
                  <td>{row.subject}</td>
                  <td>{row.category}</td>
                  <td>
                    <StatusPill label={row.status} />
                  </td>
                  <td className="admin-date-cell">{row.createdAt}</td>
                  <td className="admin-date-cell">{row.lastRepliedAt}</td>
                  <td>
                    {row.status === 'Baru' || row.status === 'Menunggu Respon' ? (
                      <button
                        type="button"
                        className="admin-btn-xs-primary"
                        onClick={() => onOpenTicket(row)}
                      >
                        Tanggapi
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="admin-btn-xs-soft"
                        onClick={() => onOpenTicket(row)}
                      >
                        Lihat Detail
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <AdminPagination
        page={safePage}
        totalPages={totalPages}
        displayTotal={filtered.length}
        showingCount={displayRows.length}
        pageSize={pageSize}
        noun="tiket"
        onPageChange={setPage}
      />
    </section>
  );
}

export function AdminActivitySection({
  rows,
  globalSearch,
  loading,
  error,
  onRetry,
  onExportCsv,
}: {
  rows: ActivityLogRow[];
  globalSearch: string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onExportCsv: (filteredRows: ActivityLogRow[]) => void;
}) {
  const [localSearch, setLocalSearch] = useState('');
  const [activityType, setActivityType] = useState('all');
  const [adminName, setAdminName] = useState('all');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const pageSize = useResponsivePageSize(50);

  const adminNames = useMemo(
    () => Array.from(new Set(rows.map((r) => r.admin).filter(Boolean))).sort(),
    [rows],
  );

  const combinedQuery = (localSearch || globalSearch).trim().toLowerCase();

  const filtered = useMemo(
    () =>
      rows.filter((row) => {
        if (activityType !== 'all' && row.activityType !== activityType) return false;
        if (adminName !== 'all' && row.admin !== adminName) return false;
        if (combinedQuery) {
          const hay =
            `${row.time} ${row.admin} ${row.activity} ${row.targetId} ${row.detail}`.toLowerCase();
          if (!hay.includes(combinedQuery)) return false;
        }
        return true;
      }),
    [rows, activityType, adminName, combinedQuery],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const displayRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const allChecked = displayRows.length > 0 && displayRows.every((r) => selected.includes(r.id));

  return (
    <section
      className="admin-card admin-table-card"
      aria-label="Log Aktivitas"
    >
      <div className="admin-toolbar">
        <label className="admin-search-box">
          <Search
            size={15}
            aria-hidden="true"
          />
          <input
            type="search"
            value={localSearch}
            onChange={(e) => {
              setLocalSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari aktivitas, admin, atau ID terkait..."
          />
        </label>
        <select
          className="admin-select"
          aria-label="Filter jenis aktivitas"
          value={activityType}
          onChange={(e) => {
            setActivityType(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">Semua Jenis Aktivitas</option>
          <option value="Moderasi Akun">Moderasi Akun</option>
          <option value="Moderasi Produk">Moderasi Produk</option>
          <option value="Laporan Pengguna">Laporan Pengguna</option>
          <option value="Bantuan Pengguna">Bantuan Pengguna</option>
        </select>
        <select
          className="admin-select"
          aria-label="Filter admin"
          value={adminName}
          onChange={(e) => {
            setAdminName(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">Semua Admin</option>
          {adminNames.map((item) => (
            <option
              key={item}
              value={item}
            >
              {item}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="admin-btn-primary"
          onClick={() => setPage(1)}
        >
          <Filter
            size={14}
            aria-hidden="true"
          />
          Filter
        </button>
        <button
          type="button"
          className="admin-btn-soft admin-toolbar-end"
          onClick={() => onExportCsv(filtered)}
        >
          <Download
            size={14}
            aria-hidden="true"
          />
          Ekspor Log
        </button>
      </div>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox"
                  aria-label="Pilih semua log aktivitas"
                  checked={allChecked}
                  onChange={() => setSelected(allChecked ? [] : displayRows.map((r) => r.id))}
                />
              </th>
              <th>Waktu</th>
              <th>Admin</th>
              <th>Aktivitas</th>
              <th>Target / ID</th>
              <th>Detail</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td
                  colSpan={6}
                  className="admin-empty-cell"
                >
                  Memuat log aktivitas dari server…
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td
                  colSpan={6}
                  className="admin-empty-cell"
                >
                  {error}{' '}
                  {onRetry && (
                    <button
                      type="button"
                      className="admin-btn-xs-soft"
                      style={{ marginLeft: 8 }}
                      onClick={onRetry}
                    >
                      Coba lagi
                    </button>
                  )}
                </td>
              </tr>
            ) : displayRows.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="admin-empty-cell"
                >
                  Tidak ada log aktivitas yang sesuai dengan filter.
                </td>
              </tr>
            ) : (
              displayRows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Pilih ${row.activity}`}
                      checked={selected.includes(row.id)}
                      onChange={() =>
                        setSelected((prev) =>
                          prev.includes(row.id)
                            ? prev.filter((id) => id !== row.id)
                            : [...prev, row.id],
                        )
                      }
                    />
                  </td>
                  <td className="admin-date-cell">{row.time}</td>
                  <td>
                    <strong>{row.admin}</strong>
                  </td>
                  <td>{row.activity}</td>
                  <td className="admin-code-cell">{row.targetId}</td>
                  <td>{row.detail}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <AdminPagination
        page={safePage}
        totalPages={totalPages}
        displayTotal={filtered.length}
        showingCount={displayRows.length}
        pageSize={pageSize}
        noun="aktivitas"
        onPageChange={setPage}
      />
    </section>
  );
}

type SettingsTab = 'profil' | 'akun' | 'keamanan' | 'notifikasi' | 'sistem';

export function AdminSettingsSection({
  profile,
  notifications,
  systemPrefs,
  lastLoginAt,
  createdAt,
  saving,
  onSaveProfile,
  onSaveNotifications,
  onSaveSystemPrefs,
}: {
  profile: AdminProfileSettings;
  notifications: AdminNotificationPrefs;
  systemPrefs: AdminSystemPrefs;
  lastLoginAt?: string;
  createdAt?: string;
  saving?: boolean;
  onSaveProfile: (next: AdminProfileSettings) => void;
  onSaveNotifications: (next: AdminNotificationPrefs) => void;
  onSaveSystemPrefs: (next: AdminSystemPrefs) => void;
}) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('profil');
  const [draftProfile, setDraftProfile] = useState<AdminProfileSettings>(profile);
  const [draftNotif, setDraftNotif] = useState<AdminNotificationPrefs>(notifications);
  const [draftSystem, setDraftSystem] = useState<AdminSystemPrefs>(systemPrefs);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftProfile(profile);
  }, [profile]);

  useEffect(() => {
    setDraftNotif(notifications);
  }, [notifications]);

  useEffect(() => {
    setDraftSystem(systemPrefs);
  }, [systemPrefs]);

  function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraftProfile((prev) => ({ ...prev, photoPreview: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  }

  return (
    <>
      <nav
        className="admin-settings-tabs"
        aria-label="Bagian pengaturan admin"
      >
        <button
          type="button"
          className={activeTab === 'profil' ? 'admin-settings-tab active' : 'admin-settings-tab'}
          onClick={() => setActiveTab('profil')}
        >
          <User
            size={15}
            aria-hidden="true"
          />
          Profil Admin
        </button>
        <button
          type="button"
          className={activeTab === 'akun' ? 'admin-settings-tab active' : 'admin-settings-tab'}
          onClick={() => setActiveTab('akun')}
        >
          <UserCog
            size={15}
            aria-hidden="true"
          />
          Akun
        </button>
        <button
          type="button"
          className={activeTab === 'keamanan' ? 'admin-settings-tab active' : 'admin-settings-tab'}
          onClick={() => setActiveTab('keamanan')}
        >
          <Shield
            size={15}
            aria-hidden="true"
          />
          Keamanan
        </button>
        <button
          type="button"
          className={
            activeTab === 'notifikasi' ? 'admin-settings-tab active' : 'admin-settings-tab'
          }
          onClick={() => setActiveTab('notifikasi')}
        >
          <Bell
            size={15}
            aria-hidden="true"
          />
          Notifikasi
        </button>
        <button
          type="button"
          className={activeTab === 'sistem' ? 'admin-settings-tab active' : 'admin-settings-tab'}
          onClick={() => setActiveTab('sistem')}
        >
          <SlidersHorizontal
            size={15}
            aria-hidden="true"
          />
          Preferensi Sistem
        </button>
      </nav>

      <div className="admin-settings-layout">
        {activeTab === 'profil' && (
          <section
            className="admin-card"
            aria-label="Formulir Profil Admin"
          >
            <div className="admin-card-title">
              <h2>Profil Admin</h2>
            </div>
            <div className="admin-profile-editor-grid">
              <div className="admin-photo-box">
                <div className="admin-photo-circle">
                  {draftProfile.photoPreview ? (
                    <img
                      src={draftProfile.photoPreview}
                      alt={draftProfile.fullName}
                    />
                  ) : (
                    <UserRound
                      size={44}
                      aria-hidden="true"
                    />
                  )}
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={handlePhotoChange}
                />
                <button
                  type="button"
                  className="admin-btn-soft"
                  style={{ minHeight: 33, padding: '0 12px', fontSize: '0.76rem' }}
                  onClick={() => fileRef.current?.click()}
                >
                  Ubah Foto
                </button>
              </div>

              <div className="admin-form-grid">
                <label className="admin-field">
                  <span>Nama Lengkap *</span>
                  <input
                    type="text"
                    value={draftProfile.fullName}
                    onChange={(e) =>
                      setDraftProfile((prev) => ({ ...prev, fullName: e.target.value }))
                    }
                  />
                </label>
                <label className="admin-field">
                  <span>Jabatan</span>
                  <input
                    type="text"
                    value={draftProfile.roleTitle}
                    onChange={(e) =>
                      setDraftProfile((prev) => ({ ...prev, roleTitle: e.target.value }))
                    }
                  />
                </label>
                <label className="admin-field">
                  <span>Email *</span>
                  <input
                    type="email"
                    value={draftProfile.email}
                    onChange={(e) =>
                      setDraftProfile((prev) => ({ ...prev, email: e.target.value }))
                    }
                  />
                </label>
                <label className="admin-field">
                  <span>Nomor HP</span>
                  <input
                    type="tel"
                    value={draftProfile.phone}
                    onChange={(e) =>
                      setDraftProfile((prev) => ({ ...prev, phone: e.target.value }))
                    }
                  />
                </label>
                <label className="admin-field full">
                  <span>Deskripsi Singkat</span>
                  <textarea
                    rows={3}
                    value={draftProfile.bio}
                    onChange={(e) => setDraftProfile((prev) => ({ ...prev, bio: e.target.value }))}
                  />
                </label>
              </div>
            </div>
          </section>
        )}

        {activeTab === 'akun' && (
          <section
            className="admin-card"
            aria-label="Pengaturan Akun"
          >
            <div className="admin-card-title">
              <h2>Pengaturan Akun</h2>
            </div>
            <div
              className="admin-form-grid"
              style={{ marginTop: 14 }}
            >
              <label className="admin-field">
                <span>ID Administrator</span>
                <input
                  type="text"
                  value="ADM-LOKAMA-001"
                  readOnly
                />
              </label>
              <label className="admin-field">
                <span>Zona Waktu</span>
                <select defaultValue="Asia/Jakarta">
                  <option value="Asia/Jakarta">Asia/Jakarta (WIB, UTC+7)</option>
                  <option value="Asia/Makassar">Asia/Makassar (WITA, UTC+8)</option>
                  <option value="Asia/Jayapura">Asia/Jayapura (WIT, UTC+9)</option>
                </select>
              </label>
              <label className="admin-field">
                <span>Bahasa Antarmuka</span>
                <select defaultValue="id">
                  <option value="id">Bahasa Indonesia</option>
                  <option value="en">English</option>
                </select>
              </label>
              <label className="admin-field">
                <span>Email Pemulihan</span>
                <input
                  type="email"
                  defaultValue="security@lokama.id"
                />
              </label>
            </div>
          </section>
        )}

        {activeTab === 'keamanan' && (
          <section
            className="admin-card"
            aria-label="Keamanan Akun Admin"
          >
            <div className="admin-card-title">
              <h2>Keamanan & Autentikasi</h2>
            </div>
            <div className="admin-toggle-list">
              <div className="admin-toggle-row">
                <div>
                  <strong>Verifikasi Dua Langkah (2FA)</strong>
                  <small>Wajibkan kode autentikator setiap kali masuk ke Dashboard Admin.</small>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={twoFactorEnabled}
                  className="admin-switch"
                  onClick={() => setTwoFactorEnabled((prev) => !prev)}
                >
                  <span className="admin-switch-thumb" />
                </button>
              </div>
              <div className="admin-toggle-row">
                <div>
                  <strong>Kata Sandi Akun</strong>
                  <small>Terakhir diperbarui 30 hari lalu. Gunakan kata sandi kuat.</small>
                </div>
                <Link
                  className="admin-btn-soft"
                  to="/lupa-kata-sandi"
                >
                  Atur Ulang Kata Sandi
                </Link>
              </div>
              <div className="admin-toggle-row">
                <div>
                  <strong>Sesi Aktif Saat Ini</strong>
                  <small>Web Browser · Indonesia (WIB) · Status terverifikasi</small>
                </div>
                <StatusPill label="Aktif" />
              </div>
            </div>
          </section>
        )}

        {activeTab === 'notifikasi' && (
          <section
            className="admin-card"
            aria-label="Preferensi Notifikasi"
          >
            <div className="admin-card-title">
              <h2>Notifikasi Moderasi</h2>
            </div>
            <div className="admin-toggle-list">
              {(
                [
                  [
                    'newReports',
                    'Laporan Pengguna Baru',
                    'Kirim peringatan segera saat laporan pelanggaran baru masuk.',
                  ],
                  [
                    'urgentTickets',
                    'Tiket Bantuan Prioritas',
                    'Notifikasi saat tiket bantuan belum dibalas lebih dari 2 jam.',
                  ],
                  [
                    'expansionSubmissions',
                    'Pengajuan Peluang Ekspansi',
                    'Beri tahu saat UMKM mengajukan rencana ekspansi baru.',
                  ],
                  [
                    'dailyDigest',
                    'Ringkasan Harian Email',
                    'Rekap harian status moderasi, verifikasi, dan audit log.',
                  ],
                ] as const
              ).map(([key, title, desc]) => (
                <div
                  key={key}
                  className="admin-toggle-row"
                >
                  <div>
                    <strong>{title}</strong>
                    <small>{desc}</small>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={draftNotif[key]}
                    className="admin-switch"
                    onClick={() =>
                      setDraftNotif((prev) => ({
                        ...prev,
                        [key]: !prev[key],
                      }))
                    }
                  >
                    <span className="admin-switch-thumb" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {activeTab === 'sistem' && (
          <section
            className="admin-card"
            aria-label="Preferensi Sistem"
          >
            <div className="admin-card-title">
              <h2>Preferensi Sistem Lokama</h2>
            </div>
            <div
              className="admin-form-grid"
              style={{ marginTop: 14 }}
            >
              <label className="admin-field">
                <span>Mode Moderasi Katalog Produk</span>
                <select
                  value={draftSystem.productModerationMode}
                  onChange={(e) =>
                    setDraftSystem((prev) => ({
                      ...prev,
                      productModerationMode: e.target
                        .value as AdminSystemPrefs['productModerationMode'],
                    }))
                  }
                >
                  <option value="manual">Tinjauan Manual Admin</option>
                  <option value="semi">Semi-Otomatis (Flag Kata Kunci)</option>
                  <option value="auto">Publikasi Langsung untuk UMKM Terverifikasi</option>
                </select>
              </label>
              <label className="admin-field">
                <span>Ambang Batas Auto-Flag Laporan</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={draftSystem.autoFlagThreshold}
                  onChange={(e) =>
                    setDraftSystem((prev) => ({ ...prev, autoFlagThreshold: e.target.value }))
                  }
                />
              </label>
              <label className="admin-field">
                <span>Retensi Audit Log Aktivitas</span>
                <select
                  value={draftSystem.logRetentionDays}
                  onChange={(e) =>
                    setDraftSystem((prev) => ({ ...prev, logRetentionDays: e.target.value }))
                  }
                >
                  <option value="90">90 Hari</option>
                  <option value="180">180 Hari</option>
                  <option value="365">365 Hari (1 Tahun)</option>
                </select>
              </label>
              <div className="admin-toggle-row">
                <div>
                  <strong>Banner Pemeliharaan</strong>
                  <small>Tampilkan pemberitahuan jadwal perawatan sistem.</small>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draftSystem.maintenanceBanner}
                  className="admin-switch"
                  onClick={() =>
                    setDraftSystem((prev) => ({
                      ...prev,
                      maintenanceBanner: !prev.maintenanceBanner,
                    }))
                  }
                >
                  <span className="admin-switch-thumb" />
                </button>
              </div>
            </div>
          </section>
        )}

        <aside
          className="admin-card"
          aria-label="Ringkasan Akun"
        >
          <div className="admin-card-title">
            <h2>Ringkasan Akun</h2>
          </div>
          <div className="admin-summary-rows">
            <div className="admin-summary-row">
              <span>Status Akun</span>
              <StatusPill label="Aktif" />
            </div>
            <div className="admin-summary-row">
              <span>Peran</span>
              <StatusPill label="Super Admin" />
            </div>
            <div className="admin-summary-row">
              <span>Terakhir Login</span>
              <strong>{lastLoginAt || 'Hari Ini'}</strong>
            </div>
            <div className="admin-summary-row">
              <span>Dibuat</span>
              <strong>{createdAt || '01 Jan 2025'}</strong>
            </div>
          </div>
          <button
            type="button"
            className="admin-btn-primary"
            style={{ width: '100%' }}
            disabled={saving}
            onClick={() => {
              if (activeTab === 'notifikasi') onSaveNotifications(draftNotif);
              else if (activeTab === 'sistem') onSaveSystemPrefs(draftSystem);
              else onSaveProfile(draftProfile);
            }}
          >
            {saving ? 'Menyimpan…' : 'Simpan Perubahan'}
          </button>
        </aside>
      </div>
    </>
  );
}
