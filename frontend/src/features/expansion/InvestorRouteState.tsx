import { useParams } from 'react-router-dom';
import { InvestorFrame } from './InvestorFrame';
import { DashboardPlaceholder } from '../../shared/components/DashboardPlaceholder';
import { RoleDashboardPlaceholder } from '../../shared/components/DashboardSkeleton';
import { Notice } from '../../shared/components/Notice';

export function InvestorRouteState({ error, retry }: { error?: string; retry?: () => void }) {
  const { section: routeSection = '', id } = useParams();
  const section = id ? 'diskusi' : routeSection;
  return (
    <InvestorFrame sectionName={section}>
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
      ) : !section ? (
        <RoleDashboardPlaceholder role="investor" />
      ) : (
        <DashboardPlaceholder />
      )}
    </InvestorFrame>
  );
}
