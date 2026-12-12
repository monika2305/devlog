import { useEffect, useState } from 'react';
import { issueApi } from '../api';
import { getErrorMessage } from '../utils/errors';

/**
 * Loads one page of issues for the given filters. Cancels the previous
 * request when filters change, so a slow old response can never overwrite
 * a newer one.
 */
export default function useIssues(projectId, params) {
  const [data, setData] = useState({ items: [], total: 0, totalPages: 1, page: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const key = JSON.stringify(params);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');

    // Keys starting with _ (like _v, a reload counter) are for this hook only, not the API.
    const clean = Object.fromEntries(Object.entries(params).filter(([k, v]) => v !== '' && v !== undefined && !k.startsWith('_')));
    issueApi
      .list(projectId, clean, controller.signal)
      .then(setData)
      .catch((err) => {
        const message = getErrorMessage(err);
        if (message) setError(message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, key]);

  return { ...data, loading, error };
}
