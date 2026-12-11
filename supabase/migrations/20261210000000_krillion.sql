-- Krillion, the trivia fishing game: every fish someone lands, so their coins
-- and best catch last, and groupmates can see them.

create table app.catches (
  id bigint generated always as identity primary key,
  user_id uuid not null references app.profiles (id) on delete cascade,
  fish text not null check (fish ~ '^[a-z-]{2,30}$'),
  -- The fish's listed chance, in percent.
  odds numeric(6, 3) not null check (odds > 0 and odds <= 100),
  coins int not null check (coins between 0 and 5000),
  -- How rare the answer was, 0 (common) to 4 (legendary).
  depth smallint not null check (depth between 0 and 4),
  -- How heavy it was, in kilograms.
  kg numeric(8, 2) check (kg > 0 and kg < 100000),
  caught_at timestamptz not null default now()
);
create index catches_by_user on app.catches (user_id, caught_at desc);

alter table app.catches enable row level security;
create policy "groupmates see catches" on app.catches for select to authenticated
  using (user_id = (select auth.uid()) or app.shares_group(user_id));
grant select on app.catches to authenticated;

-- The only way to add a catch: as yourself, and not more than one every few seconds.
create function app.record_catch(p_fish text, p_odds numeric, p_coins int, p_depth int, p_kg numeric default null) returns int
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  total int;
begin
  if me is null then raise exception 'Sign in to keep your coins.'; end if;
  if exists (select 1 from app.catches where user_id = me and caught_at > now() - interval '5 seconds') then
    raise exception 'Slow down, the fish need a moment.';
  end if;
  insert into app.catches (user_id, fish, odds, coins, depth, kg) values (me, p_fish, p_odds, p_coins, p_depth, p_kg);
  select coalesce(sum(coins), 0)::int into total from app.catches where user_id = me;
  return total;
end $$;

revoke execute on function app.record_catch(text, numeric, int, int, numeric) from public;
grant execute on function app.record_catch(text, numeric, int, int, numeric) to authenticated;
