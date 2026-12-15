-- T12 시즌 한정 모자를 시즌 전체로 일반화한다 (FR-26, FR-27, DEC-048, DEC-049).
-- 시즌 경계는 lib/season.ts seasonOf와 같다(KST): 12.1~3.19 winter, 3.20~6.30 spring, 7.1~9.30 summer, 10.1~11.30 fall.

create function public.season_of(p_at timestamptz)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when md >= 1201 then 'winter'
    when md >= 1001 then 'fall'
    when md >= 701 then 'summer'
    when md >= 320 then 'spring'
    else 'winter'
  end
  from (select extract(month from p_at at time zone 'Asia/Seoul')::int * 100
             + extract(day from p_at at time zone 'Asia/Seoul')::int as md) t;
$$;

revoke execute on function public.season_of(timestamptz) from public, anon;
grant execute on function public.season_of(timestamptz) to authenticated;

-- 시즌 한정 모자와 시즌의 짝은 여기에만 둔다. 모자를 늘릴 때는 행만 더한다.
create table public.hat_seasons (
  item text primary key,
  season text not null check (season in ('winter', 'spring', 'summer', 'fall'))
);
alter table public.hat_seasons enable row level security;
create policy hat_seasons_read on public.hat_seasons for select to authenticated using (true);
insert into public.hat_seasons (item, season) values ('hat_09', 'spring');

-- 호출 계정 본인의 보태기만 본다. gives.amount는 읽지 않는다.
create function public.gave_in_season(p_season text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.gives
    where giver_id = auth.uid() and public.season_of(created_at) = p_season);
$$;

revoke execute on function public.gave_in_season(text) from public, anon;
grant execute on function public.gave_in_season(text) to authenticated;

create or replace function public.unlock_hats()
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
  from (
    select * from (values
      ('hat_06', (select count(*) from public.gives where giver_id = v_uid) >= 3),
      ('hat_07', (select count(*) from public.guestbook where author_id = v_uid and not hidden) >= 5),
      ('hat_08', exists (
        select 1 from public.friendships f
        join public.users i on i.id = f.user_a
        where f.user_b = v_uid and f.status = 'accepted'
          and f.created_at between i.created_at and i.created_at + interval '1 day'))
    ) as b (item, ok)
    union all
    select s.item, public.gave_in_season(s.season) from public.hat_seasons s
  ) as h
  where h.ok
    and not exists (select 1 from public.closet_items c where c.user_id = v_uid and c.item_type = h.item);
end;
$$;

drop function public.is_spring_kst(timestamptz);
