import { ChevronLeft, ChevronRight } from 'lucide-react';

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50, 100];

const Pagination = ({ pagination, onPageChange, onLimitChange, disabled = false }) => {
  const {
    totalRecords = 0,
    currentPage = 1,
    pageSize = 10,
    totalPages = 0,
    hasNextPage = false,
    hasPreviousPage = false,
  } = pagination || {};

  const displayTotalPages = totalPages || 1;

  return (
    <div className="pagination-bar" aria-label="Pagination controls">
      <div className="pagination-summary">
        <span>
          Total records: <strong>{totalRecords}</strong>
        </span>
        <span aria-hidden="true">•</span>
        <span>
          Page <strong>{currentPage}</strong> of <strong>{totalPages}</strong>
        </span>
        <span aria-hidden="true">•</span>
        <label className="page-size-label">
          <span>Page size:</span>
          <select
            value={pageSize}
            onChange={(e) => onLimitChange(Number(e.target.value))}
            disabled={disabled}
            aria-label="Page size"
          >
            {PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="pagination-actions">
        <button
          type="button"
          className="btn btn--secondary btn--sm"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={disabled || !hasPreviousPage || currentPage <= 1}
        >
          <ChevronLeft size={16} aria-hidden="true" />
          <span>Previous</span>
        </button>

        <span className="pagination-indicator">
          {totalRecords === 0 ? '0 / 0' : `${currentPage} / ${displayTotalPages}`}
        </span>

        <button
          type="button"
          className="btn btn--secondary btn--sm"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={disabled || !hasNextPage}
        >
          <span>Next</span>
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

export default Pagination;
