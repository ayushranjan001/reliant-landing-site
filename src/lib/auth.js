const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL ||
  'https://fdrpgbqnerfhlyviqygf.supabase.co';

const SUPABASE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_B1IPZHcvph2xUs-x2TqrdQ_jAg5vTqM';

const SESSION_KEY = 'reliant_auth_session';
const PROFILE_KEY = 'reliant_profile_cache';
const AUTH_EVENT = 'reliant-auth-changed';

export const ROLE_HOME_PATH = {
  parent: '/portal/parent',
  student: '/portal/parent',
  teacher: '/portal/teacher',
  admin: '/portal/admin',
  operations: '/portal/operations',
};

export function getHomePathForRole(role) {
  return ROLE_HOME_PATH[role] || '/portal/parent';
}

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

export function setCachedProfile(profile) {
  try {
    if (profile) {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } else {
      localStorage.removeItem(PROFILE_KEY);
    }
  } catch {
    // Ignore storage errors.
  }
  notifyAuthChanged();
}

export function getCachedProfile() {
  try {
    return JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null');
  } catch {
    return null;
  }
}

function clearSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(PROFILE_KEY);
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
  // Frontend only allows self-registration for non-privileged roles.
  // Backend RLS + handle_new_user() trigger enforce the same rule.
  const safeRole = ['parent', 'student', 'teacher'].includes(role) ? role : 'parent';
  const session = await authRequest('signup', {
    method: 'POST',
    body: JSON.stringify({
      email,
      password,
      data: {
        full_name: fullName,
        role: safeRole,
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

export async function requestPasswordRecovery(email, redirectTo) {
  return authRequest('recover', {
    method: 'POST',
    body: JSON.stringify({
      email,
      ...(redirectTo ? { redirect_to: redirectTo } : {}),
    }),
  });
}

export async function updatePassword(newPassword, accessToken) {
  const token = accessToken || getStoredSession()?.access_token;
  if (!token) throw new Error('A valid recovery session is required to update your password.');
  return authRequest('user', {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ password: newPassword }),
  });
}

export function applySessionFromHash() {
  if (typeof window === 'undefined' || !window.location.hash) return null;
  const hash = window.location.hash.replace(/^#/, '');
  const params = new URLSearchParams(hash);
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  const type = params.get('type');
  if (!accessToken) return null;

  const session = {
    access_token: accessToken,
    refresh_token: refreshToken || '',
    token_type: params.get('token_type') || 'bearer',
    expires_in: Number(params.get('expires_in') || 3600),
    type: type || 'recovery',
  };
  saveSession(session);
  window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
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

// Authoritative role comes from the database `profiles` table (cached on fetch),
// NOT from user-editable `user_metadata` for authorization decisions.
export function getUserRole(profileOrUser = getCachedProfile()) {
  if (profileOrUser?.role) return profileOrUser.role;
  return null;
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

export function isSupabaseConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_KEY);
}
