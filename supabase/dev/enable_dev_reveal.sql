-- 개발·테스트 DB 전용. 운영 DB에서는 실행하지 않는다. (migrations/가 아니라 db.mjs push로 적용되지 않는다)
insert into public.dev_flags values ('reveal') on conflict do nothing;
