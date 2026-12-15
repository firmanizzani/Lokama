import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BriefcaseBusiness,
  CheckCircle2,
  Clock3,
  Handshake,
  Package,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldBan,
  Store,
  TrendingUp,
} from 'lucide-react';
import { LoadingTableRows, LoadingValue } from '../../shared/components/DashboardSkeleton';
import { OperationsSummary } from '../workspace/OperationsSummary';
import type { ExpansionRow, InvestorRow, PartnershipRow, ProductRow, UmkmRow } from './admin-data';
import { AdminEntityPhoto, AdminPagination, EntityAvatar, StatusPill } from './AdminUiPrimitives';

const PAGE_SIZE = 10;
const formatCount = (value: number) => new Intl.NumberFormat('id-ID').format(value);

export function AdminUmkmSection({
  token,
  rows,
  loading,
  error,
  onRetry,
  onOpenDetail,
  onOpenModerate,
}: {
  token?: string;
  rows: UmkmRow[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onOpenDetail: (row: UmkmRow) => void;
  onOpenModerate: (row: UmkmRow) => void;
}) {
  const [localSearch, setLocalSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState('all');
  const [region, setRegion] = useState('all');
  const [page, setPage] = useState(1);

  const categories = useMemo(
    () => Array.from(new Set(rows.map((r) => r.category).filter(Boolean))).sort(),
    [rows],
  );
  const regions = useMemo(
    () => Array.from(new Set(rows.map((r) => r.region).filter(Boolean))).sort(),
    [rows],
  );

  const activeCount = useMemo(() => rows.filter((r) => r.accountStatus === 'Aktif').length, [rows]);
  const pendingVerifyCount = useMemo(
    () => rows.filter((r) => r.verificationStatus === 'Perlu Verifikasi').length,
    [rows],
  );
  const suspendedCount = useMemo(
    () => rows.filter((r) => r.accountStatus === 'Ditangguhkan').length,
    [rows],
  );

  const combinedQuery = localSearch.trim().toLowerCase();

  const filtered = useMemo(
    () =>
      rows.filter((row) => {
        if (status !== 'all' && row.accountStatus !== status) return false;
        if (category !== 'all' && row.category !== category) return false;
        if (region !== 'all' && row.region !== region) return false;
        if (combinedQuery) {
          const hay =
            `${row.name} ${row.code} ${row.owner} ${row.email} ${row.region} ${row.category}`.toLowerCase();
          if (!hay.includes(combinedQuery)) return false;
        }
        return true;
      }),
    [rows, status, category, region, combinedQuery],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const displayRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <>
      <OperationsSummary
        items={[
          {
            label: 'Total UMKM',
            value: loading ? <LoadingValue /> : formatCount(rows.length),
            icon: Store,
            tone: 'purple',
          },
          {
            label: 'Akun aktif',
            value: loading ? <LoadingValue /> : formatCount(activeCount),
            icon: CheckCircle2,
            tone: 'green',
          },
          {
            label: 'Perlu verifikasi',
            value: loading ? <LoadingValue /> : formatCount(pendingVerifyCount),
            icon: Clock3,
            tone: 'orange',
          },
          {
            label: 'Ditangguhkan',
            value: loading ? <LoadingValue /> : formatCount(suspendedCount),
            icon: ShieldBan,
            tone: 'orange',
          },
        ]}
      />

      <section
        className="admin-card admin-table-card"
        aria-label="Daftar UMKM"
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
              placeholder="Cari nama UMKM atau pemilik..."
            />
          </label>
          <select
            className="admin-select"
            aria-label="Filter status UMKM"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">Semua Status</option>
            <option value="Aktif">Aktif</option>
            <option value="Ditangguhkan">Ditangguhkan</option>
          </select>
          <select
            className="admin-select"
            aria-label="Filter kategori UMKM"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">Semua Kategori</option>
            {categories.map((item) => (
              <option
                key={item}
                value={item}
              >
                {item}
              </option>
            ))}
          </select>
          <select
            className="admin-select"
            aria-label="Filter wilayah UMKM"
            value={region}
            onChange={(e) => {
              setRegion(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">Semua Wilayah</option>
            {regions.map((item) => (
              <option
                key={item}
                value={item}
              >
                {item}
              </option>
            ))}
          </select>
          {(localSearch || status !== 'all' || category !== 'all' || region !== 'all') && (
            <button
              type="button"
              className="admin-btn-soft"
              onClick={() => {
                setLocalSearch('');
                setStatus('all');
                setCategory('all');
                setRegion('all');
                setPage(1);
              }}
            >
              <RotateCcw
                size={14}
                aria-hidden="true"
              />
              Reset Filter
            </button>
          )}
        </div>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Nama UMKM</th>
                <th>Pemilik</th>
                <th>Kategori</th>
                <th>Wilayah</th>
                <th>Status Akun</th>
                <th>Status Verifikasi</th>
                <th>Dibuat</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody aria-busy={loading}>
              {loading ? (
                <LoadingTableRows columns={8} />
              ) : error ? (
                <tr>
                  <td
                    colSpan={8}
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
                    colSpan={8}
                    className="admin-empty-cell"
                  >
                    Tidak ada UMKM yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                displayRows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <div className="admin-cell-entity">
                        <AdminEntityPhoto
                          kind="profile"
                          imageID={row.imageId}
                          name={row.name}
                          token={token}
                        />
                        <div className="admin-cell-stack">
                          <strong>{row.name}</strong>
                          <small>{row.code}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="admin-cell-stack">
                        <strong>{row.owner}</strong>
                        <small>{row.email}</small>
                      </div>
                    </td>
                    <td>{row.category}</td>
                    <td>{row.region}</td>
                    <td>
                      <StatusPill label={row.accountStatus} />
                    </td>
                    <td>
                      <StatusPill label={row.verificationStatus} />
                    </td>
                    <td className="admin-date-cell">{row.createdAt}</td>
                    <td>
                      <div className="admin-row-actions">
                        <button
                          type="button"
                          className="admin-btn-xs-soft"
                          onClick={() => onOpenDetail(row)}
                        >
                          Lihat Detail
                        </button>
                        <button
                          type="button"
                          className="admin-btn-xs-primary"
                          onClick={() => onOpenModerate(row)}
                        >
                          {row.accountStatus === 'Ditangguhkan' ? 'Tinjau' : 'Moderasi'}
                        </button>
                      </div>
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
          pageSize={PAGE_SIZE}
          noun="UMKM"
          onPageChange={setPage}
        />
      </section>
    </>
  );
}

export function AdminInvestorSection({
  rows,
  loading,
  error,
  onRetry,
  onOpenDetail,
  onOpenModerate,
}: {
  rows: InvestorRow[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onOpenDetail: (row: InvestorRow) => void;
  onOpenModerate: (row: InvestorRow) => void;
}) {
  const [localSearch, setLocalSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [type, setType] = useState('all');
  const [region, setRegion] = useState('all');
  const [page, setPage] = useState(1);

  const regions = useMemo(
    () => Array.from(new Set(rows.map((r) => r.region).filter(Boolean))).sort(),
    [rows],
  );

  const activeCount = useMemo(() => rows.filter((r) => r.profileStatus === 'Aktif').length, [rows]);
  const pendingVerifyCount = useMemo(
    () => rows.filter((r) => r.verificationStatus === 'Perlu Verifikasi').length,
    [rows],
  );
  const suspendedCount = useMemo(
    () => rows.filter((r) => r.profileStatus === 'Ditangguhkan').length,
    [rows],
  );

  const combinedQuery = localSearch.trim().toLowerCase();

  const filtered = useMemo(
    () =>
      rows.filter((row) => {
        if (status !== 'all' && row.profileStatus !== status) return false;
        if (type !== 'all' && row.investorType !== type) return false;
        if (region !== 'all' && row.region !== region) return false;
        if (combinedQuery) {
          const hay =
            `${row.handle} ${row.fullName} ${row.email} ${row.region} ${row.investorType}`.toLowerCase();
          if (!hay.includes(combinedQuery)) return false;
        }
        return true;
      }),
    [rows, status, type, region, combinedQuery],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const displayRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <>
      <OperationsSummary
        items={[
          {
            label: 'Total investor',
            value: loading ? <LoadingValue /> : formatCount(rows.length),
            icon: BriefcaseBusiness,
            tone: 'purple',
          },
          {
            label: 'Profil aktif',
            value: loading ? <LoadingValue /> : formatCount(activeCount),
            icon: CheckCircle2,
            tone: 'green',
          },
          {
            label: 'Perlu verifikasi',
            value: loading ? <LoadingValue /> : formatCount(pendingVerifyCount),
            icon: Clock3,
            tone: 'orange',
          },
          {
            label: 'Ditangguhkan',
            value: loading ? <LoadingValue /> : formatCount(suspendedCount),
            icon: ShieldBan,
            tone: 'orange',
          },
        ]}
      />

      <section
        className="admin-card admin-table-card"
        aria-label="Daftar Investor"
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
              placeholder="Cari nama investor atau email..."
            />
          </label>
          <select
            className="admin-select"
            aria-label="Filter status investor"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">Semua Status</option>
            <option value="Aktif">Aktif</option>
            <option value="Ditangguhkan">Ditangguhkan</option>
          </select>
          <select
            className="admin-select"
            aria-label="Filter tipe investor"
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">Semua Tipe Investor</option>
            <option value="Individu">Individu</option>
            <option value="Institusi">Institusi</option>
          </select>
          <select
            className="admin-select"
            aria-label="Filter wilayah investor"
            value={region}
            onChange={(e) => {
              setRegion(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">Semua Wilayah</option>
            {regions.map((item) => (
              <option
                key={item}
                value={item}
              >
                {item}
              </option>
            ))}
          </select>
          {(localSearch || status !== 'all' || type !== 'all' || region !== 'all') && (
            <button
              type="button"
              className="admin-btn-soft"
              onClick={() => {
                setLocalSearch('');
                setStatus('all');
                setType('all');
                setRegion('all');
                setPage(1);
              }}
            >
              <RotateCcw
                size={14}
                aria-hidden="true"
              />
              Reset Filter
            </button>
          )}
        </div>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Nama Investor</th>
                <th>Email</th>
                <th>Tipe Investor</th>
                <th>Wilayah</th>
                <th>Status Profil</th>
                <th>Verifikasi</th>
                <th>Bergabung</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody aria-busy={loading}>
              {loading ? (
                <LoadingTableRows columns={8} />
              ) : error ? (
                <tr>
                  <td
                    colSpan={8}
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
                    colSpan={8}
                    className="admin-empty-cell"
                  >
                    Tidak ada investor yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                displayRows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <div className="admin-cell-entity">
                        <EntityAvatar
                          name={row.fullName}
                          tone={row.avatarTone}
                        />
                        <div className="admin-cell-stack">
                          <strong>{row.handle}</strong>
                          <small>{row.fullName}</small>
                        </div>
                      </div>
                    </td>
                    <td className="admin-date-cell">{row.email}</td>
                    <td>{row.investorType}</td>
                    <td>{row.region}</td>
                    <td>
                      <StatusPill label={row.profileStatus} />
                    </td>
                    <td>
                      <StatusPill label={row.verificationStatus} />
                    </td>
                    <td className="admin-date-cell">{row.joinedAt}</td>
                    <td>
                      <div className="admin-row-actions">
                        <button
                          type="button"
                          className="admin-btn-xs-soft"
                          onClick={() => onOpenDetail(row)}
                        >
                          Lihat Detail
                        </button>
                        <button
                          type="button"
                          className="admin-btn-xs-primary"
                          onClick={() => onOpenModerate(row)}
                        >
                          {row.profileStatus === 'Ditangguhkan' ? 'Tinjau' : 'Moderasi'}
                        </button>
                      </div>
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
          pageSize={PAGE_SIZE}
          noun="investor"
          onPageChange={setPage}
        />
      </section>
    </>
  );
}

export function AdminProductsSection({
  rows,
  token,
  loading,
  error,
  onRetry,
  onOpenDetail,
  onOpenModerate,
}: {
  rows: ProductRow[];
  token?: string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onOpenDetail: (row: ProductRow) => void;
  onOpenModerate: (row: ProductRow) => void;
}) {
  const [localSearch, setLocalSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState('all');
  const [page, setPage] = useState(1);

  const categories = useMemo(
    () => Array.from(new Set(rows.map((r) => r.category).filter(Boolean))).sort(),
    [rows],
  );

  const publishedCount = useMemo(
    () => rows.filter((r) => r.status === 'Dipublikasikan').length,
    [rows],
  );
  const reviewCount = useMemo(
    () => rows.filter((r) => r.status === 'Perlu Peninjauan').length,
    [rows],
  );
  const rejectedCount = useMemo(() => rows.filter((r) => r.status === 'Ditolak').length, [rows]);

  const combinedQuery = localSearch.trim().toLowerCase();

  const filtered = useMemo(
    () =>
      rows.filter((row) => {
        if (status !== 'all' && row.status !== status) return false;
        if (category !== 'all' && row.category !== category) return false;
        if (combinedQuery) {
          const hay =
            `${row.name} ${row.sku} ${row.umkmName} ${row.umkmCode} ${row.category}`.toLowerCase();
          if (!hay.includes(combinedQuery)) return false;
        }
        return true;
      }),
    [rows, status, category, combinedQuery],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const displayRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <>
      <OperationsSummary
        items={[
          {
            label: 'Total produk',
            value: loading ? <LoadingValue /> : formatCount(rows.length),
            icon: Package,
            tone: 'purple',
          },
          {
            label: 'Dipublikasikan',
            value: loading ? <LoadingValue /> : formatCount(publishedCount),
            icon: CheckCircle2,
            tone: 'green',
          },
          {
            label: 'Perlu peninjauan',
            value: loading ? <LoadingValue /> : formatCount(reviewCount),
            icon: Clock3,
            tone: 'orange',
          },
          {
            label: 'Ditolak',
            value: loading ? <LoadingValue /> : formatCount(rejectedCount),
            icon: ShieldAlert,
            tone: 'orange',
          },
        ]}
      />

      <section
        className="admin-card admin-table-card"
        aria-label="Katalog Produk"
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
              placeholder="Cari nama produk, UMKM, atau SKU..."
            />
          </label>
          <select
            className="admin-select"
            aria-label="Filter status produk"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">Semua Status</option>
            <option value="Dipublikasikan">Dipublikasikan</option>
            <option value="Perlu Peninjauan">Perlu Peninjauan</option>
            <option value="Ditolak">Ditolak</option>
          </select>
          <select
            className="admin-select"
            aria-label="Filter kategori produk"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">Semua Kategori</option>
            {categories.map((item) => (
              <option
                key={item}
                value={item}
              >
                {item}
              </option>
            ))}
          </select>
          {(localSearch || status !== 'all' || category !== 'all') && (
            <button
              type="button"
              className="admin-btn-soft"
              onClick={() => {
                setLocalSearch('');
                setStatus('all');
                setCategory('all');
                setPage(1);
              }}
            >
              <RotateCcw
                size={14}
                aria-hidden="true"
              />
              Reset Filter
            </button>
          )}
        </div>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Produk</th>
                <th>Kategori</th>
                <th>Pemilik UMKM</th>
                <th>Status</th>
                <th>Ditinjau</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody aria-busy={loading}>
              {loading ? (
                <LoadingTableRows columns={6} />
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
                    Tidak ada produk yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                displayRows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <div className="admin-cell-entity">
                        <AdminEntityPhoto
                          kind="product"
                          imageID={row.imageId}
                          name={row.name}
                          token={token}
                        />
                        <div className="admin-cell-stack">
                          <strong>{row.name}</strong>
                          <small>{row.sku}</small>
                        </div>
                      </div>
                    </td>
                    <td>{row.category}</td>
                    <td>
                      <div className="admin-cell-stack">
                        <strong>{row.umkmName}</strong>
                        <small>{row.umkmCode}</small>
                      </div>
                    </td>
                    <td>
                      <StatusPill label={row.status} />
                    </td>
                    <td className="admin-date-cell">{row.reviewedAt}</td>
                    <td>
                      <div className="admin-row-actions">
                        <button
                          type="button"
                          className="admin-btn-xs-soft"
                          onClick={() => onOpenDetail(row)}
                        >
                          Lihat Detail
                        </button>
                        {row.status === 'Ditolak' ? (
                          <button
                            type="button"
                            className="admin-btn-xs-danger"
                            onClick={() => onOpenModerate(row)}
                          >
                            Lihat Alasan
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="admin-btn-xs-primary"
                            onClick={() => onOpenModerate(row)}
                          >
                            {row.status === 'Perlu Peninjauan' ? 'Moderasi' : 'Tinjau Ulang'}
                          </button>
                        )}
                      </div>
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
          pageSize={PAGE_SIZE}
          noun="produk"
          onPageChange={setPage}
        />
      </section>
    </>
  );
}

export function AdminPartnershipsSection({
  token,
  umkmPhotoMap,
  rows,
  loading,
  error,
  onRetry,
  onOpenDetail,
  onOpenReview,
}: {
  token?: string;
  umkmPhotoMap?: Record<string, string | null | undefined>;
  rows: PartnershipRow[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onOpenDetail: (row: PartnershipRow) => void;
  onOpenReview: (row: PartnershipRow) => void;
}) {
  const [localSearch, setLocalSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [type, setType] = useState('all');
  const [page, setPage] = useState(1);

  const partnershipTypes = useMemo(
    () => Array.from(new Set(rows.map((r) => r.partnershipType).filter(Boolean))).sort(),
    [rows],
  );

  const activeCount = useMemo(() => rows.filter((r) => r.status === 'Aktif').length, [rows]);
  const processCount = useMemo(
    () => rows.filter((r) => r.status === 'Dalam Proses').length,
    [rows],
  );
  const issueCount = useMemo(
    () => rows.filter((r) => r.status === 'Bermasalah' || r.flagType !== 'none').length,
    [rows],
  );

  const combinedQuery = localSearch.trim().toLowerCase();

  const filtered = useMemo(
    () =>
      rows.filter((row) => {
        if (status !== 'all' && row.status !== status) return false;
        if (type !== 'all' && row.partnershipType !== type) return false;
        if (combinedQuery) {
          const hay =
            `${row.code} ${row.umkmName} ${row.partnerName} ${row.partnershipType} ${row.flagLabel}`.toLowerCase();
          if (!hay.includes(combinedQuery)) return false;
        }
        return true;
      }),
    [rows, status, type, combinedQuery],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const displayRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <>
      <OperationsSummary
        items={[
          {
            label: 'Total kemitraan',
            value: loading ? <LoadingValue /> : formatCount(rows.length),
            icon: Handshake,
            tone: 'purple',
          },
          {
            label: 'Kemitraan aktif',
            value: loading ? <LoadingValue /> : formatCount(activeCount),
            icon: CheckCircle2,
            tone: 'green',
          },
          {
            label: 'Dalam proses',
            value: loading ? <LoadingValue /> : formatCount(processCount),
            icon: Clock3,
            tone: 'purple',
          },
          {
            label: 'Perlu perhatian',
            value: loading ? <LoadingValue /> : formatCount(issueCount),
            icon: AlertTriangle,
            tone: 'orange',
          },
        ]}
      />

      <section
        className="admin-card admin-table-card"
        aria-label="Monitoring Kemitraan"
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
              placeholder="Cari nama UMKM/mitra, atau ID kemitraan..."
            />
          </label>
          <select
            className="admin-select"
            aria-label="Filter status kemitraan"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">Semua Status</option>
            <option value="Aktif">Aktif</option>
            <option value="Dalam Proses">Dalam Proses</option>
            <option value="Bermasalah">Bermasalah</option>
            <option value="Selesai">Selesai</option>
          </select>
          <select
            className="admin-select"
            aria-label="Filter tipe kemitraan"
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">Semua Tipe</option>
            {partnershipTypes.map((item) => (
              <option
                key={item}
                value={item}
              >
                {item}
              </option>
            ))}
          </select>
          {(localSearch || status !== 'all' || type !== 'all') && (
            <button
              type="button"
              className="admin-btn-soft"
              onClick={() => {
                setLocalSearch('');
                setStatus('all');
                setType('all');
                setPage(1);
              }}
            >
              <RotateCcw
                size={14}
                aria-hidden="true"
              />
              Reset Filter
            </button>
          )}
        </div>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>ID Kemitraan</th>
                <th>UMKM</th>
                <th>Mitra UMKM</th>
                <th>Tipe Kemitraan</th>
                <th>Status</th>
                <th>Isu / Flag</th>
                <th>Terakhir Diperbarui</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody aria-busy={loading}>
              {loading ? (
                <LoadingTableRows columns={8} />
              ) : error ? (
                <tr>
                  <td
                    colSpan={8}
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
                    colSpan={8}
                    className="admin-empty-cell"
                  >
                    Tidak ada kemitraan yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                displayRows.map((row) => (
                  <tr key={row.id}>
                    <td className="admin-code-cell">{row.code}</td>
                    <td>
                      <div className="admin-cell-entity">
                        <AdminEntityPhoto
                          kind="profile"
                          imageID={umkmPhotoMap?.[row.umkmName.trim().toLowerCase()]}
                          name={row.umkmName}
                          token={token}
                        />
                        <strong>{row.umkmName}</strong>
                      </div>
                    </td>
                    <td>
                      <div className="admin-cell-entity">
                        <AdminEntityPhoto
                          kind="profile"
                          imageID={umkmPhotoMap?.[row.partnerName.trim().toLowerCase()]}
                          name={row.partnerName}
                          token={token}
                        />
                        <span>{row.partnerName}</span>
                      </div>
                    </td>
                    <td>{row.partnershipType}</td>
                    <td>
                      <StatusPill label={row.status} />
                    </td>
                    <td>
                      {row.flagType === 'review' ? (
                        <StatusPill
                          label={row.flagLabel}
                          tone="red"
                          icon="flag"
                        />
                      ) : row.flagType === 'complaint' ? (
                        <span style={{ color: '#453c6c', fontWeight: 650, fontSize: '0.78rem' }}>
                          {row.flagLabel}
                        </span>
                      ) : (
                        <span style={{ color: '#8a82a8' }}>–</span>
                      )}
                    </td>
                    <td className="admin-date-cell">{row.updatedAt}</td>
                    <td>
                      {row.status === 'Dalam Proses' || row.status === 'Bermasalah' ? (
                        <button
                          type="button"
                          className="admin-btn-xs-primary"
                          onClick={() => onOpenReview(row)}
                        >
                          Tinjau
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="admin-btn-xs-soft"
                          onClick={() => onOpenDetail(row)}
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
          pageSize={PAGE_SIZE}
          noun="kemitraan"
          onPageChange={setPage}
        />
      </section>
    </>
  );
}

export function AdminExpansionsSection({
  token,
  umkmPhotoMap,
  rows,
  loading,
  error,
  onRetry,
  onOpenDetail,
  onOpenAction,
}: {
  token?: string;
  umkmPhotoMap?: Record<string, string | null | undefined>;
  rows: ExpansionRow[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onOpenDetail: (row: ExpansionRow) => void;
  onOpenAction: (row: ExpansionRow) => void;
}) {
  const [localSearch, setLocalSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [sector, setSector] = useState('all');
  const [page, setPage] = useState(1);

  const sectors = useMemo(
    () => Array.from(new Set(rows.map((r) => r.sector).filter(Boolean))).sort(),
    [rows],
  );

  const approvedCount = useMemo(
    () => rows.filter((r) => r.reviewStatus === 'Disetujui').length,
    [rows],
  );
  const reviewCount = useMemo(
    () => rows.filter((r) => r.reviewStatus === 'Dalam Review').length,
    [rows],
  );
  const revisionCount = useMemo(
    () =>
      rows.filter((r) => r.reviewStatus === 'Perlu Revisi' || r.reviewStatus === 'Ditolak').length,
    [rows],
  );

  const combinedQuery = localSearch.trim().toLowerCase();

  const filtered = useMemo(
    () =>
      rows.filter((row) => {
        if (status !== 'all' && row.reviewStatus !== status) return false;
        if (sector !== 'all' && row.sector !== sector) return false;
        if (combinedQuery) {
          const hay =
            `${row.title} ${row.code} ${row.umkmName} ${row.umkmCode} ${row.targetRegion} ${row.sector}`.toLowerCase();
          if (!hay.includes(combinedQuery)) return false;
        }
        return true;
      }),
    [rows, status, sector, combinedQuery],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const displayRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <>
      <OperationsSummary
        items={[
          {
            label: 'Total peluang',
            value: loading ? <LoadingValue /> : formatCount(rows.length),
            icon: TrendingUp,
            tone: 'purple',
          },
          {
            label: 'Disetujui',
            value: loading ? <LoadingValue /> : formatCount(approvedCount),
            icon: CheckCircle2,
            tone: 'green',
          },
          {
            label: 'Dalam review',
            value: loading ? <LoadingValue /> : formatCount(reviewCount),
            icon: Clock3,
            tone: 'purple',
          },
          {
            label: 'Revisi / ditolak',
            value: loading ? <LoadingValue /> : formatCount(revisionCount),
            icon: AlertTriangle,
            tone: 'orange',
          },
        ]}
      />

      <section
        className="admin-card admin-table-card"
        aria-label="Peluang Ekspansi"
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
              placeholder="Cari judul peluang, UMKM, atau wilayah..."
            />
          </label>
          <select
            className="admin-select"
            aria-label="Filter status review ekspansi"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">Semua Status</option>
            <option value="Disetujui">Disetujui</option>
            <option value="Dalam Review">Dalam Review</option>
            <option value="Perlu Revisi">Perlu Revisi</option>
            <option value="Ditolak">Ditolak</option>
          </select>
          <select
            className="admin-select"
            aria-label="Filter sektor ekspansi"
            value={sector}
            onChange={(e) => {
              setSector(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">Semua Sektor</option>
            {sectors.map((item) => (
              <option
                key={item}
                value={item}
              >
                {item}
              </option>
            ))}
          </select>
          {(localSearch || status !== 'all' || sector !== 'all') && (
            <button
              type="button"
              className="admin-btn-soft"
              onClick={() => {
                setLocalSearch('');
                setStatus('all');
                setSector('all');
                setPage(1);
              }}
            >
              <RotateCcw
                size={14}
                aria-hidden="true"
              />
              Reset Filter
            </button>
          )}
        </div>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Judul Peluang Ekspansi</th>
                <th>UMKM Pengaju</th>
                <th>Sektor</th>
                <th>Wilayah Target</th>
                <th>Status Review</th>
                <th>Diajukan</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody aria-busy={loading}>
              {loading ? (
                <LoadingTableRows columns={7} />
              ) : error ? (
                <tr>
                  <td
                    colSpan={7}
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
                    colSpan={7}
                    className="admin-empty-cell"
                  >
                    Tidak ada peluang ekspansi yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                displayRows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <div className="admin-cell-stack">
                        <strong>{row.title}</strong>
                        <small>{row.code}</small>
                      </div>
                    </td>
                    <td>
                      <div className="admin-cell-entity">
                        <AdminEntityPhoto
                          kind="profile"
                          imageID={
                            umkmPhotoMap?.[row.umkmCode] ??
                            umkmPhotoMap?.[row.umkmName.trim().toLowerCase()]
                          }
                          name={row.umkmName}
                          token={token}
                        />
                        <div className="admin-cell-stack">
                          <strong>{row.umkmName}</strong>
                          <small>{row.umkmCode}</small>
                        </div>
                      </div>
                    </td>
                    <td>{row.sector}</td>
                    <td>{row.targetRegion}</td>
                    <td>
                      <StatusPill label={row.reviewStatus} />
                    </td>
                    <td className="admin-date-cell">{row.submittedAt}</td>
                    <td>
                      <div className="admin-row-actions">
                        <button
                          type="button"
                          className="admin-btn-xs-soft"
                          onClick={() => onOpenDetail(row)}
                        >
                          Lihat Detail
                        </button>
                        {row.reviewStatus === 'Disetujui' && (
                          <button
                            type="button"
                            className="admin-btn-xs-primary"
                            onClick={() => onOpenAction(row)}
                          >
                            Publikasikan
                          </button>
                        )}
                        {row.reviewStatus === 'Dalam Review' && (
                          <button
                            type="button"
                            className="admin-btn-xs-primary"
                            onClick={() => onOpenAction(row)}
                          >
                            Tinjau
                          </button>
                        )}
                        {row.reviewStatus === 'Perlu Revisi' && (
                          <button
                            type="button"
                            className="admin-btn-xs-danger"
                            onClick={() => onOpenAction(row)}
                          >
                            Minta Revisi
                          </button>
                        )}
                        {row.reviewStatus === 'Ditolak' && (
                          <button
                            type="button"
                            className="admin-btn-xs-danger"
                            onClick={() => onOpenAction(row)}
                          >
                            Lihat Alasan
                          </button>
                        )}
                      </div>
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
          pageSize={PAGE_SIZE}
          noun="peluang ekspansi"
          onPageChange={setPage}
        />
      </section>
    </>
  );
}
