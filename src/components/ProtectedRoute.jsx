import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { getAuthEventName, getStoredUser, getUserRole } from '../lib/auth';

export default function ProtectedRoute({ allowedRoles, children }) {
  const location = useLocation();
  const [user, setUser] = useState(() => getStoredUser());

  useEffect(() => {
    const sync = () => setUser(getStoredUser());
    const authEvent = getAuthEventName();
    window.addEventListener(authEvent, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(authEvent, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  if (!user) {
    const next = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/auth?mode=login&next=${next}`} replace />;
  }

  if (Array.isArray(allowedRoles) && allowedRoles.length > 0) {
    const role = getUserRole(user);
    if (!role || !allowedRoles.includes(role)) {
      return <Navigate to="/" replace />;
    }
  }

  return children;
}
