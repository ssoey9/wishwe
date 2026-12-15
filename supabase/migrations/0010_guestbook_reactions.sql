-- T07 방명록·리액션·금지어·신고 (FR-22, 23, 29, 30).
-- guestbook·reactions·reports·banned_words는 정책이 없어 API로 직접 읽고 쓸 수 없다. 모든 읽기·쓰기는 아래 함수가 값을 다시 검사하며 한다.

-- 금지어(DEC-041): 작은 임시 목록. 바꾸려면 이 표의 행을 고친다(코드는 건드리지 않는다).
create table public.banned_words (word text primary key check (word = lower(word) and word !~ '\s'));
alter table public.banned_words enable row level security;
insert into public.banned_words (word) values
  ('시발'), ('씨발'), ('병신'), ('지랄'), ('개새끼'), ('좆'), ('닥쳐'), ('꺼져'), ('죽어버려');

-- 공백을 지우고 소문자로 맞춘 글에 금지어가 들어 있는가(내부용).
create function public.has_banned_word(p_text text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.banned_words b where position(b.word in replace(lower(coalesce(p_text, '')), ' ', '')) > 0);
$$;

-- 방 주인이 아닌 로그인한 계정이 이 방을 볼 수 있는가(내부용). 규칙은 get_room과 같고 차단된 사이는 제외한다.
create function public.can_visit_room(p_owner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.users u where u.id = (select auth.uid()))
    and exists (
      select 1 from public.users o
      where o.id = p_owner and (o.visibility = 'link' or public.are_friends(o.id, (select auth.uid())))
    )
    and not exists (
      select 1 from public.friendships f
      where f.status = 'blocked'
        and ((f.user_a = p_owner and f.user_b = (select auth.uid())) or (f.user_a = (select auth.uid()) and f.user_b = p_owner))
    );
$$;

create table public.guestbook (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users (id) on delete cascade,
  author_id uuid not null references public.users (id) on delete cascade,
  sticker text not null check (sticker in ('star', 'heart', 'snowman', 'ribbon', 'flower', 'moon')),
  body text not null check (char_length(body) between 1 and 40),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index guestbook_owner_idx on public.guestbook (owner_id, created_at desc);
alter table public.guestbook enable row level security;

create table public.reports (
  entry_id uuid not null references public.guestbook (id) on delete cascade,
  reporter_id uuid not null references public.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (entry_id, reporter_id)
);
alter table public.reports enable row level security;

create table public.reactions (
  wish_id uuid not null references public.wishes (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  kind text not null check (kind in ('cheer', 'want', 'suits')),
  primary key (wish_id, user_id)
);
alter table public.reactions enable row level security;

-- 방명록 남기기(FR-22·29·30). 하루(KST) 5개까지, 금지어·차단·40자·스티커를 서버에서 다시 검사한다.
create function public.write_guestbook(p_owner uuid, p_sticker text, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_body text := btrim(coalesce(p_body, ''));
begin
  if not exists (select 1 from public.users where id = v_uid) then raise exception 'no account' using errcode = '28000'; end if;
  if p_owner is null or p_owner = v_uid or not public.can_visit_room(p_owner) then
    raise exception 'room closed' using errcode = '42501';
  end if;
  if p_sticker is null or p_sticker not in ('star', 'heart', 'snowman', 'ribbon', 'flower', 'moon') then
    raise exception 'invalid sticker' using errcode = '22023';
  end if;
  if char_length(v_body) not between 1 and 40 then raise exception 'invalid body' using errcode = '22023'; end if;
  if public.has_banned_word(v_body) then raise exception 'banned word' using errcode = '22023'; end if;
  if (select count(*) from public.guestbook g
      where g.owner_id = p_owner and g.author_id = v_uid
        and (g.created_at at time zone 'Asia/Seoul')::date = (now() at time zone 'Asia/Seoul')::date) >= 5 then
    raise exception 'daily limit' using errcode = '22023';
  end if;
  insert into public.guestbook (owner_id, author_id, sticker, body) values (p_owner, v_uid, p_sticker, v_body);
end;
$$;

-- 방명록 읽기: 이 방을 볼 수 있는 사람에게만, 숨겨지지 않은 최근 100개(최근 12개는 보드, 나머지는 전체 목록).
create function public.read_guestbook(p_owner uuid)
returns table (id uuid, sticker text, body text, author text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select g.id, g.sticker, g.body, u.nickname, g.created_at
  from public.guestbook g join public.users u on u.id = g.author_id
  where g.owner_id = p_owner and not g.hidden
    and ((select auth.uid()) = p_owner or public.can_visit_room(p_owner))
  order by g.created_at desc
  limit 100;
$$;

-- 주인이 숨긴다.
create function public.hide_guestbook(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.guestbook set hidden = true where id = p_id and owner_id = auth.uid();
  if not found then raise exception 'not owner' using errcode = '42501'; end if;
end;
$$;

-- 신고(FR-29): 한 계정이 한 번. 서로 다른 계정 3명이 신고하면 자동으로 숨긴다. 이 방을 볼 수 있는 사람만 신고한다.
create function public.report_guestbook(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_entry public.guestbook;
begin
  select * into v_entry from public.guestbook where id = p_id;
  if not found or v_entry.author_id = v_uid or v_uid is null
     or not (v_entry.owner_id = v_uid or public.can_visit_room(v_entry.owner_id)) then
    raise exception 'cannot report' using errcode = '22023';
  end if;
  insert into public.reports (entry_id, reporter_id) values (p_id, v_uid) on conflict do nothing;
  if (select count(*) from public.reports where entry_id = p_id) >= 3 then
    update public.guestbook set hidden = true where id = p_id;
  end if;
end;
$$;

-- 리액션(FR-23): 한 계정이 한 위시에 1개. 다시 누르면 바뀌고 수는 늘지 않는다.
create function public.react(p_wish uuid, p_kind text)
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
  if not exists (select 1 from public.wishes where id = p_wish and status = 'active' and owner_id <> v_uid) then
    raise exception 'wish not found' using errcode = '22023';
  end if;
  insert into public.reactions (wish_id, user_id, kind) values (p_wish, v_uid, p_kind)
    on conflict (wish_id, user_id) do update set kind = excluded.kind;
end;
$$;

-- 위시 카드에 표시할 리액션 수와 내 선택. 누가 눌렀는지는 주지 않는다.
create function public.get_reactions(p_wish uuid)
returns table (kind text, n integer, mine boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select k.kind, (select count(*)::integer from public.reactions r where r.wish_id = p_wish and r.kind = k.kind),
         exists (select 1 from public.reactions r where r.wish_id = p_wish and r.kind = k.kind and r.user_id = (select auth.uid()))
  from (values ('cheer'), ('want'), ('suits')) k (kind);
$$;

-- 편지와 고마움 인증에도 금지어 검사를 더한다(FR-29). 나머지는 0007·0005와 같다.
create or replace function public.write_letter(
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
  if public.has_banned_word(p_body) then raise exception 'banned word' using errcode = '22023'; end if;
  if p_paper is null or p_paper not in ('snow', 'check', 'night', 'lined') then
    raise exception 'invalid paper' using errcode = '22023';
  end if;
  if p_props is null or cardinality(p_props) > 3
     or exists (select 1 from unnest(p_props) x where x is null or x not in ('star','heart','snowman','ribbon','flower','moon'))
     or (select count(distinct x) from unnest(p_props) x) <> cardinality(p_props) then raise exception 'invalid props' using errcode = '22023'; end if;
  insert into public.letters (wish_id, author_id, guest_token, guest_nickname, paper, props, body)
    values (p_wish, v_uid, case when v_uid is null then p_guest end, case when v_uid is null then p_nickname end,
            p_paper, p_props, btrim(p_body));
end;
$$;

create or replace function public.post_thanks(p_wish uuid, p_image_url text, p_note text)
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
  if public.has_banned_word(v_note) then raise exception 'banned word' using errcode = '22023'; end if;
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

revoke execute on function public.has_banned_word(text), public.can_visit_room(uuid) from public, anon, authenticated;
revoke execute on function public.write_guestbook(uuid, text, text), public.read_guestbook(uuid), public.hide_guestbook(uuid),
  public.report_guestbook(uuid), public.react(uuid, text), public.get_reactions(uuid) from public, anon;
grant execute on function public.write_guestbook(uuid, text, text), public.read_guestbook(uuid), public.hide_guestbook(uuid),
  public.report_guestbook(uuid), public.react(uuid, text) to authenticated;
grant execute on function public.get_reactions(uuid) to anon, authenticated;
