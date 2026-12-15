-- T05 편지·선물 도착·아이템·고마움 인증 (FR-15~19).
-- letters와 notifications는 읽기 정책이 없다. 편지는 함수로만 읽고, 공개일 0시(KST) 전에는 본문을 주지 않는다.

alter table public.wishes
  add column category text not null default 'etc'
    check (category in ('headphone', 'camera', 'bag', 'shoes', 'perfume', 'book', 'ticket', 'etc')),
  add column shortfall_choice text check (shortfall_choice in ('self', 'cheaper', 'refund')),
  add column thanks_note text check (char_length(thanks_note) between 1 and 100),
  add column thanks_image_url text check (thanks_image_url ~ '^https://' and char_length(thanks_image_url) <= 2000);

-- 이름으로 카테고리를 정한다(FR-18). 맞는 것이 없으면 기타(선물 상자 배지).
create function public.category_of(p_title text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_title ~* '헤드폰|이어폰|에어팟|headphone|earphone' then 'headphone'
    when p_title ~* '카메라|camera' then 'camera'
    when p_title ~* '가방|백팩|bag' then 'bag'
    when p_title ~* '신발|운동화|스니커|shoes' then 'shoes'
    when p_title ~* '향수|perfume' then 'perfume'
    when p_title ~* '책|book' then 'book'
    when p_title ~* '티켓|콘서트|공연|ticket' then 'ticket'
    else 'etc'
  end;
$$;

create or replace function public.set_wish_category() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.category := public.category_of(new.title);
  return new;
end;
$$;
create trigger wishes_category before insert on public.wishes
  for each row execute function public.set_wish_category();

create table public.letters (
  id uuid primary key default gen_random_uuid(),
  wish_id uuid not null references public.wishes (id) on delete cascade,
  author_id uuid references public.users (id) on delete cascade,
  guest_token uuid,
  guest_nickname text check (guest_nickname ~ '^[가-힣a-zA-Z0-9]{2,10}$'),
  paper text not null check (paper in ('snow', 'check', 'night', 'lined')),
  props text[] not null default '{}' check (cardinality(props) <= 3),
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now(),
  check ((author_id is not null) <> (guest_token is not null))
);
create index letters_wish_idx on public.letters (wish_id);
alter table public.letters enable row level security;

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  type text not null,
  ref_id uuid not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, type, ref_id)
);
alter table public.notifications enable row level security;
create policy "notifications_select_own" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
grant select on public.notifications to authenticated;

-- 공개일 0시(KST)가 지났는가. 서버 시계만 쓴다.
create function public.is_revealed(p_reveal_at date)
returns boolean
language sql
stable
set search_path = ''
as $$ select (now() at time zone 'Asia/Seoul')::date >= p_reveal_at; $$;

-- 편지 쓰기. 진행 중인 위시에, 주인이 아닌 사람이 쓴다. 계정이 없으면 게스트 토큰과 닉네임으로 쓴다.
create function public.write_letter(
  p_wish uuid, p_body text, p_paper text, p_props text[], p_guest uuid default null, p_nickname text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_owner uuid;
begin
  if not exists (select 1 from public.users where id = v_uid) then v_uid := null; end if;
  if v_uid is null and (p_guest is null or p_nickname is null or p_nickname !~ '^[가-힣a-zA-Z0-9]{2,10}$') then
    raise exception 'identity required' using errcode = '28000';
  end if;
  select owner_id into v_owner from public.wishes where id = p_wish and status = 'active';
  if not found then raise exception 'wish not found' using errcode = '22023'; end if;
  if v_owner = v_uid then raise exception 'owner cannot write' using errcode = '22023'; end if;
  if p_body is null or char_length(btrim(p_body)) not between 1 and 500 then
    raise exception 'invalid body' using errcode = '22023';
  end if;
  if p_paper is null or p_paper not in ('snow', 'check', 'night', 'lined') then
    raise exception 'invalid paper' using errcode = '22023';
  end if;
  if p_props is null or cardinality(p_props) > 3 then raise exception 'invalid props' using errcode = '22023'; end if;
  insert into public.letters (wish_id, author_id, guest_token, guest_nickname, paper, props, body)
    values (p_wish, v_uid, case when v_uid is null then p_guest end, case when v_uid is null then p_nickname end,
            p_paper, p_props, btrim(p_body));
end;
$$;

-- 주인이 받은 편지 수. 공개일 전에도 수는 볼 수 있다.
create function public.count_letters(p_wish uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.letters l join public.wishes w on w.id = l.wish_id
  where l.wish_id = p_wish and w.owner_id = auth.uid();
$$;

-- 주인이 받은 편지 본문. 공개일 0시(KST) 전에는 주인이 요청해도 거절한다(편지 봉인).
create function public.read_letters(p_wish uuid)
returns table (id uuid, paper text, props text[], body text, author text, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_reveal date;
begin
  select reveal_at into v_reveal from public.wishes where id = p_wish and owner_id = auth.uid();
  if not found then raise exception 'not owner' using errcode = '42501'; end if;
  if not public.is_revealed(v_reveal) then raise exception 'sealed' using errcode = '42501'; end if;
  return query
  select l.id, l.paper, l.props, l.body, coalesce(u.nickname, l.guest_nickname), l.created_at
  from public.letters l left join public.users u on u.id = l.author_id
  where l.wish_id = p_wish order by l.created_at;
end;
$$;

-- 선물 상자 상태(주인만). friends에는 함께한 계정의 닉네임·표정만 있고 금액은 없다.
create function public.get_gift(p_wish uuid)
returns table (
  id uuid, title text, reveal_at date, status text, progress integer, category text,
  revealed boolean, thanked boolean, friends jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select w.id, w.title, w.reveal_at, w.status,
         least(100, coalesce((select sum(g.amount) from public.gives g where g.wish_id = w.id), 0) * 100 / w.goal)::integer,
         w.category, public.is_revealed(w.reveal_at), w.thanks_note is not null,
         coalesce((select jsonb_agg(jsonb_build_object('nickname', f.nickname, 'face', f.face))
                   from (select distinct u.id, u.nickname, u.face from public.gives g
                         join public.users u on u.id = g.giver_id where g.wish_id = w.id) f), '[]'::jsonb)
  from public.wishes w
  where w.id = p_wish and w.owner_id = auth.uid();
$$;

-- 선물 열기: 공개일 0시(KST) 뒤에만. 100% 미만이면 선택(FR-15)이 먼저다. 카테고리에 맞는 아이템이 옷장에 생긴다(FR-18).
create function public.open_gift(p_wish uuid, p_choice text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_wish public.wishes;
  v_raised integer;
begin
  select * into v_wish from public.wishes where id = p_wish and owner_id = auth.uid() and status = 'active' for update;
  if not found then raise exception 'wish not found' using errcode = '22023'; end if;
  if not public.is_revealed(v_wish.reveal_at) then raise exception 'sealed' using errcode = '42501'; end if;
  select coalesce(sum(amount), 0) into v_raised from public.gives where wish_id = p_wish;
  if v_raised < v_wish.goal and (p_choice is null or p_choice not in ('self', 'cheaper', 'refund')) then
    raise exception 'choice required' using errcode = '22023';
  end if;
  update public.wishes set status = 'revealed',
    shortfall_choice = case when v_raised < v_wish.goal then p_choice end where id = p_wish;
  insert into public.closet_items (user_id, item_type, from_wish_id)
    values (v_wish.owner_id, 'item_' || v_wish.category, p_wish);
  return v_wish.category;
end;
$$;

-- 고마움 인증: 사진 1장 + 한마디(100자). 보탠 계정마다 알림이 1번씩 기록된다(금액 없음).
create function public.post_thanks(p_wish uuid, p_image_url text, p_note text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_note text := btrim(coalesce(p_note, ''));
  v_count integer;
begin
  if char_length(v_note) not between 1 and 100 then raise exception 'invalid note' using errcode = '22023'; end if;
  if p_image_url is null or p_image_url !~ '^https://' or char_length(p_image_url) > 2000 then
    raise exception 'invalid image' using errcode = '22023';
  end if;
  update public.wishes set thanks_note = v_note, thanks_image_url = p_image_url
    where id = p_wish and owner_id = auth.uid() and status = 'revealed' and thanks_note is null;
  if not found then raise exception 'cannot thank' using errcode = '22023'; end if;
  insert into public.notifications (user_id, type, ref_id)
    select distinct g.giver_id, 'thanks', p_wish from public.gives g where g.wish_id = p_wish and g.giver_id is not null
    on conflict do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- 테스트 전용: 시계를 공개일로 맞추는 대신 내 위시의 공개일을 오늘(KST)로 당긴다(DEC-034).
-- @wishwe.test 이메일로 가입한 계정이 자기 진행 중 위시에만 쓸 수 있다.
create function public.dev_reveal_today(p_wish uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(auth.jwt() ->> 'email', '') !~ '@wishwe\.test$' then
    raise exception 'test accounts only' using errcode = '42501';
  end if;
  update public.wishes set reveal_at = (now() at time zone 'Asia/Seoul')::date
    where id = p_wish and owner_id = auth.uid() and status = 'active';
end;
$$;

revoke execute on function public.category_of(text), public.set_wish_category(), public.is_revealed(date) from public, anon, authenticated;
revoke execute on function public.write_letter(uuid, text, text, text[], uuid, text) from public;
revoke execute on function public.count_letters(uuid), public.read_letters(uuid), public.get_gift(uuid),
  public.open_gift(uuid, text), public.post_thanks(uuid, text, text), public.dev_reveal_today(uuid) from public, anon;
grant execute on function public.write_letter(uuid, text, text, text[], uuid, text) to anon, authenticated;
grant execute on function public.count_letters(uuid), public.read_letters(uuid), public.get_gift(uuid),
  public.open_gift(uuid, text), public.post_thanks(uuid, text, text), public.dev_reveal_today(uuid) to authenticated;
