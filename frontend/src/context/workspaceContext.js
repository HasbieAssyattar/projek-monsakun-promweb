import { createContext, use } from 'react';

export const WorkspaceContext = createContext(null);

export function useWorkspace() {
  const ctx = use(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used inside WorkspaceProvider');
  }
  return ctx;
}
