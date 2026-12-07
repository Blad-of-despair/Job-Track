import { useEffect, useRef, useState } from 'react';
import { useApplications } from '../../contexts/ApplicationContext';
import { formatDate } from '../../utils/formatDate';
import { getStatusMeta } from '../../utils/statuses';
import './FilterBar.css';

const SORT_OPTIONS = [
  { value: '-dateApplied', label: 'Newest first' },
  { value: 'dateApplied', label: 'Oldest first' },
  { value: 'company', label: 'Company A–Z' },
  { value: '-company', label: 'Company Z–A' },
];

export default function FilterBar({ visibleCount, pageCount }) {
  const { state, dispatch, fetchApplications } = useApplications();
  const [searchInput, setSearchInput] = useState(state.filters.search);
  const [dateOpen, setDateOpen] = useState(false);
  const searchRef = useRef(null);
  const { filters } = state;
  const { status, from, to, sort } = filters;

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== filters.search) {
        dispatch({ type: 'SET_FILTERS', payload: { search: searchInput } });
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput, filters.search, dispatch]);

  useEffect(() => {
    setSearchInput(filters.search);
  }, [filters.search]);

  useEffect(() => {
    fetchApplications();
  }, [status, from, to, sort, state.page, state.limit, fetchApplications]);

  useEffect(() => {
    const handleShortcut = (event) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
      ) {
        return;
      }
      event.preventDefault();
      searchRef.current?.focus();
      searchRef.current?.select();
    };

    document.addEventListener('keydown', handleShortcut);
    return () => document.removeEventListener('keydown', handleShortcut);
  }, []);

  const setDate = (field) => (event) => {
    dispatch({ type: 'SET_FILTERS', payload: { [field]: event.target.value } });
  };

  const clearDates = () => {
    dispatch({ type: 'SET_FILTERS', payload: { from: '', to: '' } });
  };

  const clearAll = () => {
    setSearchInput('');
    dispatch({
      type: 'SET_FILTERS',
      payload: { search: '', status: '', from: '', to: '', sort: '-dateApplied' },
    });
  };

  const today = new Date().toISOString().split('T')[0];
  const hasDateFilter = Boolean(from || to);
  const hasFilters = Boolean(filters.search || status || from || to || sort !== '-dateApplied');
  const invalidRange = Boolean(from && to && from > to);

  return (
    <div className="toolbar">
      <div className="toolbar__main">
        <div className="search-field">
          <svg className="search-field__icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7.5" />
            <path d="m21 21-4.4-4.4" />
          </svg>
          <input
            ref={searchRef}
            type="search"
            className="search-field__input"
            placeholder="Search this page…"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            aria-label="Search applications on this page"
          />
          {searchInput ? (
            <button
              className="search-field__clear"
              onClick={() => setSearchInput('')}
              aria-label="Clear search"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          ) : (
            <kbd className="search-field__shortcut" aria-hidden="true">/</kbd>
          )}
        </div>

        <div className="toolbar__actions">
          <label className="select-field">
            <span className="select-field__label">Sort</span>
            <select
              className="select-field__control"
              value={sort}
              onChange={(event) =>
                dispatch({ type: 'SET_FILTERS', payload: { sort: event.target.value } })
              }
              aria-label="Sort applications"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>

          <button
            className={`filter-toggle ${hasDateFilter ? 'is-active' : ''}`}
            onClick={() => setDateOpen((open) => !open)}
            aria-expanded={dateOpen}
            aria-controls="date-filters"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
              <path d="M3.5 9.5h17M8 2.8v4.4M16 2.8v4.4" />
            </svg>
            Dates
            {hasDateFilter && <span className="filter-toggle__dot" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {dateOpen && (
        <div className="date-panel" id="date-filters">
          <div className="date-panel__fields">
            <label className="date-field">
              <span>From</span>
              <input
                type="date"
                value={from}
                max={today}
                onChange={setDate('from')}
              />
            </label>
            <span className="date-panel__dash" aria-hidden="true">–</span>
            <label className="date-field">
              <span>To</span>
              <input
                type="date"
                value={to}
                max={today}
                onChange={setDate('to')}
              />
            </label>
            {hasDateFilter && (
              <button className="text-btn date-panel__clear" onClick={clearDates}>
                Clear dates
              </button>
            )}
          </div>
          {invalidRange && (
            <p className="date-panel__warning" role="status">
              The “from” date is later than the “to” date, so no records will match.
            </p>
          )}
        </div>
      )}

      {(status || hasDateFilter || filters.search) && (
        <div className="filter-chips" aria-label="Active filters">
          <span className="filter-chips__label">Filtered by</span>
          {status && (
            <span className="filter-chip">
              <i className={`status-dot status-dot--${getStatusMeta(status).tone}`} aria-hidden="true" />
              {getStatusMeta(status).shortLabel}
              <button
                onClick={() => dispatch({ type: 'SET_FILTERS', payload: { status: '' } })}
                aria-label={`Remove ${getStatusMeta(status).shortLabel} filter`}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </span>
          )}
          {hasDateFilter && (
            <span className="filter-chip">
              {from ? formatDate(from) : 'Any date'} – {to ? formatDate(to) : 'Today'}
              <button onClick={clearDates} aria-label="Remove date filter">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </span>
          )}
          {filters.search && (
            <span className="filter-chip">
              “{filters.search}”
              <button onClick={() => setSearchInput('')} aria-label="Remove search filter">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </span>
          )}
          {hasFilters && (
            <button className="filter-chips__clear" onClick={clearAll}>Clear all</button>
          )}
        </div>
      )}

      <p className="toolbar__meta" aria-live="polite">
        {visibleCount === pageCount
          ? `${pageCount} ${pageCount === 1 ? 'record' : 'records'} on this page`
          : `${visibleCount} of ${pageCount} records on this page`}
        {filters.search && <span className="toolbar__meta-note">Search filters the current page only.</span>}
      </p>
    </div>
  );
}
