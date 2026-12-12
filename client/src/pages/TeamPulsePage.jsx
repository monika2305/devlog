import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { projectApi } from '../api';
import FeatureHero, { HeroStat } from '../components/FeatureHero';
import Icon from '../components/Icon';
import { Avatar, DueBadge, ErrorBanner, PriorityBadge, Spinner } from '../components/ui';
import useProject from '../hooks/useProject';
import { getErrorMessage } from '../utils/errors';
import { formatHours } from '../utils/format';

const LOAD = {
  light: { text: 'Light', hint: 'Has room for more work' },
  balanced: { text: 'Balanced', hint: 'A healthy amount of work' },
  overloaded: { text: 'Overloaded', hint: 'Consider reassigning something' },
};
const LOAD_MAX = 10; // the gauge is full at a load score of 10

/** Semi-circle load gauge. */
function LoadGauge({ score, level }) {
  const pct = Math.min(score / LOAD_MAX, 1);
  const r = 46;
  const half = Math.PI * r;
  return (
    <div className={`gauge gauge-${level}`} title={`Load score ${score} (critical 3, high 2, medium 1, low 0.5 per unfinished issue)`}>
      <svg width="120" height="68" viewBox="0 0 120 68" aria-hidden="true">
        <path d="M 14 62 A 46 46 0 0 1 106 62" className="gauge-track" />
        <path d="M 14 62 A 46 46 0 0 1 106 62" className="gauge-fill" strokeDasharray={`${pct * half} ${half}`} />
      </svg>
      <span className="gauge-score">{score}</span>
      <span className={`load-badge load-${level}`}>{LOAD[level].text}</span>
    </div>
  );
}

function Stat({ value, label, tone }) {
  return (
    <div className={`pulse-stat ${tone ? `tone-text-${tone}` : ''}`}>
      <span className="pulse-stat-value">{value}</span>
      <span className="pulse-stat-label">{label}</span>
    </div>
  );
}

/**
 * Team Pulse: one card per developer showing their workload, what they are
 * working on, how fast they resolve bugs, and whether they are overloaded,
 * plus a suggestion for who should take the next bug.
 */
export default function TeamPulsePage() {
  const { projectId } = useParams();
  const { project, error: projectError } = useProject(projectId);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    projectApi.pulse(projectId).then(setData).catch((err) => setError(getErrorMessage(err)));
  }, [projectId]);
  useEffect(load, [load]);

  const failure = projectError || error;
  if (failure) return <div className="page"><ErrorBanner message={failure} onRetry={load} /></div>;
  if (!project || !data) return <Spinner label="Checking the team's pulse…" />;

  const issuesUrl = `/projects/${projectId}/issues`;

  return (
    <div className="page page-wide">
      <FeatureHero
        icon="pulse"
        tone="green"
        eyebrow={`${project.name} · Insights`}
        name="Team Pulse"
        tagline="See who is working on what, who is overloaded, and who has room for the next bug."
        actions={
          <button type="button" className="btn btn-hero" onClick={load}>
            <Icon name="rotate" size={15} /> Refresh
          </button>
        }
      >
        <HeroStat value={data.members.length} label="Team members" />
        <HeroStat value={data.team.open} label="Unfinished issues" />
        <HeroStat value={data.team.unassigned} label="Waiting for an owner" />
        <HeroStat value={data.team.resolvedThisWeek} label="Resolved this week" />
      </FeatureHero>

      {data.suggestion && (
        <div className="suggest-banner">
          <span className="suggest-icon"><Icon name="zap" size={18} /></span>
          <div>
            <strong>Best person for the next bug: {data.suggestion.name}</strong>
            <span className="muted"> · {data.suggestion.reason}</span>
          </div>
          {data.team.unassigned > 0 && (
            <Link to={`${issuesUrl}?assignee=unassigned`} className="btn btn-small">
              Assign {data.team.unassigned} waiting issue{data.team.unassigned === 1 ? '' : 's'}
            </Link>
          )}
        </div>
      )}

      {data.team.overloaded > 0 && (
        <div className="banner banner-error">
          <span className="banner-text"><Icon name="alert" size={16} /> {data.team.overloaded} teammate{data.team.overloaded === 1 ? ' is' : 's are'} overloaded. Consider moving some of their work.</span>
        </div>
      )}

      <div className="pulse-grid">
        {data.members.map((m) => (
          <article key={m.userId} className={`card pulse-card pulse-${m.load}`}>
            <header className="pulse-head">
              <Avatar name={m.name} size={44} />
              <div className="pulse-who">
                <strong>{m.name}</strong>
                <span className="muted small">{m.isOwner ? 'Owner' : 'Member'} · {m.actionsThisWeek} action{m.actionsThisWeek === 1 ? '' : 's'} this week</span>
              </div>
              <LoadGauge score={m.loadScore} level={m.load} />
            </header>
            <p className={`pulse-hint load-text-${m.load}`}>{LOAD[m.load].hint}</p>

            <div className="pulse-stats">
              <Stat value={m.open} label="Unfinished" />
              <Stat value={m.inProgress} label="In progress" />
              <Stat value={m.overdue} label="Overdue" tone={m.overdue ? 'red' : undefined} />
              <Stat value={m.urgent} label="Urgent" tone={m.urgent ? 'amber-strong' : undefined} />
              <Stat value={m.resolvedThisWeek} label="Fixed this week" tone={m.resolvedThisWeek ? 'green' : undefined} />
              <Stat value={formatHours(m.avgResolveHours)} label="Avg. fix time" />
            </div>

            <div className="pulse-work">
              <h3>Working on</h3>
              {m.topIssues.length === 0 ? (
                <p className="muted small">Nothing unfinished.</p>
              ) : (
                <ul>
                  {m.topIssues.map((i) => (
                    <li key={i._id}>
                      <PriorityBadge priority={i.priority} />
                      <Link to={`/issues/${i._id}`}>{i.title}</Link>
                      <DueBadge dueDate={i.dueDate} status={i.status} compact />
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <Link to={`${issuesUrl}?assignee=${m.userId}`} className="pulse-link">
              View all of {m.name.split(' ')[0]}&apos;s issues <Icon name="arrowRight" size={14} />
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}
