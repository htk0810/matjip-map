// 가게 검색: 카카오 장소 검색으로 찾고, 결과를 누르면 그 자리에 추가 폼을 띄운다
const searchStatus = document.getElementById('searchStatus');
const searchResults = document.getElementById('searchResults');
let kakaoPlaces = null;
if (window.kakao && kakao.maps) {
  kakao.maps.load(() => { kakaoPlaces = new kakao.maps.services.Places(); });
}

document.getElementById('searchForm').onsubmit = (ev) => {
  ev.preventDefault();
  const query = document.getElementById('searchInput').value.trim();
  if (!query) return;
  if (!kakaoPlaces) {
    searchStatus.textContent = '검색 기능을 불러오지 못했어요. 인터넷 연결이나 접속 주소를 확인해 주세요.';
    return;
  }
  searchStatus.textContent = '검색 중...';
  searchResults.innerHTML = '';
  kakaoPlaces.keywordSearch(query, (results, status) => {
    if (status === kakao.maps.services.Status.ZERO_RESULT) {
      searchStatus.textContent = '검색 결과가 없어요.';
      return;
    }
    if (status !== kakao.maps.services.Status.OK) {
      searchStatus.textContent = '검색 중 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.';
      return;
    }
    searchStatus.textContent = `${results.length}곳을 찾았어요. 눌러서 추가하세요.`;
    results.forEach(r => {
      const li = document.createElement('li');
      li.innerHTML = `
        <div class="name">${escapeHtml(r.place_name)}${places.some(p => p.kakaoId === r.id) ? ' <span class="saved">✓ 저장됨</span>' : ''}</div>
        <div class="meta">${escapeHtml(r.road_address_name || r.address_name)}</div>
        <div class="meta">${escapeHtml(r.category_name)}</div>`;
      li.onclick = () => {
        const latlng = L.latLng(Number(r.y), Number(r.x));
        setSheet(false);
        map.flyTo(latlng, 17);
        openForm(latlng, null, { name: r.place_name, kakaoId: r.id, tag: tagFromCategory(r.category_name) });
      };
      searchResults.appendChild(li);
    });
  });
};
