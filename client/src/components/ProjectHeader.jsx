import { Link, NavLink } from 'react-router-dom';

/** Project title plus Dashboard / Issues tabs. */
export default function ProjectHeader({ project, action }) {
  if (!project) return null;
  return (
    <div className="project-header">
      <div>
        <Link to="/" className="crumb">
          ← All projects
        </Link>
        <h1>{project.name}</h1>
        {project.description && <p className="muted">{project.description}</p>}
      </div>
      <div className="project-header-right">
        <nav className="tabs">
          <NavLink end to={`/projects/${project._id}`}>
            Dashboard
          </NavLink>
          <NavLink to={`/projects/${project._id}/issues`}>Issues</NavLink>
        </nav>
        {action}
      </div>
    </div>
  );
}
