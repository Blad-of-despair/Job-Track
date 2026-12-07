import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';

const optionsUrl = new URL('./applicationFilters.js', import.meta.url);

test('pipeline filters use the API status values and clear to all applications', async () => {
  assert.equal(existsSync(optionsUrl), true, 'pipeline filter options module is missing');
  const { APPLICATION_STATUS_FILTERS } = await import(optionsUrl.href);
  assert.deepEqual(APPLICATION_STATUS_FILTERS, [
    { value: '', label: 'All applications' },
    { value: 'Applied', label: 'Applied' },
    { value: 'Interviewed', label: 'Interviewing' },
    { value: 'Offer', label: 'Offers' },
    { value: 'Rejected', label: 'Rejected' },
  ]);
});

test('search matches company or job title without case sensitivity', async () => {
  const { filterBySearch } = await import(optionsUrl.href);
  const applications = [
    { company: 'Acme Corp', jobTitle: 'Frontend Engineer' },
    { company: 'Northwind', jobTitle: 'Product Designer' },
  ];
  assert.deepEqual(filterBySearch(applications, 'acme'), [applications[0]]);
  assert.deepEqual(filterBySearch(applications, 'DESIGN'), [applications[1]]);
  assert.deepEqual(filterBySearch(applications, '   '), applications);
});
