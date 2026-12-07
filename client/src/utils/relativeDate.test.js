import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatRelativeDate } from './relativeDate.js';

const now = new Date('2026-11-30T12:00:00');

test('relative dates describe today, yesterday, and recent days', () => {
  assert.equal(formatRelativeDate('2026-11-30T09:00:00', now), 'Today');
  assert.equal(formatRelativeDate('2026-11-29T09:00:00', now), 'Yesterday');
  assert.equal(formatRelativeDate('2026-11-25T09:00:00', now), '5 days ago');
});

test('relative dates fall back to a readable date for older records', () => {
  assert.equal(formatRelativeDate('2026-10-20T09:00:00', now), 'Last month');
  assert.equal(formatRelativeDate('2025-11-30T09:00:00', now), '1 year ago');
});

test('missing or invalid dates render as an empty string', () => {
  assert.equal(formatRelativeDate('', now), '');
  assert.equal(formatRelativeDate('not a date', now), '');
});
