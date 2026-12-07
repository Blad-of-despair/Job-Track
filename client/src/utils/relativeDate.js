import { parseDate } from './formatDate.js';

export function formatRelativeDate(value, now = new Date()) {
  const date = parseDate(value);
  if (!date) return '';

  const dayStamp = (input) =>
    Date.UTC(input.getFullYear(), input.getMonth(), input.getDate());
  const days = Math.round((dayStamp(now) - dayStamp(date)) / 86_400_000);

  if (days < 0) {
    const ahead = Math.abs(days);
    return ahead === 1 ? 'Tomorrow' : `In ${ahead} days`;
  }
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  if (days < 14) return 'Last week';
  if (days < 30) return `${Math.floor(days / 7)} weeks ago`;
  if (days < 60) return 'Last month';
  if (days < 365) return `${Math.floor(days / 30)} months ago`;

  const years = Math.floor(days / 365);
  return years === 1 ? '1 year ago' : `${years} years ago`;
}
