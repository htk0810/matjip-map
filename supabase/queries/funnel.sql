-- 단계별 이탈: Supabase 대시보드 → SQL Editor에 붙여 넣고 실행한다.
-- 기간을 바꾸려면 아래 날짜만 고친다. 날짜는 한국 시간 기준.
with params as (
  select date '2026-12-24' as since
),
per_visitor as (
  select visitor,
    bool_or(event = 'visit')  as visited,
    bool_or(event = 'search') as searched,
    bool_or(event = 'save')   as saved,
    bool_or(event = 'detail') as opened,
    bool_or(event = 'share')  as shared,
    count(distinct (created_at at time zone 'Asia/Seoul')::date) filter (where event = 'visit') as visit_days
  from usage_events, params
  where (created_at at time zone 'Asia/Seoul')::date >= params.since
  group by visitor
),
steps as (
  select 1 as n, '방문' as step, count(*) filter (where visited) as people from per_visitor
  union all select 2, '검색', count(*) filter (where searched) from per_visitor
  union all select 3, '저장', count(*) filter (where saved) from per_visitor
  union all select 4, '지도 상세', count(*) filter (where opened) from per_visitor
  union all select 5, '다른 날 다시 방문', count(*) filter (where visit_days >= 2) from per_visitor
  union all select 6, '공유', count(*) filter (where shared) from per_visitor
)
select step as "단계", people as "사람 수",
  round(100.0 * people / nullif(first_value(people) over (order by n), 0), 1) as "방문 대비 %"
from steps
order by n;
