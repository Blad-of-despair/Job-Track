const APPLICATIONS_BASE_URL = '/api/applications';
const AUTH_BASE_URL = '/api/auth';

async function request(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'include',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const error = new Error(body.message || `Request failed (${res.status})`);
    error.status = res.status;
    error.code = body.error;
    error.issues = body.issues;
    throw error;
  }

  return res.json();
}

export function getCurrentUser() {
  return request(`${AUTH_BASE_URL}/me`);
}

export function signinUser(credentials) {
  return request(`${AUTH_BASE_URL}/signin`, {
    method: 'POST',
    body: JSON.stringify(credentials),
  });
}

export function signupUser(details) {
  return request(`${AUTH_BASE_URL}/signup`, {
    method: 'POST',
    body: JSON.stringify(details),
  });
}

export function signoutUser() {
  return request(`${AUTH_BASE_URL}/signout`, {
    method: 'POST',
  });
}

export function getApplications(params = {}) {
  const query = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== '' && value !== null && value !== undefined) {
      query.set(key, String(value));
    }
  });

  const qs = query.toString();
  return request(`${APPLICATIONS_BASE_URL}${qs ? `?${qs}` : ''}`);
}

export function getApplicationById(id) {
  return request(`${APPLICATIONS_BASE_URL}/${id}`);
}

export function createApplication(data) {
  return request(APPLICATIONS_BASE_URL, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function updateApplication(id, data) {
  return request(`${APPLICATIONS_BASE_URL}/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export function deleteApplication(id) {
  return request(`${APPLICATIONS_BASE_URL}/${id}`, {
    method: 'DELETE',
  });
}