import { getStoredSession, refreshSession } from './auth';

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://fdrpgbqnerfhlyviqygf.supabase.co';
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_B1IPZHcvph2xUs-x2TqrdQ_jAg5vTqM';

async function fetchWithAuth(url, accessToken, options = {}) {
  const bearer = accessToken || SUPABASE_KEY;
  return fetch(url, {
    ...options,
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${bearer}`,
      ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers || {}),
    },
  });
}

export async function supabaseRequest(path, options = {}) {
  const session = getStoredSession();
  const url = `${SUPABASE_URL}${path}`;
  let response = await fetchWithAuth(url, session?.access_token, options);

  if (response.status === 401 && session?.refresh_token) {
    const refreshed = await refreshSession();
    if (refreshed?.access_token) {
      response = await fetchWithAuth(url, refreshed.access_token, options);
    }
  }

  if (response.status === 204) return null;

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!response.ok) {
    const message =
      (data && (data.message || data.error_description || data.error || data.hint)) ||
      `Supabase request failed (${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    error.code = data?.code || null;
    error.details = data?.details || null;
    throw error;
  }

  return data;
}

export async function restSelect(table, query = '?select=*') {
  return supabaseRequest(`/rest/v1/${table}${query}`, { method: 'GET' });
}

export async function restInsert(table, row) {
  return supabaseRequest(`/rest/v1/${table}`, {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(row),
  });
}

export async function restUpdate(table, query, patch) {
  return supabaseRequest(`/rest/v1/${table}${query}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(patch),
  });
}

export async function restDelete(table, query) {
  return supabaseRequest(`/rest/v1/${table}${query}`, { method: 'DELETE' });
}

export async function uploadPrivateDocument(bucket, objectPath, file) {
  const encodedPath = objectPath.split('/').map(encodeURIComponent).join('/');
  return supabaseRequest(`/storage/v1/object/${encodeURIComponent(bucket)}/${encodedPath}`, {
    method: 'POST',
    headers: {
      'Content-Type': file.type || 'application/octet-stream',
      'x-upsert': 'true',
    },
    body: file,
  });
}

export async function createSignedDocumentUrl(bucket, objectPath, expiresInSeconds = 120) {
  const encodedPath = objectPath.split('/').map(encodeURIComponent).join('/');
  const res = await supabaseRequest(`/storage/v1/object/sign/${encodeURIComponent(bucket)}/${encodedPath}`, {
    method: 'POST',
    body: JSON.stringify({ expiresIn: expiresInSeconds }),
  });
  if (!res?.signedURL) throw new Error('Could not generate signed document URL.');
  return `${SUPABASE_URL}/storage/v1${res.signedURL}`;
}

export function isSchemaMissingError(err) {
  if (!err) return false;
  return (
    err.status === 404 ||
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    /does not exist|schema cache|Could not find the table/i.test(String(err.message || ''))
  );
}

// Legacy public helpers (kept for existing public marketplace pages)
export async function getVerifiedTeachers() {
  return restSelect('teacher_profiles', '?select=*&verified=eq.true&order=rating.desc');
}

export async function getOpenStudentRequirements() {
  return restSelect('student_requirements', '?select=*&status=eq.open&order=created_at.desc');
}

export async function getFilterCatalog(table) {
  return restSelect(table, '?select=*&order=name.asc');
}

export async function getDashboardMetrics() {
  return restSelect('demo_dashboard_metrics', '?select=*&order=metric_group.asc,sort_order.asc');
}
