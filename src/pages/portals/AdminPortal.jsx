import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  IndianRupee,
  LayoutDashboard,
  LifeBuoy,
  Settings,
  ShieldCheck,
  Star,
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
  StatCard,
  StatusBadge,
} from '../../components/PortalUI';
import { useAuth } from '../../context/AuthContext';
import { rankTeachersForRequirement } from '../../lib/matching';
import {
  createMatch,
  createPayment,
  createPayout,
  getPlatformSettings,
  getVerificationDocSignedUrl,
  listAllRequirements,
  listAllStudents,
  listAllTeachers,
  listAuditLogs,
  listBookings,
  listMatches,
  listPayments,
  listPayouts,
  listProfiles,
  listReviews,
  listSessions,
  listSupportTickets,
  listTeacherVerifications,
  logAuditAction,
  updateBooking,
  updatePayment,
  updatePayout,
  updatePlatformSetting,
  updateProfileAdmin,
  updateRequirement,
  updateReview,
  updateTeacherProfile,
} from '../../lib/marketplaceApi';

export default function AdminPortal() {
  const { user } = useAuth();
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const [profiles, setProfiles] = useState([]);
  const [students, setStudents] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [verifications, setVerifications] = useState([]);
  const [requirements, setRequirements] = useState([]);
  const [matches, setMatches] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [payments, setPayments] = useState([]);
  const [payouts, setPayouts] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [settings, setSettings] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  const [selectedReqId, setSelectedReqId] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [payForm, setPayForm] = useState({ booking_id: '', parent_id: '', payment_type: 'tuition', amount_expected_inr: '', amount_collected_inr: '0', reference_number: '', status: 'expected' });
  const [payoutForm, setPayoutForm] = useState({ booking_id: '', teacher_id: '', amount_payable_inr: '', amount_settled_inr: '0', reference_number: '', status: 'pending' });
  const [commissionInput, setCommissionInput] = useState('');
  const [teacherShareInput, setTeacherShareInput] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [pr, st, tc, vr, rq, mt, bk, ss, py, po, rv, tk, sg, al] = await Promise.all([
        listProfiles().catch(() => []),
        listAllStudents().catch(() => []),
        listAllTeachers().catch(() => []),
        listTeacherVerifications().catch(() => []),
        listAllRequirements().catch(() => []),
        listMatches().catch(() => []),
        listBookings().catch(() => []),
        listSessions().catch(() => []),
        listPayments().catch(() => []),
        listPayouts().catch(() => []),
        listReviews().catch(() => []),
        listSupportTickets().catch(() => []),
        getPlatformSettings().catch(() => []),
        listAuditLogs().catch(() => []),
      ]);
      setProfiles(pr || []);
      setStudents(st || []);
      setTeachers(tc || []);
      setVerifications(vr || []);
      setRequirements(rq || []);
      setMatches(mt || []);
      setBookings(bk || []);
      setSessions(ss || []);
      setPayments(py || []);
      setPayouts(po || []);
      setReviews(rv || []);
      setTickets(tk || []);
      setSettings(sg || []);
      setAuditLogs(al || []);
      const comm = (sg || []).find((s) => s.key === 'commission_percent')?.value;
      const tShare = (sg || []).find((s) => s.key === 'teacher_share_percent')?.value;
      setCommissionInput(comm === null || comm === undefined ? '' : String(comm));
      setTeacherShareInput(tShare === null || tShare === undefined ? '' : String(tShare));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const teacherMap = useMemo(() => new Map(teachers.map((t) => [t.id, t])), [teachers]);
  const selectedReq = useMemo(() => requirements.find((r) => r.id === selectedReqId) || null, [requirements, selectedReqId]);
  const rankedMatches = useMemo(() => (selectedReq ? rankTeachersForRequirement(selectedReq, teachers) : []), [selectedReq, teachers]);

  const financeTotals = useMemo(() => {
    const tuitionCollected = payments
      .filter((p) => p.payment_type === 'tuition')
      .reduce((acc, p) => acc + Number(p.amount_collected_inr || 0), 0);
    const membershipRevenue = payments
      .filter((p) => p.payment_type === 'membership')
      .reduce((acc, p) => acc + Number(p.amount_collected_inr || 0), 0);
    const refunded = payments.reduce((acc, p) => acc + Number(p.amount_refunded_inr || 0), 0);
    const settled = payouts.reduce((acc, p) => acc + Number(p.amount_settled_inr || 0), 0);
    return { tuitionCollected, membershipRevenue, refunded, settled };
  }, [payments, payouts]);

  const verifyTeacher = async (teacher, nextStatus) => {
    setBusy(true);
    setNotice(null);
    try {
      await updateTeacherProfile(teacher.id, {
        verification_status: nextStatus,
        rejection_reason: nextStatus === 'rejected' ? rejectReason.trim() || 'Needs updated documentation' : null,
        verified_by: user.id,
        verified_at: new Date().toISOString(),
      });
      await logAuditAction({
        actor_id: user.id,
        action: `teacher_${nextStatus}`,
        entity_type: 'teachers',
        entity_id: teacher.id,
        metadata: { reason: nextStatus === 'rejected' ? rejectReason : null },
      });
      setRejectReason('');
      setNotice({ tone: 'success', text: `${teacher.full_name} marked ${nextStatus}.` });
      await loadAll();
    } catch (err) {
      setNotice({ tone: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const offerMatch = async (requirement, ranked) => {
    setBusy(true);
    setNotice(null);
    try {
      await createMatch({
        requirement_id: requirement.id,
        teacher_id: ranked.teacher.id,
        match_score: ranked.score,
        match_reasons: ranked.reasons,
        status: 'offered',
        created_by: user.id,
      });
      await updateRequirement(requirement.id, { status: 'matching' });
      await logAuditAction({
        actor_id: user.id,
        action: 'match_offered',
        entity_type: 'matches',
        entity_id: requirement.id,
        metadata: { teacher_id: ranked.teacher.id, score: ranked.score },
      });
      setNotice({ tone: 'success', text: `Assignment offered to ${ranked.teacher.full_name}.` });
      await loadAll();
    } catch (err) {
      setNotice({ tone: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const changeBookingStatus = async (booking, status) => {
    setBusy(true);
    try {
      await updateBooking(booking.id, { status, approved_by: user.id });
      await logAuditAction({ actor_id: user.id, action: `booking_${status}`, entity_type: 'bookings', entity_id: booking.id });
      setNotice({ tone: 'success', text: `Booking marked ${status}.` });
      await loadAll();
    } catch (err) {
      setNotice({ tone: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await createPayment({
        booking_id: payForm.booking_id || null,
        parent_id: payForm.parent_id || null,
        payment_type: payForm.payment_type,
        amount_expected_inr: Number(payForm.amount_expected_inr || 0),
        amount_collected_inr: Number(payForm.amount_collected_inr || 0),
        reference_number: payForm.reference_number.trim() || null,
        status: payForm.status,
        recorded_by: user.id,
        paid_at: payForm.status === 'collected' ? new Date().toISOString() : null,
      });
      await logAuditAction({ actor_id: user.id, action: 'payment_recorded', entity_type: 'payments', metadata: payForm });
      setPayForm({ booking_id: '', parent_id: '', payment_type: 'tuition', amount_expected_inr: '', amount_collected_inr: '0', reference_number: '', status: 'expected' });
      setNotice({ tone: 'success', text: 'Payment record saved.' });
      await loadAll();
    } catch (err) {
      setNotice({ tone: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleRecordPayout = async (e) => {
    e.preventDefault();
    if (!payoutForm.teacher_id) return;
    setBusy(true);
    try {
      await createPayout({
        booking_id: payoutForm.booking_id || null,
        teacher_id: payoutForm.teacher_id,
        amount_payable_inr: Number(payoutForm.amount_payable_inr || 0),
        amount_settled_inr: Number(payoutForm.amount_settled_inr || 0),
        reference_number: payoutForm.reference_number.trim() || null,
        status: payoutForm.status,
        settled_by: payoutForm.status === 'settled' ? user.id : null,
        settled_at: payoutForm.status === 'settled' ? new Date().toISOString() : null,
      });
      await logAuditAction({ actor_id: user.id, action: 'payout_recorded', entity_type: 'payouts', metadata: payoutForm });
      setPayoutForm({ booking_id: '', teacher_id: '', amount_payable_inr: '', amount_settled_inr: '0', reference_number: '', status: 'pending' });
      setNotice({ tone: 'success', text: 'Payout record saved.' });
      await loadAll();
    } catch (err) {
      setNotice({ tone: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const saveCommercialSettings = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await Promise.all([
        updatePlatformSetting('commission_percent', commissionInput === '' ? null : Number(commissionInput), user.id),
        updatePlatformSetting('teacher_share_percent', teacherShareInput === '' ? null : Number(teacherShareInput), user.id),
      ]);
      await logAuditAction({ actor_id: user.id, action: 'settings_updated', entity_type: 'platform_settings', metadata: { commissionInput, teacherShareInput } });
      setNotice({ tone: 'success', text: 'Commercial settings saved.' });
      await loadAll();
    } catch (err) {
      setNotice({ tone: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const openDoc = async (path) => {
    try {
      const url = await getVerificationDocSignedUrl(path);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setNotice({ tone: 'error', text: err.message });
    }
  };

  const pendingTeachers = teachers.filter((t) => ['submitted', 'under_review'].includes(t.verification_status));
  const pendingReqs = requirements.filter((r) => ['submitted', 'matching'].includes(r.status));
  const openTickets = tickets.filter((t) => ['open', 'in_progress', 'escalated'].includes(t.status));

  const tabs = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'verifications', label: 'Verifications', icon: BadgeCheck, count: pendingTeachers.length },
    { id: 'matching', label: 'Requirements & Matching', icon: ClipboardList, count: pendingReqs.length },
    { id: 'bookings', label: 'Bookings', icon: CalendarDays, count: bookings.length },
    { id: 'finance', label: 'Finance', icon: IndianRupee },
    { id: 'users', label: 'Users', icon: Users, count: profiles.length },
    { id: 'quality', label: 'Quality & Audit', icon: ShieldCheck, count: openTickets.length },
  ];

  return (
    <PortalShell
      eyebrow="Admin Portal"
      title="Reliant marketplace control"
      subtitle="Live database metrics, teacher verification, explainable matching, bookings, finance ledger and audit trail."
      tabs={tabs}
      activeTab={tab}
      onTabChange={setTab}
    >
      {notice && <div className="mb-6"><Notice tone={notice.tone}>{notice.text}</Notice></div>}

      {tab === 'overview' && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Parents" value={loading ? '—' : profiles.filter((p) => p.role === 'parent').length} icon={Users} />
          <StatCard label="Students" value={loading ? '—' : students.length} icon={Users} />
          <StatCard label="Approved Teachers" value={loading ? '—' : teachers.filter((t) => t.verification_status === 'approved').length} hint={`Pending: ${pendingTeachers.length}`} icon={BadgeCheck} />
          <StatCard label="Pending Requirements" value={loading ? '—' : pendingReqs.length} icon={ClipboardList} />
          <StatCard label="Active Bookings" value={loading ? '—' : bookings.filter((b) => ['confirmed', 'active'].includes(b.status)).length} icon={CheckCircle2} />
          <StatCard label="Upcoming Classes" value={loading ? '—' : sessions.filter((s) => s.status === 'scheduled').length} icon={CalendarDays} />
          <StatCard label="Open Tickets" value={loading ? '—' : openTickets.length} icon={LifeBuoy} />
          <StatCard label="Tuition Collected" value={formatInr(financeTotals.tuitionCollected)} hint={`Settled: ${formatInr(financeTotals.settled)}`} icon={IndianRupee} />
          <StatCard label="Membership Revenue" value={formatInr(financeTotals.membershipRevenue)} icon={IndianRupee} />
          <StatCard label="Refunds Recorded" value={formatInr(financeTotals.refunded)} icon={IndianRupee} />
        </div>
      )}

      {tab === 'verifications' && (
        <div className="space-y-4">
          {teachers.length === 0 ? (
            <EmptyState icon={BadgeCheck} title="No teacher applications yet" description="Teachers applying through the Teacher Portal will appear here for review." />
          ) : (
            teachers.map((t) => {
              const tDocs = verifications.filter((v) => v.teacher_id === t.id);
              return (
                <article key={t.id} className="rounded-3xl border border-brand-100 bg-white p-6 card-shadow">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-xl font-bold text-brand-950">{t.full_name}</h3>
                      <p className="text-sm font-semibold text-brand-700">{(t.subjects || []).join(', ') || 'No subjects'}</p>
                      <p className="text-xs text-slate-500">{t.city} • {(t.localities || []).join(', ')} • {t.experience_years} yrs • {t.phone || 'No phone'}</p>
                    </div>
                    <StatusBadge status={t.verification_status} />
                  </div>
                  {tDocs.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {tDocs.map((d) => (
                        <button key={d.id} type="button" onClick={() => openDoc(d.storage_path)} className={btnSecondaryCls}>
                          View {d.document_type} doc
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button type="button" disabled={busy} onClick={() => verifyTeacher(t, 'approved')} className={btnAccentCls}>Approve</button>
                    <input value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Rejection reason…" className="max-w-xs rounded-xl border border-brand-200 px-3 py-2 text-sm" />
                    <button type="button" disabled={busy} onClick={() => verifyTeacher(t, 'rejected')} className={btnSecondaryCls}>Reject</button>
                    <button type="button" disabled={busy} onClick={() => verifyTeacher(t, 'suspended')} className={btnSecondaryCls}>Suspend</button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {tab === 'matching' && (
        <div className="grid gap-6 lg:grid-cols-[.9fr_1.1fr]">
          <div className="space-y-3">
            {requirements.length === 0 ? (
              <EmptyState icon={ClipboardList} title="No requirements submitted yet" description="Parent tuition requirements will appear here for matching." />
            ) : (
              requirements.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedReqId(r.id)}
                  className={`w-full rounded-2xl border p-4 text-left transition card-shadow ${
                    selectedReqId === r.id ? 'border-brand-700 bg-brand-50' : 'border-brand-100 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-slate-400">{r.requirement_ref}</p>
                      <p className="font-bold text-brand-950">{r.grade} • {(r.subjects || []).join(', ')}</p>
                      <p className="text-xs text-slate-500">{r.locality}, {r.city} • {r.tuition_mode}</p>
                    </div>
                    <StatusBadge status={r.status} />
                  </div>
                </button>
              ))
            )}
          </div>

          <section className="rounded-3xl border border-brand-100 bg-white p-6 card-shadow">
            <h2 className="font-display text-lg font-bold text-brand-950">Explainable match suggestions</h2>
            {!selectedReq ? (
              <p className="mt-2 text-sm text-slate-500">Select a requirement on the left to rank approved teachers.</p>
            ) : rankedMatches.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No approved teachers are available to rank yet.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {rankedMatches.map((rm) => {
                  const existing = matches.find((m) => m.requirement_id === selectedReq.id && m.teacher_id === rm.teacher.id);
                  return (
                    <div key={rm.teacher.id} className="rounded-2xl border border-brand-100 bg-paper p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-brand-950">{rm.teacher.full_name}</p>
                          <p className="text-xs text-slate-500">{rm.reasons.join(' • ') || 'Basic eligibility'}</p>
                        </div>
                        <span className="rounded-full bg-brand-950 px-3 py-1 text-xs font-bold text-white">Score {rm.score}/100</span>
                      </div>
                      <div className="mt-3 flex items-center gap-2">
                        {existing ? (
                          <StatusBadge status={existing.status} />
                        ) : (
                          <button type="button" disabled={busy} onClick={() => offerMatch(selectedReq, rm)} className={btnAccentCls}>
                            Offer assignment
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'bookings' && (
        <div className="space-y-4">
          {bookings.length === 0 ? (
            <EmptyState icon={CalendarDays} title="No bookings yet" description="Confirmed or pending parent bookings will appear here." />
          ) : (
            bookings.map((b) => (
              <article key={b.id} className="rounded-3xl border border-brand-100 bg-white p-5 card-shadow">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase text-slate-400">{b.booking_type}</p>
                    <p className="font-bold text-brand-950">{teacherMap.get(b.teacher_id)?.full_name || 'Teacher'} • {formatInr(b.agreed_fee_inr)}</p>
                    <p className="text-xs text-slate-500">{b.schedule_summary || 'Schedule TBD'}</p>
                  </div>
                  <StatusBadge status={b.status} />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={() => changeBookingStatus(b, 'confirmed')} className={btnAccentCls}>Confirm</button>
                  <button type="button" onClick={() => changeBookingStatus(b, 'active')} className={btnPrimaryCls}>Mark Active</button>
                  <button type="button" onClick={() => changeBookingStatus(b, 'completed')} className={btnSecondaryCls}>Complete</button>
                  <button type="button" onClick={() => changeBookingStatus(b, 'cancelled')} className={btnSecondaryCls}>Cancel</button>
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {tab === 'finance' && (
        <div className="space-y-6">
          <form onSubmit={saveCommercialSettings} className="rounded-3xl border border-brand-100 bg-white p-6 card-shadow">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-brand-950"><Settings size={18} /> Commercial settings (unset until defined)</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <label className={labelCls}>Platform commission (%)<input type="number" step="0.1" min="0" max="100" value={commissionInput} onChange={(e) => setCommissionInput(e.target.value)} placeholder="Unset" className={inputCls} /></label>
              <label className={labelCls}>Teacher share (%)<input type="number" step="0.1" min="0" max="100" value={teacherShareInput} onChange={(e) => setTeacherShareInput(e.target.value)} placeholder="Unset" className={inputCls} /></label>
              <div className="flex items-end"><button type="submit" disabled={busy} className={btnPrimaryCls}>Save rates</button></div>
            </div>
            {settings.length > 0 && <p className="mt-2 text-xs text-slate-500">Tracked settings: {settings.map((s) => s.key).join(', ')}.</p>}
          </form>

          <div className="grid gap-6 lg:grid-cols-2">
            <form onSubmit={handleRecordPayment} className="rounded-3xl border border-brand-100 bg-white p-6 card-shadow">
              <h2 className="font-display text-lg font-bold text-brand-950">Record parent payment</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <select value={payForm.payment_type} onChange={(e) => setPayForm({ ...payForm, payment_type: e.target.value })} className={inputCls}>
                  <option value="tuition">Tuition</option><option value="membership">Membership</option><option value="refund">Refund</option><option value="adjustment">Adjustment</option>
                </select>
                <select value={payForm.status} onChange={(e) => setPayForm({ ...payForm, status: e.target.value })} className={inputCls}>
                  <option value="expected">Expected</option><option value="partially_collected">Partially collected</option><option value="collected">Collected</option><option value="refunded">Refunded</option>
                </select>
                <input type="number" min="0" placeholder="Expected ₹" value={payForm.amount_expected_inr} onChange={(e) => setPayForm({ ...payForm, amount_expected_inr: e.target.value })} className={inputCls} />
                <input type="number" min="0" placeholder="Collected ₹" value={payForm.amount_collected_inr} onChange={(e) => setPayForm({ ...payForm, amount_collected_inr: e.target.value })} className={inputCls} />
                <input placeholder="UPI / Receipt reference" value={payForm.reference_number} onChange={(e) => setPayForm({ ...payForm, reference_number: e.target.value })} className={`${inputCls} sm:col-span-2`} />
                <button type="submit" disabled={busy} className={`${btnAccentCls} sm:col-span-2`}>Save payment record</button>
              </div>
              {payments.length > 0 && (
                <div className="mt-4 space-y-2 text-xs">
                  {payments.slice(0, 5).map((p) => (
                    <div key={p.id} className="flex items-center justify-between rounded-xl bg-paper px-3 py-2">
                      <span>{p.payment_type}: {formatInr(p.amount_collected_inr)} / {formatInr(p.amount_expected_inr)}</span>
                      <button type="button" onClick={() => updatePayment(p.id, { status: 'collected', amount_collected_inr: p.amount_expected_inr, paid_at: new Date().toISOString() }).then(loadAll)} className="font-bold text-brand-700">Mark Collected</button>
                    </div>
                  ))}
                </div>
              )}
            </form>

            <form onSubmit={handleRecordPayout} className="rounded-3xl border border-brand-100 bg-white p-6 card-shadow">
              <h2 className="font-display text-lg font-bold text-brand-950">Record teacher payout</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <select required value={payoutForm.teacher_id} onChange={(e) => setPayoutForm({ ...payoutForm, teacher_id: e.target.value })} className={`${inputCls} sm:col-span-2`}>
                  <option value="">Select teacher</option>
                  {teachers.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
                </select>
                <input type="number" min="0" placeholder="Payable ₹" value={payoutForm.amount_payable_inr} onChange={(e) => setPayoutForm({ ...payoutForm, amount_payable_inr: e.target.value })} className={inputCls} />
                <input type="number" min="0" placeholder="Settled ₹" value={payoutForm.amount_settled_inr} onChange={(e) => setPayoutForm({ ...payoutForm, amount_settled_inr: e.target.value })} className={inputCls} />
                <input placeholder="Transfer reference" value={payoutForm.reference_number} onChange={(e) => setPayoutForm({ ...payoutForm, reference_number: e.target.value })} className={`${inputCls} sm:col-span-2`} />
                <button type="submit" disabled={busy} className={`${btnPrimaryCls} sm:col-span-2`}>Save payout record</button>
              </div>
              {payouts.length > 0 && (
                <div className="mt-4 space-y-2 text-xs">
                  {payouts.slice(0, 5).map((p) => (
                    <div key={p.id} className="flex items-center justify-between rounded-xl bg-paper px-3 py-2">
                      <span>{teacherMap.get(p.teacher_id)?.full_name || 'Teacher'}: {formatInr(p.amount_settled_inr)} / {formatInr(p.amount_payable_inr)}</span>
                      <button type="button" onClick={() => updatePayout(p.id, { status: 'settled', amount_settled_inr: p.amount_payable_inr, settled_by: user.id, settled_at: new Date().toISOString() }).then(loadAll)} className="font-bold text-brand-700">Mark Settled</button>
                    </div>
                  ))}
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="overflow-x-auto rounded-3xl border border-brand-100 bg-white card-shadow">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-brand-100 bg-paper text-xs font-bold uppercase text-slate-500">
              <tr><th className="p-4">Name</th><th className="p-4">Email</th><th className="p-4">Role</th><th className="p-4">Status</th><th className="p-4">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-brand-100">
              {profiles.map((p) => (
                <tr key={p.id}>
                  <td className="p-4 font-bold text-brand-950">{p.full_name || '—'}</td>
                  <td className="p-4 text-slate-600">{p.email || '—'}</td>
                  <td className="p-4 capitalize">{p.role}</td>
                  <td className="p-4"><StatusBadge status={p.account_status} /></td>
                  <td className="p-4">
                    <button
                      type="button"
                      onClick={() => updateProfileAdmin(p.id, { account_status: p.account_status === 'active' ? 'suspended' : 'active' }).then(loadAll)}
                      className="text-xs font-bold text-brand-700 underline"
                    >
                      {p.account_status === 'active' ? 'Suspend' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'quality' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-3xl border border-brand-100 bg-white p-6 card-shadow">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-brand-950"><Star size={18} className="text-accent-500" /> Reviews moderation</h2>
            {reviews.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">No reviews submitted yet.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {reviews.map((r) => (
                  <div key={r.id} className="rounded-2xl bg-paper p-4 text-sm">
                    <p className="font-bold">{r.rating}/5 ★ — {teacherMap.get(r.teacher_id)?.full_name || 'Teacher'}</p>
                    <p className="mt-1 text-slate-600">{r.comment || 'No comment.'}</p>
                    <button type="button" onClick={() => updateReview(r.id, { is_approved_public: !r.is_approved_public }).then(loadAll)} className="mt-2 text-xs font-bold text-brand-700 underline">
                      {r.is_approved_public ? 'Unpublish' : 'Approve for public display'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-3xl border border-brand-100 bg-white p-6 card-shadow">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-brand-950"><ShieldCheck size={18} /> Recent audit log</h2>
            {auditLogs.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">No administrative actions recorded yet.</p>
            ) : (
              <div className="mt-4 max-h-96 space-y-2 overflow-y-auto text-xs">
                {auditLogs.map((log) => (
                  <div key={log.id} className="rounded-xl bg-paper px-3 py-2">
                    <p className="font-bold text-brand-950">{log.action} ({log.entity_type})</p>
                    <p className="text-slate-500">{new Date(log.created_at).toLocaleString()}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </PortalShell>
  );
}
