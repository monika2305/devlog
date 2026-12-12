import { useState } from 'react';
import { formatDate, timeAgo } from '../utils/format';
import { Avatar } from './ui';

export default function Comments({ comments, onAdd }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!text.trim()) return setError('Write something first');
    setBusy(true);
    setError('');
    try {
      await onAdd(text.trim());
      setText('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  return (
    <section className="card">
      <h2>Comments ({comments.length})</h2>
      {comments.length === 0 && <p className="muted">No comments yet.</p>}
      <ul className="comment-list">
        {comments.map((c) => (
          <li key={c._id}>
            <Avatar name={c.author?.name} />
            <div>
              <div>
                <strong>{c.author?.name}</strong>{' '}
                <span className="muted small" title={formatDate(c.createdAt)}>
                  {timeAgo(c.createdAt)}
                </span>
              </div>
              <p className="pre">{c.text}</p>
            </div>
          </li>
        ))}
      </ul>
      <form onSubmit={submit} className="comment-form" noValidate>
        <textarea
          rows={3}
          aria-label="Add a comment"
          placeholder="Add a comment…"
          value={text}
          maxLength={2000}
          onChange={(e) => {
            setText(e.target.value);
            setError('');
          }}
        />
        {error && <p className="field-error">{error}</p>}
        <button type="submit" className="btn btn-primary btn-small" disabled={busy}>
          {busy ? 'Posting…' : 'Comment'}
        </button>
      </form>
    </section>
  );
}
