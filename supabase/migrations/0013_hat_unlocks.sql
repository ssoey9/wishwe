-- T08 모자 해금과 나무 장식 (FR-26, 27, DEC-047).
-- 해금은 금액이 아니라 횟수·사람 수로만 판단한다. gives.amount는 이 파일 어디에서도 읽지 않는다.
--   hat_06: 남의 위시에 보태기 3회   hat_07: 방명록 5개   hat_08: 초대로 가입한 친구 1명
--   hat_09: 시즌 한정(겨울 12월에 보태기 1회)

-- 호출한 계정이 받을 수 있는 모자를 옷장에 넣는다(이미 있는 것은 그대로). 클라이언트가 보낸 값은 없다.
create function public.unlock_hats()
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
      select 1 from public.gives where giver_id = v_uid
        and extract(month from created_at at time zone 'Asia/Seoul') = 12))
  ) as h (item, ok)
  where h.ok
    and not exists (select 1 from public.closet_items c where c.user_id = v_uid and c.item_type = h.item);
end;
$$;

-- 꾸미기 저장: 0002와 같고, 잠금 검사 전에 해금을 먼저 판단한다(서버가 판단).
create or replace function public.save_room(p_hat_id integer, p_bg integer, p_pose integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_bg is null or p_bg not between 1 and 4 then
    raise exception 'invalid bg' using errcode = '22023';
  end if;
  if p_pose is null or p_pose not between 1 and 3 then
    raise exception 'invalid pose' using errcode = '22023';
  end if;
  if p_hat_id is null or p_hat_id not between 1 and 9 then
    raise exception 'invalid hat' using errcode = '22023';
  end if;
  perform public.unlock_hats();
  if p_hat_id > 5 and not exists (
    select 1 from public.closet_items
    where user_id = v_uid and item_type = 'hat_' || lpad(p_hat_id::text, 2, '0')
  ) then
    raise exception 'hat is locked' using errcode = '22023';
  end if;

  update public.users
    set hat_id = p_hat_id,
        room = jsonb_build_object('bg', p_bg, 'light', p_bg, 'pose', p_pose)
    where id = v_uid;
  if not found then
    raise exception 'no account' using errcode = '22023';
  end if;
end;
$$;

-- 방 나무의 장식 수 = 그 방 주인의 위시에 보탠 횟수. 횟수만 돌려주고 금액·보낸 사람은 없다.
-- 볼 수 있는 방(주인 본인 또는 can_visit_room)만 답한다.
create function public.tree_ornaments(p_owner uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
  from public.gives g
  join public.wishes w on w.id = g.wish_id
  where w.owner_id = p_owner
    and ((select auth.uid()) = p_owner or public.can_visit_room(p_owner));
$$;

revoke execute on function public.unlock_hats() from public, anon;
revoke execute on function public.tree_ornaments(uuid) from public, anon;
grant execute on function public.unlock_hats() to authenticated;
grant execute on function public.tree_ornaments(uuid) to authenticated;
