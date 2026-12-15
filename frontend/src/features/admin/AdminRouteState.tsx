import { DashboardPlaceholder } from '../../shared/components/DashboardPlaceholder';
import { RoleDashboardPlaceholder } from '../../shared/components/DashboardSkeleton';
import { useParams } from 'react-router-dom';
import { AdminFrame } from './AdminFrame';
import { ADMIN_SECTION_META, type AdminSectionId } from './admin-data';
import { Notice } from '../../shared/components/Notice';

export function AdminRouteState({ error, retry }: { error?: string; retry?: () => void }) {
  const { section } = useParams();
  const activeSection: AdminSectionId =
    section && Object.hasOwn(ADMIN_SECTION_META, section)
      ? (section as AdminSectionId)
      : 'ringkasan';
  return (
    <AdminFrame
      activeSection={activeSection}
      profile={{
        fullName: 'Admin Internal',
        roleTitle: 'Administrator',
        email: '',
        phone: '',
        bio: '',
      }}
      unreadAlerts={[]}
    >
      {error ? (
        <div className="dashboard-route-error">
          <Notice error>{error}</Notice>
          {retry && (
            <button
              type="button"
              className="admin-btn-soft"
              onClick={retry}
            >
              Coba lagi
            </button>
          )}
        </div>
      ) : activeSection === 'ringkasan' ? (
        <RoleDashboardPlaceholder role="admin" />
      ) : (
        <DashboardPlaceholder />
      )}
    </AdminFrame>
  );
}
