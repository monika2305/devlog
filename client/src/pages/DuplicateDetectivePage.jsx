import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { duplicateApi } from '../api';
import FeatureHero, { HeroStat } from '../components/FeatureHero';
import Icon from '../components/Icon';
import useToast from '../components/Toast';
import { EmptyState, ErrorBanner, Person, PriorityBadge, Spinner, StatusBadge } from '../components/ui';
import useProject from '../hooks/useProject';
import { getErrorMessage } from '../utils/errors';
import { timeAgo } from '../utils/format';

/** Circular similarity meter. */
function ScoreRing({ score }) {
  const pct = Math.round(score * 100);
  const r = 26;
  const c = 2 * Math.PI * r;
  const tone = pct >= 85 ? 'ring-high' : pct >= 65 ? 'ring-mid' : 'ring-low';
  return (
    <div className={`score-ring ${tone}`} title={`${pct}% similar`}>
      <svg width="68" height="68" viewBox="0 0 68 68" aria-hidden="true">
        <circle cx="34" cy="34" r={r} className="ring-track" />
        <circle cx="34" cy="34" r={r} className="ring-fill" strokeDasharray={`${(pct / 100) * c} ${c}`} transform="rotate(-90 34 34)" />
      </svg>
      <span className="ring-value">{pct}%</span>
      <span className="ring-label">match</span>
    </div>
  );
}

function IssueSide({ issue, role }) {
  return (
    <div className="dup-side">
      <span className={`dup-role role-${role}`}>{role === 'original' ? 'Original report' : 'Possible duplicate'}</span>
      <Link to={`/issues/${issue._id}`} className="dup-title">{issue.title}</Link>
      <div className="badges">
        <StatusBadge status={issue.status} />
        <PriorityBadge priority={issue.priority} />
      </div>
      <div className="dup-meta">
        <span className="muted small">#{issue._id.slice(-5)} · by {issue.createdBy?.name} · {timeAgo(issue.createdAt)}</span>
        <Person user={issue.assignee} size={20} />
      </div>
    </div>
  );
}

/**
 * Duplicate Detective: scans every unfinished issue in the project, pairs up
 * likely duplicates with a similarity score and the shared keywords as
 * evidence, and lets you link or dismiss them.
 */
export default function DuplicateDetectivePage() {
  const { projectId } = useParams();
  const { project, error: projectError } = useProject(projectId);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(null);
  const [toast, showToast] = useToast();

  const load = useCallback(() => {
    setError('');
    duplicateApi.scan(projectId).then(setData).catch((err) => setError(getErrorMessage(err)));
  }, [projectId]);
  useEffect(load, [load]);

  const act = async (key, fn, message) => {
    setBusy(key);
    try {
      await fn();
      showToast(message);
      load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setBusy(null);
    }
  };

  const failure = projectError || error;
  if (failure) return <div className="page"><ErrorBanner message={failure} onRetry={load} /></div>;
  if (!project || !data) return <Spinner label="Scanning for duplicates…" />;

  const merged = data.linked.reduce((sum, g) => sum + g.count, 0);

  return (
    <div className="page">
      <FeatureHero
        icon="detective"
        tone="amber"
        eyebrow={`${project.name} · Insights`}
        name="Duplicate Detective"
        tagline="Finds bug reports that describe the same problem, so your team fixes each bug once."
        actions={
          <button type="button" className="btn btn-hero" onClick={load}>
            <Icon name="rotate" size={15} /> Re-scan
          </button>
        }
      >
        <HeroStat value={data.scanned} label="Unfinished issues scanned" />
        <HeroStat value={data.totalPairs} label="Suspected duplicate pairs" />
        <HeroStat value={data.linked.length} label="Linked groups" />
        <HeroStat value={merged} label="Reports merged" />
      </FeatureHero>

      <div className="section-head">
        <h2><Icon name="alert" size={17} /> Suspected duplicates</h2>
        <span className="muted small">Compared by keywords and spelling, best match first</span>
      </div>

      {data.pairs.length === 0 ? (
        <EmptyState icon="checkCircle" title="No suspected duplicates">
          <p className="muted">Every unfinished issue looks unique. New reports are also checked while you type.</p>
        </EmptyState>
      ) : (
        <div className="dup-list">
          {data.pairs.map((p) => {
            const key = `${p.original._id}-${p.duplicate._id}`;
            return (
              <article key={key} className="card dup-card">
                <IssueSide issue={p.original} role="original" />
                <div className="dup-center">
                  <ScoreRing score={p.score} />
                  {p.shared.length > 0 && (
                    <div className="dup-why">
                      <span className="muted small">Both mention</span>
                      <div>{p.shared.map((w) => <span key={w} className="keyword">{w}</span>)}</div>
                    </div>
                  )}
                </div>
                <IssueSide issue={p.duplicate} role="duplicate" />
                <div className="dup-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-small"
                    disabled={busy === key}
                    onClick={() => act(key, () => duplicateApi.mark(p.duplicate._id, p.original._id), 'Linked as duplicate')}
                  >
                    <Icon name="merge" size={14} /> Link as duplicate
                  </button>
                  <button
                    type="button"
                    className="btn btn-small"
                    disabled={busy === key}
                    onClick={() => act(key, () => duplicateApi.mark(p.original._id, p.duplicate._id), 'Linked (newer report kept as original)')}
                    title="Keep the newer report as the original instead"
                  >
                    <Icon name="swap" size={14} /> Swap original
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    disabled={busy === key}
                    onClick={() => act(key, () => duplicateApi.notDuplicate(p.duplicate._id, p.original._id), 'Marked as different bugs')}
                  >
                    <Icon name="x" size={14} /> Not a duplicate
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="section-head">
        <h2><Icon name="merge" size={17} /> Linked groups</h2>
        <span className="muted small">Original reports and the duplicates linked to them</span>
      </div>
      {data.linked.length === 0 ? (
        <p className="muted">No duplicates linked yet.</p>
      ) : (
        <div className="group-grid">
          {data.linked.map((g) => (
            <article key={g.original._id} className="card group-card">
              <div className="group-head">
                <span className="dup-role role-original">Original</span>
                <span className="pill pill-amber">{g.count} duplicate{g.count === 1 ? '' : 's'}</span>
              </div>
              <Link to={`/issues/${g.original._id}`} className="dup-title">{g.original.title}</Link>
              <div className="badges"><StatusBadge status={g.original.status} /><PriorityBadge priority={g.original.priority} /></div>
              <ul className="group-dups">
                {g.duplicates.map((d) => (
                  <li key={d._id}>
                    <Icon name="copy" size={13} />
                    <Link to={`/issues/${d._id}`}>{d.title}</Link>
                    <button
                      type="button"
                      className="icon-btn"
                      title="Unlink"
                      aria-label={`Unlink ${d.title}`}
                      onClick={() => act(d._id, () => duplicateApi.unlink(d._id), 'Unlinked')}
                    >
                      <Icon name="unlink" size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}
      {toast}
    </div>
  );
}
