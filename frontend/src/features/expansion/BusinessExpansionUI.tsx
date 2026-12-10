import type { ReactNode } from 'react';
import { Info, Rocket, type LucideIcon } from 'lucide-react';
import { CatalogImage } from '../../shared/components/Media';

export function ExpansionSimulationNotice() {
  return (
    <div
      className="business-expansion-notice"
      role="note"
    >
      <Info
        size={18}
        aria-hidden="true"
      />
      <p>Penjajakan modal dilakukan dalam mode simulasi, tanpa transaksi investasi nyata.</p>
    </div>
  );
}
export function ExpansionBadge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: string;
}) {
  return (
    <span
      className="business-expansion-badge"
      data-tone={tone}
    >
      {children}
    </span>
  );
}
export function ExpansionMetrics({
  items,
}: {
  items: { label: string; value?: ReactNode; icon: LucideIcon; note?: string }[];
}) {
  return (
    <dl className="business-expansion-metrics report-metrics">
      {items.map(({ label, value, icon: Icon, note }) => (
        <div key={label}>
          <span className="report-metric-icon">
            <Icon
              size={23}
              aria-hidden="true"
            />
          </span>
          <div>
            <dt>{label}</dt>
            <dd>{value ?? '—'}</dd>
            {note && <small>{note}</small>}
          </div>
        </div>
      ))}
    </dl>
  );
}
export function ExpansionPlanImage({ imageID, token }: { imageID?: string | null; token: string }) {
  return (
    <CatalogImage
      kind="profile"
      imageID={imageID}
      token={token}
      className="business-expansion-photo"
      fallback={
        <Rocket
          size={25}
          aria-hidden="true"
        />
      }
    />
  );
}
