-- hat_seasons를 로그인한 계정이 읽을 수 있게 한다(0015의 정책만으로는 권한이 없다).
grant select on public.hat_seasons to authenticated;
