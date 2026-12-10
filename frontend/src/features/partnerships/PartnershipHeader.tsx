import { useNavigate } from 'react-router-dom';
import { usePrivate } from '../../shared/hooks/usePrivate';
import { PartnershipOverview } from './PartnershipOverview';
import { PartnershipNavigation } from './PartnershipNavigation';
import './cooperation.css';

export function PartnershipHeader({ token, accountID }: { token: string; accountID: string }) {
  const partnerships = usePrivate<{ status: string }[]>('/partnerships', token, accountID);
  const applications = usePrivate<{ status: string }[]>('/applications', token, accountID);
  const navigate = useNavigate();
  return (
    <div className="partnership-shared-header">
      <PartnershipOverview
        active={partnerships.data?.filter((item) => item.status === 'active').length}
        negotiating={partnerships.data?.filter((item) => item.status === 'negotiating').length}
        pending={applications.data?.filter((item) => item.status === 'pending').length}
        total={applications.data?.length}
        onChoose={(view, status) => {
          const params = new URLSearchParams({ view });
          if (status) params.set('status', status);
          navigate('/app/kemitraan?' + params.toString());
        }}
      />
      <PartnershipNavigation />
    </div>
  );
}
