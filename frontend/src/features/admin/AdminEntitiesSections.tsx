import { useMemo, useState } from 'react';
import { Filter, Plus, Search } from 'lucide-react';
import { CatalogImage } from '../../shared/components/Media';
import type { ExpansionRow, InvestorRow, PartnershipRow, ProductRow, UmkmRow } from './admin-data';
import {
  AdminPagination,
  EntityAvatar,
  StatusPill,
  useResponsivePageSize,
} from './AdminUiPrimitives';

function useSelection(ids: string[]) {
  const [selected, setSelected] = useState<string[]>([]);
  const allChecked = ids.length > 0 && ids.every((id) => selected.includes(id));
  function toggleAll() {
    setSelected(allChecked ? [] : ids);
  }
  function toggleOne(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }
  return { selected, allChecked, toggleAll, toggleOne };
}

export function AdminUmkmSection({
  rows,
  globalSearch,
  loading,
  error,
  onRetry,
  onOpenDetail,
  onOpenModerate,
  onAddNote,
}: {
  rows: UmkmRow[];
  globalSearch: string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onOpenDetail: (row: UmkmRow) => void;
  onOpenModerate: (row: UmkmRow) => void;
  onAddNote: () => void;
}) {
  const [localSearch, setLocalSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState('all');
  const [region, setRegion] = useState('all');
  const [page, setPage] = useState(1);
  const pageSize = useResponsivePageSize(60);

  const categories = useMemo(
    () => Array.from(new Set(rows.map((r) => r.category).filter(Boolean))).sort(),
    [rows],
  );
  const regions = useMemo(
    () => Array.from(new Set(rows.map((r) => r.region).filter(Boolean))).sort(),
    [rows],
  );

  const combinedQuery = (localSearch || globalSearch).trim().toLowerCase();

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

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const displayRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const { selected, allChecked, toggleAll, toggleOne } = useSelection(displayRows.map((r) => r.id));

  return (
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
          onClick={onAddNote}
        >
          <Plus
            size={14}
            aria-hidden="true"
          />
          Tambah Catatan
        </button>
      </div>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox"
                  aria-label="Pilih semua UMKM"
                  checked={allChecked}
                  onChange={toggleAll}
                />
              </th>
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
          <tbody>
            {loading ? (
              <tr>
                <td
                  colSpan={9}
                  className="admin-empty-cell"
                >
                  Memuat data UMKM dari server…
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
                  Tidak ada UMKM yang sesuai dengan filter.
                </td>
              </tr>
            ) : (
              displayRows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Pilih ${row.name}`}
                      checked={selected.includes(row.id)}
                      onChange={() => toggleOne(row.id)}
                    />
                  </td>
                  <td>
                    <div className="admin-cell-entity">
                      <EntityAvatar
                        name={row.name}
                        tone={row.avatarTone}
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
        pageSize={pageSize}
        noun="UMKM"
        onPageChange={setPage}
      />
    </section>
  );
}

export function AdminInvestorSection({
  rows,
  globalSearch,
  loading,
  error,
  onRetry,
  onOpenDetail,
  onOpenModerate,
  onAddNote,
}: {
  rows: InvestorRow[];
  globalSearch: string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onOpenDetail: (row: InvestorRow) => void;
  onOpenModerate: (row: InvestorRow) => void;
  onAddNote: () => void;
}) {
  const [localSearch, setLocalSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [type, setType] = useState('all');
  const [region, setRegion] = useState('all');
  const [page, setPage] = useState(1);
  const pageSize = useResponsivePageSize(60);

  const regions = useMemo(
    () => Array.from(new Set(rows.map((r) => r.region).filter(Boolean))).sort(),
    [rows],
  );

  const combinedQuery = (localSearch || globalSearch).trim().toLowerCase();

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

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const displayRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const { selected, allChecked, toggleAll, toggleOne } = useSelection(displayRows.map((r) => r.id));

  return (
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
          onClick={onAddNote}
        >
          <Plus
            size={14}
            aria-hidden="true"
          />
          Tambah Catatan
        </button>
      </div>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox"
                  aria-label="Pilih semua investor"
                  checked={allChecked}
                  onChange={toggleAll}
                />
              </th>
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
          <tbody>
            {loading ? (
              <tr>
                <td
                  colSpan={9}
                  className="admin-empty-cell"
                >
                  Memuat data investor dari server…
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
                  Tidak ada investor yang sesuai dengan filter.
                </td>
              </tr>
            ) : (
              displayRows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Pilih ${row.handle}`}
                      checked={selected.includes(row.id)}
                      onChange={() => toggleOne(row.id)}
                    />
                  </td>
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
        pageSize={pageSize}
        noun="investor"
        onPageChange={setPage}
      />
    </section>
  );
}

export function AdminProductsSection({
  rows,
  globalSearch,
  token,
  loading,
  error,
  onRetry,
  onOpenDetail,
  onOpenModerate,
  onAddNote,
}: {
  rows: ProductRow[];
  globalSearch: string;
  token?: string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onOpenDetail: (row: ProductRow) => void;
  onOpenModerate: (row: ProductRow) => void;
  onAddNote: () => void;
}) {
  const [localSearch, setLocalSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState('all');
  const [page, setPage] = useState(1);
  const pageSize = useResponsivePageSize(63);

  const categories = useMemo(
    () => Array.from(new Set(rows.map((r) => r.category).filter(Boolean))).sort(),
    [rows],
  );

  const combinedQuery = (localSearch || globalSearch).trim().toLowerCase();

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

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const displayRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const { selected, allChecked, toggleAll, toggleOne } = useSelection(displayRows.map((r) => r.id));

  return (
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
          onClick={onAddNote}
        >
          <Plus
            size={14}
            aria-hidden="true"
          />
          Tambah Catatan
        </button>
      </div>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox"
                  aria-label="Pilih semua produk"
                  checked={allChecked}
                  onChange={toggleAll}
                />
              </th>
              <th>Produk</th>
              <th>Kategori</th>
              <th>Pemilik UMKM</th>
              <th>Status</th>
              <th>Ditinjau</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td
                  colSpan={7}
                  className="admin-empty-cell"
                >
                  Memuat katalog produk dari server…
                </td>
              </tr>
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
                  Tidak ada produk yang sesuai dengan filter.
                </td>
              </tr>
            ) : (
              displayRows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Pilih ${row.name}`}
                      checked={selected.includes(row.id)}
                      onChange={() => toggleOne(row.id)}
                    />
                  </td>
                  <td>
                    <div className="admin-cell-entity">
                      <CatalogImage
                        kind="product"
                        imageID={row.imageId}
                        token={token}
                        className="admin-thumb"
                        fallback={
                          <img
                            className="admin-thumb"
                            src={row.image}
                            alt=""
                            loading="lazy"
                          />
                        }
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
        pageSize={pageSize}
        noun="produk"
        onPageChange={setPage}
      />
    </section>
  );
}

export function AdminPartnershipsSection({
  rows,
  globalSearch,
  loading,
  error,
  onRetry,
  onOpenDetail,
  onOpenReview,
  onAddNote,
}: {
  rows: PartnershipRow[];
  globalSearch: string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onOpenDetail: (row: PartnershipRow) => void;
  onOpenReview: (row: PartnershipRow) => void;
  onAddNote: () => void;
}) {
  const [localSearch, setLocalSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [type, setType] = useState('all');
  const [page, setPage] = useState(1);
  const pageSize = useResponsivePageSize(52);

  const partnershipTypes = useMemo(
    () => Array.from(new Set(rows.map((r) => r.partnershipType).filter(Boolean))).sort(),
    [rows],
  );

  const combinedQuery = (localSearch || globalSearch).trim().toLowerCase();

  const filtered = useMemo(
    () =>
      rows.filter((row) => {
        if (status !== 'all' && row.status !== status) return false;
        if (type !== 'all' && row.partnershipType !== type) return false;
        if (combinedQuery) {
          const hay =
            `${row.code} ${row.umkmName} ${row.investorHandle} ${row.partnershipType} ${row.flagLabel}`.toLowerCase();
          if (!hay.includes(combinedQuery)) return false;
        }
        return true;
      }),
    [rows, status, type, combinedQuery],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const displayRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const { selected, allChecked, toggleAll, toggleOne } = useSelection(displayRows.map((r) => r.id));

  return (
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
            placeholder="Cari nama UMKM/investor, atau ID kemitraan..."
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
          onClick={onAddNote}
        >
          <Plus
            size={14}
            aria-hidden="true"
          />
          Tambah Catatan
        </button>
      </div>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox"
                  aria-label="Pilih semua kemitraan"
                  checked={allChecked}
                  onChange={toggleAll}
                />
              </th>
              <th>ID Kemitraan</th>
              <th>UMKM</th>
              <th>Investor</th>
              <th>Tipe Kemitraan</th>
              <th>Status</th>
              <th>Isu / Flag</th>
              <th>Terakhir Diperbarui</th>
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
                  Memuat data kemitraan dari server…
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
                  Tidak ada kemitraan yang sesuai dengan filter.
                </td>
              </tr>
            ) : (
              displayRows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Pilih ${row.code}`}
                      checked={selected.includes(row.id)}
                      onChange={() => toggleOne(row.id)}
                    />
                  </td>
                  <td className="admin-code-cell">{row.code}</td>
                  <td>
                    <strong>{row.umkmName}</strong>
                  </td>
                  <td>{row.investorHandle}</td>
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
        pageSize={pageSize}
        noun="kemitraan"
        onPageChange={setPage}
      />
    </section>
  );
}

export function AdminExpansionsSection({
  rows,
  globalSearch,
  loading,
  error,
  onRetry,
  onOpenDetail,
  onOpenAction,
  onAddExpansion,
}: {
  rows: ExpansionRow[];
  globalSearch: string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onOpenDetail: (row: ExpansionRow) => void;
  onOpenAction: (row: ExpansionRow) => void;
  onAddExpansion: () => void;
}) {
  const [localSearch, setLocalSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [sector, setSector] = useState('all');
  const [page, setPage] = useState(1);
  const pageSize = useResponsivePageSize(60);

  const sectors = useMemo(
    () => Array.from(new Set(rows.map((r) => r.sector).filter(Boolean))).sort(),
    [rows],
  );

  const combinedQuery = (localSearch || globalSearch).trim().toLowerCase();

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

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const displayRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const { selected, allChecked, toggleAll, toggleOne } = useSelection(displayRows.map((r) => r.id));

  return (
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
            placeholder="Cari nomor peluang, subjek, atau pengaju..."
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
          onClick={onAddExpansion}
        >
          <Plus
            size={14}
            aria-hidden="true"
          />
          Tambah Peluang
        </button>
      </div>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox"
                  aria-label="Pilih semua peluang ekspansi"
                  checked={allChecked}
                  onChange={toggleAll}
                />
              </th>
              <th>Judul Peluang Ekspansi</th>
              <th>UMKM Pengaju</th>
              <th>Sektor</th>
              <th>Wilayah Target</th>
              <th>Status Review</th>
              <th>Diajukan</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td
                  colSpan={8}
                  className="admin-empty-cell"
                >
                  Memuat peluang ekspansi dari server…
                </td>
              </tr>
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
                  Tidak ada peluang ekspansi yang sesuai dengan filter.
                </td>
              </tr>
            ) : (
              displayRows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Pilih ${row.title}`}
                      checked={selected.includes(row.id)}
                      onChange={() => toggleOne(row.id)}
                    />
                  </td>
                  <td>
                    <div className="admin-cell-stack">
                      <strong>{row.title}</strong>
                      <small>{row.code}</small>
                    </div>
                  </td>
                  <td>
                    <div className="admin-cell-stack">
                      <strong>{row.umkmName}</strong>
                      <small>{row.umkmCode}</small>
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
        pageSize={pageSize}
        noun="peluang ekspansi"
        onPageChange={setPage}
      />
    </section>
  );
}
