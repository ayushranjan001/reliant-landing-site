-- DRAFT REFERENCE SCHEMA (DO NOT RUN BLINDLY ON LIVE PRODUCTION DATA)
-- Review against existing Supabase tables (`teacher_profiles`, `student_requirements`,
-- `demo_dashboard_metrics`) before applying any migrations.

-- 1. User profiles & roles (mirrors auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  role text not null check (role in ('parent', 'student', 'teacher', 'admin', 'ops')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Matches (links a parent requirement to a teacher)
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  requirement_id uuid not null,
  teacher_id uuid not null,
  status text not null default 'proposed'
    check (status in ('proposed', 'admin_approved', 'demo_scheduled', 'confirmed', 'rejected', 'closed')),
  demo_scheduled_at timestamptz,
  admin_notes text,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Sessions (attendance & delivery tracking)
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  scheduled_at timestamptz not null,
  duration_minutes integer not null default 60,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'completed', 'missed', 'cancelled')),
  notes text,
  marked_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- 4. Ledger entries (manual UPI/payment/payout accounting before payment automation)
create table if not exists public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  match_id uuid references public.matches(id) on delete set null,
  entry_type text not null check (entry_type in ('parent_fee', 'teacher_payout', 'refund', 'adjustment')),
  amount_inr integer not null check (amount_inr >= 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'refunded')),
  reference_note text,
  recorded_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- 5. Support tickets (complaints, replacements, follow-ups)
create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  opened_by uuid not null references public.profiles(id),
  match_id uuid references public.matches(id) on delete set null,
  category text not null check (category in ('complaint', 'replacement', 'billing', 'follow_up', 'other')),
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved')),
  summary text not null,
  resolution_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security on every table
alter table public.profiles enable row level security;
alter table public.matches enable row level security;
alter table public.sessions enable row level security;
alter table public.ledger_entries enable row level security;
alter table public.support_tickets enable row level security;

-- Helper: check if current user is admin/ops
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role in ('admin', 'ops')
  );
$$;

-- Profiles: users can read/update own profile; staff can read all.
-- Users cannot self-promote to admin/ops.
create policy "profiles_select_own_or_staff" on public.profiles
  for select using (id = auth.uid() or public.is_staff());

create policy "profiles_insert_self_non_staff" on public.profiles
  for insert with check (
    id = auth.uid()
    and role in ('parent', 'student', 'teacher')
  );

create policy "profiles_update_self_no_role_escalation" on public.profiles
  for update using (id = auth.uid() or public.is_staff())
  with check (
    public.is_staff()
    or (id = auth.uid() and role in ('parent', 'student', 'teacher'))
  );

-- Support tickets: opener and staff can read; opener can create; staff can update.
create policy "tickets_select_own_or_staff" on public.support_tickets
  for select using (opened_by = auth.uid() or public.is_staff());

create policy "tickets_insert_own" on public.support_tickets
  for insert with check (opened_by = auth.uid());

create policy "tickets_update_staff" on public.support_tickets
  for update using (public.is_staff());

-- Matches, sessions, ledger_entries: staff full access.
-- Parent/teacher scoped SELECT policies should be added once foreign keys
-- to existing `student_requirements` and `teacher_profiles` columns are confirmed.
create policy "matches_staff_all" on public.matches
  for all using (public.is_staff()) with check (public.is_staff());

create policy "sessions_staff_all" on public.sessions
  for all using (public.is_staff()) with check (public.is_staff());

create policy "ledger_staff_all" on public.ledger_entries
  for all using (public.is_staff()) with check (public.is_staff());
