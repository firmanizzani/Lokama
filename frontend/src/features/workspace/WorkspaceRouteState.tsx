import { useLocation } from 'react-router-dom';
import { WorkspaceFrame, resolveEntry } from './WorkspaceFrame';
import { DashboardPlaceholder } from '../../shared/components/DashboardPlaceholder';
import { OverviewPlaceholder } from './OverviewSkeleton';

export function WorkspaceRouteState() {
  const location = useLocation();
  const { parent, entry } = resolveEntry(location);
  const title = parent?.title ?? entry.title;
  return (
    <WorkspaceFrame
      pending
      heading={
        <>
          <h1>{title}</h1>
          <p>Kelola aktivitas dan operasional usaha Anda.</p>
        </>
      }
    >
      {location.pathname.replace(/\/$/, '') === '/app' ? (
        <OverviewPlaceholder />
      ) : (
        <DashboardPlaceholder />
      )}
    </WorkspaceFrame>
  );
}
