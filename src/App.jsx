// 앱 전체: 상태(맛집 목록·필터·내 위치·폼)를 들고, 왼쪽(휴대폰은 아래 서랍) 패널과 지도를 그린다
import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { ALL_FILTERS, matches, distanceTo, withVisit, tagFromCategory, cleanImported } from './lib/places.js';
import { encodeShare, decodeShare, isDuplicate } from './lib/share.js';
import MapView from './components/MapView.jsx';
import SearchBox from './components/SearchBox.jsx';
import Filters from './components/Filters.jsx';
import PlaceList from './components/PlaceList.jsx';
import PlaceForm from './components/PlaceForm.jsx';
import StatsDialog from './components/StatsDialog.jsx';
import { SharedNotice, BackupNotice } from './components/Notices.jsx';

const DAY = 24 * 60 * 60 * 1000;
const isPhone = () => matchMedia('(max-width: 700px)').matches;
const readNumber = key => Number(localStorage.getItem(key)) || 0;

export default function App() {
  // 저장된 맛집 불러오기 (브라우저 localStorage). 예전 앱과 같은 'places' 칸을 그대로 쓴다
  const [places, setPlaces] = useState(() => JSON.parse(localStorage.getItem('places') || '[]'));
  const [filters, setFilters] = useState(ALL_FILTERS);
  const [myPos, setMyPos] = useState(null);           // 내 위치 [위도, 경도]
  const [form, setForm] = useState(null);             // 열린 폼 { latlng, place?, preset? }
  const [shared, setShared] = useState(null);         // 친구가 보낸 맛집 목록
  const [sheetOpen, setSheetOpen] = useState(false);  // 휴대폰 아래 서랍이 펼쳐졌는지
  const [statsOpen, setStatsOpen] = useState(false);
  const [message, setMessage] = useState('');         // 버튼 아래 안내 한 줄
  const [picking, setPicking] = useState(false);
  const [lastBackup, setLastBackup] = useState(() => readNumber('lastBackup'));
  const [snoozeUntil, setSnoozeUntil] = useState(() => readNumber('backupSnoozeUntil'));
  const [map, setMap] = useState(null);
  const markerRefs = useRef({});                      // 맛집 id → 지도 핀 (말풍선을 열 때 씀)
  const importInput = useRef(null);
  const panelBody = useRef(null);

  // 처음 열 때 한 번만 패널이 살짝 떠오르며 나타난다 (움직임 줄이기 설정이면 생략)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    panelBody.current?.animate(
      [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }],
      { duration: 640, easing: 'cubic-bezier(.22,1,.36,1)' }
    );
  }, []);

  useEffect(() => { localStorage.setItem('places', JSON.stringify(places)); }, [places]);

  // 처음 열면 저장한 맛집이 모두 보이게 지도를 맞춘다 (공유 링크로 열었으면 그쪽이 우선)
  useEffect(() => {
    if (!map || places.length === 0 || location.hash.startsWith('#share=')) return;
    map.fitBounds(L.latLngBounds(places.map(p => [p.lat, p.lng])),
      { maxZoom: 15, padding: [48, 48], paddingBottomRight: [0, isPhone() ? 180 : 0] });
  }, [map]);   // eslint-disable-line react-hooks/exhaustive-deps

  // 고른 음식 종류의 맛집이 다 지워졌으면 그 필터는 "모든 종류"로 본다
  const tagInUse = filters.tag === 'all' || places.some(p => p.tag === filters.tag);
  const view = { ...filters, tag: tagInUse ? filters.tag : 'all', myPos };
  const shown = places.filter(p => matches(p, view));
  if (filters.near && myPos) shown.sort((a, b) => distanceTo(myPos, a) - distanceTo(myPos, b));   // 가까운 순

  // 지도에서 가게로 이동하고 말풍선을 연다. 휴대폰이면 서랍을 접어 지도가 보이게 한다
  function focusPlace(p, openPopup = true) {
    setSheetOpen(false);
    map?.flyTo([p.lat, p.lng], 16);
    if (openPopup) markerRefs.current[p.id]?.openPopup();
  }

  // ───── 추가·수정 ─────
  function openForm(latlng, place = null, preset = null) {
    map?.closePopup();
    setForm({ latlng, place, preset });
    setSheetOpen(true);
  }
  function onMapClick(latlng) {
    if (form && !form.place) setForm({ ...form, latlng });   // 새 맛집을 입력 중이면 위치만 옮긴다
    else if (!form) openForm(latlng);
  }
  function savePlace(data) {
    let saved;
    if (form.place) {
      const becameVisited = form.place.status !== 'visited' && data.status === 'visited';
      saved = { ...form.place, ...data };
      if (becameVisited) saved = withVisit(saved);   // 가고 싶은 곳 → 가본 곳: 오늘을 첫 방문으로
      setPlaces(ps => ps.map(p => (p.id === saved.id ? saved : p)));
    } else {
      saved = { id: Date.now(), ...data, lat: form.latlng[0], lng: form.latlng[1], kakaoId: form.preset?.kakaoId };
      if (saved.status === 'visited') saved = withVisit(saved);
      setPlaces(ps => [...ps, saved]);
    }
    // 방금 저장한 가게가 지금 필터에 걸려 안 보이면, 필터를 풀어서 목록에 보이게 한다
    if (!matches(saved, view)) setFilters(ALL_FILTERS);
    setForm(null);
  }
  function deletePlace(p) {
    if (confirm(`'${p.name}'을(를) 삭제할까요?`)) setPlaces(ps => ps.filter(x => x.id !== p.id));
  }
  function visitAgain(p) {
    setPlaces(ps => ps.map(x => (x.id === p.id ? withVisit(x) : x)));
  }
  function pickSearchResult(r) {
    const latlng = [Number(r.y), Number(r.x)];
    map?.flyTo(latlng, 17);
    openForm(latlng, null, { name: r.place_name, kakaoId: r.id, tag: tagFromCategory(r.category_name) });
  }

  // ───── 내 위치·거리 필터 ─────
  function locateMe(onFound) {
    if (!navigator.geolocation) return setMessage('이 브라우저는 위치 기능을 지원하지 않아요.');
    setMessage('위치를 찾는 중…');
    navigator.geolocation.getCurrentPosition(
      pos => {
        const here = [pos.coords.latitude, pos.coords.longitude];
        setMyPos(here);
        setMessage('');
        onFound(here);
      },
      () => setMessage('위치를 가져오지 못했어요. 브라우저의 위치 권한을 확인해 주세요.'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }
  function applyNear(meters, here = myPos) {
    setFilters(f => ({ ...f, near: meters }));
    // 휴대폰 화면에서는 아래 서랍(접힌 높이)에 원이 가리지 않게 여유를 둔다
    if (meters && here) map?.fitBounds(L.latLng(here).toBounds(meters * 2), { paddingBottomRight: [0, isPhone() ? 160 : 0] });
  }
  function onNear(meters) {
    if (meters && !myPos) locateMe(here => applyNear(meters, here));
    else applyNear(meters);
  }

  // ───── 오늘 뭐 먹지? ─────
  function pickToday() {
    const pool = shown;
    if (pool.length === 0) {
      return setMessage(places.length ? '지금 고른 필터에 맞는 맛집이 없어요. 필터를 바꿔 보세요.' : '고를 맛집이 없어요. 먼저 맛집을 추가해 주세요.');
    }
    setPicking(true);
    let turns = 0;
    const timer = setInterval(() => {
      setMessage('🎲 ' + pool[Math.floor(Math.random() * pool.length)].name);
      if (++turns < 12) return;
      clearInterval(timer);
      const pick = pool[Math.floor(Math.random() * pool.length)];
      setMessage(`오늘은 “${pick.name}” 어때요?`);
      setPicking(false);
      focusPlace(pick);
    }, 80);
  }

  // ───── 공유 보내기 ─────
  async function shareList(list, label) {
    if (list.length === 0) return setMessage('공유할 맛집이 없어요.');
    const url = `${location.origin}${location.pathname}#share=${await encodeShare(list)}`;
    const text = `${label} 맛집 ${list.length}곳을 보냈어요.`;
    if (navigator.share) {
      try {
        await navigator.share({ title: '나의 맛집 지도', text, url });
        return setMessage('');
      } catch (e) {
        if (e.name === 'AbortError') return;   // 사용자가 공유 창을 닫음
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setMessage(`${label} ${list.length}곳 링크를 복사했어요. 카톡 등에 붙여넣어 보내세요.`);
    } catch {
      setMessage('링크를 복사하지 못했어요. 브라우저의 클립보드 권한을 확인해 주세요.');
    }
  }

  // ───── 공유 받기: 주소에 #share=가 있으면 친구가 보낸 맛집을 보여준다 ─────
  useEffect(() => {
    if (!map) return;
    async function handleSharedLink() {
      if (!location.hash.startsWith('#share=')) return;
      const code = location.hash.slice('#share='.length);
      history.replaceState(null, '', location.pathname + location.search);   // 새로고침해도 다시 안 뜨게 주소에서 지운다
      let list;
      try {
        list = await decodeShare(code);
      } catch {
        return setMessage('공유 링크를 읽지 못했어요. 링크가 잘리지 않았는지 확인해 주세요.');
      }
      if (list.length === 0) return;
      setShared(list);
      setSheetOpen(true);
      map.fitBounds(L.latLngBounds(list.map(s => [s.lat, s.lng])), { maxZoom: 16, padding: [40, 40] });
    }
    handleSharedLink();
    window.addEventListener('hashchange', handleSharedLink);   // 페이지가 열린 채로 다른 공유 링크를 열어도 받게
    return () => window.removeEventListener('hashchange', handleSharedLink);
  }, [map]);

  function toPlace(s, i = 0) {
    return { id: Date.now() + i, name: s.name, status: 'want', rating: 3, memo: s.memo, lat: s.lat, lng: s.lng, kakaoId: s.kakaoId, tag: s.tag };
  }
  function addShared(s) {
    if (!isDuplicate(s, places)) setPlaces(ps => [...ps, toPlace(s)]);
  }
  function addAllShared() {
    const fresh = [];
    shared.forEach(s => { if (!isDuplicate(s, [...places, ...fresh])) fresh.push(s); });
    setPlaces(ps => [...ps, ...fresh.map(toPlace)]);
    setMessage(`${fresh.length}곳을 “가고 싶은 곳”에 추가했어요.`);
  }

  // ───── 백업: 내보내기·가져오기·알림 ─────
  function exportPlaces() {
    const blob = new Blob([JSON.stringify(places, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `맛집지도_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    const now = Date.now();
    localStorage.setItem('lastBackup', now);
    setLastBackup(now);
    setMessage(`${places.length}곳을 파일로 내보냈어요.`);
  }
  async function importPlaces(ev) {
    const file = ev.target.files[0];
    ev.target.value = '';   // 같은 파일을 다시 골라도 동작하게
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data)) throw new Error();
      const ids = new Set(places.map(p => p.id));
      const added = data.map(cleanImported).filter(p => p && !ids.has(p.id));
      setPlaces(ps => [...ps, ...added]);
      const skipped = data.length - added.length;
      setMessage(`${added.length}곳을 가져왔어요.` + (skipped ? ` (이미 있거나 잘못된 ${skipped}곳은 건너뜀)` : ''));
    } catch {
      setMessage('파일을 읽지 못했어요. 이 지도에서 내보낸 JSON 파일인지 확인해 주세요.');
    }
  }
  function snoozeBackup() {
    const until = Date.now() + 3 * DAY;
    localStorage.setItem('backupSnoozeUntil', until);
    setSnoozeUntil(until);
  }
  // 맛집이 있는데 백업한 적이 없거나 14일이 지났으면 알린다. "나중에"는 3일 동안 숨김
  const now = Date.now();
  const backupDue = places.length > 0 && now - lastBackup > 14 * DAY && now > snoozeUntil;

  const counts = { visited: places.filter(p => p.status === 'visited').length, want: places.filter(p => p.status === 'want').length };

  return (
    <div className="app">
      <aside className={`panel${sheetOpen ? ' is-open' : ''}`} aria-label="맛집 목록과 도구">
        <button type="button" className="panel__handle" aria-expanded={sheetOpen}
          aria-label={sheetOpen ? '목록 접기' : '목록 펼치기'} onClick={() => setSheetOpen(o => !o)} />

        {form && (
          <PlaceForm key={form.place?.id ?? `new-${form.preset?.kakaoId ?? ''}`} {...form} places={places}
            onSave={savePlace} onCancel={() => setForm(null)} />
        )}
          <div className="panel__body" ref={panelBody} hidden={!!form}>
            <header className="brand">
              <img src="./icons/icon.svg" alt="" width="36" height="36" />
              <div>
                <h1>나의 맛집 지도</h1>
                <p className="muted">가본 곳 {counts.visited} · 가고 싶은 곳 {counts.want}</p>
              </div>
            </header>

            {shared && (
              <SharedNotice shared={shared} places={places} onAdd={addShared} onAddAll={addAllShared}
                onClose={() => setShared(null)} onFocus={s => focusPlace(s, false)} />
            )}
            {backupDue && (
              <BackupNotice daysAgo={lastBackup ? Math.floor((now - lastBackup) / DAY) : null}
                onBackup={exportPlaces} onLater={snoozeBackup} />
            )}

            <SearchBox places={places} onPick={pickSearchResult} onFocus={() => setSheetOpen(true)} />
            <Filters filters={view} setFilters={setFilters} places={places} onNear={onNear} />

            <div className="tools">
              <button type="button" className="btn btn--primary btn--wide" onClick={pickToday} disabled={picking}>
                오늘 뭐 먹지?
              </button>
              <div className="tools__grid">
                <button type="button" className="btn btn--secondary" onClick={() => locateMe(here => { setSheetOpen(false); map?.flyTo(here, 16); })}>내 위치</button>
                <button type="button" className="btn btn--secondary" onClick={() => setStatsOpen(true)}>통계</button>
                <button type="button" className="btn btn--secondary" onClick={() => shareList(shown, '지금 보이는')}>목록 공유</button>
              </div>
              <p className="message" role="status">{message}</p>
            </div>

            <div className="list-head">
              <h2>맛집 {shown.length}곳</h2>
              {shown.length !== places.length && <span className="muted">전체 {places.length}곳 중</span>}
            </div>
            <PlaceList shown={shown} total={places.length} myPos={myPos}
              onFocus={focusPlace} onEdit={p => { focusPlace(p, false); openForm([p.lat, p.lng], p); }}
              onShare={p => shareList([p], `“${p.name}”`)} onDelete={deletePlace} onAgain={visitAgain} />

            <footer className="backup">
              <span className="muted">기록 백업</span>
              <button type="button" className="link-button" onClick={exportPlaces}>내보내기</button>
              <button type="button" className="link-button" onClick={() => importInput.current.click()}>가져오기</button>
              <input ref={importInput} type="file" accept=".json,application/json" hidden onChange={importPlaces} />
            </footer>
          </div>
      </aside>

      <main className="map-wrap">
        <MapView setMap={setMap} places={shown} markerRefs={markerRefs} myPos={myPos} near={filters.near}
          draft={form && !form.place ? form.latlng : null} shared={shared} onMapClick={onMapClick}
          onEdit={p => openForm([p.lat, p.lng], p)} />
      </main>

      <StatsDialog open={statsOpen} places={places} onClose={() => setStatsOpen(false)} onFocusPlace={focusPlace} />
    </div>
  );
}
