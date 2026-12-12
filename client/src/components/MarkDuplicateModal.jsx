import { useEffect, useState } from 'react';
import { issueApi } from '../api';
import useDebounce from '../hooks/useDebounce';
import Icon from './Icon';
import { StatusBadge } from './ui';

/**
 * Picker for "Mark as duplicate of…". Shows Duplicate Detective's best
 * matches first, and lets you search any other issue in the project.
 */
export default function MarkDuplicateModal({ issue, onConfirm, onClose, busy }) {
  const [suggested, setSuggested] = useState([]);
  const [search, setSearch] = useState('');
  const [results, setResults] = useState([]);
  const [chosen, setChosen] = useState(null);
  const debounced = useDebounce(search, 250);

  useEffect(() => {
    const controller = new AbortController();
    issueApi.similar(issue.project, issue.title, controller.signal, issue._id).then(setSuggested).catch(() => {});
    return () => controller.abort();
  }, [issue]);

  useEffect(() => {
    if (debounced.trim().length < 2) {
      setResults([]);
      return undefined;
    }
    const controller = new AbortController();
    issueApi
      .list(issue.project, { search: debounced, limit: 8 }, controller.signal)
      .then((r) => setResults(r.items.filter((i) => i._id !== issue._id)))
      .catch(() => {});
    return () => controller.abort();
  }, [debounced, issue]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const Option = ({ item, score }) => (
    <li>
      <button type="button" className={`pick-option ${chosen?._id === item._id ? 'selected' : ''}`} onClick={() => setChosen(item)}>
        <Icon name={chosen?._id === item._id ? 'checkCircle' : 'circle'} size={16} />
        <span className="pick-title">{item.title}</span>
        {score !== undefined && <span className="match-score">{Math.round(score * 100)}%</span>}
        <StatusBadge status={item.status} />
      </button>
    </li>
  );

  return (
    <div className="modal-overlay" onMouseDown={onClose} role="presentation">
      <div className="modal modal-wide" role="dialog" aria-modal="true" aria-labelledby="dup-title" onMouseDown={(e) => e.stopPropagation()}>
        <h2 id="dup-title"><Icon name="copy" size={18} /> Mark as duplicate</h2>
        <p className="muted">Which issue is the original report of “{issue.title}”?</p>

        {suggested.length > 0 && (
          <>
            <h3 className="sub-head"><Icon name="detective" size={13} /> Duplicate Detective suggests</h3>
            <ul className="pick-list">{suggested.map((m) => <Option key={m._id} item={m} score={m.score} />)}</ul>
          </>
        )}

        <h3 className="sub-head">Or search</h3>
        <label className="search-box">
          <Icon name="search" size={15} />
          <input type="search" placeholder="Search issue titles…" value={search} onChange={(e) => setSearch(e.target.value)} autoFocus aria-label="Search issues" />
        </label>
        <ul className="pick-list">{results.map((r) => <Option key={r._id} item={r} />)}</ul>

        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={!chosen || busy} onClick={() => onConfirm(chosen)}>
            <Icon name="merge" size={15} /> {busy ? 'Linking…' : 'Link as duplicate'}
          </button>
        </div>
      </div>
    </div>
  );
}
