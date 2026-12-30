import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  LifeBuoy,
  PhoneCall,
  RefreshCw,
} from 'lucide-react';
import PortalShell from '../../components/PortalShell';
import {
  btnAccentCls,
  btnPrimaryCls,
  btnSecondaryCls,
  EmptyState,
  inputCls,
  Notice,
  StatCard,
  StatusBadge,
} from '../../components/PortalUI';
import { useAuth } from '../../context/AuthContext';
import {
  createTicketUpdate,
  listAllRequirements,
  listAllTeachers,
  listMatches,
  listSessions,
  listSupportTickets,
  logAuditAction,
  updateMatch,
  updateRequirement,
  updateSupportTicket,
} from '../../lib/marketplaceApi';

export default function OperationsPortal() {
  const { user } = useAuth();
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const [requirements, setRequirements] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [matches, setMatches] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [tickets, setTickets] = useState([]);

  const [noteDrafts, setNoteDrafts] = useState({});
  const [ticketNotes, setTicketNotes] = useState({});

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [rq, tc, mt, ss, tk] = await Promise.all([
        listAllRequirements().catch(() => []),
        listAllTeachers().catch(() => []),
        listMatches().catch(() => []),
        listSessions().catch(() => []),
        listSupportTickets().catch(() => []),
      ]);
      setRequirements(rq || []);
      setTeachers(tc || []);
      setMatches(mt || []);
      setSessions(ss || []);
      setTickets(tk || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const teacherMap = useMemo(() => new Map(teachers.map((t) => [t.id, t])), [teachers]);
  const reqMap = useMemo(() => new Map(requirements.map((r) => [r.id, r])), [requirements]);

  const pendingFollowUps = requirements.filter((r) => r.follow_up_status === 'pending');
  const pendingTeacherResponses = matches.filter((m) => ['offered', 'demo_requested'].includes(m.status));
  const upcomingDemos = matches.filter((m) => m.status === 'demo_scheduled');
  const missedClasses = sessions.filter((s) => s.status === 'missed');
  const openTickets = tickets.filter((t) => ['open', 'in_progress', 'escalated'].includes(t.status));
  const replacements = tickets.filter((t) => t.category === 'replacement' && t.status !== 'resolved');

  const updateFollowUp = async (req, follow_up_status) => {
    setBusy(true);
    setNotice(null);
    try {
      await updateRequirement(req.id, {
        follow_up_status,
        follow_up_note: (noteDrafts[req.id] ?? req.follow_up_note ?? '').trim() || null,
      });
      await logAuditAction({
        actor_id: user.id,
        action: `requirement_followup_${follow_up_status}`,
        entity_type: 'tuition_requirements',
        entity_id: req.id,
      });
      setNotice({ tone: 'success', text: `${req.requirement_ref} marked ${follow_up_status}.` });
      await loadAll();
    } catch (err) {
      setNotice({ tone: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const updateDemoMatch = async (m, status) => {
    setBusy(true);
    setNotice(null);
    try {
      await updateMatch(m.id, { status });
      await logAuditAction({ actor_id: user.id, action: `ops_match_${status}`, entity_type: 'matches', entity_id: m.id });
      setNotice({ tone: 'success', text: `Match updated to ${status.replaceAll('_', ' ')}.` });
      await loadAll();
    } catch (err) {
      setNotice({ tone: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleTicketAction = async (ticket, nextStatus) => {
    setBusy(true);
    setNotice(null);
    try {
      const note = (ticketNotes[ticket.id] || '').trim();
      await updateSupportTicket(ticket.id, {
        status: nextStatus,
        assigned_to: user.id,
        ...(nextStatus === 'resolved' && note ? { resolution_note: note } : {}),
      });
      if (note) {
        await createTicketUpdate({
          ticket_id: ticket.id,
          author_id: user.id,
          note,
          is_internal: nextStatus !== 'resolved',
        });
      }
      await logAuditAction({ actor_id: user.id, action: `ticket_${nextStatus}`, entity_type: 'support_tickets', entity_id: ticket.id });
      setTicketNotes((prev) => ({ ...prev, [ticket.id]: '' }));
      setNotice({ tone: 'success', text: `Ticket marked ${nextStatus.replaceAll('_', ' ')}.` });
      await loadAll();
    } catch (err) {
      setNotice({ tone: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const tabs = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'followups', label: 'Parent Follow-ups', icon: PhoneCall, count: pendingFollowUps.length },
    { id: 'coordination', label: 'Teacher Coordination', icon: ClipboardList, count: pendingTeacherResponses.length },
    { id: 'classes', label: 'Class Monitoring', icon: CalendarDays, count: missedClasses.length },
    { id: 'tickets', label: 'Complaints & Replacements', icon: LifeBuoy, count: openTickets.length },
  ];

  return (
    <PortalShell
      eyebrow="Operations / Support Portal"
      title="Daily operations workspace"
      subtitle="Coordinate parent follow-ups, teacher responses, demos, missed classes and support tickets. Finance and account privileges remain admin-only."
      tabs={tabs}
      activeTab={tab}
      onTabChange={setTab}
    >
      {notice && <div className="mb-6"><Notice tone={notice.tone}>{notice.text}</Notice></div>}

      {tab === 'overview' && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Pending Follow-ups" value={loading ? '—' : pendingFollowUps.length} icon={PhoneCall} />
          <StatCard label="Pending Teacher Replies" value={loading ? '—' : pendingTeacherResponses.length} icon={ClipboardList} />
          <StatCard label="Upcoming Demos" value={loading ? '—' : upcomingDemos.length} icon={CalendarDays} />
          <StatCard label="Missed Classes" value={loading ? '—' : missedClasses.length} icon={AlertTriangle} />
          <StatCard label="Open Complaints" value={loading ? '—' : openTickets.length} icon={LifeBuoy} />
          <StatCard label="Pending Replacements" value={loading ? '—' : replacements.length} icon={RefreshCw} />
        </div>
      )}

      {tab === 'followups' && (
        <div className="space-y-4">
          {requirements.length === 0 ? (
            <EmptyState icon={PhoneCall} title="No requirements to follow up" description="New parent submissions will appear here for follow-up." />
          ) : (
            requirements.map((r) => (
              <article key={r.id} className="rounded-3xl border border-brand-100 bg-white p-5 card-shadow">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-slate-400">{r.requirement_ref}</p>
                    <h3 className="font-display text-lg font-bold text-brand-950">{r.grade} • {(r.subjects || []).join(', ')}</h3>
                    <p className="text-sm text-slate-500">{r.locality}, {r.city} • Phone: {r.parent_contact_phone || 'Not provided'}</p>
                  </div>
                  <StatusBadge status={r.follow_up_status} />
                </div>
                <textarea
                  rows={2}
                  value={noteDrafts[r.id] ?? r.follow_up_note ?? ''}
                  onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))}
                  placeholder="Internal follow-up note…"
                  className={`${inputCls} mt-3`}
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" disabled={busy} onClick={() => updateFollowUp(r, 'contacted')} className={btnPrimaryCls}>Mark Contacted</button>
                  <button type="button" disabled={busy} onClick={() => updateFollowUp(r, 'escalated')} className={btnSecondaryCls}>Escalate to Admin</button>
                  <button type="button" disabled={busy} onClick={() => updateFollowUp(r, 'resolved')} className={btnAccentCls}>Resolve</button>
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {tab === 'coordination' && (
        <div className="space-y-4">
          {matches.length === 0 ? (
            <EmptyState icon={ClipboardList} title="No pending teacher coordination" description="Offered assignments and demo requests will appear here." />
          ) : (
            matches.map((m) => {
              const req = reqMap.get(m.requirement_id);
              const t = teacherMap.get(m.teacher_id);
              return (
                <article key={m.id} className="rounded-3xl border border-brand-100 bg-white p-5 card-shadow">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-slate-400">{req?.requirement_ref || 'Requirement'} • Score {m.match_score}/100</p>
                      <h3 className="font-bold text-brand-950">{t?.full_name || 'Teacher'} {t?.phone ? `(${t.phone})` : ''}</h3>
                      <p className="text-sm text-slate-500">{req ? `${req.grade} • ${req.locality}` : ''}</p>
                    </div>
                    <StatusBadge status={m.status} />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" disabled={busy} onClick={() => updateDemoMatch(m, 'demo_scheduled')} className={btnAccentCls}>Mark Demo Scheduled</button>
                    <button type="button" disabled={busy} onClick={() => updateDemoMatch(m, 'offered')} className={btnSecondaryCls}>Mark Offered</button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {tab === 'classes' && (
        <div className="space-y-4">
          {sessions.length === 0 ? (
            <EmptyState icon={CalendarDays} title="No sessions scheduled yet" description="Scheduled and missed classes across active bookings will appear here." />
          ) : (
            sessions.map((s) => (
              <article key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-brand-100 bg-white p-4 card-shadow">
                <div>
                  <p className="font-bold text-brand-950">{new Date(s.scheduled_at).toLocaleString()}</p>
                  <p className="text-xs text-slate-500">{s.topic || 'Scheduled class'} • {s.duration_minutes} min</p>
                </div>
                <StatusBadge status={s.status} />
              </article>
            ))
          )}
        </div>
      )}

      {tab === 'tickets' && (
        <div className="space-y-4">
          {tickets.length === 0 ? (
            <EmptyState icon={LifeBuoy} title="No open tickets" description="Complaints, missed class reports and replacement requests will appear here." />
          ) : (
            tickets.map((tk) => (
              <article key={tk.id} className="rounded-3xl border border-brand-100 bg-white p-5 card-shadow">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold uppercase text-slate-400">{tk.category.replaceAll('_', ' ')}</p>
                    <h3 className="font-display text-lg font-bold text-brand-950">{tk.subject}</h3>
                    <p className="mt-1 text-sm text-slate-600">{tk.description}</p>
                  </div>
                  <StatusBadge status={tk.status} />
                </div>
                <textarea
                  rows={2}
                  value={ticketNotes[tk.id] || ''}
                  onChange={(e) => setTicketNotes((prev) => ({ ...prev, [tk.id]: e.target.value }))}
                  placeholder="Add note or resolution message…"
                  className={`${inputCls} mt-3`}
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" disabled={busy} onClick={() => handleTicketAction(tk, 'in_progress')} className={btnPrimaryCls}>In Progress</button>
                  <button type="button" disabled={busy} onClick={() => handleTicketAction(tk, 'escalated')} className={btnSecondaryCls}>Escalate</button>
                  <button type="button" disabled={busy} onClick={() => handleTicketAction(tk, 'resolved')} className={btnAccentCls}>Resolve</button>
                </div>
              </article>
            ))
          )}
        </div>
      )}
    </PortalShell>
  );
}
