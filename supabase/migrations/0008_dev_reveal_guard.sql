-- dev_reveal_today(봉인 우회, DEC-034)는 dev_flags에 'reveal' 줄이 있을 때만 동작한다.
-- 줄은 이 파일이 넣지 않는다. 개발·테스트 DB에서만 supabase/dev/enable_dev_reveal.sql을 SQL 편집기로 실행한다(줄이 없으면 함수는 거절한다).
create table public.dev_flags (name text primary key);
alter table public.dev_flags enable row level security; -- 정책이 없어 API로는 읽고 쓸 수 없다

create or replace function public.dev_reveal_today(p_wish uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.dev_flags where name = 'reveal') then
    raise exception 'dev reveal disabled' using errcode = '42501';
  end if;
  if coalesce(auth.jwt() ->> 'email', '') !~ '@wishwe\.test$' then
    raise exception 'test accounts only' using errcode = '42501';
  end if;
  update public.wishes set reveal_at = (now() at time zone 'Asia/Seoul')::date
    where id = p_wish and owner_id = auth.uid() and status = 'active';
end;
$$;
