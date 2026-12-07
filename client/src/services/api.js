const BASE_URL = '/api/applications';

async function request(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || `Request failed (${res.status})`);
  }

  return res.json();
}

export function getApplications(params = {}) {
  const query = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== '' && value !== null && value !== undefined) {
      query.set(key, String(value));
    }
  });

  const qs = query.toString();
  return request(`${BASE_URL}${qs ? `?${qs}` : ''}`);
}

export function getApplicationById(id) {
  return request(`${BASE_URL}/${id}`);
}

export function createApplication(data) {
  return request(BASE_URL, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function updateApplication(id, data) {
  return request(`${BASE_URL}/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export function deleteApplication(id) {
  return request(`${BASE_URL}/${id}`, {
    method: 'DELETE',
  });
}