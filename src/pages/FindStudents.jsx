import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, IndianRupee, Search, Users, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { studentRequests as fallbackRequests } from '../data/marketplace';
import { getOpenStudentRequirements, getFilterCatalog } from '../lib/supabase';

const levels = ['All levels', 'Classes 1–5', 'Classes 6–8', 'Classes 9–10', 'Classes 11–12', 'Undergraduate', 'Graduate'];
const categories = ['All categories', 'School', 'High School & Competitive', 'College & Degrees', 'Skills & Languages'];
const streams = ['All streams', 'Science', 'Commerce', 'Arts & Humanities', 'Engineering', 'Medical', 'Management', 'General'];
const modes = ['Any mode', 'Online', 'Home', 'Online + Home'];

export default function FindStudents() {
  const [f, setF] = useState({ q: '', city: 'All cities', category: 'All categories', level: 'All levels', stream: 'All streams', course: 'All courses', mode: 'Any mode', min: '', max: '', urgency: 'Any urgency' });
  const [rows, setRows] = useState(fallbackRequests);
  const [cities, setCities] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([getOpenStudentRequirements(), getFilterCatalog('marketplace_cities'), getFilterCatalog('marketplace_courses')])
      .then(([r, c, cr]) => {
        if (!active) return;
        setRows(
          (Array.isArray(r) ? r : []).map((x) => ({
            ...x,
            title: `${x.class_level} • ${x.subject}`,
            place: [x.location, x.mode].filter(Boolean).join(' • '),
            budget: x.budget,
            timing: x.schedule,
            posted: new Date(x.created_at).toLocaleDateString(),
            urgency: x.urgency || 'Open',
          })),
        );
        setCities(Array.isArray(c) ? c : []);
        setCourses(Array.isArray(cr) ? cr : []);
        setLoadError('');
      })
      .catch(() => {
        if (!active) return;
        setRows(fallbackRequests);
        setLoadError('Live student requirements are temporarily unavailable. Contact Reliant India to hear about teaching opportunities in Patna.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const clear = () => setF({ q: '', city: 'All cities', category: 'All categories', level: 'All levels', stream: 'All streams', course: 'All courses', mode: 'Any mode', min: '', max: '', urgency: 'Any urgency' });

  const filtered = useMemo(
    () =>
      rows.filter((r) => {
        const hay = [r.title, r.subject, r.goal, r.location, r.category, r.stream, r.course, r.level].filter(Boolean).join(' ').toLowerCase();
        return (
          (!f.q || hay.includes(f.q.toLowerCase())) &&
          (f.city === 'All cities' || r.location === f.city) &&
          (f.category === 'All categories' || r.category === f.category) &&
          (f.level === 'All levels' || r.level === f.level || r.class_level === f.level) &&
          (f.stream === 'All streams' || r.stream === f.stream) &&
          (f.course === 'All courses' || r.course === f.course) &&
          (f.mode === 'Any mode' || r.mode?.includes(f.mode)) &&
          (!f.min || Number(r.min_budget || 0) >= Number(f.min)) &&
          (!f.max || Number(r.max_budget || 999999) <= Number(f.max)) &&
          (f.urgency === 'Any urgency' || r.urgency === f.urgency)
        );
      }),
    [rows, f],
  );

  return (
    <div className="bg-paper pt-28 sm:pt-32">
      <section className="bg-brand-950 text-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <p className="text-sm font-bold uppercase tracking-[.2em] text-accent-300">Student demand marketplace</p>
          <h1 className="mt-3 max-w-4xl font-display text-4xl font-bold sm:text-6xl">Find student requirements that fit your teaching.</h1>
          <p className="mt-4 max-w-3xl text-lg leading-8 text-white/60">Filter demand by city, level, category, stream, course, mode, budget and urgency.</p>
          <div className="mt-8 rounded-[2rem] bg-white/10 p-4">
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
              <label className="flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-brand-950 md:col-span-2">
                <Search size={17} />
                <input value={f.q} onChange={(e) => set('q', e.target.value)} placeholder="Subject, course, goal…" className="min-w-0 flex-1 bg-transparent outline-none" />
              </label>
              {[
                ['city', ['All cities', ...cities.map((x) => x.name)]],
                ['category', categories],
                ['level', levels],
                ['stream', streams],
                ['course', ['All courses', ...courses.map((x) => x.name)]],
                ['mode', modes],
                ['urgency', ['Any urgency', 'high', 'medium', 'normal']],
              ].map(([k, opts]) => (
                <select key={k} value={f[k]} onChange={(e) => set(k, e.target.value)} className="rounded-xl bg-white px-3 py-3 text-sm font-semibold text-brand-950">
                  {opts.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              ))}
              <input type="number" value={f.min} onChange={(e) => set('min', e.target.value)} placeholder="Min ₹ budget" className="rounded-xl bg-white px-3 py-3 text-sm text-brand-950" />
              <input type="number" value={f.max} onChange={(e) => set('max', e.target.value)} placeholder="Max ₹ budget" className="rounded-xl bg-white px-3 py-3 text-sm text-brand-950" />
            </div>
            <button type="button" onClick={clear} className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-white/70">
              <X size={15} /> Clear filters
            </button>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-sm font-bold uppercase tracking-[.18em] text-brand-700">Open demand</p>
            <h2 className="mt-2 font-display text-3xl font-bold text-brand-950">{loading ? 'Loading…' : `${filtered.length} requirements match`}</h2>
          </div>
          <Link to="/contact" className="font-bold text-brand-700">Need help? →</Link>
        </div>

        {loadError && (
          <div role="alert" className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm font-semibold text-amber-800">
            {loadError}
          </div>
        )}

        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {filtered.map((r) => (
            <motion.article key={r.id} initial={{ opacity: 0, y: 15 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="rounded-[1.7rem] border border-brand-100 bg-white p-6 card-shadow">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-800">{r.urgency}</span>
                  <h3 className="mt-3 font-display text-xl font-bold text-brand-950">{r.title}</h3>
                  <p className="mt-1 text-sm text-slate-500">{r.place}</p>
                </div>
                <CheckCircle2 className="text-emerald-600" />
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-paper p-3">
                  <p className="text-xs text-slate-400">Budget</p>
                  <p className="mt-1 font-bold">{r.budget}</p>
                </div>
                <div className="rounded-xl bg-paper p-3">
                  <p className="text-xs text-slate-400">Schedule</p>
                  <p className="mt-1 font-bold">{r.timing}</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold text-slate-500">
                <span className="rounded-full bg-paper px-3 py-1">{r.category}</span>
                <span className="rounded-full bg-paper px-3 py-1">{r.stream}</span>
                <span className="rounded-full bg-paper px-3 py-1">{r.course}</span>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-brand-100 pt-4">
                <span className="inline-flex items-center gap-2 text-sm text-slate-500"><IndianRupee size={15} /> Teacher marketplace</span>
                <Link to="/checkout?product=teacher-pro" className="inline-flex items-center gap-1 rounded-xl bg-brand-950 px-4 py-3 text-sm font-bold text-white">
                  Unlock & apply <ArrowRight size={15} />
                </Link>
              </div>
            </motion.article>
          ))}
        </div>

        {!loading && filtered.length === 0 && (
          <div className="mt-8 rounded-3xl bg-white p-10 text-center card-shadow">
            <Users className="mx-auto text-brand-700" />
            <h3 className="mt-3 font-display text-xl font-bold text-brand-950">
              {rows.length === 0 ? 'No open student requirements posted yet.' : 'No requirements match those filters.'}
            </h3>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">
              {rows.length === 0
                ? 'Want to teach with Reliant India in Patna? Contact us with your subjects, classes and availability.'
                : 'Try clearing your filters to see all available requirements.'}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {rows.length > 0 && (
                <button type="button" onClick={clear} className="rounded-xl border border-brand-200 bg-paper px-5 py-3 text-sm font-bold text-brand-900">
                  Clear filters
                </button>
              )}
              <Link to="/contact" className="rounded-xl bg-accent-500 px-5 py-3 text-sm font-bold text-brand-950">
                Contact Reliant to teach
              </Link>
            </div>
          </div>
        )}
      </section>

      <section className="bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="rounded-3xl border border-brand-100 p-6">
              <Users className="text-brand-700" />
              <h3 className="mt-4 font-display text-xl font-bold">High-intent demand</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">See budget, schedule, course and mode before deciding which opportunities fit.</p>
            </div>
            <div className="rounded-3xl border border-brand-100 p-6">
              <CheckCircle2 className="text-emerald-600" />
              <h3 className="mt-4 font-display text-xl font-bold">Verified workflow</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">Teachers will need verified credentials before being assigned to students.</p>
            </div>
            <div className="rounded-3xl border border-brand-100 p-6">
              <ArrowRight className="text-brand-700" />
              <h3 className="mt-4 font-display text-xl font-bold">Match → book</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">Reliant coordinates matching and demo sessions between families and tutors.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
