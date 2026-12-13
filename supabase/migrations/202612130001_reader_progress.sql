create table public.reader_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  work_id integer not null check (work_id >= 0),
  edition_id text not null check (edition_id ~ '^[a-zA-Z0-9_-]{1,160}$'),
  location text check (length(location) <= 512 and location ~ '^[0-9]{1,6}#'),
  section_fraction double precision not null check (section_fraction between 0 and 1),
  revision uuid not null default gen_random_uuid(),
  updated_at timestamptz not null default now(),
  primary key (user_id, work_id, edition_id)
);

alter table public.reader_progress enable row level security;
revoke all on public.reader_progress from anon, authenticated;
grant select on public.reader_progress to authenticated;
create policy reader_progress_select_own on public.reader_progress
  for select to authenticated using ((select auth.uid()) = user_id);

-- A null location is a removal marker. Keep its revision so old tabs
-- cannot recreate an entry after it has been removed.
create function public.save_reader_progress(
  p_work_id integer, p_edition_id text, p_location text,
  p_fraction double precision, p_expected_revision uuid
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  saved public.reader_progress%rowtype;
  applied boolean;
begin
  if account_id is null then
    raise exception 'Sign-in required' using errcode = '42501';
  end if;
  if p_expected_revision is null then
    insert into public.reader_progress (user_id, work_id, edition_id, location, section_fraction)
    values (account_id, p_work_id, p_edition_id, p_location, p_fraction)
    on conflict do nothing
    returning * into saved;
  else
    update public.reader_progress
    set location = p_location, section_fraction = p_fraction,
        revision = gen_random_uuid(), updated_at = clock_timestamp()
    where user_id = account_id and work_id = p_work_id and edition_id = p_edition_id
      and revision = p_expected_revision
    returning * into saved;
  end if;
  applied := found;
  if not applied then
    select * into saved from public.reader_progress
      where user_id = account_id and work_id = p_work_id and edition_id = p_edition_id;
  end if;
  return jsonb_build_object('applied', applied, 'row', to_jsonb(saved) - 'user_id');
end;
$$;

create function public.delete_reader_account() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign-in required' using errcode = '42501';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke execute on function public.save_reader_progress(integer, text, text, double precision, uuid)
  from public, anon;
revoke execute on function public.delete_reader_account() from public, anon;
grant execute on function public.save_reader_progress(integer, text, text, double precision, uuid)
  to authenticated;
grant execute on function public.delete_reader_account() to authenticated;
