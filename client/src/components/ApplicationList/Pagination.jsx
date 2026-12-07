import { useApplications } from '../../contexts/ApplicationContext';
import './Pagination.css';

function pageItems(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);

  const pages = new Set([1, total, current - 1, current, current + 1]);
  if (current <= 3) [2, 3, 4].forEach((page) => pages.add(page));
  if (current >= total - 2) [total - 3, total - 2, total - 1].forEach((page) => pages.add(page));

  const sorted = [...pages].filter((page) => page > 0 && page <= total).sort((a, b) => a - b);
  const items = [];
  sorted.forEach((page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) items.push(`gap-${page}`);
    items.push(page);
  });
  return items;
}

export default function Pagination({ startIndex, endIndex, total }) {
  const { state, dispatch } = useApplications();
  const { page, totalPages } = state;

  if (totalPages <= 1) {
    return total > 0 ? (
      <p className="pagination__range">
        Showing {startIndex}–{endIndex} of {total}
      </p>
    ) : null;
  }

  const goTo = (nextPage) => {
    if (nextPage >= 1 && nextPage <= totalPages && nextPage !== page) {
      dispatch({ type: 'SET_PAGE', payload: nextPage });
    }
  };

  return (
    <nav className="pagination" aria-label="Application pages">
      <p className="pagination__range">
        Showing {startIndex}–{endIndex} of {total}
      </p>

      <div className="pagination__controls">
        <button
          className="pagination__step"
          onClick={() => goTo(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>

        {pageItems(page, totalPages).map((item) =>
          typeof item === 'string' ? (
            <span className="pagination__gap" key={item} aria-hidden="true">…</span>
          ) : (
            <button
              key={item}
              className={`pagination__page ${item === page ? 'is-current' : ''}`}
              onClick={() => goTo(item)}
              aria-label={`Page ${item}`}
              aria-current={item === page ? 'page' : undefined}
            >
              {item}
            </button>
          )
        )}

        <button
          className="pagination__step"
          onClick={() => goTo(page + 1)}
          disabled={page >= totalPages}
          aria-label="Next page"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m9 18 6-6-6-6" />
          </svg>
        </button>
      </div>
    </nav>
  );
}
