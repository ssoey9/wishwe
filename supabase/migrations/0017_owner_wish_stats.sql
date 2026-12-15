-- T13 위시 게이지 (FR-13, DEC-052): 합계와 참여자 수는 위시 주인 본인에게만 행으로 준다.
-- 주인이 아니거나 로그인하지 않았으면 행이 없다(오류 없이 빈 결과). 개별 금액은 주지 않는다.
create function public.owner_wish_stats(p_wish uuid)
returns table (total integer, participants integer)
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(g.amount), 0)::integer,
         count(distinct coalesce(g.giver_id::text, g.guest_token::text))::integer
  from public.wishes w
  left join public.gives g on g.wish_id = w.id
  where w.id = p_wish and w.owner_id = (select auth.uid())
  group by w.id;
$$;

revoke execute on function public.owner_wish_stats(uuid) from public;
revoke execute on function public.owner_wish_stats(uuid) from anon;
grant execute on function public.owner_wish_stats(uuid) to authenticated;
