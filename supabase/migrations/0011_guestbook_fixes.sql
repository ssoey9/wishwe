-- T07 보정(FR-29·30): 금지어 검사가 줄바꿈·탭 등 모든 공백을 지우고, 하루 5개 한도는 방이 아니라 계정 전체로 센다(DEC-042).
create or replace function public.has_banned_word(p_text text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.banned_words b where position(b.word in regexp_replace(lower(coalesce(p_text, '')), '\s', '', 'g')) > 0);
$$;

create or replace function public.write_guestbook(p_owner uuid, p_sticker text, p_body text)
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
      where g.author_id = v_uid
        and (g.created_at at time zone 'Asia/Seoul')::date = (now() at time zone 'Asia/Seoul')::date) >= 5 then
    raise exception 'daily limit' using errcode = '22023';
  end if;
  insert into public.guestbook (owner_id, author_id, sticker, body) values (p_owner, v_uid, p_sticker, v_body);
end;
$$;
