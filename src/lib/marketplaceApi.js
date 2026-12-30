import {
  createSignedDocumentUrl,
  restDelete,
  restInsert,
  restSelect,
  restUpdate,
  uploadPrivateDocument,
} from './supabase';

const eq = (v) => `eq.${encodeURIComponent(String(v))}`;

// -----------------------------------------------------------------------------
// Profiles & Settings
// -----------------------------------------------------------------------------
export async function getMyProfile(userId) {
  const rows = await restSelect('profiles', `?select=*&id=${eq(userId)}&limit=1`);
  return rows?.[0] || null;
}

export async function updateMyProfile(userId, patch) {
  const allowed = {
    full_name: patch.full_name,
    phone: patch.phone,
    profile_completed: Boolean(patch.profile_completed),
  };
  const rows = await restUpdate('profiles', `?id=${eq(userId)}`, allowed);
  return rows?.[0] || null;
}

export async function listProfiles() {
  return restSelect('profiles', '?select=*&order=created_at.desc');
}

export async function updateProfileAdmin(userId, patch) {
  const rows = await restUpdate('profiles', `?id=${eq(userId)}`, patch);
  return rows?.[0] || null;
}

export async function getPlatformSettings() {
  return restSelect('platform_settings', '?select=*&order=key.asc');
}

export async function updatePlatformSetting(key, value, updatedBy) {
  const rows = await restUpdate('platform_settings', `?key=${eq(key)}`, {
    value,
    updated_by: updatedBy || null,
    updated_at: new Date().toISOString(),
  });
  return rows?.[0] || null;
}

// -----------------------------------------------------------------------------
// Students (Parent-owned)
// -----------------------------------------------------------------------------
export async function listStudentsByParent(parentId) {
  return restSelect('mkt_students', `?select=*&parent_id=${eq(parentId)}&order=created_at.desc`);
}

export async function listAllStudents() {
  return restSelect('mkt_students', '?select=*&order=created_at.desc');
}

export async function createStudent(payload) {
  const rows = await restInsert('mkt_students', payload);
  return rows?.[0] || null;
}

export async function updateStudent(id, patch) {
  const rows = await restUpdate('mkt_students', `?id=${eq(id)}`, patch);
  return rows?.[0] || null;
}

export async function deleteStudent(id) {
  return restDelete('mkt_students', `?id=${eq(id)}`);
}

// -----------------------------------------------------------------------------
// Teachers, Verification Documents, Availability & Memberships
// -----------------------------------------------------------------------------
export async function listPublicApprovedTeachers() {
  return restSelect('public_approved_teachers', '?select=*&order=created_at.desc');
}

export async function listAllTeachers() {
  return restSelect('mkt_teachers', '?select=*&order=created_at.desc');
}

export async function getMyTeacherProfile(userId) {
  const rows = await restSelect('mkt_teachers', `?select=*&user_id=${eq(userId)}&limit=1`);
  return rows?.[0] || null;
}

export async function createTeacherProfile(payload) {
  const rows = await restInsert('mkt_teachers', payload);
  return rows?.[0] || null;
}

export async function updateTeacherProfile(id, patch) {
  const rows = await restUpdate('mkt_teachers', `?id=${eq(id)}`, patch);
  return rows?.[0] || null;
}

export async function listTeacherVerifications(teacherId) {
  const q = teacherId ? `?select=*&teacher_id=${eq(teacherId)}&order=created_at.desc` : '?select=*&order=created_at.desc';
  return restSelect('mkt_teacher_verifications', q);
}

export async function uploadTeacherVerificationDoc({ userId, teacherId, documentType, file }) {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${userId}/${Date.now()}-${safeName}`;
  await uploadPrivateDocument('teacher-documents', storagePath, file);
  const rows = await restInsert('mkt_teacher_verifications', {
    teacher_id: teacherId,
    document_type: documentType,
    storage_path: storagePath,
    status: 'submitted',
  });
  return rows?.[0] || null;
}

export async function getVerificationDocSignedUrl(storagePath) {
  return createSignedDocumentUrl('teacher-documents', storagePath, 120);
}

export async function updateVerificationRecord(id, patch) {
  const rows = await restUpdate('mkt_teacher_verifications', `?id=${eq(id)}`, patch);
  return rows?.[0] || null;
}

export async function listTeacherAvailability(teacherId) {
  return restSelect('mkt_teacher_availability', `?select=*&teacher_id=${eq(teacherId)}&order=created_at.asc`);
}

export async function createTeacherAvailability(payload) {
  const rows = await restInsert('mkt_teacher_availability', payload);
  return rows?.[0] || null;
}

export async function deleteTeacherAvailability(id) {
  return restDelete('mkt_teacher_availability', `?id=${eq(id)}`);
}

export async function listTeacherMemberships(teacherId) {
  const q = teacherId ? `?select=*&teacher_id=${eq(teacherId)}&order=created_at.desc` : '?select=*&order=created_at.desc';
  return restSelect('mkt_teacher_memberships', q);
}

export async function createTeacherMembership(payload) {
  const rows = await restInsert('mkt_teacher_memberships', payload);
  return rows?.[0] || null;
}

export async function updateTeacherMembership(id, patch) {
  const rows = await restUpdate('mkt_teacher_memberships', `?id=${eq(id)}`, patch);
  return rows?.[0] || null;
}

// -----------------------------------------------------------------------------
// Tuition Requirements
// -----------------------------------------------------------------------------
export async function listMyRequirements(parentId) {
  return restSelect('mkt_requirements', `?select=*&parent_id=${eq(parentId)}&order=created_at.desc`);
}

export async function listAllRequirements() {
  return restSelect('mkt_requirements', '?select=*&order=created_at.desc');
}

export async function createRequirement(payload) {
  const rows = await restInsert('mkt_requirements', payload);
  return rows?.[0] || null;
}

export async function updateRequirement(id, patch) {
  const rows = await restUpdate('mkt_requirements', `?id=${eq(id)}`, patch);
  return rows?.[0] || null;
}

// -----------------------------------------------------------------------------
// Matches & Demo Requests
// -----------------------------------------------------------------------------
export async function listMatches(filters = {}) {
  const parts = ['select=*', 'order=created_at.desc'];
  if (filters.requirement_id) parts.push(`requirement_id=${eq(filters.requirement_id)}`);
  if (filters.teacher_id) parts.push(`teacher_id=${eq(filters.teacher_id)}`);
  if (filters.status) parts.push(`status=${eq(filters.status)}`);
  return restSelect('mkt_matches', `?${parts.join('&')}`);
}

export async function createMatch(payload) {
  const rows = await restInsert('mkt_matches', payload);
  return rows?.[0] || null;
}

export async function updateMatch(id, patch) {
  const rows = await restUpdate('mkt_matches', `?id=${eq(id)}`, patch);
  return rows?.[0] || null;
}

// -----------------------------------------------------------------------------
// Bookings, Sessions & Attendance
// -----------------------------------------------------------------------------
export async function listBookings(filters = {}) {
  const parts = ['select=*', 'order=created_at.desc'];
  if (filters.parent_id) parts.push(`parent_id=${eq(filters.parent_id)}`);
  if (filters.teacher_id) parts.push(`teacher_id=${eq(filters.teacher_id)}`);
  return restSelect('mkt_bookings', `?${parts.join('&')}`);
}

export async function createBooking(payload) {
  const rows = await restInsert('mkt_bookings', payload);
  return rows?.[0] || null;
}

export async function updateBooking(id, patch) {
  const rows = await restUpdate('mkt_bookings', `?id=${eq(id)}`, patch);
  return rows?.[0] || null;
}

export async function listSessions() {
  return restSelect('mkt_sessions', '?select=*&order=scheduled_at.asc');
}

export async function createSession(payload) {
  const rows = await restInsert('mkt_sessions', payload);
  return rows?.[0] || null;
}

export async function updateSession(id, patch) {
  const rows = await restUpdate('mkt_sessions', `?id=${eq(id)}`, patch);
  return rows?.[0] || null;
}

export async function listAttendance() {
  return restSelect('mkt_attendance', '?select=*&order=recorded_at.desc');
}

export async function recordAttendance(payload) {
  const rows = await restInsert('mkt_attendance', payload);
  return rows?.[0] || null;
}

// -----------------------------------------------------------------------------
// Finance: Payments, Invoices & Payouts
// -----------------------------------------------------------------------------
export async function listPayments(parentId) {
  const q = parentId ? `?select=*&parent_id=${eq(parentId)}&order=created_at.desc` : '?select=*&order=created_at.desc';
  return restSelect('mkt_payments', q);
}

export async function createPayment(payload) {
  const rows = await restInsert('mkt_payments', payload);
  return rows?.[0] || null;
}

export async function updatePayment(id, patch) {
  const rows = await restUpdate('mkt_payments', `?id=${eq(id)}`, patch);
  return rows?.[0] || null;
}

export async function listPayouts(teacherId) {
  const q = teacherId ? `?select=*&teacher_id=${eq(teacherId)}&order=created_at.desc` : '?select=*&order=created_at.desc';
  return restSelect('mkt_payouts', q);
}

export async function createPayout(payload) {
  const rows = await restInsert('mkt_payouts', payload);
  return rows?.[0] || null;
}

export async function updatePayout(id, patch) {
  const rows = await restUpdate('mkt_payouts', `?id=${eq(id)}`, patch);
  return rows?.[0] || null;
}

// -----------------------------------------------------------------------------
// Reviews, Support Tickets, Notifications & Audit Logs
// -----------------------------------------------------------------------------
export async function listReviews() {
  return restSelect('mkt_reviews', '?select=*&order=created_at.desc');
}

export async function createReview(payload) {
  const rows = await restInsert('mkt_reviews', payload);
  return rows?.[0] || null;
}

export async function updateReview(id, patch) {
  const rows = await restUpdate('mkt_reviews', `?id=${eq(id)}`, patch);
  return rows?.[0] || null;
}

export async function listSupportTickets(openedBy) {
  const q = openedBy ? `?select=*&opened_by=${eq(openedBy)}&order=created_at.desc` : '?select=*&order=created_at.desc';
  return restSelect('mkt_support_tickets', q);
}

export async function createSupportTicket(payload) {
  const rows = await restInsert('mkt_support_tickets', payload);
  return rows?.[0] || null;
}

export async function updateSupportTicket(id, patch) {
  const rows = await restUpdate('mkt_support_tickets', `?id=${eq(id)}`, patch);
  return rows?.[0] || null;
}

export async function listTicketUpdates(ticketId) {
  return restSelect('mkt_support_ticket_updates', `?select=*&ticket_id=${eq(ticketId)}&order=created_at.asc`);
}

export async function createTicketUpdate(payload) {
  const rows = await restInsert('mkt_support_ticket_updates', payload);
  return rows?.[0] || null;
}

export async function listNotifications(userId) {
  return restSelect('mkt_notifications', `?select=*&user_id=${eq(userId)}&order=created_at.desc`);
}

export async function createNotification(payload) {
  const rows = await restInsert('mkt_notifications', payload);
  return rows?.[0] || null;
}

export async function logAuditAction({ actor_id, action, entity_type, entity_id, metadata = {} }) {
  try {
    await restInsert('mkt_audit_logs', {
      actor_id: actor_id || null,
      action,
      entity_type,
      entity_id: entity_id ? String(entity_id) : null,
      metadata,
    });
  } catch {
    // Do not block primary action if audit write fails, though schema includes it.
  }
}

export async function listAuditLogs() {
  return restSelect('mkt_audit_logs', '?select=*&order=created_at.desc&limit=100');
}
