import { getStoredSession, refreshSession } from './auth';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://fdrpgbqnerfhlyviqygf.supabase.co';
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_B1IPZHcvph2xUs-x2TqrdQ_jAg5vTqM';

async function fetchTable(table, params, accessToken, options = {}) {
  const bearer = accessToken || SUPABASE_KEY;
  return fetch(`${SUPABASE_URL}/rest/v1/${table}${params}`, {
    ...options,
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${bearer}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
}

async function request(table, params = '', options = {}) {
  const session = getStoredSession();
  let response = await fetchTable(table, params, session?.access_token, options);

  if (response.status === 401 && session?.refresh_token) {
    const refreshed = await refreshSession();
    if (refreshed?.access_token) {
      response = await fetchTable(table, params, refreshed.access_token, options);
    }
  }

  if (!response.ok) throw new Error(`Supabase request failed: ${response.status}`);
  return response.json();
}

export async function getVerifiedTeachers() {
  return request('teacher_profiles', '?select=*&verified=eq.true&order=rating.desc');
}

export async function getOpenStudentRequirements() {
  return request('student_requirements', '?select=*&status=eq.open&order=created_at.desc');
}

export async function getFilterCatalog(table) {
  return request(table, '?select=*&order=name.asc');
}

export async function getDashboardMetrics() {
  return request('demo_dashboard_metrics', '?select=*&order=metric_group.asc,sort_order.asc');
}
