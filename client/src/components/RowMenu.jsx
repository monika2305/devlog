import { useEffect, useRef, useState } from 'react';
import { PRIORITIES, PRIORITY_LABEL, RESOLUTIONS, RESOLUTION_LABEL, STATUS_LABEL, TRANSITIONS } from '../utils/labels';
import Icon from './Icon';
import { Avatar } from './ui';

/**
 * "⋯" quick-actions menu on an issue row (inspired by Linear): change status,
 * priority or assignee without opening the issue. Status options only show
 * the moves the workflow allows; "Resolve" asks how it was resolved.
 */
export default function RowMenu({ issue, members, onAction }) {
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState(null); // 'status' | 'resolve' | 'priority' | 'assignee'
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    const onScroll = () => setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
    };
  }, [open]);

  const run = (changes) => {
    setOpen(false);
    onAction(issue, changes);
  };

  // The table scrolls horizontally, which would clip an absolutely positioned
  // menu, so the menu is fixed to the window next to the button instead.
  const toggle = (e) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const width = 240;
    const height = 300;
    const top = rect.bottom + height > window.innerHeight ? Math.max(8, rect.top - height) : rect.bottom + 4;
    setPos({ top, left: Math.max(8, rect.right - width) });
    setPanel(null);
    setOpen((o) => !o);
  };

  const next = TRANSITIONS[issue.status] || [];

  return (
    <div className="row-menu" ref={ref} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} role="presentation">
      <button type="button" className="icon-btn" onClick={toggle} aria-label={`Actions for ${issue.title}`} aria-expanded={open}>
        <Icon name="more" size={18} />
      </button>
      {open && (
        <div className="menu" role="menu" style={{ top: pos.top, left: pos.left }}>
          {!panel && (
            <>
              <button type="button" role="menuitem" className="menu-item" onClick={() => setPanel('status')}>
                <Icon name="circleDot" size={15} /> Status <span className="menu-value">{STATUS_LABEL[issue.status]}</span>
                <Icon name="chevronRight" size={14} />
              </button>
              <button type="button" role="menuitem" className="menu-item" onClick={() => setPanel('priority')}>
                <Icon name="flag" size={15} /> Priority <span className="menu-value">{PRIORITY_LABEL[issue.priority]}</span>
                <Icon name="chevronRight" size={14} />
              </button>
              <button type="button" role="menuitem" className="menu-item" onClick={() => setPanel('assignee')}>
                <Icon name="user" size={15} /> Assignee <span className="menu-value">{issue.assignee?.name || 'None'}</span>
                <Icon name="chevronRight" size={14} />
              </button>
            </>
          )}

          {panel && (
            <button type="button" className="menu-back" onClick={() => setPanel(panel === 'resolve' ? 'status' : null)}>
              <Icon name="arrowLeft" size={14} /> Back
            </button>
          )}

          {panel === 'status' && (
            <>
              <div className="menu-title">Move to</div>
              {next.map((s) => (
                <button
                  key={s}
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  onClick={() => (s === 'resolved' ? setPanel('resolve') : run({ status: s }))}
                >
                  <span className={`status-dot dot-${s}`} /> {STATUS_LABEL[s]}
                  {s === 'resolved' && <Icon name="chevronRight" size={14} />}
                </button>
              ))}
              <p className="menu-note">Other statuses are not allowed from {STATUS_LABEL[issue.status]}.</p>
            </>
          )}

          {panel === 'resolve' && (
            <>
              <div className="menu-title">Resolve as</div>
              {RESOLUTIONS.map((r) => (
                <button key={r} type="button" role="menuitem" className="menu-item" onClick={() => run({ status: 'resolved', resolution: r })}>
                  <Icon name="checkCircle" size={15} /> {RESOLUTION_LABEL[r]}
                </button>
              ))}
            </>
          )}

          {panel === 'priority' && (
            <>
              <div className="menu-title">Priority</div>
              {PRIORITIES.map((p) => (
                <button key={p} type="button" role="menuitem" className="menu-item" onClick={() => run({ priority: p })} disabled={p === issue.priority}>
                  <span className={`status-dot prio-dot-${p}`} /> {PRIORITY_LABEL[p]}
                  {p === issue.priority && <Icon name="check" size={14} />}
                </button>
              ))}
            </>
          )}

          {panel === 'assignee' && (
            <>
              <div className="menu-title">Assign to</div>
              <button type="button" role="menuitem" className="menu-item" onClick={() => run({ assignee: null })} disabled={!issue.assignee}>
                <Icon name="userX" size={15} /> Unassigned
              </button>
              {members.map((m) => (
                <button
                  key={m._id}
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  onClick={() => run({ assignee: m._id })}
                  disabled={issue.assignee?._id === m._id}
                >
                  <Avatar name={m.name} size={20} /> {m.name}
                  {issue.assignee?._id === m._id && <Icon name="check" size={14} />}
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
