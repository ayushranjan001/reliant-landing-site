const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL ||
  'https://fdrpgbqnerfhlyviqygf.supabase.co';

const SUPABASE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_B1IPZHcvph2xUs-x2TqrdQ_jAg5vTqM';

const SESSION_KEY = 'reliant_auth_session';
const AUTH_EVENT = 'reliant-auth-changed';

function notifyAuthChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTH_EVENT));
  }
}

function saveSession(session) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota/privacy-mode errors.
  }
  notifyAuthChanged();
}

function clearSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage errors.
  }
  notifyAuthChanged();
}

async function authRequest(path, options = {}) {
  const response = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
    ...options,
    headers: {
      apikey: SUPABASE_KEY,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(payload.msg || payload.error_description || payload.message || 'Authentication request failed.');
  }

  return payload;
}

export async function signUp({ email, password, fullName, role }) {
  const session = await authRequest('signup', {
    method: 'POST',
    body: JSON.stringify({
      email,
      password,
      data: {
        full_name: fullName,
        role,
      },
    }),
  });

  if (session?.access_token) {
    saveSession(session);
  } else if (session?.session?.access_token) {
    saveSession(session.session);
  }

  return session;
}

export async function signIn({ email, password }) {
  const session = await authRequest('token?grant_type=password', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });

  saveSession(session);
  return session;
}

export async function refreshSession() {
  const stored = getStoredSession();

  if (!stored?.refresh_token) {
    return null;
  }

  try {
    const session = await authRequest('token?grant_type=refresh_token', {
      method: 'POST',
      body: JSON.stringify({ refresh_token: stored.refresh_token }),
    });

    saveSession(session);
    return session;
  } catch {
    clearSession();
    return null;
  }
}

export function getStoredSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
  } catch {
    return null;
  }
}

export function getStoredUser() {
  return getStoredSession()?.user || null;
}

export function getUserRole(user = getStoredUser()) {
  return user?.user_metadata?.role || null;
}

export async function signOut() {
  const session = getStoredSession();

  if (session?.access_token) {
    await authRequest('logout', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${session.access_token}`,
      },
    }).catch(() => {});
  }

  clearSession();
}

export function getAuthEventName() {
  return AUTH_EVENT;
}
