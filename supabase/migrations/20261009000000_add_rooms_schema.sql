-- Shared Rooms & Expense Splitting Schema
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text,
  code text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.room_members (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','member')),
  joined_at timestamptz not null default now(),
  unique (room_id, user_id)
);

create table if not exists public.room_expenses (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  paid_by uuid not null references auth.users(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  title text not null,
  category_slug text default 'other-expense',
  split_type text not null default 'equal' check (split_type in ('equal','custom')),
  split_details jsonb,
  occurred_on date not null default current_date,
  created_at timestamptz not null default now()
);

-- Security Definer helper to prevent RLS recursion on room_members
create or replace function public.is_room_member(r_id uuid, u_id uuid)
returns boolean
language sql
security definer
as $$
  select exists (
    select 1 from public.room_members
    where room_id = r_id and user_id = u_id
  );
$$;

-- RLS Enable
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.room_expenses enable row level security;

-- Drop policies if exists
drop policy if exists "members view room" on public.rooms;
drop policy if exists "authenticated insert room" on public.rooms;
drop policy if exists "members view room_members" on public.room_members;
drop policy if exists "members insert room_members" on public.room_members;
drop policy if exists "members view room_expenses" on public.room_expenses;
drop policy if exists "members insert room_expenses" on public.room_expenses;
drop policy if exists "payer delete room_expenses" on public.room_expenses;

create policy "members view room" on public.rooms
  for select using (
    created_by = auth.uid() or public.is_room_member(id, auth.uid())
  );

create policy "authenticated insert room" on public.rooms
  for insert with check (created_by = auth.uid());

create policy "members view room_members" on public.room_members
  for select using (
    user_id = auth.uid() or public.is_room_member(room_id, auth.uid())
  );

create policy "members insert room_members" on public.room_members
  for insert with check (user_id = auth.uid() or public.is_room_member(room_id, auth.uid()));

create policy "members view room_expenses" on public.room_expenses
  for select using (
    public.is_room_member(room_id, auth.uid())
  );

create policy "members insert room_expenses" on public.room_expenses
  for insert with check (
    paid_by = auth.uid() and public.is_room_member(room_id, auth.uid())
  );

create policy "payer delete room_expenses" on public.room_expenses
  for delete using (
    paid_by = auth.uid() or public.is_room_member(room_id, auth.uid())
  );
