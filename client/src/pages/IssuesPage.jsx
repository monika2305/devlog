import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { projectApi } from '../api';
import Filters from '../components/Filters';
import IssueTable from '../components/IssueTable';
import Pagination from '../components/Pagination';
import ProjectHeader from '../components/ProjectHeader';
import { EmptyState, ErrorBanner, Spinner } from '../components/ui';
import useDebounce from '../hooks/useDebounce';
import useIssues from '../hooks/useIssues';
import { getErrorMessage } from '../utils/errors';

const DEFAULTS = { search: '', status: '', priority: '', assignee: '', sort: 'newest', page: '1' };
const PAGE_SIZE = 10;

/**
 * Filters live in the URL (?status=open&page=2), so a filtered view can be
 * bookmarked or shared, and the browser back button works as expected.
 */
export default function IssuesPage() {
  const { projectId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [project, setProject] = useState(null);
  const [projectError, setProjectError] = useState('');

  const filters = useMemo(
    () => Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, searchParams.get(k) ?? DEFAULTS[k]])),
    [searchParams]
  );

  // Typing in the search box updates the URL straight away, but the API is
  // only called once the user pauses.
  const debouncedSearch = useDebounce(filters.search, 350);
  const query = { ...filters, search: debouncedSearch, page: Number(filters.page) || 1, limit: PAGE_SIZE };
  const { items, total, totalPages, page, loading, error } = useIssues(projectId, query);

  useEffect(() => {
    projectApi.get(projectId).then(setProject).catch((err) => setProjectError(getErrorMessage(err)));
  }, [projectId]);

  const update = (changes) => {
    const next = { ...filters, ...changes };
    // Any filter change goes back to page 1, otherwise you can land on an empty page.
    if (!('page' in changes)) next.page = '1';
    setSearchParams(Object.fromEntries(Object.entries(next).filter(([k, v]) => v && v !== DEFAULTS[k])), { replace: 'search' in changes });
  };

  if (projectError) return <div className="page"><ErrorBanner message={projectError} /></div>;
  if (!project) return <Spinner />;

  const filtered = filters.status || filters.priority || filters.assignee || filters.search;

  return (
    <div className="page">
      <ProjectHeader
        project={project}
        action={<Link to={`/projects/${projectId}/issues/new`} className="btn btn-primary">+ Report a bug</Link>}
      />

      <Filters values={filters} members={project.members} onChange={update} onReset={() => setSearchParams({})} />
      <ErrorBanner message={error} />

      {loading && items.length === 0 ? (
        <Spinner />
      ) : items.length === 0 && !error ? (
        <EmptyState title={filtered ? 'No issues match these filters' : 'No issues yet'}>
          {filtered ? (
            <button type="button" className="btn" onClick={() => setSearchParams({})}>Clear filters</button>
          ) : (
            <Link to={`/projects/${projectId}/issues/new`} className="btn btn-primary">Report the first bug</Link>
          )}
        </EmptyState>
      ) : (
        <div className={loading ? 'is-loading' : ''}>
          <IssueTable issues={items} />
          <Pagination page={page} totalPages={totalPages} total={total} onChange={(p) => update({ page: String(p) })} />
        </div>
      )}
    </div>
  );
}
