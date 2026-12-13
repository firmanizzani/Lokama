import './dashboard-skeleton.css';

export function LoadingValue() {
  return (
    <span
      className="loading-skeleton-value"
      aria-hidden="true"
    />
  );
}

export function LoadingRows() {
  return (
    <div
      className="loading-skeleton-rows"
      role="status"
    >
      <span className="sr-only">Memuat data dashboard…</span>
      <div aria-hidden="true">
        {Array.from({ length: 3 }, (_, index) => (
          <div
            className="loading-skeleton-row"
            key={index}
          >
            <span className="loading-skeleton-avatar" />
            <div>
              <span className="loading-skeleton-line" />
              <span className="loading-skeleton-line short" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function LoadingTableRows({ columns }: { columns: number }) {
  return (
    <>
      {Array.from({ length: 3 }, (_, row) => (
        <tr
          key={row}
          aria-hidden="true"
        >
          {Array.from({ length: columns }, (_, column) => (
            <td key={column}>
              <span className="loading-skeleton-line" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

export function RoleDashboardPlaceholder({ role }: { role: 'admin' | 'investor' }) {
  const admin = role === 'admin';
  return (
    <div
      className="role-dashboard-placeholder"
      aria-busy="true"
    >
      <span
        className="sr-only"
        role="status"
      >
        Menyiapkan dashboard…
      </span>
      <div
        className={admin ? 'admin-kpi-grid' : 'investor-metrics'}
        aria-hidden="true"
      >
        {Array.from({ length: 4 }, (_, index) => (
          <div
            className={admin ? 'admin-kpi-card' : ''}
            key={index}
          >
            <div className="role-loading-metric">
              <span className="loading-skeleton-avatar" />
              <div>
                <span className="loading-skeleton-line" />
                <LoadingValue />
              </div>
            </div>
          </div>
        ))}
      </div>
      <div
        className={admin ? 'admin-summary-grid' : 'investor-overview investor-summary-panels'}
        aria-hidden="true"
      >
        {Array.from({ length: admin ? 4 : 2 }, (_, index) => (
          <section
            className={admin ? 'admin-card' : 'investor-panel'}
            key={index}
          >
            <div className={admin ? 'admin-card-header' : 'investor-panel-heading'}>
              <span className="loading-skeleton-line" />
            </div>
            <LoadingRows />
          </section>
        ))}
      </div>
    </div>
  );
}
