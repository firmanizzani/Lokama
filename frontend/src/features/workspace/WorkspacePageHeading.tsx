import { type ReactNode, useContext } from 'react';
import { createPortal } from 'react-dom';

import { WorkspaceHeadingTarget } from './workspace-heading-context';

export function WorkspacePageHeading({ children }: { children: ReactNode }) {
  const target = useContext(WorkspaceHeadingTarget);
  if (target === undefined) return <>{children}</>;
  return target ? createPortal(children, target) : null;
}
