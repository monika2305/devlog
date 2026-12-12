import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { duplicateApi, issueApi } from '../api';
import Comments from '../components/Comments';
import Icon from '../components/Icon';
import IssueForm from '../components/IssueForm';
import MarkDuplicateModal from '../components/MarkDuplicateModal';
import Timeline from '../components/Timeline';
import WorkflowStepper from '../components/WorkflowStepper';
import { DueBadge, ErrorBanner, LabelList, Person, PriorityBadge, ResolutionBadge, Spinner, StatusBadge } from '../components/ui';
import useProject from '../hooks/useProject';
import { getErrorMessage, getFieldErrors } from '../utils/errors';
import { formatDate, timeAgo, toDateInput } from '../utils/format';
import { PRIORITIES, PRIORITY_LABEL, RESOLUTIONS, RESOLUTION_LABEL } from '../utils/labels';

function Section({ title, text }) {
  if (!text) return null;
  return (
    <div className="detail-section">
      <h3>{title}</h3>
      <p className="pre">{text}</p>
    </div>
  );
}

export default function IssueDetailPage() {
  const { issueId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null); // { issue, allowedNextStatuses, canDelete }
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [editing, setEditing] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [pendingResolve, setPendingResolve] = useState(false);
  const [resolution, setResolution] = useState('fixed');
  const [markingDuplicate, setMarkingDuplicate] = useState(false);
  const [linking, setLinking] = useState(false);
  const { project, error: projectError } = useProject(data?.issue.project);

  const load = useCallback(async () => {
    setLoadError('');
    try {
      setData(await issueApi.get(issueId));
    } catch (err) {
      setLoadError(getErrorMessage(err));
    }
  }, [issueId]);

  useEffect(() => {
    load();
  }, [load]);

  /** Sends a PATCH and shows the server's message if it is rejected. */
  const update = async (changes) => {
    setSaving(true);
    setActionError('');
    try {
      setData(await issueApi.update(issueId, changes));
      return true;
    } catch (err) {
      setActionError(getErrorMessage(err));
      setFieldErrors(getFieldErrors(err));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const move = (status) => {
    if (status === 'resolved') {
      setPendingResolve(true); // ask for a resolution first
      return;
    }
    update({ status });
  };

  const confirmResolve = async () => {
    if (await update({ status: 'resolved', resolution })) setPendingResolve(false);
  };

  const saveEdit = async (values) => {
    if (await update(values)) setEditing(false);
  };

  const remove = async () => {
    if (!window.confirm('Delete this issue permanently? This cannot be undone.')) return;
    try {
      await issueApi.remove(issueId);
      navigate(`/projects/${data.issue.project}/issues`);
    } catch (err) {
      setActionError(getErrorMessage(err));
    }
  };

  const linkDuplicate = async (original) => {
    setLinking(true);
    setActionError('');
    try {
      setData(await duplicateApi.mark(issueId, original._id));
      setMarkingDuplicate(false);
    } catch (err) {
      setActionError(getErrorMessage(err));
      setMarkingDuplicate(false);
    } finally {
      setLinking(false);
    }
  };

  const unlinkDuplicate = async () => {
    try {
      setData(await duplicateApi.unlink(issueId));
    } catch (err) {
      setActionError(getErrorMessage(err));
    }
  };

  const addComment = async (text) => {
    try {
      setData(await issueApi.comment(issueId, text));
    } catch (err) {
      throw new Error(getErrorMessage(err));
    }
  };

  const failure = loadError || projectError;
  if (failure) return <div className="page"><ErrorBanner message={failure} onRetry={load} /></div>;
  if (!data || !project) return <Spinner />;

  const { issue, allowedNextStatuses, canDelete, duplicates = [] } = data;
  const hasDetails = issue.description || issue.stepsToReproduce || issue.expectedBehavior || issue.actualBehavior;

  return (
    <div className="page">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to={`/projects/${project._id}`}>{project.name}</Link>
        <span>/</span>
        <Link to={`/projects/${project._id}/issues`}>Issues</Link>
        <span>/</span>
        <span>#{issue._id.slice(-5)}</span>
      </nav>

      <div className="issue-head">
        <div>
          <h1>{issue.title}</h1>
          <div className="badges">
            <StatusBadge status={issue.status} />
            <PriorityBadge priority={issue.priority} />
            <ResolutionBadge resolution={issue.resolution} />
            <DueBadge dueDate={issue.dueDate} status={issue.status} compact />
            <LabelList labels={issue.labels} max={6} />
            <span className="muted small">
              Reported by <b>{issue.createdBy?.name}</b> {timeAgo(issue.createdAt)}
            </span>
          </div>
        </div>
        {!editing && (
          <div className="issue-head-actions">
            <Link to={`/projects/${project._id}/time-machine?issue=${issue._id}`} className="btn">
              <Icon name="history" size={15} /> Time Machine
            </Link>
            {!issue.duplicateOf && duplicates.length === 0 && (
              <button type="button" className="btn" onClick={() => setMarkingDuplicate(true)}>
                <Icon name="copy" size={15} /> Mark duplicate
              </button>
            )}
            <button type="button" className="btn" onClick={() => setEditing(true)}>
              <Icon name="edit" size={15} /> Edit
            </button>
            {canDelete && (
              <button type="button" className="btn btn-danger" onClick={remove}>
                <Icon name="trash" size={15} /> Delete
              </button>
            )}
          </div>
        )}
      </div>

      <ErrorBanner message={actionError} />

      {issue.duplicateOf && (
        <div className="dup-banner">
          <Icon name="copy" size={17} />
          <span>
            This is a duplicate of <Link to={`/issues/${issue.duplicateOf._id}`}>#{issue.duplicateOf._id.slice(-5)} {issue.duplicateOf.title}</Link>
          </span>
          <StatusBadge status={issue.duplicateOf.status} />
          <button type="button" className="btn btn-small" onClick={unlinkDuplicate}>
            <Icon name="unlink" size={14} /> Unlink
          </button>
        </div>
      )}

      {editing ? (
        <IssueForm
          projectId={project._id}
          members={project.members}
          excludeId={issue._id}
          checkDuplicates={false}
          initial={{
            title: issue.title,
            description: issue.description,
            stepsToReproduce: issue.stepsToReproduce,
            expectedBehavior: issue.expectedBehavior,
            actualBehavior: issue.actualBehavior,
            environment: issue.environment,
            linkedUrl: issue.linkedUrl,
            priority: issue.priority,
            assignee: issue.assignee?._id || '',
            dueDate: issue.dueDate,
            labels: issue.labels || [],
          }}
          submitLabel="Save changes"
          serverErrors={fieldErrors}
          submitting={saving}
          onSubmit={saveEdit}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <>
          <WorkflowStepper status={issue.status} allowed={allowedNextStatuses} onMove={move} disabled={saving} />

          {pendingResolve && (
            <div className="card resolve-box">
              <label htmlFor="resolution">
                <Icon name="checkCircle" size={16} /> How was it resolved?
              </label>
              <div className="resolve-options">
                {RESOLUTIONS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`option ${resolution === r ? 'selected' : ''}`}
                    onClick={() => setResolution(r)}
                    aria-pressed={resolution === r}
                  >
                    {RESOLUTION_LABEL[r]}
                  </button>
                ))}
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn-ghost btn-small" onClick={() => setPendingResolve(false)}>Cancel</button>
                <button type="button" className="btn btn-primary btn-small" onClick={confirmResolve} disabled={saving}>Mark resolved</button>
              </div>
            </div>
          )}

          <div className="detail-grid">
            <div className="detail-main">
              <section className="card">
                <Section title="Summary" text={issue.description} />
                <Section title="Reproduction steps" text={issue.stepsToReproduce} />
                <div className="grid-2 expected-actual">
                  {issue.expectedBehavior && (
                    <div className="ea ea-expected">
                      <h3><Icon name="check" size={14} /> Expected</h3>
                      <p className="pre">{issue.expectedBehavior}</p>
                    </div>
                  )}
                  {issue.actualBehavior && (
                    <div className="ea ea-actual">
                      <h3><Icon name="alert" size={14} /> Actual</h3>
                      <p className="pre">{issue.actualBehavior}</p>
                    </div>
                  )}
                </div>
                {!hasDetails && <p className="muted">No details yet. Click Edit to add reproduction steps.</p>}
              </section>
              {duplicates.length > 0 && (
                <section className="card dup-reports">
                  <div className="card-head">
                    <h2><Icon name="merge" size={16} /> {duplicates.length} duplicate report{duplicates.length === 1 ? '' : 's'} linked</h2>
                    <Link to={`/projects/${project._id}/duplicates`} className="small">Duplicate Detective</Link>
                  </div>
                  <ul>
                    {duplicates.map((d) => (
                      <li key={d._id}>
                        <Icon name="copy" size={13} />
                        <Link to={`/issues/${d._id}`}>{d.title}</Link>
                        <StatusBadge status={d.status} />
                        <span className="muted small">reported by {d.createdBy?.name} {timeAgo(d.createdAt)}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <Comments comments={issue.comments} onAdd={addComment} />
            </div>

            <aside className="detail-side">
              <section className="card props">
                <h3>Properties</h3>
                <label htmlFor="side-priority">
                  <Icon name="flag" size={14} /> Priority
                </label>
                <select id="side-priority" value={issue.priority} disabled={saving} onChange={(e) => update({ priority: e.target.value })}>
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>
                  ))}
                </select>
                <label htmlFor="side-assignee">
                  <Icon name="user" size={14} /> Assignee
                </label>
                <select id="side-assignee" value={issue.assignee?._id || ''} disabled={saving} onChange={(e) => update({ assignee: e.target.value || null })}>
                  <option value="">Unassigned</option>
                  {project.members.map((m) => (
                    <option key={m._id} value={m._id}>{m.name}</option>
                  ))}
                </select>
                <label htmlFor="side-due">
                  <Icon name="calendar" size={14} /> Due date
                </label>
                <input
                  id="side-due"
                  type="date"
                  value={toDateInput(issue.dueDate)}
                  disabled={saving}
                  onChange={(e) => update({ dueDate: e.target.value || null })}
                />
                <div className="side-due-badge"><DueBadge dueDate={issue.dueDate} status={issue.status} /></div>
                <dl className="prop-list">
                  <dt><Icon name="tag" size={14} /> Labels</dt>
                  <dd>{issue.labels?.length ? <LabelList labels={issue.labels} max={6} /> : <span className="muted">None (Edit to add)</span>}</dd>
                  <dt><Icon name="user" size={14} /> Reporter</dt>
                  <dd><Person user={issue.createdBy} size={20} /></dd>
                  {issue.environment && (
                    <>
                      <dt><Icon name="monitor" size={14} /> Environment</dt>
                      <dd>{issue.environment}</dd>
                    </>
                  )}
                  {issue.linkedUrl && (
                    <>
                      <dt><Icon name="link" size={14} /> Linked PR</dt>
                      <dd><a href={issue.linkedUrl} target="_blank" rel="noreferrer">{issue.linkedUrl.replace(/^https?:\/\//, '')}</a></dd>
                    </>
                  )}
                  <dt><Icon name="clock" size={14} /> Created</dt>
                  <dd>{formatDate(issue.createdAt)}</dd>
                  {issue.resolvedAt && (
                    <>
                      <dt><Icon name="checkCircle" size={14} /> Resolved</dt>
                      <dd>{formatDate(issue.resolvedAt)}</dd>
                    </>
                  )}
                </dl>
              </section>
              <Timeline activity={issue.activity} resolution={issue.resolution} />
            </aside>
          </div>
        </>
      )}
      {markingDuplicate && (
        <MarkDuplicateModal issue={issue} busy={linking} onConfirm={linkDuplicate} onClose={() => setMarkingDuplicate(false)} />
      )}
    </div>
  );
}
