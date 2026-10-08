create table if not exists public.voice_usage_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  guest_key text,
  created_at timestamptz not null default now(),
  check (
    (user_id is not null and guest_key is null)
    or (user_id is null and guest_key is not null)
  )
);

create index if not exists idx_voice_usage_user_created
  on public.voice_usage_events (user_id, created_at desc)
  where user_id is not null;

create index if not exists idx_voice_usage_guest_created
  on public.voice_usage_events (guest_key, created_at desc)
  where guest_key is not null;

alter table public.voice_usage_events enable row level security;

drop policy if exists "own voice usage events" on public.voice_usage_events;
create policy "own voice usage events"
  on public.voice_usage_events
  for select
  using (user_id = auth.uid());

create or replace function public.check_and_record_voice_usage(
  p_guest_key text default null,
  p_authenticated_daily_limit int default 6,
  p_guest_weekly_limit int default 6
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_window_start timestamptz;
  v_limit int;
  v_count int;
  v_reset_at timestamptz;
  v_guest_key text := nullif(trim(coalesce(p_guest_key, '')), '');
begin
  if v_user_id is not null then
    v_window_start := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
    v_reset_at := v_window_start + interval '1 day';
    v_limit := p_authenticated_daily_limit;

    select count(*) into v_count
    from public.voice_usage_events
    where user_id = v_user_id
      and created_at >= v_window_start;

    if v_count >= v_limit then
      return jsonb_build_object(
        'allowed', false,
        'remaining', 0,
        'limit', v_limit,
        'scope', 'authenticated_daily',
        'reset_at', v_reset_at
      );
    end if;

    insert into public.voice_usage_events (user_id) values (v_user_id);

    return jsonb_build_object(
      'allowed', true,
      'remaining', greatest(v_limit - v_count - 1, 0),
      'limit', v_limit,
      'scope', 'authenticated_daily',
      'reset_at', v_reset_at
    );
  end if;

  if v_guest_key is null then
    return jsonb_build_object(
      'allowed', false,
      'remaining', 0,
      'limit', p_guest_weekly_limit,
      'scope', 'guest_weekly',
      'reset_at', now() + interval '7 days'
    );
  end if;

  v_window_start := date_trunc('week', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
  v_reset_at := v_window_start + interval '7 days';
  v_limit := p_guest_weekly_limit;

  select count(*) into v_count
  from public.voice_usage_events
  where guest_key = v_guest_key
    and created_at >= v_window_start;

  if v_count >= v_limit then
    return jsonb_build_object(
      'allowed', false,
      'remaining', 0,
      'limit', v_limit,
      'scope', 'guest_weekly',
      'reset_at', v_reset_at
    );
  end if;

  insert into public.voice_usage_events (guest_key) values (v_guest_key);

  return jsonb_build_object(
    'allowed', true,
    'remaining', greatest(v_limit - v_count - 1, 0),
    'limit', v_limit,
    'scope', 'guest_weekly',
    'reset_at', v_reset_at
  );
end;
$$;
