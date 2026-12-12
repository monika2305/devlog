import { createContext, useContext, useMemo, useState } from 'react';

/**
 * Remembers which project the user is working in, so the sidebar can show
 * project links even on pages whose URL has no project id (/issues/:id).
 */
const ProjectContext = createContext(null);

export function ProjectProvider({ children }) {
  const [currentProject, setCurrentProject] = useState(null);
  const value = useMemo(() => ({ currentProject, setCurrentProject }), [currentProject]);
  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}

export function useCurrentProject() {
  const ctx = useContext(ProjectContext);
  if (!ctx) throw new Error('useCurrentProject must be used inside ProjectProvider');
  return ctx;
}
