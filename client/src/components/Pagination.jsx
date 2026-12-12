export default function Pagination({ page, totalPages, total, onChange }) {
  if (total === 0) return null;
  return (
    <div className="pagination">
      <span className="muted">
        {total} issue{total === 1 ? '' : 's'} · page {page} of {totalPages}
      </span>
      <div>
        <button type="button" className="btn btn-small" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          ← Previous
        </button>
        <button type="button" className="btn btn-small" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
          Next →
        </button>
      </div>
    </div>
  );
}
