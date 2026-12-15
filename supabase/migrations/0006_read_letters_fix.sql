-- 0005의 read_letters: 반환 열 이름(id 등)과 wishes의 열이 겹쳐 오류가 났다. 열을 별칭으로 가린다.
create or replace function public.read_letters(p_wish uuid)
returns table (id uuid, paper text, props text[], body text, author text, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_reveal date;
begin
  select w.reveal_at into v_reveal from public.wishes w where w.id = p_wish and w.owner_id = auth.uid();
  if not found then raise exception 'not owner' using errcode = '42501'; end if;
  if not public.is_revealed(v_reveal) then raise exception 'sealed' using errcode = '42501'; end if;
  return query
  select l.id, l.paper, l.props, l.body, coalesce(u.nickname, l.guest_nickname), l.created_at
  from public.letters l left join public.users u on u.id = l.author_id
  where l.wish_id = p_wish order by l.created_at;
end;
$$;
