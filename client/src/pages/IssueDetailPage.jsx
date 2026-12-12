import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { issueApi, projectApi } from '../api';
import Comments from '../components/Comments';
import IssueForm from '../components/IssueForm';
import Timeline from '../components/Timeline';
import { ErrorBanner, PriorityBadge, ResolutionBadge, Spinner, StatusBadge } from '../components/ui';
import { getErrorMessage, getFieldErrors } from '../utils/errors';
import { formatDate } from '../utils/format';
import { PRIORITIES, PRIORITY_LABEL, RESOLUTIONS, RESOLUTION_LABEL, STATUS_LABEL } from '../utils/labels';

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
  const [project, setProject] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [editing, setEditing] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [pendingResolve, setPendingResolve] = useState(false);
  const [resolution, setResolution] = useState('fixed');

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const result = await issueApi.get(issueId);
      setData(result);
      setProject(await projectApi.get(result.issue.project));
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

  const changeStatus = (status) => {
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

  const addComment = async (text) => {
    try {
      setData(await issueApi.comment(issueId, text));
    } catch (err) {
      throw new Error(getErrorMessage(err));
    }
  };

  if (loadError) return <div className="page"><ErrorBanner message={loadError} onRetry={load} /></div>;
  if (!data || !project) return <Spinner />;

  const { issue, allowedNextStatuses, canDelete } = data;

  return (
    <div className="page">
      <Link to={`/projects/${project._id}/issues`} className="crumb">
        ← {project.name} issues
      </Link>

      <div className="issue-head">
        <div>
          <h1>{issue.title}</h1>
          <div className="badges">
            <StatusBadge status={issue.status} />
            <PriorityBadge priority={issue.priority} />
            <ResolutionBadge resolution={issue.resolution} />
          </div>
          <p className="muted small">
            Reported by {issue.createdBy?.name} on {formatDate(issue.createdAt)}
          </p>
        </div>
        <div className="issue-head-actions">
          {!editing && (
            <button type="button" className="btn" onClick={() => setEditing(true)}>
              Edit
            </button>
          )}
          {canDelete && (
            <button type="button" className="btn btn-danger" onClick={remove}>
              Delete
            </button>
          )}
        </div>
      </div>

      <ErrorBanner message={actionError} />

      <div className="detail-grid">
        <div className="detail-main">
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
              }}
              submitLabel="Save changes"
              serverErrors={fieldErrors}
              submitting={saving}
              onSubmit={saveEdit}
              onCancel={() => setEditing(false)}
            />
          ) : (
            <section className="card">
              <Section title="Description" text={issue.description} />
              <Section title="Steps to reproduce" text={issue.stepsToReproduce} />
              <div className="grid-2">
                <Section title="Expected behaviour" text={issue.expectedBehavior} />
                <Section title="Actual behaviour" text={issue.actualBehavior} />
              </div>
              <Section title="Environment" text={issue.environment} />
              {issue.linkedUrl && (
                <div className="detail-section">
                  <h3>Linked PR / commit</h3>
                  <a href={issue.linkedUrl} target="_blank" rel="noreferrer">
                    {issue.linkedUrl}
                  </a>
                </div>
              )}
              {!issue.description && !issue.stepsToReproduce && !issue.expectedBehavior && !issue.actualBehavior && (
                <p className="muted">No details yet. Click Edit to add steps to reproduce.</p>
              )}
            </section>
          )}
          <Comments comments={issue.comments} onAdd={addComment} />
        </div>

        <aside className="detail-side">
          <section className="card">
            <h2>Workflow</h2>
            <p className="muted small">Current status: <b>{STATUS_LABEL[issue.status]}</b></p>
            {pendingResolve ? (
              <div className="resolve-box">
                <label htmlFor="resolution">How was it resolved?</label>
                <select id="resolution" value={resolution} onChange={(e) => setResolution(e.target.value)}>
                  {RESOLUTIONS.map((r) => (
                    <option key={r} value={r}>
                      {RESOLUTION_LABEL[r]}
                    </option>
                  ))}
                </select>
                <div className="form-actions">
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => setPendingResolve(false)}>
                    Cancel
                  </button>
                  <button type="button" className="btn btn-primary btn-small" onClick={confirmResolve} disabled={saving}>
                    Mark resolved
                  </button>
                </div>
              </div>
            ) : (
              <div className="status-actions">
                {allowedNextStatuses.map((s) => (
                  <button key={s} type="button" className="btn btn-small" disabled={saving} onClick={() => changeStatus(s)}>
                    Move to {STATUS_LABEL[s]}
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="card">
            <h2>Details</h2>
            <label htmlFor="side-priority" className="small muted">Priority</label>
            <select id="side-priority" value={issue.priority} disabled={saving} onChange={(e) => update({ priority: e.target.value })}>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABEL[p]}
                </option>
              ))}
            </select>
            <label htmlFor="side-assignee" className="small muted">Assignee</label>
            <select
              id="side-assignee"
              value={issue.assignee?._id || ''}
              disabled={saving}
              onChange={(e) => update({ assignee: e.target.value || null })}
            >
              <option value="">Unassigned</option>
              {project.members.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.name}
                </option>
              ))}
            </select>
            {issue.resolvedAt && <p className="muted small">Resolved {formatDate(issue.resolvedAt)}</p>}
          </section>

          <Timeline activity={issue.activity} resolution={issue.resolution} />
        </aside>
      </div>
    </div>
  );
}
