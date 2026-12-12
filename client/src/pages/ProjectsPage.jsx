import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { projectApi } from '../api';
import { EmptyState, ErrorBanner, Field, Spinner } from '../components/ui';
import { getErrorMessage, getFieldErrors } from '../utils/errors';
import { validateProject } from '../utils/validate';

export default function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', description: '' });
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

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
      setProjects((list) => [{ ...project, memberCount: 1, openIssues: 0 }, ...list]);
      setForm({ name: '', description: '' });
      setShowForm(false);
    } catch (err) {
      setFormErrors({ ...getFieldErrors(err), form: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <h1>Your projects</h1>
        <button type="button" className="btn btn-primary" onClick={() => setShowForm((s) => !s)}>
          {showForm ? 'Cancel' : '+ New project'}
        </button>
      </div>

      {showForm && (
        <form className="card form" onSubmit={create} noValidate>
          {formErrors.form && <div className="banner banner-error">{formErrors.form}</div>}
          <Field label="Project name *" htmlFor="pname" error={formErrors.name}>
            <input id="pname" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
          </Field>
          <Field label="Description" htmlFor="pdesc" error={formErrors.description}>
            <input id="pdesc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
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
        </EmptyState>
      )}

      <div className="project-grid">
        {projects.map((p) => (
          <Link key={p._id} to={`/projects/${p._id}`} className="card project-card">
            <div className="project-card-top">
              <h2>{p.name}</h2>
              {p.isOwner && <span className="badge">Owner</span>}
            </div>
            {p.description && <p className="muted">{p.description}</p>}
            <div className="project-card-stats">
              <span>
                <b>{p.openIssues}</b> open issue{p.openIssues === 1 ? '' : 's'}
              </span>
              <span>
                <b>{p.memberCount}</b> member{p.memberCount === 1 ? '' : 's'}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
