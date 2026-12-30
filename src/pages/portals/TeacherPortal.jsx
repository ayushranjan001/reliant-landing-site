import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  FileUp,
  IndianRupee,
  LayoutDashboard,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react';
import PortalShell from '../../components/PortalShell';
import {
  btnAccentCls,
  btnPrimaryCls,
  btnSecondaryCls,
  EmptyState,
  formatInr,
  inputCls,
  labelCls,
  Notice,
  splitCommaList,
  StatCard,
  StatusBadge,
} from '../../components/PortalUI';
import { useAuth } from '../../context/AuthContext';
import {
  createSession,
  createTeacherAvailability,
  createTeacherProfile,
  deleteTeacherAvailability,
  getMyTeacherProfile,
  getVerificationDocSignedUrl,
  listAllRequirements,
  listBookings,
  listMatches,
  listPayouts,
  listSessions,
  listTeacherAvailability,
  listTeacherMemberships,
  listTeacherVerifications,
  recordAttendance,
  updateMatch,
  updateSession,
  updateTeacherProfile,
  uploadTeacherVerificationDoc,
} from '../../lib/marketplaceApi';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const EMPTY_PROFILE = {
  full_name: '',
  email: '',
  phone: '',
  address: '',
  city: 'Patna',
  localities: '',
  qualifications: '',
  subjects: '',
  grades: '',
  experience_years: '0',
  teaching_mode: 'home',
  availability_summary: '',
  expected_fee_min: '',
  expected_fee_max: '',
  bio: '',
};

export default function TeacherPortal() {
  const { user, profile } = useAuth();
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const [teacher, setTeacher] = useState(null);
  const [form, setForm] = useState(EMPTY_PROFILE);
  const [docs, setDocs] = useState([]);
  const [docType, setDocType] = useState('qualification');
  const [availability, setAvailability] = useState([]);
  const [availForm, setAvailForm] = useState({ day_of_week: 'Mon', start_time: '16:00', end_time: '18:00' });
  const [memberships, setMemberships] = useState([]);
  const [matches, setMatches] = useState([]);
  const [requirements, setRequirements] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [payouts, setPayouts] = useState([]);
  const [sessionForm, setSessionForm] = useState({ booking_id: '', scheduled_at: '', topic: '' });

  const loadAll = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const t = await getMyTeacherProfile(user.id).catch(() => null);
      setTeacher(t);
      if (t) {
        setForm({
          full_name: t.full_name || '',
          email: t.email || user.email || '',
          phone: t.phone || '',
          address: t.address || '',
          city: t.city || 'Patna',
          localities: (t.localities || []).join(', '),
          qualifications: (t.qualifications || []).join(', '),
          subjects: (t.subjects || []).join(', '),
          grades: (t.grades || []).join(', '),
          experience_years: String(t.experience_years ?? 0),
          teaching_mode: t.teaching_mode || 'home',
          availability_summary: t.availability_summary || '',
          expected_fee_min: t.expected_fee_min ?? '',
          expected_fee_max: t.expected_fee_max ?? '',
          bio: t.bio || '',
        });
        const [d, av, mb, mt, rq, bk, ss, py] = await Promise.all([
          listTeacherVerifications(t.id).catch(() => []),
          listTeacherAvailability(t.id).catch(() => []),
          listTeacherMemberships(t.id).catch(() => []),
          listMatches({ teacher_id: t.id }).catch(() => []),
          listAllRequirements().catch(() => []),
          listBookings({ teacher_id: t.id }).catch(() => []),
          listSessions().catch(() => []),
          listPayouts(t.id).catch(() => []),
        ]);
        setDocs(d || []);
        setAvailability(av || []);
        setMemberships(mb || []);
        setMatches(mt || []);
        setRequirements(rq || []);
        setBookings(bk || []);
        setSessions(ss || []);
        setPayouts(py || []);
      } else {
        setForm((prev) => ({
          ...prev,
          full_name: profile?.full_name || '',
          email: user.email || '',
          phone: profile?.phone || '',
        }));
      }
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.email, profile?.full_name, profile?.phone]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const reqMap = useMemo(() => new Map(requirements.map((r) => [r.id, r])), [requirements]);

  const profileCompletion = useMemo(() => {
    const checks = [
      form.full_name,
      form.phone,
      form.localities,
      form.qualifications,
      form.subjects,
      form.grades,
      form.availability_summary,
      form.bio,
    ];
    const done = checks.filter((v) => String(v || '').trim().length > 0).length;
    return Math.round((done / checks.length) * 100);
  }, [form]);

  const payoutTotals = useMemo(() => {
    return payouts.reduce(
      (acc, p) => ({
        payable: acc.payable + Number(p.amount_payable_inr || 0),
        settled: acc.settled + Number(p.amount_settled_inr || 0),
      }),
      { payable: 0, settled: 0 },
    );
  }, [payouts]);

  const saveProfile = async (e, submitForReview = false) => {
    if (e) e.preventDefault();
    if (!form.full_name.trim()) {
      setNotice({ tone: 'error', text: 'Full name is required.' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const payload = {
        full_name: form.full_name.trim(),
        email: form.email.trim() || user.email,
        phone: form.phone.trim() || null,
        address: form.address.trim() || null,
        city: form.city.trim() || 'Patna',
        localities: splitCommaList(form.localities),
        qualifications: splitCommaList(form.qualifications),
        subjects: splitCommaList(form.subjects),
        grades: splitCommaList(form.grades),
        experience_years: Number(form.experience_years || 0),
        teaching_mode: form.teaching_mode,
        availability_summary: form.availability_summary.trim() || null,
        expected_fee_min: form.expected_fee_min ? Number(form.expected_fee_min) : null,
        expected_fee_max: form.expected_fee_max ? Number(form.expected_fee_max) : null,
        bio: form.bio.trim() || null,
        verification_status: submitForReview ? 'submitted' : teacher?.verification_status === 'approved' ? 'submitted' : teacher?.verification_status || 'draft',
      };
      if (teacher) {
        await updateTeacherProfile(teacher.id, payload);
        setNotice({
          tone: 'success',
          text: submitForReview ? 'Profile submitted for admin verification.' : 'Profile saved.',
        });
      } else {
        await createTeacherProfile({ user_id: user.id, ...payload });
        setNotice({ tone: 'success', text: 'Teacher profile created.' });
      }
      await loadAll();
    } catch (err) {
      setNotice({ tone: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleUploadDoc = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!teacher) {
      setNotice({ tone: 'error', text: 'Save your teacher profile first before uploading verification documents.' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      await uploadTeacherVerificationDoc({
        userId: user.id,
        teacherId: teacher.id,
        documentType: docType,
        file,
      });
      setNotice({ tone: 'success', text: 'Document uploaded securely to private storage.' });
      await loadAll();
    } catch (err) {
      setNotice({ tone: 'error', text: err.message });
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const openDoc = async (storagePath) => {
    try {
      const url = await getVerificationDocSignedUrl(storagePath);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setNotice({ tone: 'error', text: err.message });
    }
  };

  const handleAddAvailability = async (e) => {
    e.preventDefault();
    if (!teacher) return;
    setBusy(true);
    try {
      await createTeacherAvailability({ teacher_id: teacher.id, ...availForm });
      await loadAll();
    } catch (err) {
      setNotice({ tone: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const respondMatch = async (matchId, status) => {
    setBusy(true);
    setNotice(null);
    try {
      await updateMatch(matchId, { status, responded_at: new Date().toISOString() });
      setNotice({
        tone: 'success',
        text: status === 'teacher_accepted' ? 'Assignment accepted. Reliant will coordinate the demo.' : 'Assignment rejected.',
      });
      await loadAll();
    } catch (err) {
      setNotice({ tone: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSession = async (e) => {
    e.preventDefault();
    if (!sessionForm.booking_id || !sessionForm.scheduled_at) return;
    setBusy(true);
    try {
      await createSession({
        booking_id: sessionForm.booking_id,
        scheduled_at: new Date(sessionForm.scheduled_at).toISOString(),
        topic: sessionForm.topic.trim() || null,
        status: 'scheduled',
      });
      setSessionForm({ booking_id: '', scheduled_at: '', topic: '' });
      setNotice({ tone: 'success', text: 'Class session scheduled.' });
      await loadAll();
    } catch (err) {
      setNotice({ tone: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const markAttendance = async (sessionId, attendanceStatus) => {
    setBusy(true);
    try {
      await recordAttendance({ session_id: sessionId, status: attendanceStatus, recorded_by: user.id });
      const sStatus = attendanceStatus === 'present' ? 'completed' : attendanceStatus === 'cancelled' ? 'cancelled' : 'missed';
      await updateSession(sessionId, { status: sStatus });
      setNotice({ tone: 'success', text: `Attendance marked as ${attendanceStatus.replaceAll('_', ' ')}.` });
      await loadAll();
    } catch (err) {
      setNotice({ tone: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const activeMembership = memberships.find((m) => m.status === 'active');

  const tabs = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'profile', label: 'Profile & Docs', icon: UserRound },
    { id: 'assignments', label: 'Assignments', icon: ClipboardList, count: matches.length },
    { id: 'classes', label: 'Classes & Availability', icon: CalendarDays, count: bookings.length },
    { id: 'earnings', label: 'Earnings & Payouts', icon: IndianRupee, count: payouts.length },
    { id: 'membership', label: 'Membership', icon: BadgeCheck },
  ];

  return (
    <PortalShell
      eyebrow="Teacher Portal"
      title="Your teaching workspace"
      subtitle="Manage your profile, verification documents, assignments, classes and recorded payouts."
      tabs={tabs}
      activeTab={tab}
      onTabChange={setTab}
    >
      {notice && <div className="mb-6"><Notice tone={notice.tone}>{notice.text}</Notice></div>}

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Profile Completion" value={`${profileCompletion}%`} icon={UserRound} />
            <StatCard label="Verification" value={loading ? '—' : (teacher?.verification_status || 'draft').replaceAll('_', ' ')} icon={ShieldCheck} />
            <StatCard label="Assignments" value={loading ? '—' : matches.length} icon={ClipboardList} />
            <StatCard label="Recorded Settled" value={formatInr(payoutTotals.settled)} hint={`Payable: ${formatInr(payoutTotals.payable)}`} icon={IndianRupee} />
          </div>
          {teacher?.rejection_reason && (
            <Notice tone="error">Verification feedback: {teacher.rejection_reason}</Notice>
          )}
          {!teacher && !loading && (
            <EmptyState
              icon={UserRound}
              title="Complete your teacher profile to get started"
              description="Submit your subjects, qualifications, Patna localities and verification documents. Only admin-approved teachers appear in parent discovery."
              action={<button type="button" onClick={() => setTab('profile')} className={btnAccentCls}>Create teacher profile</button>}
            />
          )}
        </div>
      )}

      {tab === 'profile' && (
        <div className="grid gap-6 lg:grid-cols-[1.15fr_.85fr]">
          <form onSubmit={(e) => saveProfile(e, false)} className="rounded-3xl border border-brand-100 bg-white p-6 card-shadow">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-brand-950">Teacher profile</h2>
              <StatusBadge status={teacher?.verification_status || 'draft'} />
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className={labelCls}>Full name *<input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className={inputCls} /></label>
              <label className={labelCls}>Email<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputCls} /></label>
              <label className={labelCls}>Phone<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} /></label>
              <label className={labelCls}>City<input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className={inputCls} /></label>
              <label className={`${labelCls} sm:col-span-2`}>Address (private — never shown publicly)<input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputCls} /></label>
              <label className={`${labelCls} sm:col-span-2`}>Patna localities (comma separated)<input value={form.localities} onChange={(e) => setForm({ ...form, localities: e.target.value })} placeholder="Boring Road, Kankarbagh, Bailey Road" className={inputCls} /></label>
              <label className={`${labelCls} sm:col-span-2`}>Qualifications (comma separated)<input value={form.qualifications} onChange={(e) => setForm({ ...form, qualifications: e.target.value })} placeholder="B.Sc. Mathematics, B.Ed." className={inputCls} /></label>
              <label className={`${labelCls} sm:col-span-2`}>Subjects (comma separated)<input value={form.subjects} onChange={(e) => setForm({ ...form, subjects: e.target.value })} placeholder="Mathematics, Physics" className={inputCls} /></label>
              <label className={labelCls}>Classes taught<input value={form.grades} onChange={(e) => setForm({ ...form, grades: e.target.value })} placeholder="Class 9, Class 10" className={inputCls} /></label>
              <label className={labelCls}>Experience (years)<input type="number" step="0.5" min="0" value={form.experience_years} onChange={(e) => setForm({ ...form, experience_years: e.target.value })} className={inputCls} /></label>
              <label className={labelCls}>
                Teaching mode
                <select value={form.teaching_mode} onChange={(e) => setForm({ ...form, teaching_mode: e.target.value })} className={inputCls}>
                  <option value="home">Home tuition</option><option value="online">Online</option><option value="both">Home & Online</option>
                </select>
              </label>
              <label className={labelCls}>Availability summary<input value={form.availability_summary} onChange={(e) => setForm({ ...form, availability_summary: e.target.value })} placeholder="Evenings 4–8 PM" className={inputCls} /></label>
              <label className={labelCls}>Expected fee min (₹)<input type="number" min="0" value={form.expected_fee_min} onChange={(e) => setForm({ ...form, expected_fee_min: e.target.value })} className={inputCls} /></label>
              <label className={labelCls}>Expected fee max (₹)<input type="number" min="0" value={form.expected_fee_max} onChange={(e) => setForm({ ...form, expected_fee_max: e.target.value })} className={inputCls} /></label>
              <label className={`${labelCls} sm:col-span-2`}>Short introduction<textarea rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className={inputCls} /></label>
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="submit" disabled={busy} className={btnSecondaryCls}>Save draft</button>
              <button type="button" disabled={busy} onClick={() => saveProfile(null, true)} className={btnAccentCls}>Submit for verification</button>
            </div>
          </form>

          <section className="rounded-3xl border border-brand-100 bg-white p-6 card-shadow">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-brand-950"><FileUp size={18} /> Verification documents</h2>
            <p className="mt-1 text-xs leading-5 text-slate-500">Stored in a private bucket. Only you and authorized Reliant admins/operations can view them via short-lived signed URLs.</p>
            <div className="mt-4 grid gap-3">
              <select value={docType} onChange={(e) => setDocType(e.target.value)} className={inputCls}>
                <option value="qualification">Qualification certificate</option>
                <option value="identity">Identity proof</option>
                <option value="address">Address proof</option>
                <option value="other">Other</option>
              </select>
              <input type="file" onChange={handleUploadDoc} disabled={busy || !teacher} className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-100 file:px-3 file:py-2 file:font-bold file:text-brand-900" />
            </div>
            <div className="mt-5 space-y-2">
              {docs.length === 0 ? (
                <p className="text-sm text-slate-500">No documents uploaded yet.</p>
              ) : (
                docs.map((d) => (
                  <div key={d.id} className="flex items-center justify-between gap-2 rounded-xl bg-paper p-3 text-sm">
                    <div>
                      <p className="font-bold capitalize text-brand-950">{d.document_type}</p>
                      <StatusBadge status={d.status} />
                    </div>
                    <button type="button" onClick={() => openDoc(d.storage_path)} className={btnSecondaryCls}>View</button>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {tab === 'assignments' && (
        <div className="space-y-4">
          {matches.length === 0 ? (
            <EmptyState icon={ClipboardList} title="No assignments yet" description="When Reliant matches you to a student requirement or a parent requests a demo, it will appear here." />
          ) : (
            matches.map((m) => {
              const req = reqMap.get(m.requirement_id);
              return (
                <article key={m.id} className="rounded-3xl border border-brand-100 bg-white p-6 card-shadow">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-slate-400">{req?.requirement_ref || 'Requirement'} • Score: {m.match_score}/100</p>
                      <h3 className="mt-1 font-display text-lg font-bold text-brand-950">{req ? `${req.grade} • ${(req.subjects || []).join(', ')}` : 'Student requirement'}</h3>
                      <p className="text-sm text-slate-500">{req ? `${req.locality}, ${req.city} • ${req.tuition_mode}` : 'Contact details hidden until approved.'}</p>
                    </div>
                    <StatusBadge status={m.status} />
                  </div>
                  {['offered', 'demo_requested', 'proposed'].includes(m.status) && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button type="button" disabled={busy} onClick={() => respondMatch(m.id, 'teacher_accepted')} className={btnAccentCls}><CheckCircle2 size={16} /> Accept assignment</button>
                      <button type="button" disabled={busy} onClick={() => respondMatch(m.id, 'teacher_rejected')} className={btnSecondaryCls}>Reject</button>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {tab === 'classes' && (
        <div className="grid gap-6 lg:grid-cols-[.9fr_1.1fr]">
          <section className="rounded-3xl border border-brand-100 bg-white p-6 card-shadow">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-brand-950"><Clock3 size={18} /> Weekly availability</h2>
            <form onSubmit={handleAddAvailability} className="mt-4 grid gap-3 sm:grid-cols-3">
              <select value={availForm.day_of_week} onChange={(e) => setAvailForm({ ...availForm, day_of_week: e.target.value })} className={inputCls}>
                {DAYS.map((d) => <option key={d}>{d}</option>)}
              </select>
              <input type="time" value={availForm.start_time} onChange={(e) => setAvailForm({ ...availForm, start_time: e.target.value })} className={inputCls} />
              <input type="time" value={availForm.end_time} onChange={(e) => setAvailForm({ ...availForm, end_time: e.target.value })} className={inputCls} />
              <button type="submit" disabled={busy || !teacher} className={`${btnPrimaryCls} sm:col-span-3`}>Add slot</button>
            </form>
            <div className="mt-4 space-y-2">
              {availability.map((a) => (
                <div key={a.id} className="flex items-center justify-between rounded-xl bg-paper px-3 py-2 text-sm">
                  <span className="font-semibold">{a.day_of_week}: {String(a.start_time).slice(0, 5)} – {String(a.end_time).slice(0, 5)}</span>
                  <button type="button" onClick={() => deleteTeacherAvailability(a.id).then(loadAll)} className="text-rose-600"><Trash2 size={15} /></button>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-4">
            <form onSubmit={handleCreateSession} className="rounded-3xl border border-brand-100 bg-white p-6 card-shadow">
              <h2 className="font-display text-lg font-bold text-brand-950">Schedule a session</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <select required value={sessionForm.booking_id} onChange={(e) => setSessionForm({ ...sessionForm, booking_id: e.target.value })} className={inputCls}>
                  <option value="">Select booking</option>
                  {bookings.map((b) => <option key={b.id} value={b.id}>{b.booking_type} ({b.status})</option>)}
                </select>
                <input required type="datetime-local" value={sessionForm.scheduled_at} onChange={(e) => setSessionForm({ ...sessionForm, scheduled_at: e.target.value })} className={inputCls} />
                <input value={sessionForm.topic} onChange={(e) => setSessionForm({ ...sessionForm, topic: e.target.value })} placeholder="Topic (optional)" className={`${inputCls} sm:col-span-2`} />
                <button type="submit" disabled={busy || bookings.length === 0} className={`${btnAccentCls} sm:col-span-2`}>Schedule class</button>
              </div>
            </form>

            {sessions.length === 0 ? (
              <EmptyState icon={CalendarDays} title="No sessions scheduled yet" description="Once a booking is confirmed, schedule classes and record attendance here." />
            ) : (
              sessions.map((s) => (
                <article key={s.id} className="rounded-2xl border border-brand-100 bg-white p-4 card-shadow">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-brand-950">{new Date(s.scheduled_at).toLocaleString()}</p>
                      <p className="text-xs text-slate-500">{s.topic || 'Regular session'}</p>
                    </div>
                    <StatusBadge status={s.status} />
                  </div>
                  {s.status === 'scheduled' && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" onClick={() => markAttendance(s.id, 'present')} className={btnAccentCls}>Mark Present</button>
                      <button type="button" onClick={() => markAttendance(s.id, 'absent_student')} className={btnSecondaryCls}>Student Absent</button>
                      <button type="button" onClick={() => markAttendance(s.id, 'cancelled')} className={btnSecondaryCls}>Cancel</button>
                    </div>
                  )}
                </article>
              ))
            )}
          </section>
        </div>
      )}

      {tab === 'earnings' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <StatCard label="Recorded Payable" value={formatInr(payoutTotals.payable)} icon={IndianRupee} />
            <StatCard label="Actually Settled" value={formatInr(payoutTotals.settled)} icon={CheckCircle2} />
          </div>
          {payouts.length === 0 ? (
            <EmptyState icon={IndianRupee} title="No payout records yet" description="Payouts appear here only when recorded by Reliant admin." />
          ) : (
            <div className="overflow-x-auto rounded-3xl border border-brand-100 bg-white card-shadow">
              <table className="w-full min-w-[540px] text-left text-sm">
                <thead className="border-b border-brand-100 bg-paper text-xs font-bold uppercase text-slate-500">
                  <tr><th className="p-4">Payable</th><th className="p-4">Settled</th><th className="p-4">Status</th><th className="p-4">Reference</th></tr>
                </thead>
                <tbody className="divide-y divide-brand-100">
                  {payouts.map((p) => (
                    <tr key={p.id}>
                      <td className="p-4">{formatInr(p.amount_payable_inr)}</td>
                      <td className="p-4 font-bold">{formatInr(p.amount_settled_inr)}</td>
                      <td className="p-4"><StatusBadge status={p.status} /></td>
                      <td className="p-4 text-xs text-slate-500">{p.reference_number || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'membership' && (
        <div className="space-y-4">
          <Notice tone="info">Membership pricing is not finalized yet. Applying and receiving initial assignments do not require payment until Reliant announces commercial plans.</Notice>
          {activeMembership ? (
            <div className="rounded-3xl border border-brand-100 bg-white p-6 card-shadow">
              <StatusBadge status={activeMembership.status} />
              <h3 className="mt-3 font-display text-2xl font-bold text-brand-950">{activeMembership.plan_name}</h3>
              <p className="mt-1 text-sm text-slate-500">Period: {activeMembership.period_start || '—'} to {activeMembership.period_end || '—'}</p>
            </div>
          ) : (
            <EmptyState icon={BadgeCheck} title="No active membership" description="Membership history managed by Reliant admin will appear here." />
          )}
        </div>
      )}
    </PortalShell>
  );
}
