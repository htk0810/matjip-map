// 나의 맛집 통계: 방문 기록(p.visits)과 별점으로 숫자를 모아 창에 보여준다

// 계산만 한다(화면과 상관없음). todayStr는 'YYYY-MM-DD'. 자동 테스트에서도 이 함수를 쓴다
function computeStats(list, todayStr) {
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

// 창 그리기
function placeButton(item, extra) {
  return `<button class="stat-place" data-id="${item.id}">${escapeHtml(item.name)}</button>${extra || ''}`;
}
function openStats() {
  const s = computeStats(places, today());
  const max = Math.max(1, ...s.monthly.map(x => x.count));
  const none = text => `<p class="hint">${text}</p>`;
  document.getElementById('statsBody').innerHTML = `
    <div class="stat-cards">
      <div><b>${s.total}</b><span>전체 맛집</span></div>
      <div><b>${s.visited}</b><span>가본 곳</span></div>
      <div><b>${s.want}</b><span>가고 싶은 곳</span></div>
      <div><b>${s.visitsThisMonth}</b><span>이번 달 방문</span></div>
      <div><b>${s.visitsThisYear}</b><span>올해 방문</span></div>
    </div>

    <h3>월별 방문</h3>
    <div class="bars">
      ${s.monthly.map(x => `
        <div class="bar">
          <span class="bar-count">${x.count || ''}</span>
          <div class="bar-fill" style="height:${Math.round(x.count / max * 80)}px"></div>
          <span class="bar-label">${Number(x.month.slice(5))}월</span>
        </div>`).join('')}
    </div>

    <h3>자주 간 음식 종류</h3>
    ${s.topTags.length ? `<ol>${s.topTags.map(t => `<li>${escapeHtml(t.tag)} <span class="hint">${t.count}번</span></li>`).join('')}</ol>`
      : none('아직 방문 기록이 없어요. "🔁 또 갔어요"를 눌러 기록해 보세요.')}

    <h3>단골 TOP 3</h3>
    ${s.regulars.length ? `<ol>${s.regulars.map(r => `<li>${placeButton(r, ` <span class="hint">${r.count}번</span>`)}</li>`).join('')}</ol>`
      : none('아직 두 번 이상 간 곳이 없어요.')}

    <h3>별점 ⭐5 맛집</h3>
    ${s.fiveStars.length ? `<ul>${s.fiveStars.map(f => `<li>${placeButton(f)}</li>`).join('')}</ul>`
      : none('아직 별점 5개를 준 곳이 없어요.')}

    <h3>최근 방문</h3>
    ${s.recent.length ? `<ul>${s.recent.map(r => `<li>${placeButton(r, ` <span class="hint">${r.date.slice(5).replace('-', '/')}</span>`)}</li>`).join('')}</ul>`
      : none('아직 방문 기록이 없어요.')}`;

  // 가게 이름을 누르면 창을 닫고 그 가게로 이동
  document.querySelectorAll('#statsBody .stat-place').forEach(btn => {
    btn.onclick = () => {
      const p = places.find(x => String(x.id) === btn.dataset.id);
      if (!p) return;
      closeStats();
      setSheet(false);
      map.flyTo([p.lat, p.lng], 16);
      markerLayer.eachLayer(mk => { if (mk.placeId === p.id) mk.openPopup(); });
    };
  });
  document.getElementById('statsOverlay').hidden = false;
}
function closeStats() {
  document.getElementById('statsOverlay').hidden = true;
}
document.getElementById('statsBtn').onclick = openStats;
document.getElementById('statsClose').onclick = closeStats;
// 창 바깥(어두운 부분)을 눌러도 닫힌다
document.getElementById('statsOverlay').onclick = (e) => { if (e.target.id === 'statsOverlay') closeStats(); };
