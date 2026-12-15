-- T03 위시 등록과 공유 (FR-07, 08, 10).
-- wishes에는 쓰기 정책이 없다. 등록은 create_wish로만 하고, 값은 함수가 다시 검사한다(서버 재검사).
-- 위시를 남에게 보여 주는 길은 get_wish(공유 링크)와 get_room_wish(방에 걸린 카드) 둘뿐이다.

create table public.wishes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  price integer not null check (price between 10000 and 2000000),
  goal integer not null check (goal > 0 and goal <= price),
  image_url text check (image_url ~ '^https://' and char_length(image_url) <= 2000),
  product_url text check (product_url ~ '^https://' and char_length(product_url) <= 2000),
  reveal_at date not null,
  status text not null default 'active' check (status in ('active', 'achieved', 'revealed', 'closed')),
  created_at timestamptz not null default now(),
  -- 사진 또는 상품 링크 중 하나는 있어야 한다(아이템 필수)
  check (image_url is not null or product_url is not null)
);

-- 진행 중 위시는 1인 1개
create unique index wishes_one_active_per_owner on public.wishes (owner_id) where status = 'active';

alter table public.wishes enable row level security;
create policy "wishes_select_own" on public.wishes
  for select to authenticated using (owner_id = (select auth.uid()));
grant select on public.wishes to authenticated;

-- 등록. 목표 = 상품가 x 0.7을 1,000원 단위로 올림(정수로만 계산). 공개일은 서울 날짜로 내일~60일 뒤.
create function public.create_wish(
  p_title text, p_price integer, p_image_url text, p_product_url text, p_reveal_at date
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
  if exists (select 1 from public.wishes where owner_id = v_uid and status = 'active') then
    raise exception 'active wish exists' using errcode = '23505';
  end if;

  insert into public.wishes (owner_id, title, price, goal, image_url, product_url, reveal_at)
    values (v_uid, v_title, p_price, ((p_price * 7 + 9999) / 10000) * 1000, p_image_url, p_product_url, p_reveal_at)
    returning id into v_id;
  return v_id;
end;
$$;

-- 공유 링크(/w/[id])로 들어온 사람에게 위시 카드와 그 주인의 방을 준다. 방이 '친구만'이어도 준다.
-- 닉네임·표정·모자·방 값만 주고 친구 코드·옷장·공개 범위는 주지 않는다.
-- 규칙은 lib/room-access.ts의 roomAccess(.., viaWishLink=true)와 같다.
create function public.get_wish(p_id uuid)
returns table (
  id uuid, title text, price integer, goal integer, image_url text, reveal_at date, status text,
  nickname text, face text, hat_id integer, room jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select w.id, w.title, w.price, w.goal, w.image_url, w.reveal_at, w.status,
         u.nickname, u.face, u.hat_id, u.room
  from public.wishes w
  join public.users u on u.id = w.owner_id
  where w.id = p_id;
$$;

-- 볼 수 있는 방에 걸린 진행 중 위시 카드. 방을 못 보면 행이 없다(get_room과 같은 규칙).
create function public.get_room_wish(p_owner uuid)
returns table (id uuid, title text, price integer, goal integer, image_url text, reveal_at date, status text)
language sql
stable
security definer
set search_path = ''
as $$
  select w.id, w.title, w.price, w.goal, w.image_url, w.reveal_at, w.status
  from public.wishes w
  where w.owner_id = p_owner and w.status = 'active'
    and exists (select 1 from public.get_room(p_owner));
$$;

revoke execute on function public.create_wish(text, integer, text, text, date) from public, anon;
revoke execute on function public.get_wish(uuid) from public;
revoke execute on function public.get_room_wish(uuid) from public, anon;
grant execute on function public.create_wish(text, integer, text, text, date) to authenticated;
grant execute on function public.get_wish(uuid) to anon, authenticated;
grant execute on function public.get_room_wish(uuid) to authenticated;
