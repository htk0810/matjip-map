// ───── 맛집 공유 링크 ─────
// 맛집 정보를 압축해서 링크의 # 뒤에 담는다. # 뒤는 서버로 전송되지 않는다.
// 담는 것: [이름, 위도, 경도, 음식 종류, 카카오 장소 id, 메모]. 별점·방문 기록·가본 곳 여부는 뺀다
function toBase64Url(bytes) {
  let bin = '';
  bytes.forEach(b => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromBase64Url(text) {
  const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, c => c.charCodeAt(0));
}
async function encodeShare(list) {
  const rows = list.map(p => [p.name, +p.lat.toFixed(5), +p.lng.toFixed(5), p.tag || '', p.kakaoId || '', p.memo || '']);
  const stream = new Blob([JSON.stringify(rows)]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return toBase64Url(new Uint8Array(await new Response(stream).arrayBuffer()));
}
async function decodeShare(code) {
  const stream = new Blob([fromBase64Url(code)]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const rows = JSON.parse(await new Response(stream).text());
  if (!Array.isArray(rows)) throw new Error('형식 오류');
  // 남이 만든 링크일 수 있으니 하나하나 확인하고, 이상한 값은 버린다
  return rows.slice(0, 300).filter(r => Array.isArray(r)
      && typeof r[0] === 'string' && r[0].trim() && typeof r[1] === 'number' && typeof r[2] === 'number')
    .map(r => ({
      name: r[0].slice(0, 100),
      lat: r[1], lng: r[2],
      tag: TAGS.includes(r[3]) ? r[3] : undefined,
      kakaoId: /^\d+$/.test(r[4]) ? r[4] : undefined,
      memo: typeof r[5] === 'string' ? r[5].slice(0, 500) : ''
    }));
}

// 보내기: 휴대폰은 공유 창(카톡 등), 공유 창이 없으면 링크를 복사한다
const shareStatus = document.getElementById('shareStatus');
async function shareList(list, label) {
  if (list.length === 0) {
    shareStatus.textContent = '공유할 맛집이 없어요.';
    return;
  }
  const url = `${location.origin}${location.pathname}#share=${await encodeShare(list)}`;
  const text = `${label} 맛집 ${list.length}곳을 보냈어요.`;
  if (navigator.share) {
    try {
      await navigator.share({ title: '나의 맛집 지도', text, url });
      shareStatus.textContent = '';
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;   // 사용자가 공유 창을 닫음
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    shareStatus.textContent = `${label} ${list.length}곳 링크를 복사했어요. 카톡 등에 붙여넣어 보내세요.`;
  } catch {
    shareStatus.textContent = '링크를 복사하지 못했어요. 브라우저의 클립보드 권한을 확인해 주세요.';
  }
}
document.getElementById('shareListBtn').onclick = () => shareList(places.filter(matches), '지금 보이는');

// 받기: 주소에 #share=가 있으면 친구가 보낸 맛집을 보여주고, 골라서 "가고 싶은 곳"으로 추가한다
const sharedLayer = L.layerGroup().addTo(map);
function isDuplicate(s) {
  return places.some(p => (s.kakaoId && p.kakaoId === s.kakaoId)
    || (p.name === s.name && map.distance([p.lat, p.lng], [s.lat, s.lng]) < 50));
}
function addShared(s) {
  if (isDuplicate(s)) return false;
  places.push({ id: Date.now() + Math.random(), name: s.name, status: 'want', rating: 3,
    memo: s.memo, lat: s.lat, lng: s.lng, kakaoId: s.kakaoId, tag: s.tag });
  return true;
}
function renderShared(shared) {
  const panel = document.getElementById('sharedPanel');
  const ul = document.getElementById('sharedList');
  document.getElementById('sharedTitle').textContent = `📨 친구가 보낸 맛집 ${shared.length}곳`;
  ul.innerHTML = '';
  sharedLayer.clearLayers();
  shared.forEach(s => {
    const dup = isDuplicate(s);
    L.circleMarker([s.lat, s.lng], { radius: 9, color: 'white', weight: 2, fillColor: '#8e44ad', fillOpacity: 1 })
      .addTo(sharedLayer).bindPopup(`<b>${escapeHtml(s.name)}</b> (친구 추천)<br>${escapeHtml(s.memo)}`);
    const li = document.createElement('li');
    li.innerHTML = `
      <button ${dup ? 'disabled' : ''}>${dup ? '이미 있음' : '추가'}</button>
      <div class="name">${escapeHtml(s.name)}</div>
      <div class="meta">${s.tag || ''} ${escapeHtml(s.memo)}</div>`;
    li.onclick = () => { setSheet(false); map.flyTo([s.lat, s.lng], 16); };
    li.querySelector('button').onclick = (e) => {
      e.stopPropagation();
      if (addShared(s)) { save(); render(); }
      renderShared(shared);
    };
    ul.appendChild(li);
  });
  document.getElementById('sharedAddAll').disabled = shared.every(isDuplicate);
  panel.hidden = false;
}
function closeShared() {
  document.getElementById('sharedPanel').hidden = true;
  sharedLayer.clearLayers();
}
async function handleSharedLink() {
  if (!location.hash.startsWith('#share=')) return;
  const code = location.hash.slice('#share='.length);
  history.replaceState(null, '', location.pathname + location.search);   // 새로고침해도 다시 안 뜨게 주소에서 지운다
  let shared;
  try {
    shared = await decodeShare(code);
  } catch {
    shareStatus.textContent = '공유 링크를 읽지 못했어요. 링크가 잘리지 않았는지 확인해 주세요.';
    return;
  }
  if (shared.length === 0) return;
  renderShared(shared);
  document.getElementById('sharedAddAll').onclick = () => {
    const added = shared.filter(addShared).length;
    save(); render(); renderShared(shared);
    shareStatus.textContent = `${added}곳을 "가고 싶은 곳"에 추가했어요.`;
  };
  document.getElementById('sharedClose').onclick = closeShared;
  setSheet(true);
  const bounds = L.latLngBounds(shared.map(s => [s.lat, s.lng]));
  map.fitBounds(bounds, { maxZoom: 16, padding: [40, 40] });
}
