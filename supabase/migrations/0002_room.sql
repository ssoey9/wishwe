-- T02 내 방 = 프로필 (FR-03, 05, 06, 25).
-- users에는 여전히 쓰기 정책이 없다. 꾸미기·표정·공개 범위는 아래 함수로만 바꾸고,
-- 값은 함수가 다시 검사한다(서버 재검사). 남의 방은 get_room으로만 읽는다.

-- 꾸미기 저장: 모자, 배경·조명(한 쌍이라 light는 bg와 같은 값), 포즈.
-- 배경 1~4(하늘빛·밤·분홍·초록), 포즈 1~3(산책·서기·앉기).
-- 모자 No.01~05는 누구나 쓰고, No.06~09는 옷장(closet_items)에 있어야 쓴다.
create function public.save_room(p_hat_id integer, p_bg integer, p_pose integer)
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

-- 표정 5종: 기본·뾰루퉁·쿨쿨·헤헤·하트뿅.
create function public.save_face(p_face text)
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
  if p_face is null or p_face not in ('default', 'pout', 'sleepy', 'hehe', 'heart') then
    raise exception 'invalid face' using errcode = '22023';
  end if;
  update public.users set face = p_face where id = v_uid;
  if not found then
    raise exception 'no account' using errcode = '22023';
  end if;
end;
$$;

-- 방 공개 범위: 친구만(friends) / 링크가 있는 사람(link).
create function public.save_visibility(p_visibility text)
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
  if p_visibility is null or p_visibility not in ('friends', 'link') then
    raise exception 'invalid visibility' using errcode = '22023';
  end if;
  update public.users set visibility = p_visibility where id = v_uid;
  if not found then
    raise exception 'no account' using errcode = '22023';
  end if;
end;
$$;

-- 남의 방 읽기. 볼 수 있는 사람에게만 행을 주고, 방을 그리는 데 필요한 값만 준다
-- (친구 코드·옷장·공개 범위는 주지 않는다). 규칙은 lib/room-access.ts의 roomAccess와 같다:
-- 주인은 언제나, 'link' 방은 로그인한 계정이면 본다. 친구는 친구 기능(T06)이 생길 때 더한다.
create function public.get_room(p_owner uuid)
returns table (nickname text, face text, hat_id integer, room jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select u.nickname, u.face, u.hat_id, u.room
  from public.users u
  where u.id = p_owner
    and (select auth.uid()) is not null
    and (u.id = (select auth.uid()) or u.visibility = 'link');
$$;

revoke execute on function public.save_room(integer, integer, integer) from public, anon;
revoke execute on function public.save_face(text) from public, anon;
revoke execute on function public.save_visibility(text) from public, anon;
revoke execute on function public.get_room(uuid) from public, anon;
grant execute on function public.save_room(integer, integer, integer) to authenticated;
grant execute on function public.save_face(text) to authenticated;
grant execute on function public.save_visibility(text) to authenticated;
grant execute on function public.get_room(uuid) to authenticated;
