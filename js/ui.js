// 휴대폰 화면의 아래 서랍: 손잡이를 누르면 펼치고 접는다.
// 목록이나 검색 결과를 누르면 지도가 보이게 접는다 (컴퓨터 화면에서는 아무 일도 안 함)
const sidebar = document.getElementById('sidebar');
function setSheet(open) {
  sidebar.classList.toggle('open', open);
  if (!open) sidebar.scrollTop = 0;
}
document.getElementById('sheetHandle').onclick = () => setSheet(!sidebar.classList.contains('open'));
document.getElementById('searchInput').addEventListener('focus', () => setSheet(true));

// 내 위치 찾기: 브라우저에 현재 위치를 물어보고, 찾으면 초록 점을 찍은 뒤 onFound를 부른다
let myLocationMarker = null;
function locateMe(onFound) {
  const status = document.getElementById('locateStatus');
  if (!navigator.geolocation) {
    status.textContent = '이 브라우저는 위치 기능을 지원하지 않아요.';
    return;
  }
  status.textContent = '위치를 찾는 중...';
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      myPos = [pos.coords.latitude, pos.coords.longitude];
      if (myLocationMarker) myLocationMarker.remove();
      myLocationMarker = L.circleMarker(myPos, {
        radius: 7, color: 'white', weight: 3, fillColor: '#2ecc71', fillOpacity: 1
      }).addTo(map).bindPopup('지금 내 위치');
      status.textContent = '';
      render();   // 목록에 거리 표시
      onFound();
    },
    () => { status.textContent = '위치를 가져오지 못했어요. 브라우저의 위치 권한을 확인해 주세요.'; },
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

document.getElementById('locate').onclick = () => locateMe(() => {
  setSheet(false);
  map.flyTo(myPos, 16);
});

// 거리 필터: 위치를 아직 모르면 먼저 찾고 나서 적용한다
function applyNear(meters) {
  nearFilter = meters;
  document.querySelectorAll('.filters.near button')
    .forEach(b => b.classList.toggle('active', Number(b.dataset.near) === meters));
  render();
  if (meters && myPos) {
    // 휴대폰 화면에서는 아래 서랍(접힌 높이 140px)에 원이 가리지 않게 여유를 둔다
    const isPhone = matchMedia('(max-width: 700px)').matches;
    map.fitBounds(L.latLng(myPos).toBounds(meters * 2), { paddingBottomRight: [0, isPhone ? 140 : 0] });
  }
}
document.querySelectorAll('.filters.near button').forEach(btn => {
  btn.onclick = () => {
    const meters = Number(btn.dataset.near);
    if (meters && !myPos) locateMe(() => applyNear(meters));
    else applyNear(meters);
  };
});

// 필터를 모두 "전체"로 되돌린다 (그리기는 부른 쪽에서 render()로)
function resetFilters() {
  filter = 'all'; tagFilter = 'all'; nearFilter = 0;
  document.querySelectorAll('.filters.status button').forEach(b => b.classList.toggle('active', b.dataset.filter === 'all'));
  document.querySelectorAll('.filters.near button').forEach(b => b.classList.toggle('active', b.dataset.near === '0'));
}

// 필터 버튼 (가본 곳 / 가고 싶은 곳)
document.querySelectorAll('.filters.status button').forEach(btn => {
  btn.onclick = () => {
    filter = btn.dataset.filter;
    document.querySelectorAll('.filters.status button').forEach(b => b.classList.toggle('active', b === btn));
    render();
  };
});

// 음식 종류 필터: 실제로 쓰고 있는 태그만 버튼으로 보여준다
function renderTagFilters() {
  const used = TAGS.filter(t => places.some(p => p.tag === t));
  if (!used.includes(tagFilter)) tagFilter = 'all';   // 그 태그의 맛집이 다 지워졌으면 전체로
  const box = document.getElementById('tagFilters');
  box.innerHTML = '';
  if (used.length === 0) return;
  ['all', ...used].forEach(t => {
    const btn = document.createElement('button');
    btn.textContent = t === 'all' ? '모든 종류' : `${TAG_ICONS[t]} ${t}`;   // 버튼이 핀 그림 설명(범례)도 겸한다
    btn.classList.toggle('active', t === tagFilter);
    btn.onclick = () => { tagFilter = t; render(); };
    box.appendChild(btn);
  });
}
