-- T11 리액션 접근 보강(FR-23, DEC-046): 주인이 차단한 계정은 리액션을 누를 수 없다.
-- 친구·'링크' 방 방문자(can_visit_room)와 위시 링크로 온 계정(DEC-020)의 합집합은 곧 '차단되지 않은 로그인 계정'이라 차단만 막는다.
-- 이미 남긴 리액션은 지우지 않는다.
create or replace function public.react(p_wish uuid, p_kind text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if not exists (select 1 from public.users where id = v_uid) then raise exception 'no account' using errcode = '28000'; end if;
  if p_kind is null or p_kind not in ('cheer', 'want', 'suits') then raise exception 'invalid kind' using errcode = '22023'; end if;
  if not exists (
    select 1 from public.wishes w
    where w.id = p_wish and w.status = 'active' and w.owner_id <> v_uid
      and not exists (
        select 1 from public.friendships f
        where f.status = 'blocked'
          and ((f.user_a = w.owner_id and f.user_b = v_uid) or (f.user_a = v_uid and f.user_b = w.owner_id))
      )
  ) then
    raise exception 'wish not found' using errcode = '22023';
  end if;
  insert into public.reactions (wish_id, user_id, kind) values (p_wish, v_uid, p_kind)
    on conflict (wish_id, user_id) do update set kind = excluded.kind;
end;
$$;

revoke execute on function public.react(uuid, text) from public, anon;
grant execute on function public.react(uuid, text) to authenticated;
