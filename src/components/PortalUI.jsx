export const STATUS_TONES = {
  // Neutral / Draft
  draft: 'bg-slate-100 text-slate-700',
  inactive: 'bg-slate-100 text-slate-700',
  closed: 'bg-slate-100 text-slate-700',
  cancelled: 'bg-slate-100 text-slate-600',
  // Pending / Amber
  submitted: 'bg-amber-100 text-amber-800',
  under_review: 'bg-amber-100 text-amber-800',
  pending: 'bg-amber-100 text-amber-800',
  pending_approval: 'bg-amber-100 text-amber-800',
  expected: 'bg-amber-100 text-amber-800',
  on_hold: 'bg-amber-100 text-amber-800',
  proposed: 'bg-amber-100 text-amber-800',
  // Info / Blue
  matching: 'bg-sky-100 text-sky-800',
  offered: 'bg-sky-100 text-sky-800',
  demo_requested: 'bg-sky-100 text-sky-800',
  demo_scheduled: 'bg-sky-100 text-sky-800',
  scheduled: 'bg-sky-100 text-sky-800',
  in_progress: 'bg-sky-100 text-sky-800',
  contacted: 'bg-sky-100 text-sky-800',
  // Positive / Green
  approved: 'bg-emerald-100 text-emerald-800',
  active: 'bg-emerald-100 text-emerald-800',
  confirmed: 'bg-emerald-100 text-emerald-800',
  teacher_accepted: 'bg-emerald-100 text-emerald-800',
  booked: 'bg-emerald-100 text-emerald-800',
  completed: 'bg-emerald-100 text-emerald-800',
  collected: 'bg-emerald-100 text-emerald-800',
  paid: 'bg-emerald-100 text-emerald-800',
  settled: 'bg-emerald-100 text-emerald-800',
  resolved: 'bg-emerald-100 text-emerald-800',
  present: 'bg-emerald-100 text-emerald-800',
  // Negative / Rose
  rejected: 'bg-rose-100 text-rose-800',
  teacher_rejected: 'bg-rose-100 text-rose-800',
  suspended: 'bg-rose-100 text-rose-800',
  missed: 'bg-rose-100 text-rose-800',
  absent_student: 'bg-rose-100 text-rose-800',
  absent_teacher: 'bg-rose-100 text-rose-800',
  escalated: 'bg-rose-100 text-rose-800',
  refunded: 'bg-rose-100 text-rose-800',
  unpaid: 'bg-rose-100 text-rose-800',
};

export function StatusBadge({ status }) {
  const key = String(status || 'pending').toLowerCase();
  const tone = STATUS_TONES[key] || 'bg-slate-100 text-slate-700';
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold capitalize ${tone}`}>
      {key.replaceAll('_', ' ')}
    </span>
  );
}

export function StatCard({ label, value, hint, icon: Icon }) {
  return (
    <div className="rounded-2xl border border-brand-100 bg-white p-5 card-shadow">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-[.12em] text-slate-400">{label}</p>
        {Icon && <Icon size={17} className="text-brand-700" />}
      </div>
      <p className="mt-2 font-display text-3xl font-extrabold text-brand-950">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="rounded-3xl border border-brand-100 bg-white p-8 text-center card-shadow">
      {Icon && <Icon size={26} className="mx-auto text-brand-700" />}
      <h3 className="mt-3 font-display text-lg font-bold text-brand-950">{title}</h3>
      {description && <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-slate-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Notice({ tone = 'info', children }) {
  const styles = {
    info: 'border-brand-200 bg-brand-50 text-brand-900',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    error: 'border-rose-200 bg-rose-50 text-rose-800',
    warn: 'border-amber-200 bg-amber-50 text-amber-900',
  };
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`rounded-2xl border px-4 py-3 text-sm font-semibold ${styles[tone] || styles.info}`}>
      {children}
    </div>
  );
}

export function formatInr(amount) {
  const n = Number(amount || 0);
  if (!Number.isFinite(n)) return '₹0';
  return `₹${n.toLocaleString('en-IN')}`;
}

export function splitCommaList(value) {
  return String(value || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export const inputCls =
  'w-full rounded-xl border border-brand-200 bg-white px-3.5 py-2.5 text-sm font-normal text-brand-950 outline-none transition focus:border-brand-600 focus:ring-4 focus:ring-brand-100';
export const labelCls = 'grid gap-1.5 text-sm font-bold text-brand-950';
export const btnPrimaryCls =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-brand-950 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-60';
export const btnAccentCls =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-accent-500 px-4 py-2.5 text-sm font-bold text-brand-950 transition hover:bg-accent-400 disabled:cursor-not-allowed disabled:opacity-60';
export const btnSecondaryCls =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-brand-200 bg-white px-4 py-2.5 text-sm font-bold text-brand-900 transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-60';
