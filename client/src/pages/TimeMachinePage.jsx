import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { issueApi } from '../api';
import FeatureHero, { HeroStat } from '../components/FeatureHero';
import Icon from '../components/Icon';
import { EmptyState, ErrorBanner, LabelList, PriorityBadge, Spinner, StatusBadge } from '../components/ui';
import useDebounce from '../hooks/useDebounce';
import useProject from '../hooks/useProject';
import { getErrorMessage } from '../utils/errors';
import { formatDate, formatDay, timeAgo } from '../utils/format';
import { PRIORITY_LABEL, RESOLUTION_LABEL, STATUS_LABEL } from '../utils/labels';
import { buildTimeline, formatDuration, statusDurations } from '../utils/timeMachine';

const EVENT_ICON = { created: 'bug', status: 'circleDot', assignee: 'user', priority: 'flag', comment: 'message', due: 'calendar', labels: 'tag', duplicate: 'copy' };

function describe(e) {
  switch (e.type) {
    case 'created': return 'reported the issue';
    case 'status': return <>moved it from <b>{STATUS_LABEL[e.from]}</b> to <b>{STATUS_LABEL[e.to]}</b></>;
    case 'priority': return <>changed priority from <b>{PRIORITY_LABEL[e.from]}</b> to <b>{PRIORITY_LABEL[e.to]}</b></>;
    case 'assignee': return e.to ? <>assigned it to <b>{e.to}</b>{e.from ? <> (was {e.from})</> : null}</> : <>unassigned <b>{e.from}</b></>;
    case 'due': return e.to ? <>set the due date to <b>{formatDay(e.to)}</b></> : 'removed the due date';
    case 'labels': return e.to ? <>set labels to <b>{e.to}</b></> : 'removed all labels';
    case 'comment': return 'left a comment';
    case 'duplicate': return e.to ? <>marked it as a duplicate of <b>{e.to}</b></> : 'removed the duplicate link';
    default: return e.type;
  }
}

/** One field of the snapshot card; highlighted when it changed in this step. */
function Field({ label, icon, changed, children }) {
  return (
    <div className={`tm-field ${changed ? 'tm-changed' : ''}`}>
      <span className="tm-field-label"><Icon name={icon} size={13} /> {label}</span>
      <span className="tm-field-value">{children}</span>
      {changed && <span className="tm-changed-tag">changed</span>}
    </div>
  );
}

/** Left column: pick which issue to rewind. */
function IssuePicker({ projectId, selectedId, onSelect }) {
  const [search, setSearch] = useState('');
  const [items, setItems] = useState([]);
  const debounced = useDebounce(search, 250);

  useEffect(() => {
    const controller = new AbortController();
    const params = { limit: 30, sort: 'updated', ...(debounced ? { search: debounced } : {}) };
    issueApi.list(projectId, params, controller.signal).then((r) => setItems(r.items)).catch(() => {});
    return () => controller.abort();
  }, [projectId, debounced]);

  return (
    <aside className="card tm-picker">
      <label className="search-box">
        <Icon name="search" size={15} />
        <input type="search" placeholder="Find an issue…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Find an issue" />
      </label>
      <ul>
        {items.map((i) => (
          <li key={i._id}>
            <button type="button" className={`tm-pick ${selectedId === i._id ? 'active' : ''}`} onClick={() => onSelect(i._id)}>
              <span className="tm-pick-title">{i.title}</span>
              <span className="tm-pick-meta"><StatusBadge status={i.status} /> <span className="muted small">{timeAgo(i.updatedAt)}</span></span>
            </button>
          </li>
        ))}
        {items.length === 0 && <li className="muted small tm-none">No issues found</li>}
      </ul>
    </aside>
  );
}

/**
 * Time Machine: pick an issue and drag the slider (or press play) to see
 * exactly what it looked like at every point in its history.
 */
export default function TimeMachinePage() {
  const { projectId } = useParams();
  const [params, setParams] = useSearchParams();
  const issueId = params.get('issue');
  const { project, error: projectError } = useProject(projectId);
  const [issue, setIssue] = useState(null);
  const [error, setError] = useState('');
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const playBtnRef = useRef(null);

  useEffect(() => {
    if (!issueId) return;
    setIssue(null);
    setError('');
    issueApi.get(issueId).then((d) => setIssue(d.issue)).catch((err) => setError(getErrorMessage(err)));
  }, [issueId]);

  const frames = useMemo(() => (issue ? buildTimeline(issue) : []), [issue]);
  const durations = useMemo(() => statusDurations(frames), [frames]);

  // Start at the latest state whenever a new issue loads.
  useEffect(() => {
    setStep(Math.max(0, frames.length - 1));
    setPlaying(false);
  }, [frames]);

  // Playback: advance one event every 1.2 s.
  useEffect(() => {
    if (!playing) return undefined;
    if (step >= frames.length - 1) {
      setPlaying(false);
      return undefined;
    }
    const t = setTimeout(() => setStep((s) => s + 1), 1200);
    return () => clearTimeout(t);
  }, [playing, step, frames.length]);

  // Keyboard: ← → to step, space to play/pause.
  useEffect(() => {
    const onKey = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(e.target.tagName) || frames.length < 2) return;
      if (e.key === 'ArrowLeft') { setPlaying(false); setStep((s) => Math.max(0, s - 1)); }
      if (e.key === 'ArrowRight') { setPlaying(false); setStep((s) => Math.min(frames.length - 1, s + 1)); }
      if (e.key === ' ') {
        e.preventDefault();
        playBtnRef.current?.click();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [frames.length]);

  if (projectError) return <div className="page"><ErrorBanner message={projectError} /></div>;
  if (!project) return <Spinner />;

  const frame = frames[step];
  const totalMs = frames.length ? Date.now() - new Date(frames[0].at).getTime() : 0;
  const select = (id) => setParams({ issue: id });
  const hasHistory = frames.length > 1;
  const goStart = () => { setPlaying(false); setStep(0); };
  const goEnd = () => { setPlaying(false); setStep(frames.length - 1); };
  const togglePlay = () => {
    if (!hasHistory) return;
    if (playing) { setPlaying(false); return; }
    // Replay from the beginning when we are already at the latest state.
    if (step >= frames.length - 1) setStep(0);
    setPlaying(true);
  };

  return (
    <div className="page page-wide">
      <FeatureHero
        icon="history"
        tone="violet"
        eyebrow={`${project.name} · Insights`}
        name="Time Machine"
        tagline="Rewind any issue to see exactly what it looked like at every moment: who reported, assigned, changed and resolved it."
      >
        {issue && (
          <>
            <HeroStat value={frames.length} label="Events recorded" />
            <HeroStat value={formatDuration(totalMs)} label="Age of the issue" />
            <HeroStat value={new Set(frames.map((f) => f.event.actor?.name)).size} label="People involved" />
            <HeroStat value={issue.comments.length} label="Comments" />
          </>
        )}
      </FeatureHero>

      <div className="tm-layout">
        <IssuePicker projectId={projectId} selectedId={issueId} onSelect={select} />

        <div className="tm-main">
          {!issueId && (
            <EmptyState icon="history" title="Pick an issue to rewind">
              <p className="muted">Choose an issue on the left. You can also open one from any issue page with the Time Machine button.</p>
            </EmptyState>
          )}
          <ErrorBanner message={error} />
          {issueId && !issue && !error && <Spinner label="Loading history…" />}

          {issue && frame && (
            <>
              <section className="card tm-player">
                <div className="tm-player-head">
                  <div>
                    <Link to={`/issues/${issue._id}`} className="tm-issue-title">{issue.title}</Link>
                    <div className="muted small">#{issue._id.slice(-5)} · step {step + 1} of {frames.length}</div>
                  </div>
                  <div className="tm-controls">
                    <button type="button" className="icon-btn icon-btn-lg" onClick={goStart} disabled={!hasHistory || step === 0} aria-label="Jump to the start" title="Start"><Icon name="skipBack" size={17} /></button>
                    <button type="button" ref={playBtnRef} className="btn btn-primary tm-play" onClick={togglePlay} disabled={!hasHistory} title={hasHistory ? 'Play the history from the start' : 'This issue has only one event so far'}>
                      <Icon name={playing ? 'pause' : 'play'} size={15} /> {playing ? 'Pause' : 'Replay'}
                    </button>
                    <button type="button" className="icon-btn icon-btn-lg" onClick={goEnd} disabled={!hasHistory || step === frames.length - 1} aria-label="Jump to now" title="Now"><Icon name="skipForward" size={17} /></button>
                  </div>
                </div>

                {!hasHistory && (
                  <div className="tm-single">
                    <Icon name="alert" size={15} />
                    <span>This issue has only <b>1 event</b> so far, so there is nothing to replay yet. Pick an issue with more history (for example <b>Login button not responding</b>), or change this issue's status, assignee or priority and come back.</span>
                  </div>
                )}

                <div className="tm-track">
                  <input
                    type="range"
                    disabled={!hasHistory}
                    min={0}
                    max={frames.length - 1}
                    value={step}
                    onChange={(e) => { setPlaying(false); setStep(Number(e.target.value)); }}
                    aria-label="Point in the issue's history"
                    style={{ '--progress': `${frames.length > 1 ? (step / (frames.length - 1)) * 100 : 100}%` }}
                  />
                  <div className="tm-markers">
                    {frames.map((f, i) => (
                      <button
                        key={f.event._id}
                        type="button"
                        className={`tm-marker m-${f.event.type} ${i === step ? 'current' : ''} ${i < step ? 'past' : ''}`}
                        style={{ left: `${frames.length > 1 ? (i / (frames.length - 1)) * 100 : 0}%` }}
                        onClick={() => { setPlaying(false); setStep(i); }}
                        title={`${f.event.actor?.name || 'Someone'}: ${f.event.type}, ${formatDate(f.at)}`}
                        aria-label={`Go to step ${i + 1}`}
                      />
                    ))}
                  </div>
                  <div className="tm-track-ends muted small">
                    <span>{formatDate(frames[0].at)}</span>
                    <span>{formatDate(frames[frames.length - 1].at)}</span>
                  </div>
                </div>

                <div className="tm-event" key={step}>
                  <span className={`tl-icon tl-${frame.event.type}`}><Icon name={EVENT_ICON[frame.event.type] || 'activity'} size={15} /></span>
                  <div>
                    <strong>{frame.event.actor?.name || 'Someone'}</strong> {describe(frame.event)}
                    <div className="muted small">{formatDate(frame.at)} · {timeAgo(frame.at)}</div>
                  </div>
                </div>
              </section>

              <div className="tm-grid">
                <section className="card tm-snapshot" key={`s-${step}`}>
                  <div className="card-head">
                    <h2><Icon name="clock" size={16} /> As of {formatDate(frame.at)}</h2>
                    {step < frames.length - 1 ? <span className="pill pill-violet">Past state</span> : <span className="pill pill-green">Current</span>}
                  </div>
                  <Field label="Status" icon="circleDot" changed={frame.changed.includes('status')}>
                    <StatusBadge status={frame.state.status} />
                    {frame.state.resolution && <span className="muted small"> · {RESOLUTION_LABEL[frame.state.resolution]}</span>}
                  </Field>
                  <Field label="Priority" icon="flag" changed={frame.changed.includes('priority')}><PriorityBadge priority={frame.state.priority} /></Field>
                  <Field label="Assignee" icon="user" changed={frame.changed.includes('assignee')}>{frame.state.assignee || <span className="muted">Unassigned</span>}</Field>
                  <Field label="Due date" icon="calendar" changed={frame.changed.includes('dueDate')}>{frame.state.dueDate ? formatDay(frame.state.dueDate) : <span className="muted">None</span>}</Field>
                  <Field label="Labels" icon="tag" changed={frame.changed.includes('labels')}>{frame.state.labels.length ? <LabelList labels={frame.state.labels} max={6} /> : <span className="muted">None</span>}</Field>
                  <Field label="Duplicate of" icon="copy" changed={frame.changed.includes('duplicateOf')}>{frame.state.duplicateOf || <span className="muted">—</span>}</Field>
                  <Field label="Comments" icon="message" changed={frame.changed.includes('comments')}>{frame.state.comments}</Field>
                </section>

                <section className="card">
                  <div className="card-head">
                    <h2><Icon name="history" size={16} /> Time in each status</h2>
                    <span className="muted small">Total {formatDuration(totalMs)}</span>
                  </div>
                  <div className="tm-duration-bar">
                    {durations.map((d) => (
                      <span key={`${d.status}-${d.from}`} className={`seg-${d.status}`} style={{ flex: Math.max(d.ms, totalMs * 0.02) }} title={`${STATUS_LABEL[d.status]}: ${formatDuration(d.ms)}`} />
                    ))}
                  </div>
                  <ul className="tm-durations">
                    {durations.map((d) => (
                      <li key={`l-${d.status}-${d.from}`}>
                        <span className={`status-dot dot-${d.status}`} />
                        <span>{STATUS_LABEL[d.status]}</span>
                        <span className="muted small">{formatDay(d.from)}{d.ongoing ? ' → now' : ''}</span>
                        <b>{formatDuration(d.ms)}</b>
                      </li>
                    ))}
                  </ul>
                  <p className="muted small tm-tip"><kbd>←</kbd> <kbd>→</kbd> step through history · <kbd>Space</kbd> play or pause</p>
                </section>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
