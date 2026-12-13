import './overview-skeleton.css';

export function OverviewSkeleton({ kind = 'rows' }: { kind?: 'rows' | 'trend' | 'composition' }) {
  return (
    <div
      className={'overview-skeleton overview-skeleton-' + kind}
      role="status"
    >
      <span className="sr-only">Memuat data dashboard…</span>
      <div aria-hidden="true">
        {kind === 'trend' ? (
          <>
            <span className="overview-skeleton-line overview-skeleton-total" />
            <div className="overview-skeleton-plot" />
            <div className="overview-skeleton-axis">
              <span className="overview-skeleton-line" />
              <span className="overview-skeleton-line" />
              <span className="overview-skeleton-line" />
            </div>
          </>
        ) : kind === 'composition' ? (
          <>
            <div className="overview-skeleton-ring" />
            <span className="overview-skeleton-line" />
            <span className="overview-skeleton-line" />
          </>
        ) : (
          Array.from({ length: 3 }, (_, index) => (
            <div
              className="overview-skeleton-row"
              key={index}
            >
              <span className="overview-skeleton-avatar" />
              <div>
                <span className="overview-skeleton-line" />
                <span className="overview-skeleton-line" />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function OverviewPlaceholder() {
  const panel = (kind: 'rows' | 'trend' | 'composition', className = '', note?: string) => (
    <section
      className={'overview-panel ' + className}
      aria-hidden="true"
    >
      <div className="overview-skeleton-heading">
        <span className="overview-skeleton-line" />
      </div>
      {note && <p className="overview-note">{note}</p>}
      {kind === 'rows' ? (
        <div className="overview-list-body">
          <OverviewSkeleton kind={kind} />
        </div>
      ) : (
        <OverviewSkeleton kind={kind} />
      )}
    </section>
  );
  return (
    <div
      className="overview-placeholder"
      aria-busy="true"
    >
      <span
        className="sr-only"
        role="status"
      >
        Menyiapkan dashboard…
      </span>
      <section
        className="overview-metrics"
        aria-hidden="true"
      >
        <dl>
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index}>
              <dt className="overview-skeleton-heading">
                <span className="overview-skeleton-line" />
              </dt>
              <dd>
                <span className="overview-skeleton-line overview-skeleton-value" />
              </dd>
              <dd className="metric-meta">
                <span className="overview-skeleton-line" />
              </dd>
            </div>
          ))}
        </dl>
      </section>
      <div className="overview-analytics">
        {panel('trend', 'overview-trend')}
        {panel('composition')}
        {panel('rows', 'overview-activity')}
      </div>
      <div className="overview-alerts">
        {panel('rows', '', 'Batch stok sendiri dengan sisa maksimal 5 unit.')}
        {panel('rows', '', 'Batch yang sudah kedaluwarsa atau akan kedaluwarsa dalam 14 hari.')}
      </div>
    </div>
  );
}
