import { createContext, type ReactNode, useContext } from 'react';
import { createPortal } from 'react-dom';

export const WorkspaceHeadingTarget = createContext<HTMLElement | null | undefined>(undefined);

export function WorkspacePageHeading({ children }: { children: ReactNode }) {
  const target = useContext(WorkspaceHeadingTarget);
  if (target === undefined) return <>{children}</>;
  return target ? createPortal(children, target) : null;
}
