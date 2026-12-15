-- T06 친구와 위시 피드 (FR-20, 21).
-- friendships: user_a가 user_b에게 요청한다(requested). 받은 사람이 수락하면 accepted, 차단하면 user_a가 차단한 사람인 blocked.
-- feed_events: 피드의 재료. 트리거가 쌓는다. 금액 열은 없다(금액 비공개). 읽는 길은 get_feed 하나뿐이다.
-- 두 표 모두 정책이 없어 API로 직접 읽고 쓸 수 없다. 모든 쓰기는 아래 함수가 값을 다시 검사하며 한다.

create table public.friendships (
  user_a uuid not null references public.users (id) on delete cascade,
  user_b uuid not null references public.users (id) on delete cascade,
  status text not null check (status in ('requested', 'accepted', 'blocked')),
  created_at timestamptz not null default now(),
  check (user_a <> user_b)
);
create unique index friendships_pair on public.friendships (least(user_a, user_b), greatest(user_a, user_b));
alter table public.friendships enable row level security;

create table public.feed_events (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('wish', 'gave', 'reach70', 'reach100', 'gift', 'thanks', 'hat')),
  owner_id uuid not null references public.users (id) on delete cascade,
  wish_id uuid references public.wishes (id) on delete cascade,
  actor_name text,
  created_at timestamptz not null default now()
);
create index feed_events_owner_idx on public.feed_events (owner_id, created_at desc);
alter table public.feed_events enable row level security;

-- 서로 수락한 사이인가(내부용).
create function public.are_friends(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted' and ((f.user_a = p_a and f.user_b = p_b) or (f.user_a = p_b and f.user_b = p_a))
  );
$$;

-- 요청(내부용). 상대가 이미 나에게 요청했으면 그것을 수락한다. 이미 친구거나 차단된 사이면 거절한다.
create function public.send_request(p_from uuid, p_to uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.friendships;
begin
  if p_to is null or p_to = p_from then raise exception 'invalid target' using errcode = '22023'; end if;
  select * into v_row from public.friendships
    where (user_a = p_from and user_b = p_to) or (user_a = p_to and user_b = p_from);
  if not found then
    insert into public.friendships (user_a, user_b, status) values (p_from, p_to, 'requested');
  elsif v_row.status = 'blocked' then
    raise exception 'blocked' using errcode = '22023';
  elsif v_row.status = 'accepted' then
    raise exception 'already friends' using errcode = '22023';
  elsif v_row.user_a = p_to then
    update public.friendships set status = 'accepted' where user_a = p_to and user_b = p_from;
  end if;
end;
$$;

-- 친구 코드로 요청
create function public.request_friend(p_code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_target uuid;
begin
  if not exists (select 1 from public.users where id = v_uid) then
    raise exception 'no account' using errcode = '28000';
  end if;
  select id into v_target from public.users where friend_code = upper(btrim(coalesce(p_code, '')));
  if not found then raise exception 'unknown code' using errcode = '22023'; end if;
  perform public.send_request(v_uid, v_target);
end;
$$;

-- 보태기 뒤 '친구 맺기' 제안: 그 위시의 주인에게 요청
create function public.request_friend_of_wish(p_wish uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_owner uuid;
begin
  if not exists (select 1 from public.users where id = v_uid) then
    raise exception 'no account' using errcode = '28000';
  end if;
  select owner_id into v_owner from public.wishes where id = p_wish;
  if not found then raise exception 'wish not found' using errcode = '22023'; end if;
  perform public.send_request(v_uid, v_owner);
end;
$$;

-- 받은 요청에 답한다: 수락하면 친구, 거절하면 요청이 사라진다.
create function public.respond_friend(p_user uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if p_accept then
    update public.friendships set status = 'accepted' where user_a = p_user and user_b = v_uid and status = 'requested';
  else
    delete from public.friendships where user_a = p_user and user_b = v_uid and status = 'requested';
  end if;
  if not found then raise exception 'no request' using errcode = '22023'; end if;
end;
$$;

-- 차단: 사이를 끊고 내가 차단한 사람으로 남긴다. 차단된 사람은 다시 요청할 수 없고 서로의 소식도 보이지 않는다.
create function public.block_user(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if not exists (select 1 from public.users where id = v_uid) then
    raise exception 'no account' using errcode = '28000';
  end if;
  if p_user is null or p_user = v_uid or not exists (select 1 from public.users where id = p_user) then
    raise exception 'invalid target' using errcode = '22023';
  end if;
  delete from public.friendships
    where (user_a = v_uid and user_b = p_user) or (user_a = p_user and user_b = v_uid);
  insert into public.friendships (user_a, user_b, status) values (v_uid, p_user, 'blocked');
end;
$$;

-- 내 친구 목록: friend(서로 수락) / incoming(받은 요청) / outgoing(보낸 요청). 차단은 보여 주지 않는다.
create function public.list_friends()
returns table (id uuid, nickname text, face text, hat_id integer, kind text)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id, u.nickname, u.face, u.hat_id,
         case when f.status = 'accepted' then 'friend'
              when f.user_b = (select auth.uid()) then 'incoming'
              else 'outgoing' end
  from public.friendships f
  join public.users u on u.id = case when f.user_a = (select auth.uid()) then f.user_b else f.user_a end
  where f.status in ('requested', 'accepted')
    and (select auth.uid()) in (f.user_a, f.user_b)
  order by f.created_at;
$$;

-- 남의 방 읽기에 친구를 더한다(0002). 규칙은 lib/room-access.ts의 roomAccess와 같다.
create or replace function public.get_room(p_owner uuid)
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
    and (u.id = (select auth.uid()) or u.visibility = 'link' or public.are_friends(u.id, (select auth.uid())));
$$;

-- 피드 재료 쌓기 ------------------------------------------------------------
create function public.feed_on_wish() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.feed_events (type, owner_id, wish_id) values ('wish', new.owner_id, new.id);
  else
    if new.status = 'revealed' and old.status <> 'revealed' then
      insert into public.feed_events (type, owner_id, wish_id) values ('gift', new.owner_id, new.id);
    end if;
    if new.thanks_note is not null and old.thanks_note is null then
      insert into public.feed_events (type, owner_id, wish_id) values ('thanks', new.owner_id, new.id);
    end if;
  end if;
  return null;
end;
$$;
create trigger wishes_feed after insert or update on public.wishes
  for each row execute function public.feed_on_wish();

-- 보태기: '보탰어요'와, 이 보태기로 70%·100%를 넘었으면 달성 소식. 금액은 어디에도 남기지 않는다.
create function public.feed_on_give() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_wish public.wishes;
  v_after bigint;
  v_before bigint;
begin
  select * into v_wish from public.wishes where id = new.wish_id;
  insert into public.feed_events (type, owner_id, wish_id, actor_name)
    values ('gave', v_wish.owner_id, new.wish_id,
            coalesce((select nickname from public.users where id = new.giver_id), new.guest_nickname));
  select coalesce(sum(amount), 0) into v_after from public.gives where wish_id = new.wish_id;
  v_before := v_after - new.amount;
  if v_before * 100 < v_wish.goal * 70 and v_after * 100 >= v_wish.goal * 70 then
    insert into public.feed_events (type, owner_id, wish_id) values ('reach70', v_wish.owner_id, new.wish_id);
  end if;
  if v_before < v_wish.goal and v_after >= v_wish.goal then
    insert into public.feed_events (type, owner_id, wish_id) values ('reach100', v_wish.owner_id, new.wish_id);
  end if;
  return null;
end;
$$;
create trigger gives_feed after insert on public.gives
  for each row execute function public.feed_on_give();

-- 새 모자 해금(No.06~09)
create function public.feed_on_closet() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.item_type ~ '^hat_0[6-9]$' then
    insert into public.feed_events (type, owner_id) values ('hat', new.user_id);
  end if;
  return null;
end;
$$;
create trigger closet_items_feed after insert on public.closet_items
  for each row execute function public.feed_on_closet();

-- 피드 읽기: 서로 수락한 친구의 소식만, 최신순. p_before보다 오래된 것부터 p_limit개(묶기는 앱이 한다).
-- 내 소식은 주지 않는다. 금액은 이 표에 없다.
create function public.get_feed(p_before timestamptz default null, p_limit integer default 100)
returns table (
  id uuid, type text, owner_id uuid, owner_name text, face text, hat_id integer,
  wish_id uuid, wish_title text, actor_name text, created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.type, e.owner_id, o.nickname, o.face, o.hat_id, e.wish_id, w.title, e.actor_name, e.created_at
  from public.feed_events e
  join public.users o on o.id = e.owner_id
  left join public.wishes w on w.id = e.wish_id
  where e.owner_id <> (select auth.uid())
    and public.are_friends(e.owner_id, (select auth.uid()))
    and (p_before is null or e.created_at < p_before)
  order by e.created_at desc
  limit least(greatest(coalesce(p_limit, 100), 1), 200);
$$;

revoke execute on function
  public.are_friends(uuid, uuid), public.send_request(uuid, uuid), public.feed_on_wish(), public.feed_on_give(), public.feed_on_closet()
  from public, anon, authenticated;
revoke execute on function
  public.request_friend(text), public.request_friend_of_wish(uuid), public.respond_friend(uuid, boolean),
  public.block_user(uuid), public.list_friends(), public.get_feed(timestamptz, integer)
  from public, anon;
grant execute on function
  public.request_friend(text), public.request_friend_of_wish(uuid), public.respond_friend(uuid, boolean),
  public.block_user(uuid), public.list_friends(), public.get_feed(timestamptz, integer)
  to authenticated;
