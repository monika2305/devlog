import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { projectApi } from '../api';
import Icon from '../components/Icon';
import PageHeader from '../components/PageHeader';
import { EmptyState, ErrorBanner, Field, Spinner } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useCurrentProject } from '../context/ProjectContext';
import { colorFor } from '../utils/colors';
import { getErrorMessage, getFieldErrors } from '../utils/errors';
import { validateProject } from '../utils/validate';

export default function ProjectsPage() {
  const { user } = useAuth();
  const { setCurrentProject } = useCurrentProject();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', description: '' });
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  // No project is "current" on the project list.
  useEffect(() => setCurrentProject(null), [setCurrentProject]);

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    projectApi
      .list()
      .then(setProjects)
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  const create = async (e) => {
    e.preventDefault();
    const errs = validateProject(form);
    setFormErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      const project = await projectApi.create(form);
      setProjects((list) => [{ ...project, memberCount: 1, openIssues: 0, criticalIssues: 0 }, ...list]);
      setForm({ name: '', description: '' });
      setShowForm(false);
    } catch (err) {
      setFormErrors({ ...getFieldErrors(err), form: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const totalOpen = projects.reduce((sum, p) => sum + p.openIssues, 0);

  return (
    <div className="page">
      <PageHeader
        eyebrow={`Hi ${user?.name?.split(' ')[0] || 'there'} 👋`}
        title="Your projects"
        subtitle={projects.length ? `${projects.length} project${projects.length === 1 ? '' : 's'} · ${totalOpen} unfinished issue${totalOpen === 1 ? '' : 's'}` : null}
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setShowForm((s) => !s)}>
            <Icon name={showForm ? 'arrowLeft' : 'plus'} size={16} /> {showForm ? 'Cancel' : 'New project'}
          </button>
        }
      />

      {showForm && (
        <form className="card form new-project" onSubmit={create} noValidate>
          <h2>New project</h2>
          {formErrors.form && <div className="banner banner-error">{formErrors.form}</div>}
          <div className="grid-2">
            <Field label="Project name *" htmlFor="pname" icon="folder" error={formErrors.name}>
              <input id="pname" placeholder="e.g. Campus Events App" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
            </Field>
            <Field label="Description" htmlFor="pdesc" error={formErrors.description}>
              <input id="pdesc" placeholder="What are you building?" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </Field>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Creating…' : 'Create project'}
            </button>
          </div>
        </form>
      )}

      <ErrorBanner message={error} onRetry={load} />
      {loading && <Spinner />}

      {!loading && !error && projects.length === 0 && (
        <EmptyState title="No projects yet">
          <p className="muted">Create a project, add your teammates, and start reporting bugs.</p>
          <button type="button" className="btn btn-primary" onClick={() => setShowForm(true)}>
            <Icon name="plus" size={16} /> Create your first project
          </button>
        </EmptyState>
      )}

      <div className="project-grid">
        {projects.map((p) => (
          <Link key={p._id} to={`/projects/${p._id}`} className="card project-card">
            <div className="project-card-top">
              <span className="tile" style={{ background: colorFor(p.name) }}>
                {p.name[0].toUpperCase()}
              </span>
              {p.isOwner && <span className="badge">Owner</span>}
            </div>
            <h2>{p.name}</h2>
            <p className="muted project-desc">{p.description || 'No description'}</p>
            <div className="project-card-stats">
              <span>
                <Icon name="circleDot" size={14} /> <b>{p.openIssues}</b> unfinished
              </span>
              {p.criticalIssues > 0 && (
                <span className="text-critical">
                  <Icon name="flame" size={14} /> <b>{p.criticalIssues}</b> critical
                </span>
              )}
              <span>
                <Icon name="users" size={14} /> <b>{p.memberCount}</b>
              </span>
            </div>
          </Link>
        ))}
        {!loading && projects.length > 0 && (
          <button type="button" className="project-card project-card-new" onClick={() => setShowForm(true)}>
            <Icon name="plus" size={22} />
            New project
          </button>
        )}
      </div>
    </div>
  );
}
