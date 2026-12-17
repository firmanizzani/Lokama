import { Link, useLocation, useSearchParams } from 'react-router-dom';
import './cooperation.css';

export function PartnershipNavigation() {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const current =
    pathname === '/app/kemitraan'
      ? params.get('view') === 'applications'
        ? 'applications'
        : 'partners'
      : pathname;
  const tabs = [
    { key: 'partners', path: '/app/kemitraan', label: 'Daftar Mitra' },
    {
      key: 'applications',
      path: '/app/kemitraan?view=applications',
      label: 'Pengajuan',
    },
    { key: '/app/peluang', path: '/app/peluang', label: 'Peluang Kemitraan' },
    {
      key: '/app/kemitraan/rekomendasi',
      path: '/app/kemitraan/rekomendasi',
      label: 'Rekomendasi Mitra',
    },
    {
      key: '/app/kemitraan/kondisi',
      path: '/app/kemitraan/kondisi',
      label: 'Kondisi Mitra',
    },
  ];
  return (
    <nav
      className="partnership-navigation"
      aria-label="Bagian kemitraan"
    >
      {tabs.map(({ key, path, label }) => (
        <Link
          key={key}
          to={path}
          aria-current={current === key ? 'page' : undefined}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
