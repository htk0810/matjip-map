-- 사용 지표: 방문 → 검색 → 저장 → 지도 상세 → 공유 단계를 익명으로 센다.
-- 이름·이메일·위치·검색어는 없다. visitor는 브라우저에서 만든 무작위 번호이고 로그인 계정과 연결하지 않는다.
create table public.usage_events (
  id uuid primary key default gen_random_uuid(),
  visitor uuid not null,
  event text not null check (event in ('visit', 'search', 'save', 'detail', 'share')),
  created_at timestamptz not null default now()
);

alter table public.usage_events enable row level security;

-- 앱은 기록을 넣기만 한다. 읽기·고치기·지우기는 대시보드(관리자)에서만 한다.
-- 넣을 수 있는 칸도 visitor, event 둘뿐이라 시각(created_at)은 서버가 정한다.
revoke all on public.usage_events from public, anon, authenticated;
grant insert (visitor, event) on public.usage_events to anon, authenticated;

create policy "Anyone can record a usage step" on public.usage_events
  for insert to anon, authenticated
  with check (event is not null);

create index usage_events_visitor_idx on public.usage_events (visitor, event, created_at);
