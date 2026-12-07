const formatter = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
});

// Parse date-only strings as local dates, and treat UTC-midnight timestamps
// (how the API stores date-only values) as local dates too, so a record never
// shows as the previous day in timezones behind UTC.
export function parseDate(value) {
  if (!value) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  if (/T00:00:00\.000Z$/.test(value)) {
    return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  }

  return date;
}

export function formatDate(value) {
  const date = parseDate(value);
  return date ? formatter.format(date) : (value ?? '');
}
