-- Scope learnings and session history to the signed-in Clerk user.
-- Clerk user id is stored in learnings.author and session_history.user_id.
-- For RLS to work, enable the Clerk + Supabase integration and a Clerk
-- JWT template named "supabase" so auth.jwt()->>'sub' is the Clerk user id.

alter table if exists public.learnings
	add column if not exists author text;

alter table if exists public.session_history
	add column if not exists user_id text;

alter table if exists public.session_history
	add column if not exists learning_id uuid;

do $$
begin
	if exists (
		select 1
		from information_schema.columns
		where table_schema = 'public'
			and table_name = 'session_history'
			and column_name = 'companion_id'
	) then
		update public.session_history
		set learning_id = companion_id
		where learning_id is null
			and companion_id is not null;
	end if;
end $$;

create index if not exists learnings_author_idx
	on public.learnings (author);

create index if not exists session_history_user_id_idx
	on public.session_history (user_id);

create index if not exists session_history_user_learning_idx
	on public.session_history (user_id, learning_id);

do $$
begin
	if not exists (
		select 1
		from pg_constraint
		where conname = 'session_history_learning_id_fkey'
	) then
		alter table public.session_history
			add constraint session_history_learning_id_fkey
			foreign key (learning_id)
			references public.learnings (id)
			on delete cascade;
	end if;
end $$;

alter table public.learnings enable row level security;
alter table public.session_history enable row level security;

drop policy if exists learnings_select_own on public.learnings;
drop policy if exists learnings_insert_own on public.learnings;
drop policy if exists learnings_update_own on public.learnings;
drop policy if exists learnings_delete_own on public.learnings;
drop policy if exists sessions_select_own on public.session_history;
drop policy if exists sessions_insert_own on public.session_history;
drop policy if exists sessions_delete_own on public.session_history;

create policy learnings_select_own
	on public.learnings
	for select
	using (author = (select auth.jwt() ->> 'sub'));

create policy learnings_insert_own
	on public.learnings
	for insert
	with check (author = (select auth.jwt() ->> 'sub'));

create policy learnings_update_own
	on public.learnings
	for update
	using (author = (select auth.jwt() ->> 'sub'))
	with check (author = (select auth.jwt() ->> 'sub'));

create policy learnings_delete_own
	on public.learnings
	for delete
	using (author = (select auth.jwt() ->> 'sub'));

create policy sessions_select_own
	on public.session_history
	for select
	using (user_id = (select auth.jwt() ->> 'sub'));

create policy sessions_insert_own
	on public.session_history
	for insert
	with check (
		user_id = (select auth.jwt() ->> 'sub')
		and exists (
			select 1
			from public.learnings
			where learnings.id = session_history.learning_id
				and learnings.author = (select auth.jwt() ->> 'sub')
		)
	);

create policy sessions_delete_own
	on public.session_history
	for delete
	using (user_id = (select auth.jwt() ->> 'sub'));
