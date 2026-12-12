import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { projectApi } from '../api';
import MembersPanel from '../components/MembersPanel';
import ProjectHeader from '../components/ProjectHeader';
import { ErrorBanner, Spinner } from '../components/ui';
import { getErrorMessage } from '../utils/errors';
import { formatHours } from '../utils/format';
import { PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL } from '../utils/labels';

function BarList({ rows, total, classPrefix }) {
  return (
    <ul className="bar-list">
      {rows.map(({ key, label, count }) => (
        <li key={key}>
          <span className="bar-label">{label}</span>
          <span className="bar-track">
            <span className={`bar-fill ${classPrefix ? `${classPrefix}-${key}` : ''}`} style={{ width: `${total ? (count / total) * 100 : 0}%` }} />
          </span>
          <span className="bar-count">{count}</span>
        </li>
      ))}
    </ul>
  );
}

export default function DashboardPage() {
  const { projectId } = useParams();
  const [project, setProject] = useState(null);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    Promise.all([projectApi.get(projectId), projectApi.stats(projectId)])
      .then(([p, s]) => {
        setProject(p);
        setStats(s);
      })
      .catch((err) => setError(getErrorMessage(err)));
  }, [projectId]);

  useEffect(load, [load]);

  if (error) return <div className="page"><ErrorBanner message={error} onRetry={load} /></div>;
  if (!project || !stats) return <Spinner />;

  const openCount = stats.byStatus.open + stats.byStatus['in-progress'];
  const maxAssignee = Math.max(1, ...stats.openByAssignee.map((a) => a.count));

  return (
    <div className="page">
      <ProjectHeader
        project={project}
        action={<Link to={`/projects/${projectId}/issues/new`} className="btn btn-primary">+ Report a bug</Link>}
      />

      <div className="stat-cards">
        <div className="card stat-card">
          <span className="stat-number">{stats.total}</span>
          <span className="muted">Total issues</span>
        </div>
        <div className="card stat-card">
          <span className="stat-number">{openCount}</span>
          <span className="muted">Open or in progress</span>
        </div>
        <div className="card stat-card">
          <span className="stat-number">{stats.openByPriority.critical}</span>
          <span className="muted">Critical &amp; unfinished</span>
        </div>
        <div className="card stat-card">
          <span className="stat-number">{formatHours(stats.avgResolveHours)}</span>
          <span className="muted">Avg. time to resolve ({stats.resolvedCount} resolved)</span>
        </div>
      </div>

      <div className="dashboard-grid">
        <section className="card">
          <h2>Issues by status</h2>
          <BarList
            classPrefix="status"
            total={stats.total}
            rows={STATUSES.map((s) => ({ key: s, label: STATUS_LABEL[s], count: stats.byStatus[s] }))}
          />
        </section>
        <section className="card">
          <h2>Unfinished issues by priority</h2>
          <BarList
            classPrefix="priority"
            total={openCount}
            rows={PRIORITIES.map((p) => ({ key: p, label: PRIORITY_LABEL[p], count: stats.openByPriority[p] }))}
          />
        </section>
        <section className="card">
          <h2>Unfinished issues by assignee</h2>
          {stats.openByAssignee.length === 0 ? (
            <p className="muted">Nothing open. Nice work!</p>
          ) : (
            <BarList
              total={maxAssignee}
              rows={stats.openByAssignee.map((a) => ({ key: a.userId || 'none', label: a.name, count: a.count }))}
            />
          )}
        </section>
        <MembersPanel project={project} onChange={setProject} />
      </div>
    </div>
  );
}
