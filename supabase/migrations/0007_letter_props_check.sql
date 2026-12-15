-- 0005의 write_letter는 소품 개수만 검사했다. 목록 밖 값과 중복도 서버에서 거절한다.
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
