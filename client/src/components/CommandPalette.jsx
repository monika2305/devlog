import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { searchApi } from '../api';
import { useCurrentProject } from '../context/ProjectContext';
import { useTheme } from '../context/ThemeContext';
import useDebounce from '../hooks/useDebounce';
import Icon from './Icon';
import { StatusBadge } from './ui';

/**
 * Ctrl+K / Cmd+K command palette: jump to pages, run actions and search
 * issues and projects across everything you can see.
 * Keyboard: ↑ ↓ to move, Enter to open, Esc to close.
 */
export default function CommandPalette({ open, onClose }) {
  const navigate = useNavigate();
  const { currentProject: project } = useCurrentProject();
  const { theme, toggle } = useTheme();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState({ issues: [], projects: [] });
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const debounced = useDebounce(query.trim(), 200);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  useEffect(() => {
    if (!open || debounced.length < 2) {
      setResults({ issues: [], projects: [] });
      return undefined;
    }
    const controller = new AbortController();
    searchApi.search(debounced, controller.signal).then(setResults).catch(() => {});
    return () => controller.abort();
  }, [debounced, open]);

  // Build the flat list of items shown, grouped by section.
  const items = useMemo(() => {
    const base = project ? `/projects/${project._id}` : null;
    const actions = [
      base && { id: 'new', icon: 'plus', label: 'Report a bug', hint: project.name, run: () => navigate(`${base}/issues/new`) },
      base && { id: 'dash', icon: 'grid', label: 'Go to dashboard', run: () => navigate(base) },
      base && { id: 'issues', icon: 'list', label: 'Go to issues', run: () => navigate(`${base}/issues`) },
      base && { id: 'board', icon: 'kanban', label: 'Go to board', run: () => navigate(`${base}/board`) },
      base && { id: 'analytics', icon: 'chart', label: 'Go to analytics', run: () => navigate(`${base}/analytics`) },
      base && { id: 'detective', icon: 'detective', label: 'Duplicate Detective', hint: 'Insights', run: () => navigate(`${base}/duplicates`) },
      base && { id: 'timemachine', icon: 'history', label: 'Time Machine', hint: 'Insights', run: () => navigate(`${base}/time-machine`) },
      base && { id: 'pulse', icon: 'pulse', label: 'Team Pulse', hint: 'Insights', run: () => navigate(`${base}/pulse`) },
      base && { id: 'mine', icon: 'user', label: 'Issues assigned to me', run: () => navigate(`${base}/issues?assignee=me`) },
      base && { id: 'overdue', icon: 'calendar', label: 'Overdue issues', run: () => navigate(`${base}/issues?overdue=true`) },
      { id: 'projects', icon: 'folder', label: 'All projects', run: () => navigate('/') },
      { id: 'theme', icon: theme === 'dark' ? 'sun' : 'moon', label: `Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`, run: toggle },
    ].filter(Boolean);

    const q = query.trim().toLowerCase();
    const matchedActions = q ? actions.filter((a) => a.label.toLowerCase().includes(q)) : actions;

    return [
      ...matchedActions.map((a) => ({ ...a, section: 'Actions' })),
      ...results.projects.map((p) => ({
        id: `p-${p._id}`,
        section: 'Projects',
        icon: 'folder',
        label: p.name,
        run: () => navigate(`/projects/${p._id}`),
      })),
      ...results.issues.map((i) => ({
        id: `i-${i._id}`,
        section: 'Issues',
        icon: 'bug',
        label: i.title,
        hint: i.projectName,
        status: i.status,
        run: () => navigate(`/issues/${i._id}`),
      })),
    ];
  }, [project, query, results, navigate, theme, toggle]);

  useEffect(() => setActive(0), [items.length]);

  useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  if (!open) return null;

  const runItem = (item) => {
    onClose();
    item.run();
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, items.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter' && items[active]) {
      e.preventDefault();
      runItem(items[active]);
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  let lastSection = null;

  return (
    <div className="palette-overlay" onMouseDown={onClose} role="presentation">
      <div className="palette" role="dialog" aria-modal="true" aria-label="Command palette" onMouseDown={(e) => e.stopPropagation()}>
        <div className="palette-input">
          <Icon name="search" size={18} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search issues, projects or type a command…"
            aria-label="Search"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
          />
          <kbd>Esc</kbd>
        </div>
        <ul className="palette-list" id="palette-list" role="listbox" ref={listRef}>
          {items.length === 0 && (
            <li className="palette-empty">{debounced.length >= 2 ? `No results for "${debounced}"` : 'Type to search'}</li>
          )}
          {items.map((item, index) => {
            const header = item.section !== lastSection ? item.section : null;
            lastSection = item.section;
            return (
              <li key={item.id} role="presentation">
                {header && <div className="palette-section">{header}</div>}
                <button
                  type="button"
                  role="option"
                  aria-selected={index === active}
                  data-active={index === active}
                  className={`palette-item ${index === active ? 'active' : ''}`}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => runItem(item)}
                >
                  <Icon name={item.icon} size={16} />
                  <span className="palette-label">{item.label}</span>
                  {item.status && <StatusBadge status={item.status} />}
                  {item.hint && <span className="palette-hint">{item.hint}</span>}
                  {index === active && <Icon name="enter" size={14} className="palette-enter" />}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="palette-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
          <span><kbd>Enter</kbd> open</span>
          <span><kbd>Esc</kbd> close</span>
        </div>
      </div>
    </div>
  );
}
