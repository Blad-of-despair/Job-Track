import { useApplications } from '../../contexts/ApplicationContext';
import ApplicationCard from './ApplicationCard';
import FilterBar from './FilterBar';
import Pagination from './Pagination';
import EmptyState from '../EmptyState/EmptyState';
import PipelineSummary from '../PipelineSummary/PipelineSummary';
import { getStatusMeta } from '../../utils/statuses';
import { filterBySearch } from '../../utils/applicationFilters';
import './ApplicationList.css';

function SkeletonRows() {
  return (
    <div className="application-list__skeletons" aria-label="Loading applications">
      {[1, 2, 3, 4].map((item) => (
        <div key={item} className="application-row application-row--skeleton">
          <div className="skeleton application-row__skeleton-mark" />
          <div className="application-row__skeleton-copy">
            <div className="skeleton" style={{ width: '48%', height: 18 }} />
            <div className="skeleton" style={{ width: '34%', height: 14 }} />
          </div>
          <div className="skeleton" style={{ width: 86, height: 24, borderRadius: 20 }} />
        </div>
      ))}
    </div>
  );
}

export default function ApplicationList({ onEdit, onCreate, onDeleteRequest }) {
  const { state, dispatch, fetchStats, setApplicationStatus } = useApplications();
  const {
    applications,
    loading,
    error,
    filters,
    stats,
    statsLoading,
    statsError,
    total,
    page,
    limit,
  } = state;
  const hasActiveFilters = filters.search || filters.status || filters.from || filters.to;
  const searchedApplications = filterBySearch(applications, filters.search);
  const startIndex = applications.length ? (page - 1) * limit + 1 : 0;
  const endIndex = (page - 1) * limit + applications.length;

  const clearFilters = () => {
    dispatch({
      type: 'SET_FILTERS',
      payload: { search: '', status: '', from: '', to: '' },
    });
  };

  const selectStatus = (status) => {
    dispatch({ type: 'SET_FILTERS', payload: { status } });
  };

  const renderResults = () => {
    if (loading && applications.length === 0) return <SkeletonRows />;

    if (error) {
      return (
        <div className="results-error" role="alert">
          <span className="results-error__icon" aria-hidden="true">!</span>
          <div>
            <h3>Couldn’t load applications</h3>
            <p>{error}</p>
          </div>
          <button className="btn btn--secondary" onClick={() => window.location.reload()}>
            Try again
          </button>
        </div>
      );
    }

    if (applications.length === 0) {
      if (hasActiveFilters) {
        return (
          <EmptyState
            title="No applications match"
            message="Try another status or remove a filter to see more of your pipeline."
            actionLabel="Clear filters"
            onAction={clearFilters}
          />
        );
      }

      return (
        <EmptyState
          title="The first application starts the list"
          message="Add a role you’ve applied for. JobTrack will keep the details and next steps in one place."
          actionLabel="Add your first application"
          onAction={onCreate}
        />
      );
    }

    return (
      <>
        <div className={`application-list__rows ${loading ? 'is-refreshing' : ''}`} aria-busy={loading}>
          {searchedApplications.length === 0 ? (
            <EmptyState
              title="No roles match that search"
              message="Try another company or job title. Search checks the applications on this page."
              actionLabel="Clear search"
              onAction={() => dispatch({ type: 'SET_FILTERS', payload: { search: '' } })}
            />
          ) : (
            searchedApplications.map((application) => (
              <ApplicationCard
                key={application._id}
                application={application}
                onEdit={onEdit}
                onDelete={() => onDeleteRequest(application)}
                onStatusChange={setApplicationStatus}
              />
            ))
          )}
        </div>
        <Pagination startIndex={startIndex} endIndex={endIndex} total={total} />
      </>
    );
  };

  return (
    <div className="dashboard">
      <PipelineSummary
        stats={stats}
        loading={statsLoading}
        error={statsError}
        activeStatus={filters.status}
        onSelectStatus={selectStatus}
        onRetry={fetchStats}
      />

      <section className="workspace" aria-labelledby="workspace-title">
        <div className="workspace__heading">
          <div>
            <p className="eyebrow">Your search, in one place</p>
            <h1 className="workspace__title" id="workspace-title">
              {filters.status ? `${getStatusMeta(filters.status).shortLabel} applications` : 'Application tracker'}
            </h1>
          </div>
          <div className="workspace__count" aria-live="polite">
            <span>{statsLoading ? '—' : stats.total}</span>
            <span>tracked</span>
          </div>
        </div>

        <FilterBar visibleCount={searchedApplications.length} pageCount={applications.length} />

        <div className="results-heading">
          <h2>{filters.search || filters.status || filters.from || filters.to ? 'Matching roles' : 'Recent applications'}</h2>
          <span>{loading ? 'Updating…' : `${searchedApplications.length} shown`}</span>
        </div>

        {renderResults()}
      </section>
    </div>
  );
}
