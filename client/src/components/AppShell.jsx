import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCurrentProject } from '../context/ProjectContext';
import { colorFor } from '../utils/colors';
import Icon from './Icon';
import { Avatar } from './ui';

/** Sidebar + top bar layout used by every logged-in page. */
export default function AppShell() {
  const { user, logout } = useAuth();
  const { currentProject: project, setCurrentProject } = useCurrentProject();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    setCurrentProject(null);
    navigate('/login');
  };

  const link = ({ isActive }) => `side-link ${isActive ? 'active' : ''}`;

  return (
    <div className="shell">
      <aside className="sidebar">
        <NavLink to="/" className="brand">
          <span className="brand-mark">
            <Icon name="bug" size={18} />
          </span>
          DevLog
        </NavLink>

        <nav className="side-nav">
          <NavLink end to="/" className={link}>
            <Icon name="folder" /> All projects
          </NavLink>
        </nav>

        {project && (
          <div className="side-project">
            <div className="side-project-name">
              <span className="tile tile-small" style={{ background: colorFor(project.name) }}>
                {project.name[0]}
              </span>
              <span>{project.name}</span>
            </div>
            <nav className="side-nav">
              <NavLink end to={`/projects/${project._id}`} className={link}>
                <Icon name="grid" /> Dashboard
              </NavLink>
              <NavLink to={`/projects/${project._id}/issues`} end className={link}>
                <Icon name="list" /> Issues
              </NavLink>
              <NavLink to={`/projects/${project._id}/issues/new`} className={link}>
                <Icon name="plus" /> Report a bug
              </NavLink>
              <NavLink to={`/projects/${project._id}/members`} className={link}>
                <Icon name="users" /> Members
                <span className="side-count">{project.members?.length}</span>
              </NavLink>
            </nav>
          </div>
        )}

        <div className="side-footer">
          <Avatar name={user?.name} size={32} />
          <div className="side-user">
            <strong>{user?.name}</strong>
            <span className="muted small">{user?.email}</span>
          </div>
          <button type="button" className="icon-btn" onClick={handleLogout} title="Log out" aria-label="Log out">
            <Icon name="logout" size={17} />
          </button>
        </div>
      </aside>

      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
