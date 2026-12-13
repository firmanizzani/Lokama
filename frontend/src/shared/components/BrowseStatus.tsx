import { type ReactNode } from 'react';
import { Notice } from './Notice';

export function BrowseStatus({
  error,
  loading,
  empty,
  retry,
  children,
  loadingFallback,
}: {
  error: Error | null;
  loading: boolean;
  empty: boolean;
  retry: () => void;
  children: ReactNode;
  loadingFallback?: ReactNode;
}) {
  if (loading) return loadingFallback ?? <Notice>Memuat hasil…</Notice>;
  if (error)
    return (
      <>
        <Notice error>{error.message}</Notice>
        <button
          type="button"
          className="button outline"
          onClick={retry}
        >
          Coba lagi
        </button>
      </>
    );
  if (empty) return <Notice>Belum ada hasil. Coba ubah pencarian atau filter.</Notice>;
  return <>{children}</>;
}
