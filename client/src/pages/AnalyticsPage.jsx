import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { projectApi } from '../api';
import { ColumnChart, LineChart } from '../components/Charts';
import Icon from '../components/Icon';
import PageHeader from '../components/PageHeader';
import { Avatar, ErrorBanner, LabelChip, Spinner } from '../components/ui';
import useProject from '../hooks/useProject';
import { getErrorMessage } from '../utils/errors';
import { formatHours } from '../utils/format';
import { PRIORITY_LABEL } from '../utils/labels';

const shortWeek = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export default function AnalyticsPage() {
  const { projectId } = useParams();
  const { project, error: projectError } = useProject(projectId);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    projectApi.analytics(projectId).then(setData).catch((err) => setError(getErrorMessage(err)));
  }, [projectId]);
  useEffect(load, [load]);

  const failure = projectError || error;
  if (failure) return <div className="page"><ErrorBanner message={failure} onRetry={load} /></div>;
  if (!project || !data) return <Spinner />;

  const reportedTotal = data.weekly.reduce((s, w) => s + w.reported, 0);
  const resolvedTotal = data.weekly.reduce((s, w) => s + w.resolved, 0);
  const thisWeek = data.weekly[data.weekly.length - 1];
  const lastWeek = data.weekly[data.weekly.length - 2];
  const change = lastWeek.reported ? Math.round(((thisWeek.reported - lastWeek.reported) / lastWeek.reported) * 100) : null;
  const maxContribution = Math.max(1, ...data.contributors.map((c) => c.reported + c.resolved + c.comments));

  return (
    <div className="page">
      <PageHeader eyebrow={project.name} title="Analytics" subtitle="How bugs are flowing through the team over the last 8 weeks." />

      <div className="kpi-grid kpi-grid-4">
        <div className="card kpi-card">
          <span className="kpi-icon tone-blue"><Icon name="bug" size={18} /></span>
          <span className="kpi-value">{reportedTotal}</span>
          <span className="kpi-label">Reported (8 weeks)</span>
        </div>
        <div className="card kpi-card">
          <span className="kpi-icon tone-green"><Icon name="checkCircle" size={18} /></span>
          <span className="kpi-value">{resolvedTotal}</span>
          <span className="kpi-label">Resolved (8 weeks)</span>
        </div>
        <div className="card kpi-card">
          <span className="kpi-icon tone-amber"><Icon name="trending" size={18} /></span>
          <span className="kpi-value">{thisWeek.reported}</span>
          <span className="kpi-label">Reported this week</span>
          {change !== null && (
            <span className={`kpi-note ${change > 0 ? 'tone-text-red' : 'tone-text-green'}`}>
              {change > 0 ? '▲' : '▼'} {Math.abs(change)}% vs last week
            </span>
          )}
        </div>
        <div className="card kpi-card">
          <span className="kpi-icon tone-violet"><Icon name="activity" size={18} /></span>
          <span className="kpi-value">{resolvedTotal - reportedTotal >= 0 ? '+' : ''}{resolvedTotal - reportedTotal}</span>
          <span className="kpi-label">Net backlog change</span>
          <span className="kpi-note muted">{resolvedTotal >= reportedTotal ? 'Backlog shrinking' : 'Backlog growing'}</span>
        </div>
      </div>

      <section className="card">
        <div className="card-head">
          <h2>Bug trend</h2>
          <span className="muted small">Reported vs resolved per week</span>
        </div>
        <LineChart
          labels={data.weekly.map((w) => shortWeek(w.week))}
          series={[
            { key: 'reported', label: 'Reported', className: 'series-reported', values: data.weekly.map((w) => w.reported) },
            { key: 'resolved', label: 'Resolved', className: 'series-resolved', values: data.weekly.map((w) => w.resolved) },
          ]}
        />
      </section>

      <div className="dash-grid">
        <section className="card">
          <div className="card-head">
            <h2>Average time to resolve</h2>
            <span className="muted small">By priority</span>
          </div>
          <ColumnChart
            emptyText="Nothing resolved yet."
            bars={data.resolveByPriority.map((r) => ({
              key: r.priority,
              label: PRIORITY_LABEL[r.priority],
              value: r.avgHours || 0,
              display: r.avgHours === null ? '—' : formatHours(r.avgHours),
              className: `bar-${r.priority}`,
            }))}
          />
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Issues by label</h2>
            <span className="muted small">All time</span>
          </div>
          <ul className="progress-list">
            {data.byLabel.map((l) => (
              <li key={l.label} className="progress-row">
                <div className="progress-top">
                  <LabelChip label={l.label} />
                  <span className="muted">{l.count}</span>
                </div>
                <span className="bar-track">
                  <span className={`bar-fill fill-${l.label}`} style={{ width: `${(l.count / Math.max(1, ...data.byLabel.map((x) => x.count))) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="card">
        <div className="card-head">
          <h2>Team contribution</h2>
          <span className="legend-inline">
            <span className="seg-reported"><i /> Reported</span>
            <span className="seg-resolved"><i /> Resolved</span>
            <span className="seg-comments"><i /> Comments</span>
          </span>
        </div>
        <table className="contrib-table">
          <thead>
            <tr>
              <th>Member</th>
              <th>Reported</th>
              <th>Resolved</th>
              <th>Comments</th>
              <th className="contrib-bar-col">Activity</th>
            </tr>
          </thead>
          <tbody>
            {data.contributors.map((c) => {
              const total = c.reported + c.resolved + c.comments;
              return (
                <tr key={c.userId}>
                  <td><span className="person"><Avatar name={c.name} size={26} />{c.name}</span></td>
                  <td>{c.reported}</td>
                  <td>{c.resolved}</td>
                  <td>{c.comments}</td>
                  <td>
                    <div className="stacked" style={{ width: `${(total / maxContribution) * 100}%` }} title={`${total} actions`}>
                      {c.reported > 0 && <span className="seg-reported" style={{ flex: c.reported }} />}
                      {c.resolved > 0 && <span className="seg-resolved" style={{ flex: c.resolved }} />}
                      {c.comments > 0 && <span className="seg-comments" style={{ flex: c.comments }} />}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
