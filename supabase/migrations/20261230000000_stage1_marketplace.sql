-- =============================================================================
-- RELIANT INDIA — STAGE 1 MARKETPLACE SCHEMA & ROW LEVEL SECURITY
-- =============================================================================
-- Uses `mkt_*` tables so ZERO legacy `is_demo` tables (`teachers`, `students`,
-- `bookings`, `matches`, `payments`, etc.) are modified or dropped.
-- Safe and idempotent to run directly in the Supabase SQL Editor.
--
-- HOW TO GRANT ADMIN / OPERATIONS ACCESS (owner-controlled only):
--   insert into public.profiles (id, email, full_name, role)
--   select id, email, coalesce(nullif(trim(raw_user_meta_data->>'full_name'), ''), split_part(email, '@', 1)), 'admin'
--   from auth.users
--   where email = 'YOUR_EMAIL_HERE'
--   on conflict (id) do update set role = 'admin';
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. PRIVATE SECURITY SCHEMA (keeps SECURITY DEFINER helpers unexposed)
-- -----------------------------------------------------------------------------
create schema if not exists private;

revoke all on schema private from public;
grant usage on schema private to authenticated;

-- -----------------------------------------------------------------------------
-- 2. PLATFORM SETTINGS (owner-configurable; financial rates unset by default)
-- -----------------------------------------------------------------------------
create table if not exists public.platform_settings (
  key text primary key,
  value jsonb,
  description text,
  updated_by uuid,
  updated_at timestamptz not null default now()
);

insert into public.platform_settings (key, value, description)
values
  ('commission_percent', null, 'Platform share percentage of tuition fee (unset until owner defines it).'),
  ('teacher_share_percent', null, 'Teacher share percentage of tuition fee (unset until owner defines it).'),
  ('membership_required_for_assignments', 'false'::jsonb, 'Whether active membership is required before teachers can accept assignments.'),
  ('membership_plans', '[]'::jsonb, 'Owner-configured membership plans and pricing (empty until defined).')
on conflict (key) do nothing;

-- -----------------------------------------------------------------------------
-- 3. PROFILES (authoritative role & account status; mirrors auth.users)
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null default '',
  phone text,
  role text not null default 'parent'
    check (role in ('parent', 'student', 'teacher', 'admin', 'operations')),
  account_status text not null default 'active'
    check (account_status in ('active', 'suspended')),
  profile_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function private.has_role(target_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.account_status = 'active'
      and p.role = any(target_roles)
  );
$$;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_role(array['admin']);
$$;

create or replace function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_role(array['admin', 'operations']);
$$;

revoke all on function private.has_role(text[]) from public;
revoke all on function private.is_admin() from public;
revoke all on function private.is_staff() from public;
grant execute on function private.has_role(text[]) to authenticated;
grant execute on function private.is_admin() to authenticated;
grant execute on function private.is_staff() to authenticated;

-- Safe auto-profile creation on signup: NEVER trusts raw_user_meta_data for admin/operations.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_role text;
  safe_role text;
begin
  requested_role := lower(coalesce(new.raw_user_meta_data->>'role', 'parent'));
  if requested_role in ('parent', 'student', 'teacher') then
    safe_role := requested_role;
  else
    safe_role := 'parent';
  end if;

  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), split_part(coalesce(new.email, 'User'), '@', 1)),
    safe_role
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. STUDENTS (owned by parent profile; minimal child data)
-- -----------------------------------------------------------------------------
create table if not exists public.mkt_students (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.profiles(id) on delete cascade,
  student_user_id uuid references public.profiles(id) on delete set null,
  name text not null,
  grade text not null,
  board text,
  school_name text,
  learning_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_mkt_students_parent_id on public.mkt_students(parent_id);

-- -----------------------------------------------------------------------------
-- 5. TEACHERS, VERIFICATIONS, AVAILABILITY & MEMBERSHIPS
-- -----------------------------------------------------------------------------
create table if not exists public.mkt_teachers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  full_name text not null,
  email text,
  phone text,
  address text,
  city text not null default 'Patna',
  localities text[] not null default '{}',
  qualifications text[] not null default '{}',
  subjects text[] not null default '{}',
  grades text[] not null default '{}',
  experience_years numeric(4,1) not null default 0 check (experience_years >= 0),
  teaching_mode text not null default 'home'
    check (teaching_mode in ('home', 'online', 'both')),
  availability_summary text,
  expected_fee_min integer check (expected_fee_min is null or expected_fee_min >= 0),
  expected_fee_max integer check (expected_fee_max is null or expected_fee_max >= 0),
  bio text,
  photo_url text,
  verification_status text not null default 'draft'
    check (verification_status in ('draft', 'submitted', 'under_review', 'approved', 'rejected', 'suspended')),
  rejection_reason text,
  verified_by uuid references public.profiles(id),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_mkt_teachers_verification_status on public.mkt_teachers(verification_status);
create index if not exists idx_mkt_teachers_city on public.mkt_teachers(city);
create index if not exists idx_mkt_teachers_subjects on public.mkt_teachers using gin(subjects);
create index if not exists idx_mkt_teachers_grades on public.mkt_teachers using gin(grades);

-- Public-safe approved teacher discovery view (NO phone, email, address, or documents)
create or replace view public.public_approved_teachers
with (security_invoker = true) as
select
  id,
  full_name,
  city,
  localities,
  qualifications,
  subjects,
  grades,
  experience_years,
  teaching_mode,
  availability_summary,
  expected_fee_min,
  expected_fee_max,
  bio,
  photo_url,
  verification_status,
  created_at
from public.mkt_teachers
where verification_status = 'approved';

create table if not exists public.mkt_teacher_verifications (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.mkt_teachers(id) on delete cascade,
  document_type text not null check (document_type in ('identity', 'qualification', 'address', 'other')),
  storage_path text not null,
  status text not null default 'submitted'
    check (status in ('submitted', 'under_review', 'approved', 'rejected')),
  review_note text,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_mkt_teacher_verifications_teacher_id on public.mkt_teacher_verifications(teacher_id);

create table if not exists public.mkt_teacher_availability (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.mkt_teachers(id) on delete cascade,
  day_of_week text not null check (day_of_week in ('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun')),
  start_time time not null,
  end_time time not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check (end_time > start_time)
);

create index if not exists idx_mkt_teacher_availability_teacher_id on public.mkt_teacher_availability(teacher_id);

create table if not exists public.mkt_teacher_memberships (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.mkt_teachers(id) on delete cascade,
  plan_name text not null,
  status text not null default 'inactive'
    check (status in ('inactive', 'pending', 'active', 'expired', 'cancelled')),
  period_start date,
  period_end date,
  amount_inr integer check (amount_inr is null or amount_inr >= 0),
  payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid', 'pending', 'paid', 'waived', 'refunded')),
  payment_reference text,
  activated_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_mkt_teacher_memberships_teacher_id on public.mkt_teacher_memberships(teacher_id);

-- -----------------------------------------------------------------------------
-- 6. TUITION REQUIREMENTS (with auto-generated unique reference RLT-YYYY-0001)
-- -----------------------------------------------------------------------------
create sequence if not exists public.requirement_ref_seq start 1;

create table if not exists public.mkt_requirements (
  id uuid primary key default gen_random_uuid(),
  requirement_ref text not null unique,
  parent_id uuid not null references public.profiles(id) on delete cascade,
  student_id uuid references public.mkt_students(id) on delete set null,
  grade text not null,
  board text,
  subjects text[] not null default '{}',
  category text not null default 'School',
  tuition_mode text not null default 'home'
    check (tuition_mode in ('home', 'online', 'both')),
  city text not null default 'Patna',
  locality text not null,
  preferred_schedule text,
  preferred_days text[] not null default '{}',
  budget_min integer check (budget_min is null or budget_min >= 0),
  budget_max integer check (budget_max is null or budget_max >= 0),
  learning_goals text,
  parent_contact_phone text,
  parent_contact_email text,
  status text not null default 'submitted'
    check (status in ('submitted', 'matching', 'demo_requested', 'demo_scheduled', 'booked', 'active', 'completed', 'cancelled')),
  follow_up_status text not null default 'pending'
    check (follow_up_status in ('pending', 'contacted', 'escalated', 'resolved')),
  follow_up_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_mkt_requirements_parent_id on public.mkt_requirements(parent_id);
create index if not exists idx_mkt_requirements_status on public.mkt_requirements(status);
create index if not exists idx_mkt_requirements_city on public.mkt_requirements(city);

create or replace function private.assign_requirement_ref()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.requirement_ref is null or trim(new.requirement_ref) = '' then
    new.requirement_ref := 'RLT-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.requirement_ref_seq')::text, 4, '0');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_assign_requirement_ref on public.mkt_requirements;
create trigger trg_assign_requirement_ref
  before insert on public.mkt_requirements
  for each row execute function private.assign_requirement_ref();

-- -----------------------------------------------------------------------------
-- 7. MATCHES
-- -----------------------------------------------------------------------------
create table if not exists public.mkt_matches (
  id uuid primary key default gen_random_uuid(),
  requirement_id uuid not null references public.mkt_requirements(id) on delete cascade,
  teacher_id uuid not null references public.mkt_teachers(id) on delete cascade,
  match_score integer not null default 0 check (match_score >= 0 and match_score <= 100),
  match_reasons jsonb not null default '[]'::jsonb,
  status text not null default 'proposed'
    check (status in ('proposed', 'offered', 'teacher_accepted', 'teacher_rejected', 'demo_requested', 'demo_scheduled', 'approved', 'cancelled')),
  teacher_response_note text,
  admin_note text,
  demo_scheduled_at timestamptz,
  created_by uuid references public.profiles(id),
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (requirement_id, teacher_id)
);

create index if not exists idx_mkt_matches_requirement_id on public.mkt_matches(requirement_id);
create index if not exists idx_mkt_matches_teacher_id on public.mkt_matches(teacher_id);
create index if not exists idx_mkt_matches_status on public.mkt_matches(status);

-- -----------------------------------------------------------------------------
-- 8. BOOKINGS, SESSIONS & ATTENDANCE
-- -----------------------------------------------------------------------------
create table if not exists public.mkt_bookings (
  id uuid primary key default gen_random_uuid(),
  requirement_id uuid references public.mkt_requirements(id) on delete set null,
  match_id uuid references public.mkt_matches(id) on delete set null,
  parent_id uuid not null references public.profiles(id) on delete cascade,
  student_id uuid references public.mkt_students(id) on delete set null,
  teacher_id uuid not null references public.mkt_teachers(id) on delete restrict,
  booking_type text not null default 'regular'
    check (booking_type in ('demo', 'trial', 'regular')),
  agreed_fee_inr integer not null default 0 check (agreed_fee_inr >= 0),
  teacher_share_inr integer check (teacher_share_inr is null or teacher_share_inr >= 0),
  platform_share_inr integer check (platform_share_inr is null or platform_share_inr >= 0),
  start_date date,
  schedule_summary text,
  status text not null default 'pending_approval'
    check (status in ('pending_approval', 'confirmed', 'active', 'paused', 'completed', 'cancelled', 'replaced')),
  approved_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_mkt_bookings_parent_id on public.mkt_bookings(parent_id);
create index if not exists idx_mkt_bookings_teacher_id on public.mkt_bookings(teacher_id);
create index if not exists idx_mkt_bookings_status on public.mkt_bookings(status);

create table if not exists public.mkt_sessions (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.mkt_bookings(id) on delete cascade,
  scheduled_at timestamptz not null,
  duration_minutes integer not null default 60 check (duration_minutes > 0),
  status text not null default 'scheduled'
    check (status in ('scheduled', 'completed', 'missed', 'cancelled', 'rescheduled')),
  topic text,
  session_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_mkt_sessions_booking_id on public.mkt_sessions(booking_id);
create index if not exists idx_mkt_sessions_scheduled_at on public.mkt_sessions(scheduled_at);

create table if not exists public.mkt_attendance (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null unique references public.mkt_sessions(id) on delete cascade,
  status text not null check (status in ('present', 'absent_student', 'absent_teacher', 'cancelled')),
  note text,
  recorded_by uuid references public.profiles(id),
  recorded_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 9. FINANCE: PAYMENTS, INVOICES & PAYOUTS
-- -----------------------------------------------------------------------------
create table if not exists public.mkt_payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid references public.mkt_bookings(id) on delete set null,
  parent_id uuid references public.profiles(id) on delete set null,
  payment_type text not null default 'tuition'
    check (payment_type in ('tuition', 'membership', 'refund', 'adjustment')),
  amount_expected_inr integer not null default 0 check (amount_expected_inr >= 0),
  amount_collected_inr integer not null default 0 check (amount_collected_inr >= 0),
  amount_refunded_inr integer not null default 0 check (amount_refunded_inr >= 0),
  status text not null default 'expected'
    check (status in ('expected', 'partially_collected', 'collected', 'refunded', 'cancelled')),
  payment_method text,
  reference_number text,
  note text,
  recorded_by uuid references public.profiles(id),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_mkt_payments_booking_id on public.mkt_payments(booking_id);
create index if not exists idx_mkt_payments_parent_id on public.mkt_payments(parent_id);
create index if not exists idx_mkt_payments_status on public.mkt_payments(status);

create table if not exists public.mkt_invoices (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid references public.mkt_payments(id) on delete set null,
  booking_id uuid references public.mkt_bookings(id) on delete set null,
  invoice_number text not null unique,
  issued_to uuid references public.profiles(id),
  amount_inr integer not null check (amount_inr >= 0),
  status text not null default 'draft' check (status in ('draft', 'issued', 'paid', 'void')),
  issued_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.mkt_payouts (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid references public.mkt_bookings(id) on delete set null,
  teacher_id uuid not null references public.mkt_teachers(id) on delete restrict,
  amount_payable_inr integer not null default 0 check (amount_payable_inr >= 0),
  amount_settled_inr integer not null default 0 check (amount_settled_inr >= 0),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'settled', 'on_hold')),
  reference_number text,
  note text,
  settled_by uuid references public.profiles(id),
  settled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_mkt_payouts_teacher_id on public.mkt_payouts(teacher_id);
create index if not exists idx_mkt_payouts_status on public.mkt_payouts(status);

-- -----------------------------------------------------------------------------
-- 10. REVIEWS, SUPPORT, NOTIFICATIONS & AUDIT LOGS
-- -----------------------------------------------------------------------------
create table if not exists public.mkt_reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.mkt_bookings(id) on delete cascade,
  parent_id uuid not null references public.profiles(id) on delete cascade,
  teacher_id uuid not null references public.mkt_teachers(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text,
  is_approved_public boolean not null default false,
  created_at timestamptz not null default now(),
  unique (booking_id, parent_id)
);

create table if not exists public.mkt_support_tickets (
  id uuid primary key default gen_random_uuid(),
  opened_by uuid not null references public.profiles(id) on delete cascade,
  booking_id uuid references public.mkt_bookings(id) on delete set null,
  requirement_id uuid references public.mkt_requirements(id) on delete set null,
  category text not null
    check (category in ('complaint', 'missed_class', 'replacement', 'billing', 'follow_up', 'other')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  status text not null default 'open' check (status in ('open', 'in_progress', 'escalated', 'resolved', 'closed')),
  assigned_to uuid references public.profiles(id),
  subject text not null,
  description text not null,
  resolution_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_mkt_support_tickets_opened_by on public.mkt_support_tickets(opened_by);
create index if not exists idx_mkt_support_tickets_status on public.mkt_support_tickets(status);

create table if not exists public.mkt_support_ticket_updates (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.mkt_support_tickets(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  note text not null,
  is_internal boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.mkt_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text,
  link_path text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_mkt_notifications_user_id on public.mkt_notifications(user_id);

create table if not exists public.mkt_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id),
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_mkt_audit_logs_entity on public.mkt_audit_logs(entity_type, entity_id);

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'profiles', 'mkt_students', 'mkt_teachers', 'mkt_teacher_memberships',
    'mkt_requirements', 'mkt_matches', 'mkt_bookings', 'mkt_sessions',
    'mkt_payments', 'mkt_payouts', 'mkt_support_tickets'
  ] loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I', tbl, tbl);
    execute format('create trigger trg_%I_updated_at before update on public.%I for each row execute function private.set_updated_at()', tbl, tbl);
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- 11. ENABLE ROW LEVEL SECURITY ON ALL STAGE 1 TABLES
-- -----------------------------------------------------------------------------
alter table public.platform_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.mkt_students enable row level security;
alter table public.mkt_teachers enable row level security;
alter table public.mkt_teacher_verifications enable row level security;
alter table public.mkt_teacher_availability enable row level security;
alter table public.mkt_teacher_memberships enable row level security;
alter table public.mkt_requirements enable row level security;
alter table public.mkt_matches enable row level security;
alter table public.mkt_bookings enable row level security;
alter table public.mkt_sessions enable row level security;
alter table public.mkt_attendance enable row level security;
alter table public.mkt_payments enable row level security;
alter table public.mkt_invoices enable row level security;
alter table public.mkt_payouts enable row level security;
alter table public.mkt_reviews enable row level security;
alter table public.mkt_support_tickets enable row level security;
alter table public.mkt_support_ticket_updates enable row level security;
alter table public.mkt_notifications enable row level security;
alter table public.mkt_audit_logs enable row level security;

-- -----------------------------------------------------------------------------
-- 12. RLS POLICIES (TO authenticated/anon + ownership checks; no auth.role())
-- -----------------------------------------------------------------------------

-- platform_settings
drop policy if exists platform_settings_select_staff on public.platform_settings;
create policy platform_settings_select_staff on public.platform_settings
  for select to authenticated using (private.is_staff());

drop policy if exists platform_settings_admin_all on public.platform_settings;
create policy platform_settings_admin_all on public.platform_settings
  for all to authenticated using (private.is_admin()) with check (private.is_admin());

-- profiles (users CANNOT escalate role or un-suspend themselves)
drop policy if exists profiles_select_own_or_staff on public.profiles;
create policy profiles_select_own_or_staff on public.profiles
  for select to authenticated using (id = (select auth.uid()) or private.is_staff());

drop policy if exists profiles_update_own_safe on public.profiles;
create policy profiles_update_own_safe on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (
    id = (select auth.uid())
    and role = (select p.role from public.profiles p where p.id = (select auth.uid()))
    and account_status = (select p.account_status from public.profiles p where p.id = (select auth.uid()))
  );

drop policy if exists profiles_admin_update on public.profiles;
create policy profiles_admin_update on public.profiles
  for update to authenticated
  using (private.is_admin())
  with check (private.is_admin());

-- mkt_students
drop policy if exists mkt_students_select on public.mkt_students;
create policy mkt_students_select on public.mkt_students
  for select to authenticated
  using (parent_id = (select auth.uid()) or student_user_id = (select auth.uid()) or private.is_staff());

drop policy if exists mkt_students_insert on public.mkt_students;
create policy mkt_students_insert on public.mkt_students
  for insert to authenticated
  with check (parent_id = (select auth.uid()) or private.is_admin());

drop policy if exists mkt_students_update on public.mkt_students;
create policy mkt_students_update on public.mkt_students
  for update to authenticated
  using (parent_id = (select auth.uid()) or private.is_admin())
  with check (parent_id = (select auth.uid()) or private.is_admin());

drop policy if exists mkt_students_delete on public.mkt_students;
create policy mkt_students_delete on public.mkt_students
  for delete to authenticated
  using (parent_id = (select auth.uid()) or private.is_admin());

-- mkt_teachers
drop policy if exists mkt_teachers_select on public.mkt_teachers;
create policy mkt_teachers_select on public.mkt_teachers
  for select to anon, authenticated
  using (
    verification_status = 'approved'
    or user_id = (select auth.uid())
    or private.is_staff()
  );

drop policy if exists mkt_teachers_insert on public.mkt_teachers;
create policy mkt_teachers_insert on public.mkt_teachers
  for insert to authenticated
  with check (user_id = (select auth.uid()) and verification_status in ('draft', 'submitted'));

drop policy if exists mkt_teachers_update_own on public.mkt_teachers;
create policy mkt_teachers_update_own on public.mkt_teachers
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and verification_status in ('draft', 'submitted'));

drop policy if exists mkt_teachers_admin_update on public.mkt_teachers;
create policy mkt_teachers_admin_update on public.mkt_teachers
  for update to authenticated
  using (private.is_admin())
  with check (private.is_admin());

-- mkt_teacher_verifications
drop policy if exists mkt_verifications_select on public.mkt_teacher_verifications;
create policy mkt_verifications_select on public.mkt_teacher_verifications
  for select to authenticated
  using (
    private.is_staff()
    or exists (select 1 from public.mkt_teachers t where t.id = teacher_id and t.user_id = (select auth.uid()))
  );

drop policy if exists mkt_verifications_insert on public.mkt_teacher_verifications;
create policy mkt_verifications_insert on public.mkt_teacher_verifications
  for insert to authenticated
  with check (exists (select 1 from public.mkt_teachers t where t.id = teacher_id and t.user_id = (select auth.uid())));

drop policy if exists mkt_verifications_admin_update on public.mkt_teacher_verifications;
create policy mkt_verifications_admin_update on public.mkt_teacher_verifications
  for update to authenticated
  using (private.is_admin())
  with check (private.is_admin());

-- mkt_teacher_availability
drop policy if exists mkt_availability_select on public.mkt_teacher_availability;
create policy mkt_availability_select on public.mkt_teacher_availability
  for select to authenticated
  using (
    private.is_staff()
    or exists (select 1 from public.mkt_teachers t where t.id = teacher_id and (t.user_id = (select auth.uid()) or t.verification_status = 'approved'))
  );

drop policy if exists mkt_availability_manage on public.mkt_teacher_availability;
create policy mkt_availability_manage on public.mkt_teacher_availability
  for all to authenticated
  using (exists (select 1 from public.mkt_teachers t where t.id = teacher_id and t.user_id = (select auth.uid())))
  with check (exists (select 1 from public.mkt_teachers t where t.id = teacher_id and t.user_id = (select auth.uid())));

-- mkt_teacher_memberships
drop policy if exists mkt_memberships_select on public.mkt_teacher_memberships;
create policy mkt_memberships_select on public.mkt_teacher_memberships
  for select to authenticated
  using (
    private.is_staff()
    or exists (select 1 from public.mkt_teachers t where t.id = teacher_id and t.user_id = (select auth.uid()))
  );

drop policy if exists mkt_memberships_admin_all on public.mkt_teacher_memberships;
create policy mkt_memberships_admin_all on public.mkt_teacher_memberships
  for all to authenticated using (private.is_admin()) with check (private.is_admin());

-- mkt_requirements
drop policy if exists mkt_requirements_select on public.mkt_requirements;
create policy mkt_requirements_select on public.mkt_requirements
  for select to authenticated
  using (
    parent_id = (select auth.uid())
    or private.is_staff()
    or exists (
      select 1
      from public.mkt_matches m
      join public.mkt_teachers t on t.id = m.teacher_id
      where m.requirement_id = mkt_requirements.id and t.user_id = (select auth.uid())
    )
  );

drop policy if exists mkt_requirements_insert on public.mkt_requirements;
create policy mkt_requirements_insert on public.mkt_requirements
  for insert to authenticated
  with check (parent_id = (select auth.uid()));

drop policy if exists mkt_requirements_update on public.mkt_requirements;
create policy mkt_requirements_update on public.mkt_requirements
  for update to authenticated
  using (parent_id = (select auth.uid()) or private.is_staff())
  with check (parent_id = (select auth.uid()) or private.is_staff());

-- mkt_matches
drop policy if exists mkt_matches_select on public.mkt_matches;
create policy mkt_matches_select on public.mkt_matches
  for select to authenticated
  using (
    private.is_staff()
    or exists (select 1 from public.mkt_requirements r where r.id = requirement_id and r.parent_id = (select auth.uid()))
    or exists (select 1 from public.mkt_teachers t where t.id = teacher_id and t.user_id = (select auth.uid()))
  );

drop policy if exists mkt_matches_insert on public.mkt_matches;
create policy mkt_matches_insert on public.mkt_matches
  for insert to authenticated
  with check (
    private.is_staff()
    or (
      status = 'demo_requested'
      and exists (select 1 from public.mkt_requirements r where r.id = requirement_id and r.parent_id = (select auth.uid()))
    )
  );

drop policy if exists mkt_matches_update on public.mkt_matches;
create policy mkt_matches_update on public.mkt_matches
  for update to authenticated
  using (
    private.is_staff()
    or exists (select 1 from public.mkt_teachers t where t.id = teacher_id and t.user_id = (select auth.uid()))
  )
  with check (
    private.is_staff()
    or (
      status in ('teacher_accepted', 'teacher_rejected')
      and exists (select 1 from public.mkt_teachers t where t.id = teacher_id and t.user_id = (select auth.uid()))
    )
  );

-- mkt_bookings
drop policy if exists mkt_bookings_select on public.mkt_bookings;
create policy mkt_bookings_select on public.mkt_bookings
  for select to authenticated
  using (
    parent_id = (select auth.uid())
    or private.is_staff()
    or exists (select 1 from public.mkt_teachers t where t.id = teacher_id and t.user_id = (select auth.uid()))
  );

drop policy if exists mkt_bookings_insert on public.mkt_bookings;
create policy mkt_bookings_insert on public.mkt_bookings
  for insert to authenticated
  with check (
    private.is_admin()
    or (parent_id = (select auth.uid()) and status = 'pending_approval')
  );

drop policy if exists mkt_bookings_update on public.mkt_bookings;
create policy mkt_bookings_update on public.mkt_bookings
  for update to authenticated
  using (private.is_staff())
  with check (private.is_staff());

-- mkt_sessions & mkt_attendance
drop policy if exists mkt_sessions_select on public.mkt_sessions;
create policy mkt_sessions_select on public.mkt_sessions
  for select to authenticated
  using (
    private.is_staff()
    or exists (
      select 1 from public.mkt_bookings b
      left join public.mkt_teachers t on t.id = b.teacher_id
      where b.id = booking_id and (b.parent_id = (select auth.uid()) or t.user_id = (select auth.uid()))
    )
  );

drop policy if exists mkt_sessions_manage on public.mkt_sessions;
create policy mkt_sessions_manage on public.mkt_sessions
  for all to authenticated
  using (
    private.is_staff()
    or exists (
      select 1 from public.mkt_bookings b
      join public.mkt_teachers t on t.id = b.teacher_id
      where b.id = booking_id and t.user_id = (select auth.uid())
    )
  )
  with check (
    private.is_staff()
    or exists (
      select 1 from public.mkt_bookings b
      join public.mkt_teachers t on t.id = b.teacher_id
      where b.id = booking_id and t.user_id = (select auth.uid())
    )
  );

drop policy if exists mkt_attendance_select on public.mkt_attendance;
create policy mkt_attendance_select on public.mkt_attendance
  for select to authenticated
  using (
    private.is_staff()
    or exists (
      select 1 from public.mkt_sessions s
      join public.mkt_bookings b on b.id = s.booking_id
      left join public.mkt_teachers t on t.id = b.teacher_id
      where s.id = session_id and (b.parent_id = (select auth.uid()) or t.user_id = (select auth.uid()))
    )
  );

drop policy if exists mkt_attendance_write on public.mkt_attendance;
create policy mkt_attendance_write on public.mkt_attendance
  for all to authenticated
  using (
    private.is_staff()
    or exists (
      select 1 from public.mkt_sessions s
      join public.mkt_bookings b on b.id = s.booking_id
      join public.mkt_teachers t on t.id = b.teacher_id
      where s.id = session_id and t.user_id = (select auth.uid())
    )
  )
  with check (
    private.is_staff()
    or exists (
      select 1 from public.mkt_sessions s
      join public.mkt_bookings b on b.id = s.booking_id
      join public.mkt_teachers t on t.id = b.teacher_id
      where s.id = session_id and t.user_id = (select auth.uid())
    )
  );

-- mkt_payments, mkt_invoices, mkt_payouts (writes: ADMIN ONLY)
drop policy if exists mkt_payments_select on public.mkt_payments;
create policy mkt_payments_select on public.mkt_payments
  for select to authenticated
  using (parent_id = (select auth.uid()) or private.is_staff());

drop policy if exists mkt_payments_admin_write on public.mkt_payments;
create policy mkt_payments_admin_write on public.mkt_payments
  for all to authenticated using (private.is_admin()) with check (private.is_admin());

drop policy if exists mkt_invoices_select on public.mkt_invoices;
create policy mkt_invoices_select on public.mkt_invoices
  for select to authenticated
  using (issued_to = (select auth.uid()) or private.is_staff());

drop policy if exists mkt_invoices_admin_write on public.mkt_invoices;
create policy mkt_invoices_admin_write on public.mkt_invoices
  for all to authenticated using (private.is_admin()) with check (private.is_admin());

drop policy if exists mkt_payouts_select on public.mkt_payouts;
create policy mkt_payouts_select on public.mkt_payouts
  for select to authenticated
  using (
    private.is_staff()
    or exists (select 1 from public.mkt_teachers t where t.id = teacher_id and t.user_id = (select auth.uid()))
  );

drop policy if exists mkt_payouts_admin_write on public.mkt_payouts;
create policy mkt_payouts_admin_write on public.mkt_payouts
  for all to authenticated using (private.is_admin()) with check (private.is_admin());

-- mkt_reviews
drop policy if exists mkt_reviews_select on public.mkt_reviews;
create policy mkt_reviews_select on public.mkt_reviews
  for select to anon, authenticated
  using (
    is_approved_public = true
    or parent_id = (select auth.uid())
    or private.is_staff()
    or exists (select 1 from public.mkt_teachers t where t.id = teacher_id and t.user_id = (select auth.uid()))
  );

drop policy if exists mkt_reviews_insert on public.mkt_reviews;
create policy mkt_reviews_insert on public.mkt_reviews
  for insert to authenticated
  with check (parent_id = (select auth.uid()) and is_approved_public = false);

drop policy if exists mkt_reviews_admin_update on public.mkt_reviews;
create policy mkt_reviews_admin_update on public.mkt_reviews
  for update to authenticated using (private.is_admin()) with check (private.is_admin());

-- mkt_support_tickets & updates
drop policy if exists mkt_tickets_select on public.mkt_support_tickets;
create policy mkt_tickets_select on public.mkt_support_tickets
  for select to authenticated
  using (opened_by = (select auth.uid()) or private.is_staff());

drop policy if exists mkt_tickets_insert on public.mkt_support_tickets;
create policy mkt_tickets_insert on public.mkt_support_tickets
  for insert to authenticated
  with check (opened_by = (select auth.uid()));

drop policy if exists mkt_tickets_update on public.mkt_support_tickets;
create policy mkt_tickets_update on public.mkt_support_tickets
  for update to authenticated using (private.is_staff()) with check (private.is_staff());

drop policy if exists mkt_ticket_updates_select on public.mkt_support_ticket_updates;
create policy mkt_ticket_updates_select on public.mkt_support_ticket_updates
  for select to authenticated
  using (
    private.is_staff()
    or (
      is_internal = false
      and exists (select 1 from public.mkt_support_tickets tk where tk.id = ticket_id and tk.opened_by = (select auth.uid()))
    )
  );

drop policy if exists mkt_ticket_updates_insert on public.mkt_support_ticket_updates;
create policy mkt_ticket_updates_insert on public.mkt_support_ticket_updates
  for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and (
      private.is_staff()
      or (
        is_internal = false
        and exists (select 1 from public.mkt_support_tickets tk where tk.id = ticket_id and tk.opened_by = (select auth.uid()))
      )
    )
  );

-- mkt_notifications
drop policy if exists mkt_notifications_select on public.mkt_notifications;
create policy mkt_notifications_select on public.mkt_notifications
  for select to authenticated using (user_id = (select auth.uid()) or private.is_staff());

drop policy if exists mkt_notifications_update on public.mkt_notifications;
create policy mkt_notifications_update on public.mkt_notifications
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists mkt_notifications_insert on public.mkt_notifications;
create policy mkt_notifications_insert on public.mkt_notifications
  for insert to authenticated with check (private.is_staff());

-- mkt_audit_logs
drop policy if exists mkt_audit_logs_select on public.mkt_audit_logs;
create policy mkt_audit_logs_select on public.mkt_audit_logs
  for select to authenticated using (private.is_admin());

drop policy if exists mkt_audit_logs_insert on public.mkt_audit_logs;
create policy mkt_audit_logs_insert on public.mkt_audit_logs
  for insert to authenticated with check (private.is_staff() and actor_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- 13. PRIVATE STORAGE BUCKET FOR TEACHER VERIFICATION DOCUMENTS
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('teacher-documents', 'teacher-documents', false)
on conflict (id) do nothing;

drop policy if exists teacher_docs_select_own_or_staff on storage.objects;
create policy teacher_docs_select_own_or_staff on storage.objects
  for select to authenticated
  using (
    bucket_id = 'teacher-documents'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or private.is_staff()
    )
  );

drop policy if exists teacher_docs_insert_own on storage.objects;
create policy teacher_docs_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'teacher-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists teacher_docs_update_own on storage.objects;
create policy teacher_docs_update_own on storage.objects
  for update to authenticated
  using (
    bucket_id = 'teacher-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'teacher-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
