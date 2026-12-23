-- Error log (building block "error-log", lifted from Plant-Life): short notes about errors the app hit, with no
-- personal data. Run this once in the Supabase SQL editor (an owner step). Safe to run again.
-- Only the server's private key can read or write it: no one signed in on a phone can, and no policy opens it.
-- A trigger keeps it tidy: entries older than 30 days go, and never more than 500 are kept.
create table if not exists public.error_log (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  version text not null default '',
  place text not null default '',        -- the screen or action, like "save button"
  message text not null default ''       -- the error text, already cut to 300 characters by the server
);
create index if not exists error_log_time_idx on public.error_log (created_at desc);
alter table public.error_log enable row level security;
revoke all on public.error_log from anon, authenticated;

create or replace function public.error_log_trim() returns trigger language plpgsql as $$
begin
  delete from public.error_log where created_at < now() - interval '30 days';
  delete from public.error_log where id <= (select id from public.error_log order by id desc offset 500 limit 1);
  return null;
end $$;
drop trigger if exists error_log_trim on public.error_log;
create trigger error_log_trim after insert on public.error_log for each statement execute function public.error_log_trim();
