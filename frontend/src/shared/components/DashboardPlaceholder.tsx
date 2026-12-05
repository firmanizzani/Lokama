import './dashboard-placeholder.css';

export function DashboardPlaceholder() {
  return (
    <div
      className="dashboard-route-loading"
      aria-busy="true"
    >
      <span
        className="sr-only"
        role="status"
      >
        Menyiapkan halaman…
      </span>
      <div
        className="dashboard-loading-metrics"
        aria-hidden="true"
      >
        {Array.from({ length: 4 }, (_, index) => (
          <div
            className="dashboard-loading-card"
            key={index}
          >
            <span className="dashboard-loading-line" />
            <span className="dashboard-loading-line short" />
          </div>
        ))}
      </div>
      <div
        className="dashboard-loading-panel"
        aria-hidden="true"
      >
        <span className="dashboard-loading-line" />
        {Array.from({ length: 6 }, (_, index) => (
          <div
            className="dashboard-loading-row"
            key={index}
          >
            <span className="dashboard-loading-line" />
            <span className="dashboard-loading-line short" />
          </div>
        ))}
      </div>
    </div>
  );
}
