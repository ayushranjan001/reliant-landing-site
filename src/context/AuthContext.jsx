import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  getAuthEventName,
  getCachedProfile,
  getStoredSession,
  getStoredUser,
  setCachedProfile,
  signOut as authSignOut,
} from '../lib/auth';
import { getMyProfile } from '../lib/marketplaceApi';
import { isSchemaMissingError } from '../lib/supabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => getStoredSession());
  const [user, setUser] = useState(() => getStoredUser());
  const [profile, setProfile] = useState(() => getCachedProfile());
  const [loading, setLoading] = useState(Boolean(getStoredUser()));
  const [schemaMissing, setSchemaMissing] = useState(false);

  const loadProfile = useCallback(async (activeUser) => {
    if (!activeUser?.id) {
      setProfile(null);
      setCachedProfile(null);
      setLoading(false);
      setSchemaMissing(false);
      return null;
    }

    setLoading(true);
    try {
      const row = await getMyProfile(activeUser.id);
      setProfile(row);
      setCachedProfile(row);
      setSchemaMissing(false);
      return row;
    } catch (err) {
      if (isSchemaMissingError(err)) {
        setSchemaMissing(true);
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const sync = () => {
      const nextSession = getStoredSession();
      const nextUser = nextSession?.user || null;
      setSession(nextSession);
      setUser(nextUser);
      if (nextUser?.id) {
        loadProfile(nextUser);
      } else {
        setProfile(null);
        setLoading(false);
      }
    };

    if (user?.id && !profile) {
      loadProfile(user);
    } else if (user?.id) {
      loadProfile(user);
    } else {
      setLoading(false);
    }

    const evt = getAuthEventName();
    window.addEventListener(evt, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(evt, sync);
      window.removeEventListener('storage', sync);
    };
    // Intentionally run once on mount to attach listeners and hydrate profile.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshProfile = useCallback(async () => {
    const activeUser = getStoredUser();
    if (!activeUser?.id) return null;
    return loadProfile(activeUser);
  }, [loadProfile]);

  const signOut = useCallback(async () => {
    await authSignOut();
    setSession(null);
    setUser(null);
    setProfile(null);
  }, []);

  // Authoritative role is strictly from `public.profiles`.
  const role = profile?.role || null;

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        role,
        loading,
        schemaMissing,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
