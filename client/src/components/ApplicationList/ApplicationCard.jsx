import { useState } from 'react';
import { formatDate } from '../../utils/formatDate';
import { formatRelativeDate } from '../../utils/relativeDate';
import { STATUS_VALUES, getStatusMeta } from '../../utils/statuses';
import './ApplicationCard.css';

function CalendarIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="16" rx="2.4" />
      <path d="M7.5 3v4M16.5 3v4M3.5 10h17" />
    </svg>
  );
}

export default function ApplicationCard({ application, onEdit, onDelete, onStatusChange }) {
  const { company, jobTitle, status, dateApplied, _id } = application;
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const meta = getStatusMeta(status);

  const handleStatusChange = async (event) => {
    const nextStatus = event.target.value;
    if (nextStatus === status || !onStatusChange) return;
    setUpdatingStatus(true);
    const success = await onStatusChange(_id, nextStatus);
    setUpdatingStatus(false);
    if (!success) event.target.value = status;
  };

  return (
    <article className="application-row">
      <button
        className={`application-row__identity application-row__identity--${meta.tone}`}
        onClick={() => onEdit(_id)}
        aria-label={`Edit ${jobTitle} application at ${company}`}
      >
        <span className="application-row__monogram" aria-hidden="true">
          {company?.trim()?.charAt(0)?.toUpperCase() || '?'}
        </span>
        <span className="application-row__copy">
          <span className="application-row__company">{company}</span>
          <span className="application-row__role">{jobTitle}</span>
        </span>
      </button>

      <span className="application-row__date" title={dateApplied ? formatDate(dateApplied) : ''}>
        <CalendarIcon />
        <span>{formatRelativeDate(dateApplied) || 'Date not set'}</span>
      </span>

      <div className={`application-row__status application-row__status--${meta.tone}`}>
        <label className="sr-only" htmlFor={`status-${_id}`}>Status for {jobTitle} at {company}</label>
        <select
          id={`status-${_id}`}
          className="application-row__status-select"
          value={status}
          onChange={handleStatusChange}
          disabled={updatingStatus}
          aria-busy={updatingStatus}
        >
          {STATUS_VALUES.map((value) => (
            <option key={value} value={value}>{getStatusMeta(value).shortLabel}</option>
          ))}
        </select>
        <svg className="application-row__status-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m7 10 5 5 5-5" />
        </svg>
      </div>

      <div className="application-row__actions">
        <button
          className="row-action"
          onClick={() => onEdit(_id)}
          aria-label={`Edit application for ${company}`}
          title="Edit application"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m15.8 5.2 3 3M5 19l3.2-.7L19.2 7.3a2.1 2.1 0 0 0-3-3L5.2 15.3 5 19Z" />
          </svg>
        </button>
        <button
          className="row-action row-action--danger"
          onClick={() => onDelete(_id)}
          aria-label={`Delete application for ${company}`}
          title="Delete application"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 7h16M9 7V4h6v3m3 0-.7 13H6.7L6 7m4 4v5m4-5v5" />
          </svg>
        </button>
      </div>
    </article>
  );
}
