import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { notificationApi } from '../api';
import { timeAgo } from '../utils/format';
import { STATUS_LABEL } from '../utils/labels';
import Icon from './Icon';
import { Avatar } from './ui';

const POLL_MS = 30000;

function describe(n) {
  switch (n.type) {
    case 'assigned':
      return 'assigned you to';
    case 'comment':
      return 'commented on';
    case 'status': {
      const [, to] = (n.detail || '').split('>');
      return to ? <>moved to <b>{STATUS_LABEL[to] || to}</b></> : 'changed the status of';
    }
    default:
      return 'updated';
  }
}

/** Bell with unread count; polls every 30 s and refreshes when opened. */
export default function NotificationBell() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('all');
  const [data, setData] = useState({ items: [], unreadCount: 0 });
  const ref = useRef(null);

  const load = useCallback(() => {
    notificationApi
      .list(tab === 'unread' ? { unread: 'true' } : undefined)
      .then(setData)
      .catch(() => {}); // the bell is non-critical: never show an error for it
  }, [tab]);

  useEffect(() => {
    load();
    const timer = setInterval(load, POLL_MS);
    return () => clearInterval(timer);
  }, [load]);

  // Close when clicking outside or pressing Escape.
  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const openItem = async (n) => {
    setOpen(false);
    if (!n.read) {
      notificationApi.markRead(n._id).catch(() => {});
      setData((d) => ({
        items: d.items.map((x) => (x._id === n._id ? { ...x, read: true } : x)),
        unreadCount: Math.max(0, d.unreadCount - 1),
      }));
    }
    navigate(`/issues/${n.issue}`);
  };

  const markAll = async () => {
    await notificationApi.markAllRead().catch(() => {});
    load();
  };

  return (
    <div className="bell" ref={ref}>
      <button
        type="button"
        className="icon-btn icon-btn-lg"
        onClick={() => {
          setOpen((o) => !o);
          load();
        }}
        aria-label={`Notifications${data.unreadCount ? `, ${data.unreadCount} unread` : ''}`}
        aria-expanded={open}
      >
        <Icon name="bell" size={19} />
        {data.unreadCount > 0 && <span className="bell-count">{data.unreadCount > 9 ? '9+' : data.unreadCount}</span>}
      </button>

      {open && (
        <div className="bell-panel" role="dialog" aria-label="Notifications">
          <div className="bell-head">
            <strong>Notifications</strong>
            <button type="button" className="icon-btn" onClick={load} aria-label="Refresh">
              <Icon name="rotate" size={15} />
            </button>
          </div>
          <div className="bell-tabs">
            <button type="button" className={tab === 'all' ? 'active' : ''} onClick={() => setTab('all')}>All</button>
            <button type="button" className={tab === 'unread' ? 'active' : ''} onClick={() => setTab('unread')}>
              Unread {data.unreadCount > 0 && <span className="tab-count">{data.unreadCount}</span>}
            </button>
            {data.unreadCount > 0 && (
              <button type="button" className="bell-markall" onClick={markAll}>Mark all as read</button>
            )}
          </div>
          <ul className="bell-list">
            {data.items.length === 0 && (
              <li className="bell-empty">
                <Icon name="bell" size={22} />
                <span>{tab === 'unread' ? 'You are all caught up.' : 'No notifications yet.'}</span>
              </li>
            )}
            {data.items.map((n) => (
              <li key={n._id}>
                <button type="button" className={`bell-item ${n.read ? '' : 'unread'}`} onClick={() => openItem(n)}>
                  <Avatar name={n.actor?.name} size={34} />
                  <span className="bell-body">
                    <span>
                      <strong>{n.actor?.name}</strong> {describe(n)} <span className="bell-issue">{n.issueTitle}</span>
                    </span>
                    {n.type === 'comment' && n.detail && <span className="bell-quote">“{n.detail}”</span>}
                    <span className="muted small">{timeAgo(n.createdAt)}</span>
                  </span>
                  {!n.read && <span className="unread-dot" aria-label="Unread" />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
