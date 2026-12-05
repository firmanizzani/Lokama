import { useLocation } from 'react-router-dom';
import { WorkspaceFrame, resolveEntry } from './WorkspaceFrame';
import { DashboardPlaceholder } from '../../shared/components/DashboardPlaceholder';

export function WorkspaceRouteState() {
  const location = useLocation();
  const { parent, entry } = resolveEntry(location);
  const title = location.pathname === '/app' ? 'Ringkasan UMKM' : (parent?.title ?? entry.title);
  return (
    <WorkspaceFrame
      pending
      heading={
        <>
          <h1>{title}</h1>
          <p>Kelola aktivitas dan operasional usahamu.</p>
        </>
      }
    >
      <DashboardPlaceholder />
    </WorkspaceFrame>
  );
}
