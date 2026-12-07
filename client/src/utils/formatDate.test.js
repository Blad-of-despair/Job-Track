import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatDate, parseDate } from './formatDate.js';

test('formatDate shows a readable date for date-only and UTC-midnight values', () => {
  assert.equal(formatDate('2026-11-30'), 'Nov 30, 2026');
  assert.equal(formatDate('2026-11-30T00:00:00.000Z'), 'Nov 30, 2026');
});

test('parseDate returns null for empty or invalid input', () => {
  assert.equal(parseDate(''), null);
  assert.equal(parseDate(null), null);
  assert.equal(parseDate('not a date'), null);
});
