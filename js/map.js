// 지도 만들기 (서울 시청 중심)
const map = L.map('map').setView([37.5665, 126.9780], 13);
// 지도 그림은 OpenStreetMap에서 받는다.
// 주의: 파일을 더블클릭해서 열면(file://) OSM이 막는다. 반드시 http://localhost 로 열 것
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; OpenStreetMap',
  maxZoom: 19
}).addTo(map);
const markerLayer = L.layerGroup().addTo(map);

function save() {
  localStorage.setItem('places', JSON.stringify(places));
  checkBackup();
}

// 지도 위 핀과 왼쪽 목록을 다시 그린다
function render() {
  renderTagFilters();
  markerLayer.clearLayers();
  const list = document.getElementById('list');
  list.innerHTML = '';

  // 거리 필터를 켜면 지도에 반경 원을 그린다
  if (nearFilter && myPos) {
    L.circle(myPos, { radius: nearFilter, color: '#2ecc71', weight: 1, fillOpacity: 0.06, interactive: false })
      .addTo(markerLayer);
  }

  const shown = places.filter(matches);
  if (nearFilter && myPos) shown.sort((a, b) => distanceTo(a) - distanceTo(b));   // 가까운 순

  shown.forEach(p => {
      const stars = p.status === 'visited' ? '⭐'.repeat(p.rating) : '';
      const dist = myPos ? ` · ${formatDistance(distanceTo(p))}` : '';
      // 핀: 바탕색은 가본 곳(빨강)/가고 싶은 곳(파랑), 가운데 그림은 음식 종류
      const icon = TAG_ICONS[p.tag] || NO_TAG_ICON;   // 종류가 없어도 같은 크기 핀으로 (작은 점은 지도 표시와 헷갈림)
      const marker = L.marker([p.lat, p.lng], {
        icon: L.divIcon({
          className: '',
          html: `<div class="pin" style="background:${COLORS[p.status]}">${icon}</div>`,
          iconSize: [30, 30], iconAnchor: [15, 15], popupAnchor: [0, -15]
        }),
        title: p.name
      }).addTo(markerLayer);
      marker.placeId = p.id;   // "오늘 뭐 먹지?"에서 고른 가게의 핀을 찾을 때 쓴다
      marker.bindPopup(`<b>${escapeHtml(p.name)}</b> ${stars}<br>${escapeHtml(p.memo)}
        <br><a href="${kakaoLink(p)}" target="_blank" rel="noopener">카카오맵에서 보기 ↗</a>`);

      const li = document.createElement('li');
      li.innerHTML = `
        <button class="del" title="삭제">✕</button>
        <button class="del edit" title="수정">✎</button>
        <button class="share" title="이 맛집 공유">🔗</button>
        <div class="name"><span class="dot" style="background:${COLORS[p.status]}"></span>${escapeHtml(p.name)}</div>
        <div class="meta">${LABELS[p.status]}${p.tag ? ' · ' + p.tag : ''}${dist} ${stars}</div>
        ${visitText(p) ? `<div class="meta">${visitText(p)}</div>` : ''}
        <div class="meta">${escapeHtml(p.memo)}</div>
        <a class="kakao" href="${kakaoLink(p)}" target="_blank" rel="noopener">카카오맵에서 보기 ↗</a>
        ${p.status !== 'visited' ? ''
          : p.visits?.includes(today()) ? '<button class="again" disabled>✅ 오늘 방문함</button>'
          : '<button class="again">🔁 또 갔어요</button>'}`;
      li.querySelector('.kakao').onclick = (e) => e.stopPropagation();   // 목록 클릭(지도 이동)과 겹치지 않게
      const again = li.querySelector('.again');
      if (again) again.onclick = (e) => {
        e.stopPropagation();
        addVisit(p);
        save(); render();
      };
      li.onclick = () => { setSheet(false); map.flyTo([p.lat, p.lng], 16); marker.openPopup(); };
      li.querySelector('.edit').onclick = (e) => {
        e.stopPropagation();
        map.flyTo([p.lat, p.lng], 16);
        openForm(L.latLng(p.lat, p.lng), p);
      };
      li.querySelector('.share').onclick = (e) => {
        e.stopPropagation();
        shareList([p], `"${p.name}"`);
      };
      li.querySelector('.del:not(.edit)').onclick = (e) => {
        e.stopPropagation();
        if (confirm(`'${p.name}'을(를) 삭제할까요?`)) {
          places = places.filter(x => x.id !== p.id);
          save(); render();
        }
      };
      list.appendChild(li);
    });
}

// 입력 폼을 띄운다. place를 넘기면 그 맛집을 수정하고, 안 넘기면 새로 추가한다
// 카카오맵 링크: 검색으로 추가한 가게는 상세 페이지, 직접 찍은 가게는 이름 검색 결과로 연결한다
function kakaoLink(p) {
  return p.kakaoId
    ? `https://place.map.kakao.com/${p.kakaoId}`
    : `https://map.kakao.com/link/search/${encodeURIComponent(p.name)}`;
}

// preset은 검색 결과에서 추가할 때 미리 채울 값 { name, kakaoId }
function openForm(latlng, place, preset) {
  const form = document.createElement('form');
  form.innerHTML = `
    <label>가게 이름 <input name="name" required></label>
    <label>분류
      <select name="status">
        <option value="visited">가본 곳</option>
        <option value="want">가고 싶은 곳</option>
      </select>
    </label>
    <label>음식 종류
      <select name="tag">
        <option value="">선택 안 함</option>
        ${TAGS.map(t => `<option>${t}</option>`).join('')}
      </select>
    </label>
    <label>별점 (가본 곳만)
      <select name="rating">
        <option>5</option><option>4</option><option selected>3</option><option>2</option><option>1</option>
      </select>
    </label>
    <label>메모 <textarea name="memo" rows="2" placeholder="추천 메뉴, 분위기 등"></textarea></label>
    <p class="dup-warning" hidden></p>
    <button type="submit">${place ? '수정 저장' : '저장'}</button>`;

  // 수정이면 기존 값을 채워 넣는다
  if (place) {
    form.name.value = place.name;
    form.status.value = place.status;
    form.rating.value = place.rating;
    form.memo.value = place.memo;
    form.tag.value = place.tag || '';
  } else if (preset) {
    form.name.value = preset.name;
    form.tag.value = preset.tag || '';
  }

  const popup = L.popup().setLatLng(latlng).setContent(form).openOn(map);
  form.name.focus();

  form.onsubmit = (ev) => {
    ev.preventDefault();
    const data = {
      name: form.name.value.trim(),
      status: form.status.value,
      rating: Number(form.rating.value),
      memo: form.memo.value.trim(),
      tag: form.tag.value || undefined
    };
    if (place) {
      const becameVisited = place.status !== 'visited' && data.status === 'visited';
      Object.assign(place, data);
      if (becameVisited) addVisit(place);   // 가고 싶은 곳 → 가본 곳: 오늘을 첫 방문으로
    } else {
      const added = { id: Date.now(), ...data, lat: latlng.lat, lng: latlng.lng, kakaoId: preset?.kakaoId };
      // 이미 저장한 가게 같으면 한 번 알려주고, 저장을 한 번 더 누르면 그대로 추가한다
      const dup = findDuplicate(added, places);
      if (dup && !form.dataset.dupOk) {
        form.dataset.dupOk = '1';
        const warning = form.querySelector('.dup-warning');
        const meters = map.distance([added.lat, added.lng], [dup.lat, dup.lng]);
        warning.textContent = `⚠️ 이미 저장한 "${dup.name}"(${formatDistance(meters)} 거리)과 같은 가게 같아요. 그래도 추가하려면 한 번 더 누르세요.`;
        warning.hidden = false;
        form.querySelector('button[type=submit]').textContent = '그래도 저장';
        return;
      }
      if (added.status === 'visited') addVisit(added);
      places.push(added);
    }
    save();
    map.closePopup(popup);
    // 방금 저장한 가게가 지금 필터에 걸려 안 보이면, 필터를 풀어서 목록에 보이게 한다
    if (!matches(place || places[places.length - 1])) resetFilters();
    render();
  };
}

// 지도를 클릭하면 새 맛집 입력 폼이 뜬다
map.on('click', (e) => openForm(e.latlng));
