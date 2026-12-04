import { createContext } from 'react';

export const WorkspaceHeadingTarget = createContext<HTMLElement | null | undefined>(undefined);
export const WorkspaceHeaderActionsTarget = createContext<HTMLElement | null>(null);
