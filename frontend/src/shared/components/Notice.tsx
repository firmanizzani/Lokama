import { type ReactNode } from 'react';
import { X } from 'lucide-react';

export function Notice({
  children,
  error = false,
  onClose,
}: {
  children: ReactNode;
  error?: boolean;
  onClose?: () => void;
}) {
  const className = [error ? 'notice error' : 'notice', onClose ? 'is-dismissible' : '']
    .filter(Boolean)
    .join(' ');

  if (!onClose) {
    return (
      <p
        className={className}
        role={error ? 'alert' : 'status'}
      >
        {children}
      </p>
    );
  }

  return (
    <div
      className={className}
      role={error ? 'alert' : 'status'}
    >
      <span className="notice-text">{children}</span>
      <button
        type="button"
        className="notice-close"
        aria-label="Tutup pemberitahuan"
        onClick={onClose}
      >
        <X
          size={16}
          aria-hidden="true"
        />
      </button>
    </div>
  );
}
