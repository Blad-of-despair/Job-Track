export const APPLICATION_STATUS_FILTERS = [
  { value: '', label: 'All applications' },
  { value: 'Applied', label: 'Applied' },
  { value: 'Interviewed', label: 'Interviewing' },
  { value: 'Offer', label: 'Offers' },
  { value: 'Rejected', label: 'Rejected' },
];

export function filterBySearch(applications, search) {
  const query = search.trim().toLowerCase();
  if (!query) return applications;

  return applications.filter((application) =>
    `${application.company} ${application.jobTitle}`.toLowerCase().includes(query)
  );
}
