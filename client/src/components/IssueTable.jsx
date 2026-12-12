import { useNavigate } from 'react-router-dom';
import { timeAgo } from '../utils/format';
import { PriorityBadge, StatusBadge } from './ui';

export default function IssueTable({ issues }) {
  const navigate = useNavigate();

  return (
    <div className="table-wrap">
      <table className="issue-table">
        <thead>
          <tr>
            <th>Title</th>
            <th>Status</th>
            <th>Priority</th>
            <th>Assignee</th>
            <th>Updated</th>
          </tr>
        </thead>
        <tbody>
          {issues.map((issue) => (
            <tr
              key={issue._id}
              tabIndex={0}
              onClick={() => navigate(`/issues/${issue._id}`)}
              onKeyDown={(e) => e.key === 'Enter' && navigate(`/issues/${issue._id}`)}
            >
              <td className="title-cell">
                {issue.title}
                <span className="muted small"> · reported by {issue.createdBy?.name}</span>
              </td>
              <td>
                <StatusBadge status={issue.status} />
              </td>
              <td>
                <PriorityBadge priority={issue.priority} />
              </td>
              <td>{issue.assignee ? issue.assignee.name : <span className="muted">Unassigned</span>}</td>
              <td className="muted">{timeAgo(issue.updatedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
