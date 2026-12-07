import './StatusBadge.css';

const STATUS_CONFIG = {
  Applied: { className: 'status-badge--applied', label: 'Applied' },
  Interviewed: { className: 'status-badge--interviewed', label: 'Interviewed' },
  Offer: { className: 'status-badge--offer', label: 'Offer' },
  Rejected: { className: 'status-badge--rejected', label: 'Rejected' },
};

export default function StatusBadge({ status }) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.Applied;

  return (
    <span className={`status-badge ${config.className}`}>
      {config.label}
    </span>
  );
}