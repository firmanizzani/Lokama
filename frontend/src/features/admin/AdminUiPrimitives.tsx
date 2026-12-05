import { type ReactNode, useEffect, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Flag, Package, Store, X } from 'lucide-react';

import { CatalogImage } from '../../shared/components/Media';

export type PillTone = 'green' | 'blue' | 'amber' | 'red' | 'purple' | 'indigo' | 'muted';

const STATUS_TONE_MAP: Record<string, PillTone> = {
  Aktif: 'green',
  Terverifikasi: 'green',
  Dipublikasikan: 'green',
  Selesai: 'green',
  Disetujui: 'green',
  Ditinjau: 'green',
  Ada: 'green',
  Baru: 'blue',
  'Dalam Proses': 'blue',
  'Dalam Review': 'blue',
  'Perlu Verifikasi': 'amber',
  'Perlu Peninjauan': 'amber',
  'Perlu Revisi': 'amber',
  Diproses: 'amber',
  Ditangguhkan: 'red',
  Ditolak: 'red',
  Bermasalah: 'red',
  'Menunggu Respon': 'red',
  'Perlu Tinjauan': 'red',
  'Spam Listing': 'purple',
  'Konten Menyesatkan': 'purple',
  'Pelanggaran Hak Cipta': 'purple',
  'Super Admin': 'purple',
  'Penyalahgunaan Akun': 'indigo',
  'Tidak Ada': 'muted',
};

export function StatusPill({
  label,
  tone,
  icon,
}: {
  label: string;
  tone?: PillTone;
  icon?: 'check' | 'flag';
}) {
  const resolved = tone ?? STATUS_TONE_MAP[label] ?? 'muted';
  return (
    <span className={`admin-pill ${resolved}`}>
      {icon === 'check' && (
        <Check
          size={11}
          strokeWidth={3}
          aria-hidden="true"
        />
      )}
      {icon === 'flag' && (
        <Flag
          size={11}
          aria-hidden="true"
        />
      )}
      {label}
    </span>
  );
}

export function EntityAvatar({
  name,
  tone = 'indigo',
  size = 'md',
}: {
  name: string;
  tone?: 'indigo' | 'violet' | 'amber' | 'emerald';
  size?: 'sm' | 'md';
}) {
  const cleaned = name.replace(/^inv_/i, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? (parts[0][0] + parts[1][0]).toUpperCase()
      : cleaned.slice(0, 2).toUpperCase();
  return (
    <span
      className={size === 'sm' ? `admin-avatar sm ${tone}` : `admin-avatar ${tone}`}
      aria-hidden="true"
    >
      {initials || 'LK'}
    </span>
  );
}

export function AdminEntityPhoto({
  kind,
  imageID,
  name,
  token,
  detail = false,
}: {
  kind: 'profile' | 'product';
  imageID?: string | null;
  name: string;
  token?: string;
  detail?: boolean;
}) {
  const Icon = kind === 'profile' ? Store : Package;
  const label = kind === 'profile' ? 'Foto kedai' : 'Foto produk';
  return (
    <CatalogImage
      kind={kind}
      imageID={imageID}
      token={token}
      className={detail ? 'admin-thumb admin-thumb-detail' : 'admin-thumb'}
      alt={`${label} ${name}`}
      fallback={
        <span
          className="admin-photo-empty"
          role="img"
          aria-label={`${label} ${name} belum tersedia`}
          title={`${label} belum tersedia`}
        >
          <Icon size={detail ? 30 : 19} aria-hidden="true" />
        </span>
      }
    />
  );
}

export function useResponsivePageSize(rowHeight = 59) {
  const compute = () => {
    if (typeof window === 'undefined') return 8;
    const chromeOffset = window.innerWidth <= 760 ? 350 : 300;
    const available = Math.max(240, window.innerHeight - chromeOffset);
    return Math.max(4, Math.min(20, Math.floor(available / rowHeight)));
  };

  const [pageSize, setPageSize] = useState(compute);

  useEffect(() => {
    const handleResize = () => setPageSize(compute());
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [rowHeight]);

  return pageSize;
}

export function AdminPagination({
  page,
  totalPages,
  displayTotal,
  showingCount,
  pageSize,
  noun,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  displayTotal: number;
  showingCount: number;
  pageSize: number;
  noun: string;
  onPageChange: (nextPage: number) => void;
}) {
  const safeTotalPages = Math.max(1, totalPages);
  const safePage = Math.min(Math.max(1, page), safeTotalPages);
  const start = showingCount === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = showingCount === 0 ? 0 : Math.min(displayTotal, start + showingCount - 1);
  const formattedTotal = new Intl.NumberFormat('id-ID').format(displayTotal);

  const windowSize = Math.min(5, safeTotalPages);
  const windowStart = Math.max(1, Math.min(safePage - 2, safeTotalPages - windowSize + 1));
  const visiblePages = Array.from({ length: windowSize }, (_, index) => windowStart + index);

  return (
    <div className="admin-pagination">
      <span>
        Menampilkan {start}–{end} dari {formattedTotal} {noun}
      </span>
      <div
        className="admin-page-controls"
        role="navigation"
        aria-label="Navigasi halaman tabel"
      >
        <button
          type="button"
          className="admin-page-btn"
          aria-label="Halaman sebelumnya"
          disabled={safePage <= 1}
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
        >
          <ChevronLeft
            size={14}
            aria-hidden="true"
          />
        </button>
        {visiblePages.map((item) => (
          <button
            key={item}
            type="button"
            className={safePage === item ? 'admin-page-btn active' : 'admin-page-btn'}
            aria-current={safePage === item ? 'page' : undefined}
            onClick={() => onPageChange(item)}
          >
            {item}
          </button>
        ))}
        <button
          type="button"
          className="admin-page-btn"
          aria-label="Halaman berikutnya"
          disabled={safePage >= safeTotalPages}
          onClick={() => onPageChange(Math.min(safeTotalPages, safePage + 1))}
        >
          <ChevronRight
            size={14}
            aria-hidden="true"
          />
        </button>
      </div>
    </div>
  );
}

export function AdminModal({
  title,
  subtitle,
  onClose,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="admin-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="admin-modal">
        <div className="admin-modal-head">
          <div>
            <h3>{title}</h3>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button
            type="button"
            className="admin-circle-btn"
            aria-label="Tutup dialog"
            onClick={onClose}
          >
            <X
              size={16}
              aria-hidden="true"
            />
          </button>
        </div>
        <div className="admin-modal-body">{children}</div>
        {footer && <div className="admin-modal-footer">{footer}</div>}
      </div>
    </div>
  );
}
