import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { projectApi } from '../api';
import DonutChart from '../components/DonutChart';
import Icon from '../components/Icon';
import PageHeader from '../components/PageHeader';
import { Avatar, DueBadge, ErrorBanner, Person, PriorityBadge, Spinner, StatusBadge } from '../components/ui';
import useProject from '../hooks/useProject';
import { getErrorMessage } from '../utils/errors';
import { formatHours, timeAgo } from '../utils/format';
import { PRIORITIES, PRIORITY_LABEL, STATUS_LABEL } from '../utils/labels';

const STATUS_COLORS = { open: '#2563eb', 'in-progress': '#d97706', resolved: '#059669', closed: '#9ca3af' };
const PRIORITY_COLORS = { critical: '#dc2626', high: '#ea580c', medium: '#ca8a04', low: '#64748b' };

function KpiCard({ icon, tone, value, label, note, to }) {
  const body = (
    <>
      <span className={`kpi-icon tone-${tone}`}>
        <Icon name={icon} size={18} />
      </span>
      <span className="kpi-value">{value}</span>
      <span className="kpi-label">{label}</span>
      {note && <span className={`kpi-note tone-text-${tone}`}>{note}</span>}
    </>
  );
  return to ? (
    <Link to={to} className={`card kpi-card kpi-${tone}`}>{body}</Link>
  ) : (
    <div className={`card kpi-card kpi-${tone}`}>{body}</div>
  );
}

function ProgressRow({ label, value, max, color, right }) {
  const pct = max ? Math.round((value / max) * 100) : 0;
  return (
    <li className="progress-row">
      <div className="progress-top">
        <span>{label}</span>
        <span className="muted">{right ?? value}</span>
      </div>
      <span className="bar-track">
        <span className="bar-fill" style={{ width: `${pct}%`, background: color }} />
      </span>
    </li>
  );
}

const REASON = {
  overdue: { text: 'Past its due date', icon: 'calendar' },
  unassigned: { text: 'Urgent, nobody assigned', icon: 'userX' },
  stale: { text: 'No update for 3+ days', icon: 'clock' },
  critical: { text: 'Critical, not started', icon: 'flame' },
};

function describeActivity(a) {
  switch (a.type) {
    case 'created': return 'reported';
    case 'status': return <>moved to <b>{STATUS_LABEL[a.to]}</b></>;
    case 'priority': return <>set priority <b>{PRIORITY_LABEL[a.to]}</b> on</>;
    case 'assignee': return a.to ? <>assigned <b>{a.to}</b> to</> : 'unassigned';
    case 'comment': return 'commented on';
    case 'due': return a.to ? 'set a due date on' : 'removed the due date from';
    case 'labels': return 'changed labels on';
    case 'duplicate': return a.to ? 'marked as duplicate:' : 'unlinked a duplicate:';
    default: return a.type;
  }
}

export default function DashboardPage() {
  const { projectId } = useParams();
  const { project, error: projectError, reload } = useProject(projectId);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  const loadStats = useCallback(() => {
    setError('');
    projectApi.stats(projectId).then(setStats).catch((err) => setError(getErrorMessage(err)));
  }, [projectId]);

  useEffect(loadStats, [loadStats]);

  const failure = projectError || error;
  if (failure) {
    return (
      <div className="page">
        <ErrorBanner message={failure} onRetry={() => { reload(); loadStats(); }} />
      </div>
    );
  }
  if (!project || !stats) return <Spinner />;

  const issuesUrl = `/projects/${projectId}/issues`;
  const maxAssignee = Math.max(1, ...stats.openByAssignee.map((a) => a.count));

  return (
    <div className="page">
      <PageHeader
        eyebrow="Dashboard"
        title={project.name}
        subtitle={project.description}
        actions={
          <>
            <div className="avatar-stack" title={project.members.map((m) => m.name).join(', ')}>
              {project.members.slice(0, 4).map((m) => <Avatar key={m._id} name={m.name} size={30} />)}
              {project.members.length > 4 && <span className="avatar avatar-more">+{project.members.length - 4}</span>}
            </div>
            <Link to={`/projects/${projectId}/board`} className="btn">
              <Icon name="kanban" size={16} /> Board
            </Link>
            <Link to={`${issuesUrl}/new`} className="btn btn-primary">
              <Icon name="plus" size={16} /> Report a bug
            </Link>
          </>
        }
      />

      <div className="kpi-grid">
        <KpiCard icon="list" tone="indigo" value={stats.total} label="Total issues" to={issuesUrl} />
        <KpiCard
          icon="calendar"
          tone="amber"
          value={stats.overdueOpen}
          label="Overdue"
          note={stats.overdueOpen ? 'Past due date' : 'Nothing late'}
          to={`${issuesUrl}?overdue=true&sort=due`}
        />
        <KpiCard
          icon="flame"
          tone="red"
          value={stats.highPriorityOpen}
          label="High priority"
          note={stats.openByPriority.critical ? `${stats.openByPriority.critical} critical` : null}
          to={`${issuesUrl}?sort=priority`}
        />
        <KpiCard
          icon="userX"
          tone="violet"
          value={stats.unassignedOpen}
          label="Unassigned"
          note={stats.unassignedOpen ? 'Needs an owner' : 'All owned'}
          to={`${issuesUrl}?assignee=unassigned`}
        />
        <KpiCard icon="checkCircle" tone="green" value={`${stats.completionRate}%`} label="Completed" note={`${stats.byStatus.resolved + stats.byStatus.closed} of ${stats.total}`} />
        <KpiCard icon="clock" tone="blue" value={formatHours(stats.avgResolveHours)} label="Avg. time to resolve" note={`${stats.resolvedCount} resolved`} />
      </div>

      <div className="dash-grid">
        <section className="card">
          <div className="card-head">
            <h2>Status distribution</h2>
            <span className="muted small">{stats.total} total</span>
          </div>
          <DonutChart
            centerValue={stats.active}
            centerLabel="unfinished"
            segments={Object.keys(STATUS_COLORS).map((s) => ({
              key: s,
              label: STATUS_LABEL[s],
              value: stats.byStatus[s],
              color: STATUS_COLORS[s],
            }))}
          />
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Workload</h2>
            <span className="muted small">{stats.active} unfinished</span>
          </div>
          {stats.openByAssignee.length === 0 ? (
            <p className="muted">Nothing unfinished. Nice work!</p>
          ) : (
            <ul className="progress-list">
              {stats.openByAssignee.map((a) => (
                <ProgressRow
                  key={a.userId || 'none'}
                  label={<Person user={a.userId ? { name: a.name } : null} size={20} />}
                  value={a.count}
                  max={maxAssignee}
                  color={a.userId ? '#4f46e5' : '#a78bfa'}
                  right={`${a.count} issue${a.count === 1 ? '' : 's'}`}
                />
              ))}
            </ul>
          )}
          <h3 className="sub-head">Unfinished by priority</h3>
          <ul className="progress-list">
            {PRIORITIES.map((p) => (
              <ProgressRow key={p} label={PRIORITY_LABEL[p]} value={stats.openByPriority[p]} max={stats.active} color={PRIORITY_COLORS[p]} />
            ))}
          </ul>
        </section>

        <section className="card attention-card">
          <div className="card-head">
            <h2><Icon name="alert" size={17} /> Attention required</h2>
            {stats.attention.length > 0 && <span className="pill pill-red">{stats.attention.length}</span>}
          </div>
          {stats.attention.length === 0 ? (
            <div className="all-clear">
              <Icon name="checkCircle" size={22} />
              <p>All clear. Every urgent issue has an owner and recent activity.</p>
            </div>
          ) : (
            <ul className="attention-list">
              {stats.attention.map((a) => (
                <li key={a._id}>
                  <Link to={`/issues/${a._id}`}>
                    <span className={`attention-reason reason-${a.reason}`}>
                      <Icon name={REASON[a.reason].icon} size={13} /> {REASON[a.reason].text}
                    </span>
                    <span className="attention-title">{a.title}</span>
                    <span className="attention-meta">
                      <PriorityBadge priority={a.priority} />
                      <StatusBadge status={a.status} />
                      <DueBadge dueDate={a.dueDate} status={a.status} compact />
                      <span className="muted small">{a.assignee ? a.assignee.name : 'Unassigned'} · {timeAgo(a.updatedAt)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <h2><Icon name="activity" size={17} /> Recent activity</h2>
            <Link to={issuesUrl} className="small">View issues</Link>
          </div>
          {stats.recentActivity.length === 0 ? (
            <p className="muted">No activity yet.</p>
          ) : (
            <ol className="feed">
              {stats.recentActivity.map((a) => (
                <li key={a._id}>
                  <Avatar name={a.actor} size={26} />
                  <div>
                    <strong>{a.actor}</strong> {describeActivity(a)}{' '}
                    <Link to={`/issues/${a.issueId}`}>{a.issueTitle}</Link>
                    <div className="muted small">{timeAgo(a.createdAt)}</div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
