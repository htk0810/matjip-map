// 나의 맛집 통계 계산 (화면과 상관없음). todayStr는 'YYYY-MM-DD'

export function computeStats(list, todayStr) {
  const month = todayStr.slice(0, 7);   // '2026-12'
  const year = todayStr.slice(0, 4);    // '2026'
  const allVisits = list.flatMap(p => (p.visits || []).map(date => ({ date, place: p })));

  // 음식 종류별 방문 횟수 (태그가 없으면 '미분류')
  const byTag = {};
  allVisits.forEach(v => {
    const tag = v.place.tag || '미분류';
    byTag[tag] = (byTag[tag] || 0) + 1;
  });

  // 이번 달을 포함한 최근 6개월 ('2026-07' ~ '2026-12')
  const [y, m] = month.split('-').map(Number);
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(y, m - 1 - i, 1);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }

  return {
    total: list.length,
    visited: list.filter(p => p.status === 'visited').length,
    want: list.filter(p => p.status === 'want').length,
    visitsThisMonth: allVisits.filter(v => v.date.startsWith(month)).length,
    visitsThisYear: allVisits.filter(v => v.date.startsWith(year)).length,
    monthly: months.map(mm => ({ month: mm, count: allVisits.filter(v => v.date.startsWith(mm)).length })),
    topTags: Object.entries(byTag).sort((a, b) => b[1] - a[1]).slice(0, 3)
      .map(([tag, count]) => ({ tag, count })),
    // 단골: 두 번 이상 간 곳, 많이 간 순
    regulars: list.filter(p => (p.visits || []).length >= 2)
      .sort((a, b) => b.visits.length - a.visits.length).slice(0, 3)
      .map(p => ({ id: p.id, name: p.name, count: p.visits.length })),
    fiveStars: list.filter(p => p.status === 'visited' && p.rating === 5).map(p => ({ id: p.id, name: p.name })),
    recent: [...allVisits].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5)
      .map(v => ({ id: v.place.id, name: v.place.name, date: v.date }))
  };
}
