-- App users are mirrored from Clerk. Clerk remains the auth provider.
-- public.users.id is the Clerk user id (jwt sub).
-- learnings.author and session_history.user_id reference this table.

create table if not exists public.users (
	id text primary key,
	email text,
	first_name text,
	last_name text,
	image_url text,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

alter table if exists public.learnings
	add column if not exists author text;

alter table if exists public.session_history
	add column if not exists user_id text;

insert into public.users (id)
select distinct author
from public.learnings
where author is not null
	and author <> ''
	and not exists (
		select 1 from public.users u where u.id = learnings.author
	);

insert into public.users (id)
select distinct user_id
from public.session_history
where user_id is not null
	and user_id <> ''
	and not exists (
		select 1 from public.users u where u.id = session_history.user_id
	);

do $$
begin
	if not exists (
		select 1
		from pg_constraint
		where conname = 'learnings_author_fkey'
	) then
		alter table public.learnings
			add constraint learnings_author_fkey
			foreign key (author)
			references public.users (id)
			on delete cascade;
	end if;
end $$;

do $$
begin
	if not exists (
		select 1
		from pg_constraint
		where conname = 'session_history_user_id_fkey'
	) then
		alter table public.session_history
			add constraint session_history_user_id_fkey
			foreign key (user_id)
			references public.users (id)
			on delete cascade;
	end if;
end $$;

alter table public.users enable row level security;

drop policy if exists users_select_own on public.users;
drop policy if exists users_insert_own on public.users;
drop policy if exists users_update_own on public.users;

create policy users_select_own
	on public.users
	for select
	using (id = (select auth.jwt() ->> 'sub'));

create policy users_insert_own
	on public.users
	for insert
	with check (id = (select auth.jwt() ->> 'sub'));

create policy users_update_own
	on public.users
	for update
	using (id = (select auth.jwt() ->> 'sub'))
	with check (id = (select auth.jwt() ->> 'sub'));
