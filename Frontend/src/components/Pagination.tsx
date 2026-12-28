interface PaginationProps {
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  pageSizeOptions?: number[];
  disabled?: boolean;
  onPageChange: (nextPage: number) => void;
  onSizeChange: (nextSize: number) => void;
}

function buildPageNumbers(current: number, total: number): (number | "...")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i);
  }
  const pages: (number | "...")[] = [0];
  const start = Math.max(1, current - 1);
  const end = Math.min(total - 2, current + 1);

  if (start > 1) pages.push("...");
  for (let i = start; i <= end; i++) {
    pages.push(i);
  }
  if (end < total - 2) pages.push("...");
  pages.push(total - 1);
  return pages;
}

export function Pagination({
  page,
  size,
  totalElements,
  totalPages,
  pageSizeOptions = [10, 20, 50],
  disabled = false,
  onPageChange,
  onSizeChange,
}: PaginationProps) {
  const from = totalElements === 0 ? 0 : page * size + 1;
  const to = Math.min(totalElements, (page + 1) * size);
  const safeTotalPages = Math.max(1, totalPages);
  const items = buildPageNumbers(page, safeTotalPages);

  return (
    <div className="pagination-bar">
      <div className="pagination-meta">
        <span className="page-info">
          Showing <strong>{from}–{to}</strong> of <strong>{totalElements}</strong>
        </span>
        <label className="page-size-wrap">
          <span>Rows</span>
          <select
            className="page-size-select"
            value={size}
            disabled={disabled}
            onChange={(e) => onSizeChange(Number(e.target.value))}
          >
            {pageSizeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="pagination-controls" role="navigation" aria-label="Pagination">
        <button
          type="button"
          className="page-btn"
          disabled={disabled || page <= 0}
          onClick={() => onPageChange(page - 1)}
        >
          ‹ Prev
        </button>

        {items.map((item, idx) =>
          item === "..." ? (
            <span key={`dots-${idx}`} className="page-ellipsis">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              className={`page-btn ${item === page ? "active" : ""}`}
              disabled={disabled}
              aria-current={item === page ? "page" : undefined}
              onClick={() => onPageChange(item)}
            >
              {item + 1}
            </button>
          )
        )}

        <button
          type="button"
          className="page-btn"
          disabled={disabled || page >= safeTotalPages - 1}
          onClick={() => onPageChange(page + 1)}
        >
          Next ›
        </button>
      </div>
    </div>
  );
}
