import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCurrentProject } from '../context/ProjectContext';
import { useTheme } from '../context/ThemeContext';
import { colorFor } from '../utils/colors';
import CommandPalette from './CommandPalette';
import Icon from './Icon';
import NotificationBell from './NotificationBell';
import { Avatar } from './ui';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/** Sidebar + top bar layout used by every logged-in page. */
export default function AppShell() {
  const { user, logout } = useAuth();
  const { currentProject: project, setCurrentProject } = useCurrentProject();
  const { theme, toggle } = useTheme();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const navigate = useNavigate();

  // Ctrl+K / Cmd+K opens the command palette from anywhere.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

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
              <NavLink to={`/projects/${project._id}/board`} className={link}>
                <Icon name="kanban" /> Board
              </NavLink>
              <NavLink to={`/projects/${project._id}/analytics`} className={link}>
                <Icon name="chart" /> Analytics
              </NavLink>
              <NavLink to={`/projects/${project._id}/issues/new`} className={link}>
                <Icon name="plus" /> Report a bug
              </NavLink>
              <NavLink to={`/projects/${project._id}/members`} className={link}>
                <Icon name="users" /> Members
                <span className="side-count">{project.members?.length}</span>
              </NavLink>
            </nav>
            <div className="side-section">Insights</div>
            <nav className="side-nav">
              <NavLink to={`/projects/${project._id}/duplicates`} className={link}>
                <span className="side-feature f-amber"><Icon name="detective" size={14} /></span> Duplicate Detective
              </NavLink>
              <NavLink to={`/projects/${project._id}/time-machine`} className={link}>
                <span className="side-feature f-violet"><Icon name="history" size={14} /></span> Time Machine
              </NavLink>
              <NavLink to={`/projects/${project._id}/pulse`} className={link}>
                <span className="side-feature f-green"><Icon name="pulse" size={14} /></span> Team Pulse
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

      <div className="main-col">
        <header className="topbar">
          <button type="button" className="search-trigger" onClick={() => setPaletteOpen(true)}>
            <Icon name="search" size={16} />
            <span>Search or jump to…</span>
            <kbd>{isMac ? '⌘' : 'Ctrl'} K</kbd>
          </button>
          <div className="topbar-actions">
            <button
              type="button"
              className="icon-btn icon-btn-lg"
              onClick={toggle}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={19} />
            </button>
            <NotificationBell />
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
