import { useParams } from 'react-router-dom';
import { InvestorFrame, investorNavigation } from './InvestorFrame';
import { DashboardPlaceholder } from '../../shared/components/DashboardPlaceholder';
import { Notice } from '../../shared/components/Notice';

export function InvestorRouteState({ error, retry }: { error?: string; retry?: () => void }) {
  const { section: routeSection = '', id } = useParams();
  const section = id ? 'diskusi' : routeSection;
  const active =
    investorNavigation.find(([path]) => path === (section ? '/' + section : '')) ??
    investorNavigation[0];
  return (
    <InvestorFrame sectionName={section}>
      <div className="investor-intro">
        <div>
          <h1>{section ? active[1] : 'Ringkasan'}</h1>
          <p>
            {section === 'pantauan'
              ? 'Kumpulan rencana ekspansi UMKM yang Anda simpan untuk dipantau.'
              : section
                ? 'Ruang penjajakan kemitraan Lokama.'
                : 'Pantau peluang, kelola penjajakan, dan ikuti perkembangan UMKM di sini.'}
          </p>
        </div>
      </div>
      {error ? (
        <div className="dashboard-route-error">
          <Notice error>{error}</Notice>
          {retry && (
            <button
              className="button outline"
              onClick={retry}
            >
              Coba lagi
            </button>
          )}
        </div>
      ) : (
        <DashboardPlaceholder />
      )}
    </InvestorFrame>
  );
}
