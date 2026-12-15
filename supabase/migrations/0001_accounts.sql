-- T01 계정 (FR-01). Supabase 대시보드의 SQL Editor에 그대로 붙여 한 번 실행한다.
-- users: 가입한 계정의 깜고(face, hat_id)·방(room)·공개 범위. 게스트는 행을 만들지 않는다.
-- closet_items: 옷장. 가입하면 기본 모자 No.01(hat_01)이 들어간다.

create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null check (nickname ~ '^[가-힣a-zA-Z0-9]{2,10}$'),
  friend_code text not null unique check (friend_code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  face text not null default 'default',
  hat_id integer not null default 1,
  room jsonb not null default '{"bg": 1, "light": 1, "pose": 1}',
  visibility text not null default 'friends' check (visibility in ('friends', 'link')),
  created_at timestamptz not null default now()
);

create table public.closet_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  item_type text not null,
  from_wish_id uuid,
  created_at timestamptz not null default now()
);

alter table public.users enable row level security;
alter table public.closet_items enable row level security;

-- 지금은 본인 것만 읽는다. 쓰기 정책은 없다(가입은 아래 함수로만).
create policy "users_select_own" on public.users
  for select to authenticated using (id = (select auth.uid()));
create policy "closet_items_select_own" on public.closet_items
  for select to authenticated using (user_id = (select auth.uid()));

grant select on public.users, public.closet_items to authenticated;

-- 가입: 닉네임을 받아 계정 행과 기본 모자를 한 번에 만든다. 이미 있으면 그대로 돌려준다.
-- 닉네임 규칙은 users의 check가 다시 검사한다(서버 재검사).
create function public.create_account(p_nickname text)
returns public.users
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_user public.users;
  v_chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  loop
    select * into v_user from public.users where id = v_uid;
    if found then
      return v_user;
    end if;

    select string_agg(substr(v_chars, 1 + floor(random() * 32)::integer, 1), '')
      into v_code
      from generate_series(1, 6);
    begin
      insert into public.users (id, nickname, friend_code)
        values (v_uid, p_nickname, v_code)
        returning * into v_user;
      exit;
    exception when unique_violation then
      -- 친구 코드가 겹쳤거나 같은 계정이 동시에 가입했다. 다시 돈다.
    end;
  end loop;

  insert into public.closet_items (user_id, item_type) values (v_uid, 'hat_01');
  return v_user;
end;
$$;

revoke execute on function public.create_account(text) from public, anon;
grant execute on function public.create_account(text) to authenticated;
