-- Trailmates schema.
-- Everything lives in `app`, which is NOT exposed through Supabase's public API.
-- The Next.js server connects directly and runs each request as `authenticated`
-- with the signed-in user's id, so the row-level rules below always apply.

create schema if not exists app;
revoke all on schema app from public;
grant usage on schema app to authenticated;

create table app.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  color text not null default 'ochre',
  timezone text not null default 'America/Chicago',
  -- null: not set, use the group's default. {"days":[]}: no fixed work hours.
  schedule jsonb,
  is_global_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table app.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  invite_code text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
  default_schedule jsonb not null default '{"days":[1,2,3,4,5],"start":"09:00","end":"17:00"}',
  created_at timestamptz not null default now()
);

create table app.memberships (
  group_id uuid not null references app.groups (id) on delete cascade,
  user_id uuid not null references app.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('member', 'admin')),
  -- Set by a group admin. Wins over the member's own schedule in this group.
  schedule_override jsonb,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index on app.memberships (user_id);

create table app.calendar_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references app.profiles (id) on delete cascade,
  provider text not null check (provider in ('google', 'ics')),
  label text not null check (char_length(label) between 1 and 60),
  secret text not null, -- encrypted refresh token or feed address
  count_all_day boolean not null default false,
  last_attempt_at timestamptz,
  last_synced_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);
create index on app.calendar_connections (user_id);

-- Start and end only. Event titles, places and guests are never stored.
create table app.busy_blocks (
  connection_id uuid not null references app.calendar_connections (id) on delete cascade,
  user_id uuid not null references app.profiles (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  check (ends_at > starts_at)
);
create index on app.busy_blocks (user_id, starts_at);
create index on app.busy_blocks (connection_id);

-- Dates people mark by hand: away, or off work (so work hours don't count).
create table app.day_marks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references app.profiles (id) on delete cascade,
  start_date date not null,
  end_date date not null,
  kind text not null check (kind in ('away', 'off_work')),
  check (end_date >= start_date)
);
create index on app.day_marks (user_id);

create table app.plans (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references app.groups (id) on delete cascade,
  kind text not null check (kind in ('trip', 'hangout')),
  title text not null check (char_length(title) between 1 and 80),
  start_date date not null,
  end_date date not null,
  start_time text check (start_time ~ '^\d\d:\d\d$'),
  place text not null default '' check (char_length(place) <= 120),
  trail jsonb,
  notes text not null default '' check (char_length(notes) <= 4000),
  created_by uuid references app.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);
create index on app.plans (group_id, start_date);

create table app.rsvps (
  plan_id uuid not null references app.plans (id) on delete cascade,
  user_id uuid not null references app.profiles (id) on delete cascade,
  status text not null check (status in ('in', 'maybe', 'out')),
  primary key (plan_id, user_id)
);
create index on app.rsvps (user_id);

create table app.packing_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references app.plans (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 80),
  claimed_by uuid references app.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index on app.packing_items (plan_id);

-- ---------------------------------------------------------------- helpers

create function app.is_global_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select is_global_admin from app.profiles where id = auth.uid()), false)
$$;

create function app.is_member(g uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from app.memberships where group_id = g and user_id = auth.uid())
$$;

create function app.is_group_admin(g uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_global_admin() or exists (
    select 1 from app.memberships where group_id = g and user_id = auth.uid() and role = 'admin')
$$;

create function app.shares_group(u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from app.memberships mine
    join app.memberships theirs using (group_id)
    where mine.user_id = auth.uid() and theirs.user_id = u)
$$;

create function app.plan_group(p uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select group_id from app.plans where id = p
$$;

-- ---------------------------------------------------------------- actions

create function app.create_group(group_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare g uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  insert into app.groups (name) values (trim(group_name)) returning id into g;
  insert into app.memberships (group_id, user_id, role) values (g, auth.uid(), 'admin');
  return g;
end $$;

create function app.invite_name(code text) returns text
language sql stable security definer set search_path = '' as $$
  select name from app.groups where invite_code = code and auth.uid() is not null
$$;

create function app.join_group(code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare g uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select id into g from app.groups where invite_code = code;
  if g is null then raise exception 'That invite link is no longer valid.'; end if;
  insert into app.memberships (group_id, user_id) values (g, auth.uid()) on conflict do nothing;
  return g;
end $$;

create function app.reset_invite(g uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_group_admin(g) then raise exception 'Only an admin can do that.'; end if;
  update app.groups
    set invite_code = substr(replace(gen_random_uuid()::text, '-', ''), 1, 12) where id = g;
end $$;

create function app.set_global_admin(target uuid, enabled boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_global_admin() then raise exception 'Only a site admin can do that.'; end if;
  if not enabled and not exists (
    select 1 from app.profiles where is_global_admin and id <> target) then
    raise exception 'The site needs at least one admin.';
  end if;
  update app.profiles set is_global_admin = enabled where id = target;
end $$;

-- Which members have a working calendar, without exposing the connection itself.
create function app.calendar_status(g uuid)
returns table (user_id uuid, connected boolean, failing boolean, oldest_sync timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.user_id,
         bool_or(c.last_synced_at is not null),
         bool_or(c.last_error is not null),
         min(coalesce(c.last_attempt_at, c.created_at))
  from app.memberships m
  left join app.calendar_connections c on c.user_id = m.user_id
  where m.group_id = g and app.is_member(g)
  group by m.user_id
$$;

-- ---------------------------------------------------------------- triggers

create function app.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into app.profiles (id, display_name, color) values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
                  nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
                  nullif(split_part(new.email, '@', 1), ''), 'Friend'), 40),
    (array['ochre', 'sienna', 'olive', 'oxblood', 'teal', 'brass'])[1 + floor(random() * 6)::int]);
  return new;
end $$;
create trigger trailmates_new_user after insert on auth.users
  for each row execute function app.handle_new_user();

create function app.guard_last_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'admin' and new.role <> 'admin' and not exists (
    select 1 from app.memberships
    where group_id = old.group_id and user_id <> old.user_id and role = 'admin') then
    raise exception 'Make someone else an admin first.';
  end if;
  return new;
end $$;
create trigger guard_last_admin before update of role on app.memberships
  for each row execute function app.guard_last_admin();

-- When the last admin leaves, the longest-standing member takes over.
-- When the last member leaves, the group goes too.
create function app.after_leave() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from app.groups where id = old.group_id) then return null; end if;
  if not exists (select 1 from app.memberships where group_id = old.group_id) then
    delete from app.groups where id = old.group_id;
  elsif not exists (
    select 1 from app.memberships where group_id = old.group_id and role = 'admin') then
    update app.memberships set role = 'admin'
    where group_id = old.group_id and user_id = (
      select user_id from app.memberships
      where group_id = old.group_id order by joined_at, user_id limit 1);
  end if;
  return null;
end $$;
create trigger after_leave after delete on app.memberships
  for each row execute function app.after_leave();

-- ---------------------------------------------------------------- row rules

alter table app.profiles enable row level security;
alter table app.groups enable row level security;
alter table app.memberships enable row level security;
alter table app.calendar_connections enable row level security;
alter table app.busy_blocks enable row level security;
alter table app.day_marks enable row level security;
alter table app.plans enable row level security;
alter table app.rsvps enable row level security;
alter table app.packing_items enable row level security;

create policy "see self, groupmates, or all as site admin" on app.profiles for select to authenticated
  using (id = (select auth.uid()) or app.shares_group(id) or (select app.is_global_admin()));
create policy "edit self" on app.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "members see group" on app.groups for select to authenticated
  using (app.is_member(id) or (select app.is_global_admin()));
create policy "admins edit group" on app.groups for update to authenticated
  using (app.is_group_admin(id)) with check (app.is_group_admin(id));
create policy "admins delete group" on app.groups for delete to authenticated
  using (app.is_group_admin(id));

create policy "members see members" on app.memberships for select to authenticated
  using (app.is_member(group_id) or (select app.is_global_admin()));
create policy "admins edit members" on app.memberships for update to authenticated
  using (app.is_group_admin(group_id)) with check (app.is_group_admin(group_id));
create policy "leave, or be removed by an admin" on app.memberships for delete to authenticated
  using (user_id = (select auth.uid()) or app.is_group_admin(group_id));

create policy "see own connections" on app.calendar_connections for select to authenticated
  using (user_id = (select auth.uid()));
create policy "remove own connections" on app.calendar_connections for delete to authenticated
  using (user_id = (select auth.uid()));

-- Deliberately no site-admin access: only people in your groups see your busy times.
create policy "groupmates see busy times" on app.busy_blocks for select to authenticated
  using (user_id = (select auth.uid()) or app.shares_group(user_id));

create policy "groupmates see day marks" on app.day_marks for select to authenticated
  using (user_id = (select auth.uid()) or app.shares_group(user_id));
create policy "add own day marks" on app.day_marks for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "remove own day marks" on app.day_marks for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "members see plans" on app.plans for select to authenticated
  using (app.is_member(group_id) or (select app.is_global_admin()));
create policy "members add plans" on app.plans for insert to authenticated
  with check (app.is_member(group_id) and created_by = (select auth.uid()));
create policy "creator or admin edits plans" on app.plans for update to authenticated
  using ((created_by = (select auth.uid()) and app.is_member(group_id)) or app.is_group_admin(group_id));
create policy "creator or admin deletes plans" on app.plans for delete to authenticated
  using ((created_by = (select auth.uid()) and app.is_member(group_id)) or app.is_group_admin(group_id));

create policy "members see rsvps" on app.rsvps for select to authenticated
  using (app.is_member(app.plan_group(plan_id)) or (select app.is_global_admin()));
create policy "members answer" on app.rsvps for insert to authenticated
  with check (user_id = (select auth.uid()) and app.is_member(app.plan_group(plan_id)));
create policy "members change own answer" on app.rsvps for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and app.is_member(app.plan_group(plan_id)));

create policy "members share packing list" on app.packing_items for all to authenticated
  using (app.is_member(app.plan_group(plan_id)))
  with check (app.is_member(app.plan_group(plan_id)));

-- ---------------------------------------------------------------- grants
-- Column lists keep people from editing things like their own admin flag.

grant select, update (display_name, color, timezone, schedule) on app.profiles to authenticated;
grant select, delete, update (name, default_schedule) on app.groups to authenticated;
grant select, delete, update (role, schedule_override) on app.memberships to authenticated;
grant select (id, user_id, provider, label, count_all_day, last_synced_at, last_error, created_at),
  delete on app.calendar_connections to authenticated;
grant select on app.busy_blocks to authenticated;
grant select, insert, delete on app.day_marks to authenticated;
grant select, insert, delete,
  update (title, start_date, end_date, start_time, place, trail, notes) on app.plans to authenticated;
grant select, insert, update (status) on app.rsvps to authenticated;
grant select, insert, delete, update (claimed_by) on app.packing_items to authenticated;

revoke execute on all functions in schema app from public;
grant execute on function
  app.is_global_admin(), app.is_member(uuid), app.is_group_admin(uuid), app.shares_group(uuid),
  app.plan_group(uuid), app.create_group(text), app.invite_name(text), app.join_group(text),
  app.reset_invite(uuid), app.set_global_admin(uuid, boolean), app.calendar_status(uuid)
  to authenticated;
