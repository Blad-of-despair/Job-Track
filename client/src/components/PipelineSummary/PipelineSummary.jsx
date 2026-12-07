import { STATUS_VALUES, getStatusMeta } from '../../utils/statuses';
import './PipelineSummary.css';

export default function PipelineSummary({
  stats,
  loading,
  error,
  activeStatus,
  onSelectStatus,
  onRetry,
}) {
  const total = stats?.total ?? 0;
  const inPlay = (stats?.Applied ?? 0) + (stats?.Interviewed ?? 0);
  const offers = stats?.Offer ?? 0;

  return (
    <aside className="rail" aria-label="Pipeline overview">
      <section className="pipeline-card">
        <div className="pipeline-card__head">
          <div>
            <p className="eyebrow">Pipeline</p>
            {loading ? (
              <div className="skeleton pipeline-card__total-skeleton" />
            ) : (
              <p className="pipeline-card__total">{total}</p>
            )}
            <p className="pipeline-card__caption">applications tracked</p>
          </div>
          <span className="pipeline-card__mark" aria-hidden="true">
            <svg viewBox="0 0 44 44" fill="none">
              <circle cx="22" cy="22" r="21" stroke="currentColor" strokeOpacity=".18" />
              <path d="M22 8v14l9 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              <circle cx="22" cy="22" r="3" fill="currentColor" />
            </svg>
          </span>
        </div>

        {error ? (
          <div className="pipeline-card__error">
            <p>Status totals are unavailable.</p>
            <button className="text-btn" onClick={onRetry}>Try again</button>
          </div>
        ) : (
          <div className="pipeline-list" role="group" aria-label="Filter applications by status">
            <button
              className={`pipeline-row pipeline-row--all ${activeStatus === '' ? 'is-active' : ''}`}
              onClick={() => onSelectStatus('')}
              aria-pressed={activeStatus === ''}
            >
              <span className="pipeline-row__label">All applications</span>
              <span className="pipeline-row__count">{loading ? '—' : total}</span>
            </button>

            {STATUS_VALUES.map((status) => {
              const meta = getStatusMeta(status);
              const count = stats?.[status] ?? 0;
              const share = total > 0 ? Math.max(3, (count / total) * 100) : 0;
              return (
                <button
                  key={status}
                  className={`pipeline-row pipeline-row--${meta.tone} ${activeStatus === status ? 'is-active' : ''}`}
                  onClick={() => onSelectStatus(status)}
                  aria-pressed={activeStatus === status}
                >
                  <span className="pipeline-row__label">
                    <i className={`status-dot status-dot--${meta.tone}`} aria-hidden="true" />
                    {meta.shortLabel}
                  </span>
                  <span className="pipeline-row__count">{loading ? '—' : count}</span>
                  <span className="pipeline-row__track" aria-hidden="true">
                    <span
                      className={`pipeline-row__bar pipeline-row__bar--${meta.tone}`}
                      style={{ width: loading ? 0 : `${share}%` }}
                    />
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="pipeline-card__foot">
          <span><strong>{loading ? '—' : inPlay}</strong> in play</span>
          <span className="pipeline-card__divider" aria-hidden="true" />
          <span><strong>{loading ? '—' : offers}</strong> {offers === 1 ? 'offer' : 'offers'}</span>
        </div>
      </section>

      <section className="rail-note">
        <p className="eyebrow">Good to know</p>
        <p>Keep the stage current, even when a role goes quiet. The totals stay honest and your next move is easier to spot.</p>
        <p className="rail-note__shortcuts">
          <kbd>N</kbd> new application
          <span aria-hidden="true">·</span>
          <kbd>/</kbd> search
        </p>
      </section>
    </aside>
  );
}
