-- Keep owner columns as text (Clerk user ids like user_2...).
-- Unowned rows (null author / user_id) stay hidden by application filters.

do $$
begin
	if exists (
		select 1
		from information_schema.columns
		where table_schema = 'public'
			and table_name = 'learnings'
			and column_name = 'author'
			and data_type = 'uuid'
	) then
		alter table public.learnings
			alter column author type text using author::text;
	end if;
end $$;

do $$
begin
	if exists (
		select 1
		from information_schema.columns
		where table_schema = 'public'
			and table_name = 'session_history'
			and column_name = 'user_id'
			and data_type = 'uuid'
	) then
		alter table public.session_history
			alter column user_id type text using user_id::text;
	end if;
end $$;
