-- T04 보태기·송금·금액 비공개 (FR-11, 12, 13, 14, 30).
-- gives: '보냈어요'로 기록된 보태기. 개별 금액은 RLS로 본인만 읽는다(주인도 못 읽는다).
-- 게스트는 계정이 없어 guest_token으로 기록하고, 읽기·쓰기는 아래 함수로만 한다.
-- 송금 링크 허용 도메인은 qr.kakaopay.com 하나(DEC-030). 규칙은 lib/pay-link.ts와 같다.

alter table public.wishes add column pay_links jsonb not null default '{}'
  check (jsonb_typeof(pay_links) = 'object');

create table public.gives (
  id uuid primary key default gen_random_uuid(),
  wish_id uuid not null references public.wishes (id) on delete cascade,
  giver_id uuid references public.users (id) on delete cascade,
  guest_token uuid,
  guest_nickname text check (guest_nickname ~ '^[가-힣a-zA-Z0-9]{2,10}$'),
  amount integer not null check (amount >= 1000 and amount % 1000 = 0),
  created_at timestamptz not null default now(),
  check ((giver_id is not null) <> (guest_token is not null))
);
create index gives_wish_idx on public.gives (wish_id);
create index gives_guest_idx on public.gives (guest_token) where guest_token is not null;

alter table public.gives enable row level security;
create policy "gives_select_own" on public.gives
  for select to authenticated using (giver_id = (select auth.uid()));
grant select on public.gives to authenticated;

-- 등록(0003의 create_wish에 송금 링크를 더한다)
drop function public.create_wish(text, integer, text, text, date);
create function public.create_wish(
  p_title text, p_price integer, p_image_url text, p_product_url text, p_reveal_at date,
  p_pay_link text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_title text := btrim(coalesce(p_title, ''));
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if not exists (select 1 from public.users where id = v_uid) then
    raise exception 'no account' using errcode = '22023';
  end if;
  if char_length(v_title) not between 1 and 60 then
    raise exception 'invalid title' using errcode = '22023';
  end if;
  if p_price is null or p_price not between 10000 and 2000000 then
    raise exception 'invalid price' using errcode = '22023';
  end if;
  if p_image_url is null and p_product_url is null then
    raise exception 'image or link required' using errcode = '22023';
  end if;
  if p_reveal_at is null or p_reveal_at not between v_today + 1 and v_today + 60 then
    raise exception 'invalid reveal date' using errcode = '22023';
  end if;
  if p_pay_link is not null and p_pay_link !~ '^https://qr\.kakaopay\.com/[A-Za-z0-9_-]{1,100}$' then
    raise exception 'invalid pay link' using errcode = '22023';
  end if;
  if exists (select 1 from public.wishes where owner_id = v_uid and status = 'active') then
    raise exception 'active wish exists' using errcode = '23505';
  end if;

  insert into public.wishes (owner_id, title, price, goal, image_url, product_url, reveal_at, pay_links)
    values (v_uid, v_title, p_price, ((p_price * 7 + 9999) / 10000) * 1000, p_image_url, p_product_url, p_reveal_at,
            case when p_pay_link is null then '{}'::jsonb else jsonb_build_object('kakaopay', p_pay_link) end)
    returning id into v_id;
  return v_id;
end;
$$;

-- 위시 카드에 진행률(%)을 더한다. 합계는 주지 않고 소수점 버림, 최대 100.
drop function public.get_wish(uuid);
create function public.get_wish(p_id uuid)
returns table (
  id uuid, title text, price integer, goal integer, image_url text, reveal_at date, status text, progress integer,
  nickname text, face text, hat_id integer, room jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select w.id, w.title, w.price, w.goal, w.image_url, w.reveal_at, w.status,
         least(100, coalesce((select sum(g.amount) from public.gives g where g.wish_id = w.id), 0) * 100 / w.goal)::integer,
         u.nickname, u.face, u.hat_id, u.room
  from public.wishes w
  join public.users u on u.id = w.owner_id
  where w.id = p_id;
$$;

drop function public.get_room_wish(uuid);
create function public.get_room_wish(p_owner uuid)
returns table (id uuid, title text, price integer, goal integer, image_url text, reveal_at date, status text, progress integer)
language sql
stable
security definer
set search_path = ''
as $$
  select w.id, w.title, w.price, w.goal, w.image_url, w.reveal_at, w.status,
         least(100, coalesce((select sum(g.amount) from public.gives g where g.wish_id = w.id), 0) * 100 / w.goal)::integer
  from public.wishes w
  where w.owner_id = p_owner and w.status = 'active'
    and exists (select 1 from public.get_room(p_owner));
$$;

-- 보태기 화면에 필요한 값. 남은 금액은 합계가 드러나므로 주지 않는다. mine은 내 기록의 합이다.
create function public.get_give(p_wish uuid, p_guest uuid default null)
returns table (id uuid, title text, goal integer, progress integer, pay_link text, is_owner boolean, mine integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if not exists (select 1 from public.users where users.id = v_uid) then v_uid := null; end if;
  return query
  select w.id, w.title, w.goal,
         least(100, coalesce((select sum(g.amount) from public.gives g where g.wish_id = w.id), 0) * 100 / w.goal)::integer,
         w.pay_links ->> 'kakaopay',
         w.owner_id = v_uid,
         coalesce((select sum(g.amount) from public.gives g where g.wish_id = w.id
                   and ((v_uid is not null and g.giver_id = v_uid)
                     or (v_uid is null and p_guest is not null and g.guest_token = p_guest))), 0)::integer
  from public.wishes w
  where w.id = p_wish and w.status = 'active';
end;
$$;

-- 보냈어요: 보태기를 기록한다. 금액 단위·남은 목표·하루 3번은 여기서 다시 검사한다(서버 재검사).
-- 계정이 있으면 계정으로, 없으면 게스트 토큰과 닉네임으로 기록한다. 하루는 서울 날짜 기준이다.
create function public.give(p_wish uuid, p_amount integer, p_guest uuid default null, p_nickname text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_wish public.wishes;
  v_raised integer;
  v_today timestamptz := date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul';
  v_count integer;
begin
  if not exists (select 1 from public.users where id = v_uid) then v_uid := null; end if;
  if v_uid is null and (p_guest is null or p_nickname is null or p_nickname !~ '^[가-힣a-zA-Z0-9]{2,10}$') then
    raise exception 'identity required' using errcode = '28000';
  end if;
  if p_amount is null or p_amount < 1000 or p_amount % 1000 <> 0 then
    raise exception 'invalid amount' using errcode = '22023';
  end if;

  select * into v_wish from public.wishes where id = p_wish and status = 'active' for update;
  if not found then raise exception 'wish not found' using errcode = '22023'; end if;
  if v_wish.owner_id = v_uid then raise exception 'owner cannot give' using errcode = '22023'; end if;
  if v_wish.pay_links ->> 'kakaopay' is null then raise exception 'no pay link' using errcode = '22023'; end if;

  select coalesce(sum(amount), 0) into v_raised from public.gives where wish_id = p_wish;
  if v_raised >= v_wish.goal then raise exception 'closed' using errcode = '22023'; end if;
  if p_amount > v_wish.goal - v_raised then raise exception 'too much' using errcode = '22023'; end if;

  select count(*) into v_count from public.gives
    where wish_id = p_wish and created_at >= v_today
      and ((v_uid is not null and giver_id = v_uid) or (v_uid is null and guest_token = p_guest));
  if v_count >= 3 then raise exception 'daily limit' using errcode = '22023'; end if;

  if v_uid is not null then
    insert into public.gives (wish_id, giver_id, amount) values (p_wish, v_uid, p_amount);
  else
    insert into public.gives (wish_id, guest_token, guest_nickname, amount) values (p_wish, p_guest, p_nickname, p_amount);
  end if;
end;
$$;

-- 가입하면 게스트로 보탠 기록을 내 계정으로 옮긴다.
create function public.claim_guest_gives(p_guest uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_moved integer;
begin
  if v_uid is null or not exists (select 1 from public.users where id = v_uid) then
    raise exception 'no account' using errcode = '28000';
  end if;
  update public.gives set giver_id = v_uid, guest_token = null, guest_nickname = null where guest_token = p_guest;
  get diagnostics v_moved = row_count;
  return v_moved;
end;
$$;

revoke execute on function public.create_wish(text, integer, text, text, date, text) from public, anon;
revoke execute on function public.get_wish(uuid) from public;
revoke execute on function public.get_room_wish(uuid) from public, anon;
revoke execute on function public.get_give(uuid, uuid) from public;
revoke execute on function public.give(uuid, integer, uuid, text) from public;
revoke execute on function public.claim_guest_gives(uuid) from public, anon;
grant execute on function public.create_wish(text, integer, text, text, date, text) to authenticated;
grant execute on function public.get_wish(uuid) to anon, authenticated;
grant execute on function public.get_room_wish(uuid) to authenticated;
grant execute on function public.get_give(uuid, uuid) to anon, authenticated;
grant execute on function public.give(uuid, integer, uuid, text) to anon, authenticated;
grant execute on function public.claim_guest_gives(uuid) to authenticated;
