import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  LifeBuoy,
  Plus,
  Search,
  Star,
  Trash2,
  UserCheck,
  Users,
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
  createBooking,
  createMatch,
  createRequirement,
  createReview,
  createStudent,
  createSupportTicket,
  deleteStudent,
  listBookings,
  listMatches,
  listMyRequirements,
  listPayments,
  listPublicApprovedTeachers,
  listReviews,
  listSessions,
  listStudentsByParent,
  listSupportTickets,
  updateMyProfile,
  updateStudent,
} from '../../lib/marketplaceApi';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const EMPTY_STUDENT = { name: '', grade: '', board: 'CBSE', school_name: '', learning_notes: '' };
const EMPTY_REQ = {
  student_id: '',
  grade: '',
  board: 'CBSE',
  subjects: '',
  category: 'School',
  tuition_mode: 'home',
  city: 'Patna',
  locality: '',
  preferred_schedule: '',
  preferred_days: [],
  budget_min: '',
  budget_max: '',
  learning_goals: '',
  parent_contact_phone: '',
  parent_contact_email: '',
};

export default function ParentPortal() {
  const { user, profile, refreshProfile } = useAuth();
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  const [students, setStudents] = useState([]);
  const [requirements, setRequirements] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [matches, setMatches] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [payments, setPayments] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [reviews, setReviews] = useState([]);

  // Forms
  const [studentForm, setStudentForm] = useState(EMPTY_STUDENT);
  const [editingStudentId, setEditingStudentId] = useState(null);
  const [reqForm, setReqForm] = useState(EMPTY_REQ);
  const [profileForm, setProfileForm] = useState({ full_name: '', phone: '' });
  const [ticketForm, setTicketForm] = useState({ category: 'complaint', subject: '', description: '', booking_id: '' });
  const [reviewForm, setReviewForm] = useState({ booking_id: '', rating: 5, comment: '' });
  const [teacherFilter, setTeacherFilter] = useState({ q: '', mode: 'all', locality: '', maxFee: '' });
  const [demoReqId, setDemoReqId] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setProfileForm({
      full_name: profile?.full_name || '',
      phone: profile?.phone || '',
    });
    setReqForm((prev) => ({
      ...prev,
      parent_contact_phone: prev.parent_contact_phone || profile?.phone || '',
      parent_contact_email: prev.parent_contact_email || user?.email || '',
    }));
  }, [profile, user]);

  const loadAll = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const [st, rq, tc, mt, bk, ss, py, tk, rv] = await Promise.all([
        listStudentsByParent(user.id).catch(() => []),
        listMyRequirements(user.id).catch(() => []),
        listPublicApprovedTeachers().catch(() => []),
        listMatches().catch(() => []),
        listBookings({ parent_id: user.id }).catch(() => []),
        listSessions().catch(() => []),
        listPayments(user.id).catch(() => []),
        listSupportTickets(user.id).catch(() => []),
        listReviews().catch(() => []),
      ]);
      setStudents(st || []);
      setRequirements(rq || []);
      setTeachers(tc || []);
      setMatches(mt || []);
      setBookings(bk || []);
      setSessions(ss || []);
      setPayments(py || []);
      setTickets(tk || []);
      setReviews(rv || []);
      if (rq?.length && !demoReqId) setDemoReqId(rq[0].id);
    } finally {
      setLoading(false);
    }
  }, [user?.id, demoReqId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const teacherMap = useMemo(() => new Map(teachers.map((t) => [t.id, t])), [teachers]);
  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const reqMap = useMemo(() => new Map(requirements.map((r) => [r.id, r])), [requirements]);

  const filteredTeachers = useMemo(() => {
    return teachers.filter((t) => {
      const hay = [
        t.full_name,
        t.city,
        ...(t.localities || []),
        ...(t.subjects || []),
        ...(t.grades || []),
        ...(t.qualifications || []),
      ]
        .join(' ')
        .toLowerCase();
      if (teacherFilter.q && !hay.includes(teacherFilter.q.toLowerCase())) return false;
      if (teacherFilter.mode !== 'all' && t.teaching_mode !== 'both' && t.teaching_mode !== teacherFilter.mode) return false;
      if (teacherFilter.locality && !(t.localities || []).some((l) => l.toLowerCase().includes(teacherFilter.locality.toLowerCase()))) return false;
      if (teacherFilter.maxFee && Number(t.expected_fee_min || 0) > Number(teacherFilter.maxFee)) return false;
      return true;
    });
  }, [teachers, teacherFilter]);

  const upcomingSessions = useMemo(
    () => sessions.filter((s) => s.status === 'scheduled' && new Date(s.scheduled_at) >= new Date(Date.now() - 86400000)),
    [sessions],
  );

  const completedBookings = useMemo(() => bookings.filter((b) => b.status === 'completed'), [bookings]);

  const saveProfile = async (e) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      await updateMyProfile(user.id, {
        full_name: profileForm.full_name.trim(),
        phone: profileForm.phone.trim(),
        profile_completed: Boolean(profileForm.full_name.trim() && profileForm.phone.trim()),
      });
      await refreshProfile();
      setNotice({ tone: 'success', text: 'Profile updated.' });
    } catch (err) {
      setNotice({ tone: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveStudent = async (e) => {
    e.preventDefault();
    if (!studentForm.name.trim() || !studentForm.grade.trim()) {
      setNotice({ tone: 'error', text: 'Student name and class/grade are required.' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const payload = {
        parent_id: user.id,
        name: studentForm.name.trim(),
        grade: studentForm.grade.trim(),
        board: studentForm.board.trim() || null,
        school_name: studentForm.school_name.trim() || null,
        learning_notes: studentForm.learning_notes.trim() || null,
      };
      if (editingStudentId) {
        await updateStudent(editingStudentId, payload);
        setNotice({ tone: 'success', text: 'Student profile updated.' });
      } else {
        await createStudent(payload);
        setNotice({ tone: 'success', text: 'Student added.' });
      }
      setStudentForm(EMPTY_STUDENT);
      setEditingStudentId(null);
      await loadAll();
    } catch (err) {
      setNotice({ tone: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteStudent = async (id) => {
    setBusy(true);
    try {
      await deleteStudent(id);
      setNotice({ tone: 'success', text: 'Student removed.' });
      await loadAll();
    } catch (err) {
      setNotice({ tone: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitRequirement = async (e) => {
    e.preventDefault();
    const subjects = splitCommaList(reqForm.subjects);
    if (!reqForm.grade.trim() || !subjects.length || !reqForm.locality.trim()) {
      setNotice({ tone: 'error', text: 'Grade, at least one subject, and locality are required.' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const created = await createRequirement({
        parent_id: user.id,
        student_id: reqForm.student_id || null,
        grade: reqForm.grade.trim(),
        board: reqForm.board.trim() || null,
        subjects,
        category: reqForm.category,
        tuition_mode: reqForm.tuition_mode,
        city: reqForm.city.trim() || 'Patna',
        locality: reqForm.locality.trim(),
        preferred_schedule: reqForm.preferred_schedule.trim() || null,
        preferred_days: reqForm.preferred_days,
        budget_min: reqForm.budget_min ? Number(reqForm.budget_min) : null,
        budget_max: reqForm.budget_max ? Number(reqForm.budget_max) : null,
        learning_goals: reqForm.learning_goals.trim() || null,
        parent_contact_phone: reqForm.parent_contact_phone.trim() || null,
        parent_contact_email: reqForm.parent_contact_email.trim() || null,
        status: 'submitted',
      });
      setReqForm({
        ...EMPTY_REQ,
        parent_contact_phone: profile?.phone || '',
        parent_contact_email: user?.email || '',
      });
      setNotice({
        tone: 'success',
        text: `Requirement submitted${created?.requirement_ref ? ` (Ref: ${created.requirement_ref})` : ''}. Reliant will review and match suitable teachers.`,
      });
      await loadAll();
    } catch (err) {
      setNotice({ tone: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleRequestDemo = async (teacherId) => {
    if (!demoReqId) {
      setNotice({ tone: 'error', text: 'Submit a tuition requirement first, then select it to request a demo.' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      await createMatch({
        requirement_id: demoReqId,
        teacher_id: teacherId,
        status: 'demo_requested',
      });
      setNotice({ tone: 'success', text: 'Demo request sent. Admin and the teacher will review your request.' });
      await loadAll();
    } catch (err) {
      setNotice({ tone: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmBooking = async (match) => {
    const req = reqMap.get(match.requirement_id);
    setBusy(true);
    setNotice(null);
    try {
      await createBooking({
        requirement_id: match.requirement_id,
        match_id: match.id,
        parent_id: user.id,
        student_id: req?.student_id || null,
        teacher_id: match.teacher_id,
        booking_type: 'regular',
        agreed_fee_inr: Number(req?.budget_max || req?.budget_min || 0),
        schedule_summary: req?.preferred_schedule || null,
        status: 'pending_approval',
      });
      setNotice({ tone: 'success', text: 'Booking request submitted for admin approval.' });
      await loadAll();
    } catch (err) {
      setNotice({ tone: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    if (!ticketForm.subject.trim() || !ticketForm.description.trim()) {
      setNotice({ tone: 'error', text: 'Subject and description are required.' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      await createSupportTicket({
        opened_by: user.id,
        booking_id: ticketForm.booking_id || null,
        category: ticketForm.category,
        subject: ticketForm.subject.trim(),
        description: ticketForm.description.trim(),
        status: 'open',
      });
      setTicketForm({ category: 'complaint', subject: '', description: '', booking_id: '' });
      setNotice({ tone: 'success', text: 'Support request created. Our operations team will follow up.' });
      await loadAll();
    } catch (err) {
      setNotice({ tone: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateReview = async (e) => {
    e.preventDefault();
    const booking = bookings.find((b) => b.id === reviewForm.booking_id);
    if (!booking) {
      setNotice({ tone: 'error', text: 'Select a completed booking to review.' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      await createReview({
        booking_id: booking.id,
        parent_id: user.id,
        teacher_id: booking.teacher_id,
        rating: Number(reviewForm.rating),
        comment: reviewForm.comment.trim() || null,
        is_approved_public: false,
      });
      setReviewForm({ booking_id: '', rating: 5, comment: '' });
      setNotice({ tone: 'success', text: 'Review submitted for admin verification.' });
      await loadAll();
    } catch (err) {
      setNotice({ tone: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const toggleDay = (day) => {
    setReqForm((prev) => ({
      ...prev,
      preferred_days: prev.preferred_days.includes(day)
        ? prev.preferred_days.filter((d) => d !== day)
        : [...prev.preferred_days, day],
    }));
  };

  const tabs = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'students', label: 'Students', icon: Users, count: students.length },
    { id: 'requirements', label: 'Requirements', icon: ClipboardList, count: requirements.length },
    { id: 'teachers', label: 'Find Teachers', icon: Search, count: teachers.length },
    { id: 'bookings', label: 'Bookings & Classes', icon: CalendarDays, count: bookings.length },
    { id: 'payments', label: 'Payments', icon: CreditCard, count: payments.length },
    { id: 'support', label: 'Reviews & Support', icon: LifeBuoy, count: tickets.length },
  ];

  return (
    <PortalShell
      eyebrow="Parent / Student Portal"
      title="Manage your family’s tuition"
      subtitle="Add students, submit tuition requirements, request demos, track bookings and reach support."
      tabs={tabs}
      activeTab={tab}
      onTabChange={setTab}
    >
      {notice && <div className="mb-6"><Notice tone={notice.tone}>{notice.text}</Notice></div>}

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Students" value={loading ? '—' : students.length} icon={Users} />
            <StatCard label="Requirements" value={loading ? '—' : requirements.length} icon={ClipboardList} />
            <StatCard label="Active Bookings" value={loading ? '—' : bookings.filter((b) => ['confirmed', 'active'].includes(b.status)).length} icon={CheckCircle2} />
            <StatCard label="Upcoming Classes" value={loading ? '—' : upcomingSessions.length} icon={CalendarDays} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-3xl border border-brand-100 bg-white p-6 card-shadow">
              <h2 className="font-display text-lg font-bold text-brand-950">Complete your profile</h2>
              <form onSubmit={saveProfile} className="mt-4 grid gap-4">
                <label className={labelCls}>
                  Full name
                  <input required value={profileForm.full_name} onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })} className={inputCls} />
                </label>
                <label className={labelCls}>
                  Mobile number
                  <input required value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} placeholder="10-digit mobile number" className={inputCls} />
                </label>
                <button type="submit" disabled={busy} className={btnPrimaryCls}>Save profile</button>
              </form>
            </section>

            <section className="rounded-3xl border border-brand-100 bg-white p-6 card-shadow">
              <h2 className="font-display text-lg font-bold text-brand-950">Quick actions</h2>
              <div className="mt-4 grid gap-3">
                <button type="button" onClick={() => setTab('students')} className={btnSecondaryCls}><Plus size={16} /> Add a student</button>
                <button type="button" onClick={() => setTab('requirements')} className={btnAccentCls}><ClipboardList size={16} /> Submit tuition requirement</button>
                <button type="button" onClick={() => setTab('teachers')} className={btnSecondaryCls}><Search size={16} /> Browse approved teachers</button>
                <button type="button" onClick={() => setTab('support')} className={btnSecondaryCls}><LifeBuoy size={16} /> Raise a support request</button>
              </div>
            </section>
          </div>
        </div>
      )}

      {tab === 'students' && (
        <div className="grid gap-6 lg:grid-cols-[.9fr_1.1fr]">
          <form onSubmit={handleSaveStudent} className="rounded-3xl border border-brand-100 bg-white p-6 card-shadow">
            <h2 className="font-display text-lg font-bold text-brand-950">{editingStudentId ? 'Edit student' : 'Add a student'}</h2>
            <p className="mt-1 text-xs text-slate-500">We only collect minimal academic details needed for tutor matching.</p>
            <div className="mt-5 grid gap-4">
              <label className={labelCls}>Student name *<input required value={studentForm.name} onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })} className={inputCls} /></label>
              <label className={labelCls}>Class / Grade *<input required value={studentForm.grade} onChange={(e) => setStudentForm({ ...studentForm, grade: e.target.value })} placeholder="e.g. Class 10" className={inputCls} /></label>
              <label className={labelCls}>Board / Curriculum<input value={studentForm.board} onChange={(e) => setStudentForm({ ...studentForm, board: e.target.value })} placeholder="CBSE, ICSE, BSEB" className={inputCls} /></label>
              <label className={labelCls}>School (optional)<input value={studentForm.school_name} onChange={(e) => setStudentForm({ ...studentForm, school_name: e.target.value })} className={inputCls} /></label>
              <label className={labelCls}>Learning notes<textarea rows={3} value={studentForm.learning_notes} onChange={(e) => setStudentForm({ ...studentForm, learning_notes: e.target.value })} className={inputCls} /></label>
              <div className="flex gap-2">
                <button type="submit" disabled={busy} className={btnPrimaryCls}>{editingStudentId ? 'Update student' : 'Add student'}</button>
                {editingStudentId && (
                  <button type="button" onClick={() => { setEditingStudentId(null); setStudentForm(EMPTY_STUDENT); }} className={btnSecondaryCls}>Cancel</button>
                )}
              </div>
            </div>
          </form>

          <div className="space-y-4">
            {students.length === 0 ? (
              <EmptyState icon={Users} title="No students added yet" description="Add your child’s basic class and board details to submit tuition requirements." />
            ) : (
              students.map((st) => (
                <article key={st.id} className="rounded-3xl border border-brand-100 bg-white p-5 card-shadow">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-lg font-bold text-brand-950">{st.name}</h3>
                      <p className="text-sm font-semibold text-brand-700">{st.grade}{st.board ? ` • ${st.board}` : ''}</p>
                      {st.school_name && <p className="mt-1 text-xs text-slate-500">{st.school_name}</p>}
                      {st.learning_notes && <p className="mt-2 text-sm text-slate-600">{st.learning_notes}</p>}
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingStudentId(st.id);
                          setStudentForm({
                            name: st.name,
                            grade: st.grade,
                            board: st.board || '',
                            school_name: st.school_name || '',
                            learning_notes: st.learning_notes || '',
                          });
                        }}
                        className={btnSecondaryCls}
                      >
                        Edit
                      </button>
                      <button type="button" onClick={() => handleDeleteStudent(st.id)} className="grid h-10 w-10 place-items-center rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50" aria-label="Delete student">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'requirements' && (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.05fr]">
          <form onSubmit={handleSubmitRequirement} className="rounded-3xl border border-brand-100 bg-white p-6 card-shadow">
            <h2 className="font-display text-lg font-bold text-brand-950">Submit tuition requirement</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className={`${labelCls} sm:col-span-2`}>
                Student
                <select value={reqForm.student_id} onChange={(e) => {
                  const st = studentMap.get(e.target.value);
                  setReqForm({ ...reqForm, student_id: e.target.value, grade: st?.grade || reqForm.grade, board: st?.board || reqForm.board });
                }} className={inputCls}>
                  <option value="">Select student (optional)</option>
                  {students.map((st) => <option key={st.id} value={st.id}>{st.name} ({st.grade})</option>)}
                </select>
              </label>
              <label className={labelCls}>Class / Grade *<input required value={reqForm.grade} onChange={(e) => setReqForm({ ...reqForm, grade: e.target.value })} placeholder="Class 10" className={inputCls} /></label>
              <label className={labelCls}>Board / Curriculum<input value={reqForm.board} onChange={(e) => setReqForm({ ...reqForm, board: e.target.value })} placeholder="CBSE" className={inputCls} /></label>
              <label className={`${labelCls} sm:col-span-2`}>Subjects (comma separated) *<input required value={reqForm.subjects} onChange={(e) => setReqForm({ ...reqForm, subjects: e.target.value })} placeholder="Mathematics, Science" className={inputCls} /></label>
              <label className={labelCls}>
                Category
                <select value={reqForm.category} onChange={(e) => setReqForm({ ...reqForm, category: e.target.value })} className={inputCls}>
                  <option>School</option><option>Board Preparation</option><option>Competitive Exams</option><option>College</option><option>Skills & Languages</option>
                </select>
              </label>
              <label className={labelCls}>
                Tuition mode
                <select value={reqForm.tuition_mode} onChange={(e) => setReqForm({ ...reqForm, tuition_mode: e.target.value })} className={inputCls}>
                  <option value="home">Home tuition</option><option value="online">Online</option><option value="both">Home or Online</option>
                </select>
              </label>
              <label className={labelCls}>City<input value={reqForm.city} onChange={(e) => setReqForm({ ...reqForm, city: e.target.value })} className={inputCls} /></label>
              <label className={labelCls}>Locality *<input required value={reqForm.locality} onChange={(e) => setReqForm({ ...reqForm, locality: e.target.value })} placeholder="e.g. Boring Road, Kankarbagh" className={inputCls} /></label>
              <label className={labelCls}>Min monthly budget (₹)<input type="number" min="0" value={reqForm.budget_min} onChange={(e) => setReqForm({ ...reqForm, budget_min: e.target.value })} className={inputCls} /></label>
              <label className={labelCls}>Max monthly budget (₹)<input type="number" min="0" value={reqForm.budget_max} onChange={(e) => setReqForm({ ...reqForm, budget_max: e.target.value })} className={inputCls} /></label>
              <label className={`${labelCls} sm:col-span-2`}>Preferred schedule<input value={reqForm.preferred_schedule} onChange={(e) => setReqForm({ ...reqForm, preferred_schedule: e.target.value })} placeholder="e.g. 5:00 PM – 6:30 PM" className={inputCls} /></label>
              <div className="sm:col-span-2">
                <p className="mb-2 text-sm font-bold text-brand-950">Preferred days</p>
                <div className="flex flex-wrap gap-2">
                  {DAYS.map((day) => (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleDay(day)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                        reqForm.preferred_days.includes(day) ? 'bg-brand-950 text-white' : 'bg-paper text-slate-600'
                      }`}
                    >
                      {day}
                    </button>
                  ))}
                </div>
              </div>
              <label className={labelCls}>Parent phone<input value={reqForm.parent_contact_phone} onChange={(e) => setReqForm({ ...reqForm, parent_contact_phone: e.target.value })} className={inputCls} /></label>
              <label className={labelCls}>Parent email<input type="email" value={reqForm.parent_contact_email} onChange={(e) => setReqForm({ ...reqForm, parent_contact_email: e.target.value })} className={inputCls} /></label>
              <label className={`${labelCls} sm:col-span-2`}>Learning goals<textarea rows={3} value={reqForm.learning_goals} onChange={(e) => setReqForm({ ...reqForm, learning_goals: e.target.value })} className={inputCls} /></label>
            </div>
            <button type="submit" disabled={busy} className={`${btnAccentCls} mt-5 w-full`}>Submit requirement</button>
          </form>

          <div className="space-y-4">
            {requirements.length === 0 ? (
              <EmptyState icon={ClipboardList} title="No requirements submitted yet" description="Use the form to submit your first tuition requirement." />
            ) : (
              requirements.map((req) => {
                const reqMatches = matches.filter((m) => m.requirement_id === req.id);
                return (
                  <article key={req.id} className="rounded-3xl border border-brand-100 bg-white p-5 card-shadow">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-400">{req.requirement_ref}</p>
                        <h3 className="mt-1 font-display text-lg font-bold text-brand-950">{req.grade} • {(req.subjects || []).join(', ')}</h3>
                        <p className="mt-0.5 text-sm text-slate-500">{req.locality}, {req.city} • {req.tuition_mode}</p>
                      </div>
                      <StatusBadge status={req.status} />
                    </div>
                    <p className="mt-3 text-xs text-slate-500">
                      Budget: {req.budget_min || req.budget_max ? `${formatInr(req.budget_min)} – ${formatInr(req.budget_max)}` : 'Flexible'}
                      {req.preferred_schedule ? ` • ${req.preferred_schedule}` : ''}
                    </p>
                    {reqMatches.length > 0 && (
                      <div className="mt-4 space-y-2 border-t border-brand-100 pt-3">
                        <p className="text-xs font-bold uppercase tracking-wider text-brand-700">Teacher matches</p>
                        {reqMatches.map((m) => {
                          const t = teacherMap.get(m.teacher_id);
                          return (
                            <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-paper p-3 text-sm">
                              <div>
                                <p className="font-bold text-brand-950">{t?.full_name || 'Assigned teacher'}</p>
                                <p className="text-xs text-slate-500">Score: {m.match_score}/100</p>
                              </div>
                              <div className="flex items-center gap-2">
                                <StatusBadge status={m.status} />
                                {['teacher_accepted', 'approved', 'demo_scheduled'].includes(m.status) && (
                                  <button type="button" onClick={() => handleConfirmBooking(m)} className={btnAccentCls}>
                                    Confirm booking
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </div>
      )}

      {tab === 'teachers' && (
        <div className="space-y-6">
          <div className="grid gap-3 rounded-3xl border border-brand-100 bg-white p-5 card-shadow md:grid-cols-4">
            <input value={teacherFilter.q} onChange={(e) => setTeacherFilter({ ...teacherFilter, q: e.target.value })} placeholder="Subject, class, qualification…" className={inputCls} />
            <select value={teacherFilter.mode} onChange={(e) => setTeacherFilter({ ...teacherFilter, mode: e.target.value })} className={inputCls}>
              <option value="all">All modes</option><option value="home">Home tuition</option><option value="online">Online</option>
            </select>
            <input value={teacherFilter.locality} onChange={(e) => setTeacherFilter({ ...teacherFilter, locality: e.target.value })} placeholder="Patna locality…" className={inputCls} />
            <select value={demoReqId} onChange={(e) => setDemoReqId(e.target.value)} className={inputCls}>
              <option value="">Select requirement for demo</option>
              {requirements.map((r) => <option key={r.id} value={r.id}>{r.requirement_ref} — {r.grade}</option>)}
            </select>
          </div>

          {filteredTeachers.length === 0 ? (
            <EmptyState icon={UserCheck} title="No approved teachers match yet" description="Only admin-approved teachers appear here. Submit a requirement and Reliant will coordinate matching." />
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {filteredTeachers.map((t) => (
                <article key={t.id} className="rounded-3xl border border-brand-100 bg-white p-6 card-shadow">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-xl font-bold text-brand-950">{t.full_name}</h3>
                      <p className="text-sm font-semibold text-brand-700">{(t.subjects || []).join(', ') || 'Subjects pending'}</p>
                      <p className="mt-1 text-xs text-slate-500">{t.city} • {(t.localities || []).join(', ') || 'All areas'} • {t.teaching_mode}</p>
                    </div>
                    <StatusBadge status={t.verification_status} />
                  </div>
                  <p className="mt-3 text-sm text-slate-600">{t.bio || 'No bio added yet.'}</p>
                  <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold text-slate-600">
                    {(t.qualifications || []).map((q) => <span key={q} className="rounded-full bg-paper px-2.5 py-1">{q}</span>)}
                    <span className="rounded-full bg-paper px-2.5 py-1">{t.experience_years} yrs exp</span>
                    <span className="rounded-full bg-paper px-2.5 py-1">{formatInr(t.expected_fee_min)}–{formatInr(t.expected_fee_max)}</span>
                  </div>
                  <button type="button" disabled={busy} onClick={() => handleRequestDemo(t.id)} className={`${btnPrimaryCls} mt-5 w-full`}>
                    Request demo / trial
                  </button>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'bookings' && (
        <div className="space-y-6">
          {bookings.length === 0 ? (
            <EmptyState icon={BookOpen} title="No bookings yet" description="Once a teacher accepts your requirement or admin approves a match, you can confirm a booking here." />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {bookings.map((b) => (
                <article key={b.id} className="rounded-3xl border border-brand-100 bg-white p-5 card-shadow">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold uppercase text-slate-400">{b.booking_type}</p>
                      <h3 className="mt-1 font-display text-lg font-bold text-brand-950">{teacherMap.get(b.teacher_id)?.full_name || 'Assigned Teacher'}</h3>
                      <p className="text-sm text-slate-500">{studentMap.get(b.student_id)?.name || 'Student'} • {b.schedule_summary || 'Schedule TBD'}</p>
                    </div>
                    <StatusBadge status={b.status} />
                  </div>
                  <p className="mt-3 text-sm font-bold text-brand-900">Agreed fee: {formatInr(b.agreed_fee_inr)}</p>
                  {b.start_date && <p className="text-xs text-slate-500">Start date: {b.start_date}</p>}
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'payments' && (
        <div className="space-y-4">
          <Notice tone="info">Payments are currently verified and recorded manually by Reliant. Never share UPI PINs, OTPs, card details or banking credentials in this app.</Notice>
          {payments.length === 0 ? (
            <EmptyState icon={CreditCard} title="No payment records yet" description="Expected and collected tuition payments will appear here once a booking is active." />
          ) : (
            <div className="overflow-x-auto rounded-3xl border border-brand-100 bg-white card-shadow">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="border-b border-brand-100 bg-paper text-xs font-bold uppercase text-slate-500">
                  <tr><th className="p-4">Type</th><th className="p-4">Expected</th><th className="p-4">Collected</th><th className="p-4">Refunded</th><th className="p-4">Status</th><th className="p-4">Ref</th></tr>
                </thead>
                <tbody className="divide-y divide-brand-100">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="p-4 capitalize">{p.payment_type}</td>
                      <td className="p-4">{formatInr(p.amount_expected_inr)}</td>
                      <td className="p-4 font-bold">{formatInr(p.amount_collected_inr)}</td>
                      <td className="p-4">{formatInr(p.amount_refunded_inr)}</td>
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

      {tab === 'support' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form onSubmit={handleCreateTicket} className="rounded-3xl border border-brand-100 bg-white p-6 card-shadow">
            <h2 className="font-display text-lg font-bold text-brand-950">Raise a support request</h2>
            <div className="mt-4 grid gap-4">
              <label className={labelCls}>
                Category
                <select value={ticketForm.category} onChange={(e) => setTicketForm({ ...ticketForm, category: e.target.value })} className={inputCls}>
                  <option value="complaint">Complaint</option>
                  <option value="missed_class">Report missed class</option>
                  <option value="replacement">Request teacher replacement</option>
                  <option value="billing">Billing question</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <label className={labelCls}>
                Related booking (optional)
                <select value={ticketForm.booking_id} onChange={(e) => setTicketForm({ ...ticketForm, booking_id: e.target.value })} className={inputCls}>
                  <option value="">None</option>
                  {bookings.map((b) => <option key={b.id} value={b.id}>{b.booking_type} — {teacherMap.get(b.teacher_id)?.full_name || b.id.slice(0, 8)}</option>)}
                </select>
              </label>
              <label className={labelCls}>Subject *<input required value={ticketForm.subject} onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })} className={inputCls} /></label>
              <label className={labelCls}>Description *<textarea required rows={3} value={ticketForm.description} onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })} className={inputCls} /></label>
              <button type="submit" disabled={busy} className={btnPrimaryCls}>Submit ticket</button>
            </div>
          </form>

          <div className="space-y-6">
            <form onSubmit={handleCreateReview} className="rounded-3xl border border-brand-100 bg-white p-6 card-shadow">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-brand-950"><Star size={18} className="text-accent-500" /> Review a completed booking</h2>
              {completedBookings.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">Reviews unlock once a tuition booking is marked completed.</p>
              ) : (
                <div className="mt-4 grid gap-3">
                  <select required value={reviewForm.booking_id} onChange={(e) => setReviewForm({ ...reviewForm, booking_id: e.target.value })} className={inputCls}>
                    <option value="">Select completed booking</option>
                    {completedBookings.map((b) => <option key={b.id} value={b.id}>{teacherMap.get(b.teacher_id)?.full_name || 'Teacher'}</option>)}
                  </select>
                  <select value={reviewForm.rating} onChange={(e) => setReviewForm({ ...reviewForm, rating: Number(e.target.value) })} className={inputCls}>
                    {[5, 4, 3, 2, 1].map((r) => <option key={r} value={r}>{r} stars</option>)}
                  </select>
                  <textarea rows={2} value={reviewForm.comment} onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })} placeholder="Share honest feedback…" className={inputCls} />
                  <button type="submit" disabled={busy} className={btnAccentCls}>Submit review</button>
                </div>
              )}
              {reviews.length > 0 && <p className="mt-3 text-xs text-slate-500">{reviews.length} review(s) submitted.</p>}
            </form>

            <div className="space-y-3">
              <h3 className="font-display font-bold text-brand-950">Your support tickets</h3>
              {tickets.length === 0 ? (
                <EmptyState icon={LifeBuoy} title="No support tickets" description="Any complaints, missed class reports or replacement requests will appear here." />
              ) : (
                tickets.map((tk) => (
                  <article key={tk.id} className="rounded-2xl border border-brand-100 bg-white p-4 card-shadow">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold uppercase text-slate-400">{tk.category.replaceAll('_', ' ')}</p>
                        <p className="font-bold text-brand-950">{tk.subject}</p>
                      </div>
                      <StatusBadge status={tk.status} />
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{tk.description}</p>
                    {tk.resolution_note && <p className="mt-2 rounded-xl bg-emerald-50 p-2 text-xs font-semibold text-emerald-800">Resolution: {tk.resolution_note}</p>}
                  </article>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </PortalShell>
  );
}
