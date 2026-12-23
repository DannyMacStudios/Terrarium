-- Daily AI turns per person (building block "ai-call", lifted from Plant-Life). Run once in the Supabase SQL editor
-- (an owner step). Safe to run again. So one person cannot use up the free AI for everyone, or run up a bill:
-- counted by the server functions with the person's own pass; no phone can read or reset the count.
create table if not exists public.usage_counts (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default current_date,
  kind text not null,
  n integer not null default 0,
  primary key (user_id, day, kind)
);
alter table public.usage_counts enable row level security;
revoke all on public.usage_counts from anon, authenticated;
-- Takes one turn. EDIT THE CAPS: one line per kind of AI call this app makes ('ai': 100 a day here).
create or replace function public.use_allowance(what text) returns boolean
  language plpgsql volatile security definer set search_path = '' as $$
declare cap integer := case what when 'ai' then 100 else 0 end; used integer;
begin
  if auth.uid() is null or cap = 0 then return false; end if;
  delete from public.usage_counts u where u.day < current_date - 7;
  insert into public.usage_counts as u (user_id, day, kind, n) values (auth.uid(), current_date, what, 1)
    on conflict (user_id, day, kind) do update set n = u.n + 1 where u.n < cap
    returning u.n into used;
  return used is not null;
end $$;
revoke all on function public.use_allowance(text) from public, anon;
grant execute on function public.use_allowance(text) to authenticated;
