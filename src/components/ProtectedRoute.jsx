import { Navigate, useLocation, Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getHomePathForRole } from '../lib/auth';

export default function ProtectedRoute({ allowedRoles, children }) {
  const { user, role, loading, schemaMissing } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-paper pt-24">
        <p className="text-sm font-semibold text-slate-500">Checking your account…</p>
      </div>
    );
  }

  if (!user) {
    const next = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/auth?mode=login&next=${next}`} replace />;
  }

  // If the migration hasn't been applied yet, let signed-in users see the setup notice inside the portal
  // ONLY for non-privileged routes. Admin/operations always fail closed.
  if (Array.isArray(allowedRoles) && allowedRoles.length > 0) {
    const privileged = allowedRoles.includes('admin') || allowedRoles.includes('operations');
    if (schemaMissing && privileged) {
      return (
        <div className="mx-auto max-w-2xl px-4 pb-20 pt-36">
          <div className="rounded-3xl border border-amber-200 bg-white p-8 text-center card-shadow">
            <ShieldAlert className="mx-auto text-amber-600" size={32} />
            <h1 className="mt-4 font-display text-2xl font-bold text-brand-950">Admin / Operations access requires the database schema</h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Run <code>supabase/migrations/20261230000000_stage1_marketplace.sql</code> in Supabase and grant your user role in <code>public.profiles</code> before accessing this portal.
            </p>
            <Link to="/" className="mt-6 inline-flex rounded-xl bg-brand-950 px-5 py-3 text-sm font-bold text-white">
              Back to home
            </Link>
          </div>
        </div>
      );
    }

    if (!role || !allowedRoles.includes(role)) {
      return (
        <div className="mx-auto max-w-2xl px-4 pb-20 pt-36">
          <div className="rounded-3xl border border-brand-100 bg-white p-8 text-center card-shadow">
            <ShieldAlert className="mx-auto text-rose-600" size={32} />
            <h1 className="mt-4 font-display text-2xl font-bold text-brand-950">Access restricted</h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Your account ({role || 'role pending'}) does not have permission to view this portal. Admin and operations roles must be granted by the Reliant owner in the database.
            </p>
            <Link to={getHomePathForRole(role)} className="mt-6 inline-flex rounded-xl bg-brand-950 px-5 py-3 text-sm font-bold text-white">
              Go to my portal
            </Link>
          </div>
        </div>
      );
    }
  }

  return children;
}
