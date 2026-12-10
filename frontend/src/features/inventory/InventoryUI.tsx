import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Package } from 'lucide-react';
import { CatalogImage } from '../../shared/components/Media';
import { categoryLabel } from '../../shared/lib/categories';
import { quantityFormat, type StockBatch } from './inventory-data';

export const inventoryPageSize = 10;
export function InventoryProduct({ batch, token }: { batch: StockBatch; token: string }) {
  return (
    <span className="inventory-product">
      <CatalogImage
        kind="product"
        imageID={batch.image_id}
        token={token}
        className="inventory-product-photo"
        fallback={
          <Package
            size={18}
            aria-hidden="true"
          />
        }
      />
      <span>
        <strong>{batch.product_name}</strong>
        <small>{batch.category ? categoryLabel(batch.category) : batch.unit}</small>
      </span>
    </span>
  );
}
export function InventoryBadge({
  tone = 'neutral',
  children,
}: {
  tone?: string;
  children: ReactNode;
}) {
  return (
    <span
      className="inventory-badge"
      data-tone={tone}
    >
      <span aria-hidden="true" />
      {children}
    </span>
  );
}
export function InventoryPager({
  page,
  total,
  onChange,
}: {
  page: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / inventoryPageSize));
  const current = Math.min(page, pages);
  return (
    <footer className="inventory-pager">
      <span>
        {total
          ? `Menampilkan ${quantityFormat.format((current - 1) * inventoryPageSize + 1)}–${quantityFormat.format(Math.min(current * inventoryPageSize, total))} dari ${quantityFormat.format(total)} data`
          : 'Belum ada data'}
      </span>
      {total > 0 && (
        <nav aria-label="Halaman tabel">
          <button
            type="button"
            aria-label="Halaman sebelumnya"
            disabled={current === 1}
            onClick={() => onChange(current - 1)}
          >
            <ChevronLeft size={16} />
          </button>
          {Array.from({ length: pages }, (_, i) => i + 1)
            .filter((p) => p === 1 || p === pages || Math.abs(p - current) <= 1)
            .map((p, i, visible) => (
              <span key={p}>
                {i > 0 && p - visible[i - 1] > 1 && <span className="inventory-page-gap">…</span>}
                <button
                  type="button"
                  aria-current={p === current ? 'page' : undefined}
                  aria-label={`Halaman ${p}`}
                  onClick={() => onChange(p)}
                >
                  {p}
                </button>
              </span>
            ))}
          <button
            type="button"
            aria-label="Halaman berikutnya"
            disabled={current === pages}
            onClick={() => onChange(current + 1)}
          >
            <ChevronRight size={16} />
          </button>
        </nav>
      )}
    </footer>
  );
}
export function InventoryEmpty({ children }: { children: ReactNode }) {
  return <div className="inventory-empty">{children}</div>;
}
