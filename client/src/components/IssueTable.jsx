import { useNavigate } from 'react-router-dom';
import { formatDate, timeAgo } from '../utils/format';
import Icon from './Icon';
import RowMenu from './RowMenu';
import { DueBadge, LabelList, Person, PriorityBadge, StatusBadge } from './ui';

/** Column header that toggles a sort option. */
function SortHeader({ label, sortKey, current, onSort, alt }) {
  const active = current === sortKey || current === alt;
  const next = current === sortKey && alt ? alt : sortKey;
  return (
    <th aria-sort={active ? 'descending' : 'none'}>
      <button type="button" className={`th-sort ${active ? 'active' : ''}`} onClick={() => onSort(next)}>
        {label}
        <Icon name="chevronDown" size={13} className={current === alt ? 'flip' : ''} />
      </button>
    </th>
  );
}

export default function IssueTable({ issues, sort, onSort, members, onAction }) {
  const navigate = useNavigate();
  const open = (id) => navigate(`/issues/${id}`);

  return (
    <div className="table-wrap">
      <table className="issue-table">
        <thead>
          <tr>
            <th>Issue</th>
            <SortHeader label="Priority" sortKey="priority" current={sort} onSort={onSort} />
            <th>Status</th>
            <th>Assignee</th>
            <SortHeader label="Due" sortKey="due" current={sort} onSort={onSort} />
            <SortHeader label="Updated" sortKey="updated" current={sort} onSort={onSort} />
            <th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {issues.map((issue) => (
            <tr key={issue._id} tabIndex={0} onClick={() => open(issue._id)} onKeyDown={(e) => e.key === 'Enter' && open(issue._id)}>
              <td>
                <div className="title-cell">
                  <span className="issue-title">{issue.title}</span>
                  <span className="title-meta">
                    <span className="muted small">#{issue._id.slice(-5)} · by {issue.createdBy?.name}</span>
                    <LabelList labels={issue.labels} />
                  </span>
                </div>
              </td>
              <td><PriorityBadge priority={issue.priority} /></td>
              <td><StatusBadge status={issue.status} /></td>
              <td><Person user={issue.assignee} /></td>
              <td className="nowrap"><DueBadge dueDate={issue.dueDate} status={issue.status} compact /></td>
              <td className="muted nowrap" title={formatDate(issue.updatedAt)}>{timeAgo(issue.updatedAt)}</td>
              <td className="row-action">
                <RowMenu issue={issue} members={members} onAction={onAction} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
