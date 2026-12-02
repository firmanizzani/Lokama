import { type ReactNode } from 'react';
import { type LucideIcon } from 'lucide-react';

export function OperationsSummary({
  items,
}: {
  items: {
    label: string;
    value?: ReactNode;
    icon: LucideIcon;
    tone?: 'green' | 'orange' | 'purple';
  }[];
}) {
  return (
    <dl
      className="operations-summary"
      aria-label="Ringkasan operasional"
    >
      {items.map(({ label, value, icon: Icon, tone }) => (
        <div
          key={label}
          data-tone={tone}
        >
          <dt>
            <Icon
              size={17}
              aria-hidden="true"
            />
            {label}
          </dt>
          <dd>{value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  );
}

export function OperationsStatus({
  tone,
  children,
}: {
  tone: 'green' | 'orange' | 'purple' | 'neutral';
  children: ReactNode;
}) {
  return (
    <span
      className="operations-status"
      data-tone={tone}
    >
      {children}
    </span>
  );
}
