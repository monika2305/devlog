import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { issueApi, projectApi } from '../api';
import Icon from '../components/Icon';
import PageHeader from '../components/PageHeader';
import RowMenu from '../components/RowMenu';
import useToast from '../components/Toast';
import { Avatar, DueBadge, ErrorBanner, LabelList, PriorityBadge, Spinner } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import useProject from '../hooks/useProject';
import { getErrorMessage } from '../utils/errors';
import { RESOLUTIONS, RESOLUTION_LABEL, STATUSES, STATUS_LABEL, canMove } from '../utils/labels';

const COLUMN_ICON = { open: 'circle', 'in-progress': 'circleDot', resolved: 'checkCircle', closed: 'check' };

/**
 * Kanban board. Drag a card to another column to change its status.
 * While dragging, columns the workflow does not allow are greyed out; a drop
 * there is refused with a message and the card stays where it was. The
 * server enforces the same rules, so the board can never break them.
 */
export default function BoardPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { project, error: projectError } = useProject(projectId);
  const [columns, setColumns] = useState(null);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(null); // the issue being dragged
  const [overColumn, setOverColumn] = useState(null);
  const [pendingResolve, setPendingResolve] = useState(null); // issue waiting for a resolution
  const [search, setSearch] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);
  const [toast, showToast] = useToast();

  const load = useCallback(() => {
    setError('');
    projectApi.board(projectId).then(setColumns).catch((err) => setError(getErrorMessage(err)));
  }, [projectId]);

  useEffect(load, [load]);

  /** Moves a card in local state (used optimistically, and to roll back). */
  const moveLocal = (issue, from, to) => {
    setColumns((cols) => ({
      ...cols,
      [from]: cols[from].filter((i) => i._id !== issue._id),
      [to]: [{ ...issue, status: to }, ...cols[to]],
    }));
  };

  const applyMove = async (issue, to, resolution) => {
    const from = issue.status;
    moveLocal(issue, from, to);
    try {
      await issueApi.update(issue._id, resolution ? { status: to, resolution } : { status: to });
      showToast(`Moved to ${STATUS_LABEL[to]}`);
    } catch (err) {
      moveLocal({ ...issue, status: to }, to, from); // roll back
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleDrop = (to) => {
    const issue = dragging;
    setDragging(null);
    setOverColumn(null);
    if (!issue || issue.status === to) return;
    if (!canMove(issue.status, to)) {
      showToast(`Cannot move from ${STATUS_LABEL[issue.status]} to ${STATUS_LABEL[to]}. Follow the workflow.`, 'error');
      return;
    }
    if (to === 'resolved') {
      setPendingResolve(issue);
      return;
    }
    applyMove(issue, to);
  };

  /** Row-menu actions on a card (keyboard-friendly alternative to dragging). */
  const handleAction = async (issue, changes) => {
    try {
      await issueApi.update(issue._id, changes);
      load();
      showToast('Issue updated');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const filtered = useMemo(() => {
    if (!columns) return null;
    const q = search.trim().toLowerCase();
    const keep = (i) => (!q || i.title.toLowerCase().includes(q)) && (!onlyMine || i.assignee?._id === user?._id);
    return Object.fromEntries(STATUSES.map((s) => [s, columns[s].filter(keep)]));
  }, [columns, search, onlyMine, user]);

  const failure = projectError || error;
  if (failure) return <div className="page"><ErrorBanner message={failure} onRetry={load} /></div>;
  if (!project || !filtered) return <Spinner />;

  return (
    <div className="page page-wide">
      <PageHeader
        eyebrow={project.name}
        title="Board"
        subtitle="Drag cards between columns. Only moves allowed by the workflow are accepted."
        actions={
          <>
            <Link to={`/projects/${projectId}/issues`} className="btn">
              <Icon name="list" size={16} /> List view
            </Link>
            <Link to={`/projects/${projectId}/issues/new`} className="btn btn-primary">
              <Icon name="plus" size={16} /> Report a bug
            </Link>
          </>
        }
      />

      <div className="board-toolbar">
        <label className="search-box">
          <Icon name="search" size={16} />
          <input type="search" placeholder="Filter cards…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Filter cards" />
        </label>
        <button type="button" className={`toggle-chip ${onlyMine ? 'on' : ''}`} aria-pressed={onlyMine} onClick={() => setOnlyMine((v) => !v)}>
          <Icon name="user" size={14} /> Only my issues
        </button>
      </div>

      <div className="board">
        {STATUSES.map((status) => {
          const allowed = dragging && dragging.status !== status && canMove(dragging.status, status);
          const blocked = dragging && dragging.status !== status && !allowed;
          return (
            <section
              key={status}
              className={`board-col col-${status} ${allowed ? 'drop-ok' : ''} ${blocked ? 'drop-blocked' : ''} ${overColumn === status ? 'drop-over' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = blocked ? 'none' : 'move';
                if (overColumn !== status) setOverColumn(status);
              }}
              onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setOverColumn(null)}
              onDrop={(e) => {
                e.preventDefault();
                handleDrop(status);
              }}
              aria-label={`${STATUS_LABEL[status]} column`}
            >
              <header className="board-col-head">
                <Icon name={COLUMN_ICON[status]} size={15} />
                <span>{STATUS_LABEL[status]}</span>
                <span className="tab-count">{filtered[status].length}</span>
              </header>
              {blocked && (
                <div className="drop-hint">
                  <Icon name="x" size={14} /> Not allowed from {STATUS_LABEL[dragging.status]}
                </div>
              )}
              {allowed && (
                <div className="drop-hint ok">
                  <Icon name="arrowRight" size={14} /> Drop to move here
                </div>
              )}
              <div className="board-cards">
                {filtered[status].length === 0 && !dragging && <p className="board-empty">No issues</p>}
                {filtered[status].map((issue) => (
                  <article
                    key={issue._id}
                    className={`board-card ${dragging?._id === issue._id ? 'is-dragging' : ''}`}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', issue._id);
                      setDragging(issue);
                    }}
                    onDragEnd={() => {
                      setDragging(null);
                      setOverColumn(null);
                    }}
                    onClick={() => navigate(`/issues/${issue._id}`)}
                    onKeyDown={(e) => e.key === 'Enter' && navigate(`/issues/${issue._id}`)}
                    tabIndex={0}
                  >
                    <div className="board-card-top">
                      <span className="muted small">#{issue._id.slice(-5)}</span>
                      <RowMenu issue={issue} members={project.members} onAction={handleAction} />
                    </div>
                    <p className="board-card-title">{issue.title}</p>
                    <LabelList labels={issue.labels} max={2} />
                    <div className="board-card-foot">
                      <PriorityBadge priority={issue.priority} />
                      <DueBadge dueDate={issue.dueDate} status={issue.status} compact />
                      <span className="board-card-assignee">
                        {issue.assignee ? <Avatar name={issue.assignee.name} size={24} /> : <span className="avatar avatar-empty" style={{ width: 24, height: 24 }}><Icon name="user" size={13} /></span>}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {pendingResolve && (
        <div className="modal-overlay" onMouseDown={() => setPendingResolve(null)} role="presentation">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="resolve-title" onMouseDown={(e) => e.stopPropagation()}>
            <h2 id="resolve-title"><Icon name="checkCircle" size={18} /> How was it resolved?</h2>
            <p className="muted">{pendingResolve.title}</p>
            <div className="resolve-options">
              {RESOLUTIONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  className="option"
                  onClick={() => {
                    const issue = pendingResolve;
                    setPendingResolve(null);
                    applyMove(issue, 'resolved', r);
                  }}
                >
                  {RESOLUTION_LABEL[r]}
                </button>
              ))}
            </div>
            <div className="form-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setPendingResolve(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
      {toast}
    </div>
  );
}
