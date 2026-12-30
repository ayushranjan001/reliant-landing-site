import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function PortalShell({
  eyebrow,
  title,
  subtitle,
  tabs = [],
  activeTab,
  onTabChange,
  children,
}) {
  const { profile, user, role, signOut, schemaMissing } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-paper pt-20 sm:pt-24">
      <section className="bg-brand-950 text-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-[.18em] text-accent-300">{eyebrow}</span>
                {role && (
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold capitalize text-white/80">
                    {role}
                  </span>
                )}
              </div>
              <h1 className="mt-2 font-display text-3xl font-bold tracking-[-.04em] sm:text-4xl">{title}</h1>
              {subtitle && <p className="mt-2 max-w-2xl text-sm leading-6 text-white/65 sm:text-base">{subtitle}</p>}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs text-white/75">
                <span className="block font-bold text-white">{profile?.full_name || user?.email || 'Account'}</span>
                <span className="block text-white/50">{user?.email || location.pathname}</span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-white/20"
              >
                <LogOut size={15} /> Log out
              </button>
            </div>
          </div>

          {tabs.length > 0 && (
            <nav aria-label="Portal sections" className="mt-8 flex gap-1.5 overflow-x-auto pb-1">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onTabChange(tab.id)}
                    className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                      active
                        ? 'bg-accent-500 text-brand-950'
                        : 'bg-white/5 text-white/75 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {Icon && <Icon size={16} />}
                    {tab.label}
                    {typeof tab.count === 'number' && (
                      <span className={`rounded-full px-2 py-0.5 text-xs ${active ? 'bg-brand-950/15 text-brand-950' : 'bg-white/10 text-white/80'}`}>
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          )}
        </div>
      </section>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        {schemaMissing && (
          <div role="alert" className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <ShieldAlert size={18} className="mt-0.5 shrink-0" />
            <div>
              <p className="font-bold">Database migration not applied yet.</p>
              <p className="mt-1 leading-6">
                Run <code>supabase/migrations/20261230000000_stage1_marketplace.sql</code> in your Supabase SQL Editor to enable live database reads and writes across all portals.
              </p>
              <Link to="/contact" className="mt-2 inline-block font-bold underline">
                Need help? Contact Reliant
              </Link>
            </div>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
