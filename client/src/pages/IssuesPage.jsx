import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { issueApi, projectApi } from '../api';
import Filters from '../components/Filters';
import Icon from '../components/Icon';
import IssueTable from '../components/IssueTable';
import PageHeader from '../components/PageHeader';
import Pagination from '../components/Pagination';
import useToast from '../components/Toast';
import { EmptyState, ErrorBanner, Spinner } from '../components/ui';
import useDebounce from '../hooks/useDebounce';
import useIssues from '../hooks/useIssues';
import useProject from '../hooks/useProject';
import { getErrorMessage } from '../utils/errors';
import { STATUSES, STATUS_LABEL } from '../utils/labels';

const DEFAULTS = { search: '', status: '', priority: '', assignee: '', label: '', overdue: '', sort: 'newest', page: '1' };
const PAGE_SIZE = 10;

/**
 * Filters live in the URL (?status=open&page=2), so a filtered view can be
 * bookmarked or shared, and the browser back button works as expected.
 */
export default function IssuesPage() {
  const { projectId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { project, error: projectError } = useProject(projectId);
  const [counts, setCounts] = useState(null);
  const [version, setVersion] = useState(0); // bump to reload after a quick action
  const [exporting, setExporting] = useState(false);
  const [toast, showToast] = useToast();

  const filters = useMemo(
    () => Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, searchParams.get(k) ?? DEFAULTS[k]])),
    [searchParams]
  );

  // The URL updates as you type; the API is called once you pause.
  const debouncedSearch = useDebounce(filters.search, 350);
  const query = { ...filters, search: debouncedSearch, page: Number(filters.page) || 1, limit: PAGE_SIZE, _v: version };
  const { items, total, totalPages, page, loading, error } = useIssues(projectId, query);

  // Tab counts come from the stats endpoint (whole project, not the current filter).
  const loadCounts = useCallback(() => {
    projectApi.stats(projectId).then((s) => setCounts({ all: s.total, ...s.byStatus })).catch(() => setCounts(null));
  }, [projectId]);
  useEffect(loadCounts, [loadCounts, version]);

  const update = (changes) => {
    const next = { ...filters, ...changes };
    // Any filter change goes back to page 1, otherwise you can land on an empty page.
    if (!('page' in changes)) next.page = '1';
    setSearchParams(
      Object.fromEntries(Object.entries(next).filter(([k, v]) => v && v !== DEFAULTS[k])),
      { replace: 'search' in changes }
    );
  };

  /** Quick actions from the row "⋯" menu. */
  const handleAction = async (issue, changes) => {
    try {
      await issueApi.update(issue._id, changes);
      setVersion((v) => v + 1);
      showToast(`Updated "${issue.title}"`);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const params = Object.fromEntries(
        Object.entries({ ...filters, search: debouncedSearch }).filter(([k, v]) => v && k !== 'page')
      );
      await issueApi.exportCsv(projectId, params);
      showToast('CSV downloaded');
    } catch (err) {
      showToast(getErrorMessage(err, 'Export failed'), 'error');
    } finally {
      setExporting(false);
    }
  };

  if (projectError) return <div className="page"><ErrorBanner message={projectError} /></div>;
  if (!project) return <Spinner />;

  const filtered = filters.status || filters.priority || filters.assignee || filters.search || filters.label || filters.overdue;
  const tabs = [{ key: '', label: 'All', count: counts?.all }, ...STATUSES.map((s) => ({ key: s, label: STATUS_LABEL[s], count: counts?.[s] }))];

  return (
    <div className="page">
      <PageHeader
        eyebrow={project.name}
        title="Issues"
        actions={
          <>
            <button type="button" className="btn" onClick={exportCsv} disabled={exporting || total === 0}>
              <Icon name="download" size={16} /> {exporting ? 'Exporting…' : 'Export CSV'}
            </button>
            <Link to={`/projects/${projectId}/board`} className="btn">
              <Icon name="kanban" size={16} /> Board
            </Link>
            <Link to={`/projects/${projectId}/issues/new`} className="btn btn-primary">
              <Icon name="plus" size={16} /> Report a bug
            </Link>
          </>
        }
      />

      <div className="card list-card">
        <div className="status-tabs" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.key || 'all'}
              type="button"
              role="tab"
              aria-selected={filters.status === t.key}
              className={`status-tab ${filters.status === t.key ? 'active' : ''}`}
              onClick={() => update({ status: t.key })}
            >
              {t.label}
              {t.count !== undefined && <span className="tab-count">{t.count}</span>}
            </button>
          ))}
        </div>

        <Filters values={filters} members={project.members} onChange={update} onReset={() => setSearchParams(filters.status ? { status: filters.status } : {})} />
        <ErrorBanner message={error} />

        {loading && items.length === 0 ? (
          <Spinner />
        ) : items.length === 0 && !error ? (
          <EmptyState icon={filtered ? 'search' : 'bug'} title={filtered ? 'No issues match these filters' : 'No issues yet'}>
            {filtered ? (
              <button type="button" className="btn" onClick={() => setSearchParams({})}>Clear filters</button>
            ) : (
              <Link to={`/projects/${projectId}/issues/new`} className="btn btn-primary">Report the first bug</Link>
            )}
          </EmptyState>
        ) : (
          <div className={loading ? 'is-loading' : ''}>
            <IssueTable issues={items} sort={filters.sort} onSort={(sort) => update({ sort })} members={project.members} onAction={handleAction} />
            <Pagination page={page} totalPages={totalPages} total={total} onChange={(p) => update({ page: String(p) })} />
          </div>
        )}
      </div>
      {toast}
    </div>
  );
}
