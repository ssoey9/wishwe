-- T12 hat_09를 봄 시즌 보태기로 바꾼다 (FR-27, DEC-048, DEC-049).
-- 봄 = KST 3.20 00:00 ~ 6.30 24:00 (lib/season.ts seasonOf와 같다). 시각을 인자로 받아 경계를 직접 확인할 수 있다.
-- gives.amount는 읽지 않는다. hat_06~08과 '이미 있으면 넣지 않음'은 0013과 같다.

create function public.is_spring_kst(p_at timestamptz)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select extract(month from p_at at time zone 'Asia/Seoul') * 100
       + extract(day from p_at at time zone 'Asia/Seoul') between 320 and 630;
$$;

revoke execute on function public.is_spring_kst(timestamptz) from public, anon;
grant execute on function public.is_spring_kst(timestamptz) to authenticated;

create or replace function public.unlock_hats()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not exists (select 1 from public.users where id = v_uid) then
    return;
  end if;
  insert into public.closet_items (user_id, item_type)
  select v_uid, h.item
  from (values
    ('hat_06', (select count(*) from public.gives where giver_id = v_uid) >= 3),
    ('hat_07', (select count(*) from public.guestbook where author_id = v_uid and not hidden) >= 5),
    ('hat_08', exists (
      select 1 from public.friendships f
      join public.users i on i.id = f.user_a
      where f.user_b = v_uid and f.status = 'accepted'
        and f.created_at between i.created_at and i.created_at + interval '1 day')),
    ('hat_09', exists (
      select 1 from public.gives where giver_id = v_uid and public.is_spring_kst(created_at)))
  ) as h (item, ok)
  where h.ok
    and not exists (select 1 from public.closet_items c where c.user_id = v_uid and c.item_type = h.item);
end;
$$;
