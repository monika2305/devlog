import { useCallback, useEffect, useState } from 'react';
import { projectApi } from '../api';
import { useCurrentProject } from '../context/ProjectContext';
import { getErrorMessage } from '../utils/errors';

/** Loads a project and tells the sidebar which project is active. */
export default function useProject(projectId) {
  const { setCurrentProject } = useCurrentProject();
  const [project, setProject] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    if (!projectId) return;
    setError('');
    projectApi
      .get(projectId)
      .then((p) => {
        setProject(p);
        setCurrentProject(p);
      })
      .catch((err) => setError(getErrorMessage(err)));
  }, [projectId, setCurrentProject]);

  useEffect(load, [load]);

  const update = useCallback(
    (p) => {
      setProject(p);
      setCurrentProject(p);
    },
    [setCurrentProject]
  );

  return { project, error, reload: load, setProject: update };
}
