// 앱 전체: 상태(맛집 목록·필터·내 위치·폼)를 들고, 왼쪽(휴대폰은 아래 서랍) 패널과 지도를 그린다
import { setPhoto, deletePhoto, movePhoto } from './lib/photos.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ALL_FILTERS, matches, matchesSavedSearch, sortPlaces, pickUnvisited,
  withVisit, tagFromCategory, mergePlaces, findDuplicate, changeVisit, validVisitDate, today,
  changeCollectionMembers, renameCollection, josa
} from './lib/places.js';
import MapView from './components/MapView.jsx';
import MapControls from './components/MapControls.jsx';
import { BrandHeader, Onboarding, TodayPicks } from './components/PanelParts.jsx';
import SearchBox from './components/SearchBox.jsx';
import NearbyRecommendations from './components/NearbyRecommendations.jsx';
import SavedSearch from './components/SavedSearch.jsx';
import { SavedFilters, SavedList } from './components/SavedPlaces.jsx';
import PlaceForm from './components/PlaceForm.jsx';
import StatsDialog from './components/StatsDialog.jsx';
import VisitDialog from './components/VisitDialog.jsx';
import SharePlaceDialog from './components/SharePlaceDialog.jsx';
import CollectionsDialog from './components/CollectionsDialog.jsx';
import SyncControls from './components/SyncControls.jsx';
import { SharedNotice, ShareErrorNotice, BackupNotice } from './components/Notices.jsx';
import { reconcilePlaces } from './lib/placeSync.js';
import { getCurrentLocation } from './lib/nearby.js';
import usePlaceLibrary from './usePlaceLibrary.js';
import useBackup from './hooks/useBackup.js';
import useSharedLink from './hooks/useSharedLink.js';
import useUndoDelete from './hooks/useUndoDelete.js';

const isPhone = () => matchMedia('(max-width: 700px)').matches;

export default function App() {
  const library = usePlaceLibrary();
  const { places, setPlaces } = library;
  const owner = library.account?.id;
  const [filters, setFilters] = useState(ALL_FILTERS);
  const [searchScope, setSearchScope] = useState('kakao');
  const [savedQuery, setSavedQuery] = useState('');
  const [savedTarget, setSavedTarget] = useState(null);
  const [focusDestination, setFocusDestination] = useState(null);
  const [sortOrder, setSortOrder] = useState('default');
  const [selectedCollection, setSelectedCollection] = useState('');
  const [collectionsOpen, setCollectionsOpen] = useState(false);
  const [myPos, setMyPos] = useState(null);           // 내 위치 [위도, 경도]
  const [form, setForm] = useState(null);             // 열린 폼 { latlng, place?, preset? }
  const [addSpot, setAddSpot] = useState(null);       // 지도를 눌러 "여기에 추가할까요?"를 묻는 위치
  const [sheetOpen, setSheetOpen] = useState(false);  // 휴대폰 아래 서랍이 펼쳐졌는지
  const [statsOpen, setStatsOpen] = useState(false);
  const [visitPlaceId, setVisitPlaceId] = useState(null);
  const [sharePlace, setSharePlace] = useState(null);
  const [message, setMessage] = useState('');         // 버튼 아래 안내 한 줄
  const [pickIds, setPickIds] = useState([]);
  const [nearbyMap, setNearbyMap] = useState(null);
  const [map, setMap] = useState(null);
  const [mapBounds, setMapBounds] = useState(null);
  const { shared, adding, closeShared, shareList, addShared, addAllShared, shareError, dismissShareError } =
    useSharedLink({ map, owner, setPlaces, setMessage, setSheetOpen });
  const backup = useBackup({ places, setPlaces, owner, setMessage });
  const importInput = useRef(null);
  const panelBody = useRef(null);
  const panel = useRef(null);
  const { removed, deletePlace, undoDelete, clearRemoved } =
    useUndoDelete({ places, setPlaces, setMessage, onRestore: place => revealSavedPlace(place) });
  const framedLibrary = useRef(null);

  useEffect(() => {
    setForm(null);
    setVisitPlaceId(null);
    setSharePlace(null);
    setSavedQuery('');
    setSavedTarget(null);
    setFocusDestination(null);
    setPickIds([]);
    setNearbyMap(null);
    setFilters(ALL_FILTERS);
    setSelectedCollection('');
    setCollectionsOpen(false);
    setMapBounds(null);
    clearRemoved();
  }, [owner]);

  useEffect(() => {
    if (!sheetOpen && isPhone()) panel.current?.scrollTo(0, 0);
  }, [sheetOpen]);

  useEffect(() => {
    if (!focusDestination) return;
    document.getElementById(focusDestination)?.focus();
    setFocusDestination(null);
  }, [focusDestination]);

  // 처음 열 때 한 번만 패널이 살짝 떠오르며 나타난다 (움직임 줄이기 설정이면 생략)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    panelBody.current?.animate(
      [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }],
      { duration: 640, easing: 'cubic-bezier(.22,1,.36,1)' }
    );
  }, []);

  // 처음 받은 계정 기록도 지도에 들어오게 맞춘다.
  useEffect(() => {
    if (!map || !places.length || (framedLibrary.current?.map === map && framedLibrary.current.owner === owner)) return;
    framedLibrary.current = { map, owner };
    if (nearbyMap || shared || location.hash.startsWith('#share=')) return;
    map.fitPositions(places.map(p => [p.lat, p.lng]), { minLevel: 5 });
  }, [map, owner, places, shared, nearbyMap]);

  const mapAreaOnly = !!mapBounds;
  useEffect(() => {
    if (!map || !mapAreaOnly) return;
    function refreshBounds() { setMapBounds(current => current && map.getBounds()); }
    return map.onIdle(refreshBounds);
  }, [map, mapAreaOnly]);

  // 고른 음식 종류의 맛집이 다 지워졌으면 그 필터는 "모든 종류"로 본다
  const tagInUse = filters.tag === 'all' || places.some(p => p.tag === filters.tag);
  const view = { ...filters, tag: tagInUse ? filters.tag : 'all', myPos };
  const activeQuery = searchScope === 'saved' ? savedQuery : '';
  const collections = [...new Set(places.flatMap(p => p.collections || []))].sort((a, b) => a.localeCompare(b, 'ko'));
  const collection = collections.includes(selectedCollection) ? selectedCollection : '';
  const collectionPlaces = collection ? places.filter(p => p.collections?.includes(collection)) : places;
  const order = sortOrder === 'default' && filters.near ? 'distance' : sortOrder;
  const shown = sortPlaces(collectionPlaces.filter(p => matches(p, view) && matchesSavedSearch(p, activeQuery)
    && (!mapBounds || mapBounds.contains([p.lat, p.lng]))), order, myPos);
  const picks = pickIds.map(id => shown.find(p => p.id === id && p.status === 'want')).filter(Boolean);
  const visiblePickIds = new Set(picks.map(p => p.id));
  const visitPlace = places.find(p => p.id === visitPlaceId);
  const nearbyMarkers = nearbyMap?.results.map(result => ({
    result, source: nearbyMap.source,
    saved: places.find(place => place.kakaoId && String(place.kakaoId) === String(result.id))
  })) || [];

  // 지도에서 가게로 이동하고 말풍선을 연다. 휴대폰이면 서랍을 접어 지도가 보이게 한다
  const focusPlace = useCallback((p, openPopup = true) => {
    setSheetOpen(false);
    setAddSpot(null);
    const result = openPopup && nearbyMap?.results.find(item => String(item.id) === String(p.kakaoId));
    map?.moveTo(result ? [Number(result.y), Number(result.x)] : [p.lat, p.lng], 4);
    if (openPopup) map?.openPlace(p.id);
  }, [map, nearbyMap]);

  useEffect(() => {
    if (!savedTarget) return;
    const place = shown.find(p => p.id === savedTarget.id);
    if (!place) return;
    if (savedTarget.view === 'map') {
      if (!map) return;
      focusPlace(place);
    } else {
      const card = document.getElementById(`saved-place-${place.id}`);
      if (!card) return;
      card.querySelector('.place__main')?.focus();
    }
    setSavedTarget(null);
  }, [savedTarget, shown, map, focusPlace]);

  // ───── 추가·수정 ─────
  function openForm(latlng, place = null, preset = null) {
    setAddSpot(null);
    map?.closePopup();
    setForm({ latlng, place, preset,
      initialCollections: place?.collections || (!place && collection ? [collection] : []) });
    setSheetOpen(true);
  }
  function onMapClick(latlng) {
    if (form?.moving) finishMovingPin(latlng);
    else if (form && !form.place) setForm({ ...form, latlng });
    else if (!form) setAddSpot(latlng);
  }
  function movePin() {
    map?.closePopup();
    setForm(current => ({ ...current, moving: true }));
    setSheetOpen(false);
  }
  function finishMovingPin(latlng) {
    setForm(current => current && ({ ...current, latlng: latlng || current.latlng, moving: false }));
    setSheetOpen(true);
  }
  function useKakaoPosition(result) {
    const latlng = [Number(result.y), Number(result.x)];
    if (!latlng.every(Number.isFinite)) return;
    setForm(current => current && ({ ...current, latlng, preset: { ...current.preset, kakaoId: result.id } }));
    map?.moveTo(latlng, 3);
  }
  function savePlace(data, photo) {
    let saved;
    if (form.place) {
      const current = places.find(p => p.id === form.place.id);
      if (!current) {
        setForm(null);
        return setMessage('다른 기기에서 이 맛집을 삭제했어요.');
      }
      saved = { ...form.place, ...data, lat: form.latlng[0], lng: form.latlng[1],
        kakaoId: form.preset?.kakaoId ?? form.place.kakaoId };
      [saved] = reconcilePlaces([form.place], [saved], [current]);
      setPlaces(ps => ps.map(p => (p.id === saved.id ? saved : p)));
    } else {
      saved = { id: crypto.randomUUID(), ...data, lat: form.latlng[0], lng: form.latlng[1], kakaoId: form.preset?.kakaoId };
      setPlaces(ps => [...ps, saved]);
    }
    // 사진은 맛집 목록과 따로 이 기기(IndexedDB)에 저장한다
    if (photo !== undefined) {
      (photo ? setPhoto(saved.id, photo) : deletePhoto(saved.id))
        .catch(() => setMessage('사진을 저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.'));
    }
    revealSavedPlace(saved);
    setForm(null);
  }
  function revealSavedPlace(saved) {
    if (!matches(saved, view)) setFilters(ALL_FILTERS);
    if (!matchesSavedSearch(saved, activeQuery)) setSavedQuery('');
    if (collection && !saved.collections?.includes(collection)) setSelectedCollection('');
    if (mapBounds && !mapBounds.contains([saved.lat, saved.lng])) setMapBounds(null);
  }
  function mergePlace(target, incoming, photo) {
    const sourceId = form.place?.id;
    const current = places.find(p => p.id === sourceId);
    if (form.place && !current) {
      setForm(null);
      return setMessage('다른 기기에서 이 맛집을 삭제했어요.');
    }
    const [source] = current ? reconcilePlaces([form.place], [incoming], [current]) : [incoming];
    const merged = mergePlaces(target, source);
    setPlaces(ps => ps.filter(p => sourceId === undefined || p.id !== sourceId)
      .map(p => p.id === target.id ? merged : p));
    // 사진: 폼에서 새로 골랐으면 합쳐진 가게 사진으로 쓰고, "사진 빼기"면 원래 가게 사진만 지운다.
    // 손대지 않았으면 원래 가게 사진을 합쳐진 가게로 옮긴다 (합쳐진 가게 사진이 이미 있으면 그쪽을 남긴다)
    const photoFailed = () => setMessage('사진을 저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.');
    if (photo) setPhoto(target.id, photo).catch(photoFailed);
    if (photo !== undefined) {
      if (sourceId !== undefined) deletePhoto(sourceId).catch(() => {});
    } else if (sourceId !== undefined) {
      movePhoto(sourceId, target.id).catch(photoFailed);
    }
    revealSavedPlace(merged);
    setForm(null);
    setMessage(`“${merged.name}” 기록을 합쳤어요.`);
  }
  function visitAgain(p) {
    setPlaces(ps => ps.map(x => (x.id === p.id ? withVisit(x) : x)));
  }
  function editVisit(previous, day, note) {
    if (day && (!validVisitDate(day) || day > today())) return '방문 가능한 날짜를 선택해 주세요.';
    let error = '맛집이 삭제됐어요.';
    setPlaces(current => current.map(place => {
      if (place.id !== visitPlaceId) return place;
      const next = changeVisit(place, previous, day, note);
      error = next ? '' : '이미 기록한 날짜이거나 방문 내역이 변경됐어요.';
      return next || place;
    }));
    return error;
  }

  function editCollectionMembers(ids, name, add) {
    let count = 0;
    setPlaces(current => {
      const changed = new Set(current.filter(place => ids.has(place.id)
        && Boolean(place.collections?.includes(name)) !== add).map(place => place.id));
      count = changed.size;
      return count ? changeCollectionMembers(current, changed, name, add) : current;
    });
    return count;
  }

  function renamePlaceCollection(previous, next) {
    let renamed = false;
    setPlaces(current => {
      if (current.some(place => place.collections?.includes(next))) return current;
      renamed = true;
      return renameCollection(current, previous, next);
    });
    if (renamed && collection === previous) setSelectedCollection(next);
    return renamed;
  }
  function pickSearchResult(r) {
    const latlng = [Number(r.y), Number(r.x)];
    map?.moveTo(latlng, 3);
    openForm(latlng, null, { name: r.place_name, kakaoId: r.id, tag: tagFromCategory(r.category_name) });
  }

  function openSavedResult(place, view) {
    revealSavedPlace(place);
    if (view === 'list') {
      setSavedQuery('');
      setSearchScope('saved');
      setSheetOpen(true);
    }
    setSavedTarget({ id: place.id, view });
  }

  function quickSave(r) {
    const saved = {
      id: crypto.randomUUID(), name: r.place_name, status: 'want', memo: '',
      lat: Number(r.y), lng: Number(r.x), kakaoId: r.id, tag: tagFromCategory(r.category_name),
      collections: collection ? [collection] : undefined
    };
    if (!Number.isFinite(saved.lat) || !Number.isFinite(saved.lng)) return;
    let duplicate;
    setPlaces(current => {
      duplicate = findDuplicate(saved, current);
      return duplicate ? current : [...current, saved];
    });
    if (duplicate) {
      map?.moveTo([saved.lat, saved.lng], 3);
      return openForm([saved.lat, saved.lng], null, {
        name: saved.name, kakaoId: saved.kakaoId, tag: saved.tag, status: 'want'
      });
    }
    revealSavedPlace(saved);
    setMessage(`“${saved.name}”${josa(saved.name, '을', '를')} 가고 싶은 곳에 저장했어요.`);
    return true;
  }

  // ───── 내 위치·거리 필터 ─────
  async function locateMe(onFound) {
    setMessage('위치를 찾는 중…');
    let here;
    try {
      here = await getCurrentLocation();
    } catch (error) {
      setMessage(error.message);
      return;
    }
    setMyPos(here);
    setMessage('');
    onFound(here);
  }
  function applyNear(meters, here = myPos) {
    setFilters(f => ({ ...f, near: meters }));
    if (meters && here) map?.fitRadius(here, meters);
  }
  function onNear(meters) {
    if (meters && !myPos) locateMe(here => applyNear(meters, here));
    else applyNear(meters);
  }

  function changeSort(order) {
    setSortOrder(order);
    if (order === 'distance' && !myPos) locateMe(() => {});
  }
  function toggleMapArea() {
    if (map) setMapBounds(current => current ? null : map.getBounds());
  }

  // ───── 오늘 뭐 먹지? ─────
  function pickToday() {
    const candidates = pickUnvisited(shown);
    setPickIds(candidates.map(p => p.id));
    setMessage('');
    setSheetOpen(true);
  }

  function findPlaceForRecommendation() {
    setPickIds([]);
    setMessage('');
    setSheetOpen(true);
    if (searchScope === 'kakao') {
      document.getElementById('searchInput')?.focus();
    } else {
      setSearchScope('kakao');
      setFocusDestination('searchInput');
    }
  }

  function showWishlist() {
    setPickIds([]);
    setMessage('');
    setFilters({ ...ALL_FILTERS, status: 'want' });
    setSelectedCollection('');
    setMapBounds(null);
    setSavedQuery('');
    setSearchScope('saved');
    setSheetOpen(true);
    setFocusDestination('saved-list-title');
  }

  function showPicksOnMap() {
    map?.closePopup();
    setSheetOpen(false);
    setAddSpot(null);
    map?.fitPositions(picks.map(p => [p.lat, p.lng]), { minLevel: 4 });
  }

  function showNearbyOnMap(results, source) {
    if (!map || !results.length) return;
    map.closePopup();
    setAddSpot(null);
    setNearbyMap({ results, source });
    setSheetOpen(false);
    map.fitPositions(results.map(result => [Number(result.y), Number(result.x)]), {
      minLevel: results.length > 1 ? 2 : 4, top: isPhone() ? 96 : 136
    });
  }

  const counts = { visited: places.filter(p => p.status === 'visited').length, want: places.filter(p => p.status === 'want').length };
  const canRecommend = shown.some(place => place.status === 'want');
  const recommendation = canRecommend
    ? { label: '오늘 뭐 먹지?', help: '현재 목록의 가고 싶은 곳에서 추천해요.', action: pickToday }
    : counts.want
      ? { label: '가고 싶은 곳 보기', help: '현재 필터에 맞는 가고 싶은 곳이 없어요.', action: showWishlist }
      : {
        label: places.length ? '가고 싶은 곳 찾기' : '첫 맛집 찾기',
        help: '가고 싶은 곳을 저장하면 여기서 추천해요.',
        action: findPlaceForRecommendation
      };
  const filtersActive = filters.status !== 'all' || view.tag !== 'all' || filters.near > 0 || mapAreaOnly || !!collection;
  const filterPanel = places.length > 0 && (
    <SavedFilters active={filtersActive} view={view} setFilters={setFilters} places={places} onNear={onNear}
      mapReady={!!map} mapAreaOnly={mapAreaOnly} onToggleMapArea={toggleMapArea}
      collections={collections} collection={collection} onCollection={setSelectedCollection}
      onManageCollections={() => setCollectionsOpen(true)}
      onShareCollection={() => shareList(collectionPlaces, `“${collection}”`)} />
  );
  const savedList = (
    <SavedList shown={shown} total={places.length} sortOrder={sortOrder} onSort={changeSort} listProps={{
      myPos, searching: !!activeQuery.trim(), onFocus: focusPlace,
      onEdit: p => { focusPlace(p, false); openForm([p.lat, p.lng], p); },
      onShare: setSharePlace, onDelete: deletePlace, onAgain: visitAgain,
      onVisits: p => setVisitPlaceId(p.id)
    }} />
  );

  return (
    <div className="app">
      <aside ref={panel} className={`panel${sheetOpen ? ' is-open' : ''}${form?.moving ? ' panel--map-pick' : ''}`} aria-label="맛집 목록과 도구">
        <button type="button" className="panel__handle" aria-expanded={sheetOpen}
          onClick={() => setSheetOpen(o => !o)}>
          {sheetOpen ? '목록 접기' : '목록 펼치기'}
        </button>

        {form && (
          <PlaceForm key={form.place?.id ?? `new-${form.preset?.kakaoId ?? ''}`} {...form} places={places} collections={collections}
            onSave={savePlace} onMerge={mergePlace} onCancel={() => setForm(null)} onMovePin={movePin}
            onKakaoPosition={useKakaoPosition} />
        )}
          <div className="panel__body" ref={panelBody} hidden={!!form}>
            <BrandHeader counts={counts} />

            {shareError && <ShareErrorNotice message={shareError} onClose={dismissShareError} />}
            {shared && (
              <SharedNotice shared={shared} places={places} adding={adding} mapReady={!!map} onAdd={addShared} onAddAll={addAllShared}
                onClose={closeShared} onFocus={(place, index) => {
                  focusPlace(place, false);
                  map.openSharedPlace(index);
                }} />
            )}
            <SavedSearch scope={searchScope} onScope={scope => { setSearchScope(scope); setSheetOpen(true); }}
              query={savedQuery} onQuery={setSavedQuery}
              onFocus={() => setSheetOpen(true)}>
              <SearchBox places={places} onPick={pickSearchResult} onQuickSave={quickSave}
                onOpenSaved={openSavedResult} onFocus={() => setSheetOpen(true)} />
            </SavedSearch>
            {searchScope === 'saved' ? (
              <>
                {filterPanel}
                {savedList}
              </>
            ) : null}

            {places.length === 0 && searchScope === 'kakao' && <Onboarding />}

            <section className="tools" aria-label="맛집 찾기와 추천">
              <NearbyRecommendations key={owner ?? 'local'} places={places} onOpen={() => setSheetOpen(true)} onPosition={setMyPos}
                onPick={pickSearchResult} onQuickSave={quickSave} onOpenSaved={openSavedResult}
                onShowMap={showNearbyOnMap} onClearMap={() => setNearbyMap(null)}
                getMapCenter={() => map?.getCenter()} />

              {places.length > 0 && <div className="wishlist-tool">
                <div>
                  <h2 className="wishlist-tool__title">저장한 맛집 추천</h2>
                  <p id="recommendation-help" className="muted">{recommendation.help}</p>
                </div>
                <button type="button" className="btn btn--secondary" aria-describedby="recommendation-help"
                  onClick={recommendation.action}>
                  {recommendation.label}
                </button>
              </div>}
              {picks.length > 0 && <TodayPicks picks={picks} myPos={myPos} onFocus={focusPlace} onShowMap={showPicksOnMap} />}
            </section>

            {searchScope === 'kakao' && places.length > 0 && (
              <>
                {filterPanel}
                {savedList}
              </>
            )}

            {places.length > 0 && (
              <div className="tools__grid" role="group" aria-label="목록 도구">
                <button type="button" className="btn btn--secondary" onClick={() => setStatsOpen(true)}>통계</button>
                <button type="button" className="btn btn--secondary" disabled={!shown.length}
                  onClick={() => shareList(shown, '지금 보이는')}>목록 공유</button>
              </div>
            )}
            <p className="message" role="status">{message}</p>

            {backup.backupDue && (
              <BackupNotice daysAgo={backup.daysAgo} onBackup={backup.exportPlaces} onLater={backup.snoozeBackup} />
            )}
            <SyncControls {...library} />
            <footer className="backup">
              {/* 처음 쓰는 사람에게 "백업·내보내기"는 낯설다: 0곳이면 예전 기록을 불러오는 길만 보여 준다 */}
              <span className="muted">{places.length ? '기록 파일' : '다른 기기에서 쓰던 기록이 있나요?'}</span>
              {places.length > 0 && <button type="button" className="link-button" onClick={backup.exportPlaces}>파일로 저장</button>}
              <button type="button" className="link-button" onClick={() => importInput.current.click()}>파일 불러오기</button>
              <input ref={importInput} type="file" accept=".json,application/json" hidden onChange={backup.importPlaces} />
            </footer>
          </div>
      </aside>

      <main className="map-wrap" aria-label="맛집 지도">
        <MapView setMap={setMap} places={shown} pickIds={visiblePickIds} myPos={myPos} near={filters.near}
          draft={form?.latlng} addSpot={addSpot} onAddHere={latlng => openForm(latlng)}
          onCancelAdd={() => setAddSpot(null)} shared={shared} nearby={nearbyMarkers} onMapClick={onMapClick} onNearbySave={quickSave}
          onEdit={p => openForm([p.lat, p.lng], p)} />
        <MapControls moving={!!form?.moving} sheetOpen={sheetOpen} hasPlaces={places.length > 0}
          mapReady={!!map} mapAreaOnly={mapAreaOnly} nearbyCount={nearbyMarkers.length} nearbySource={nearbyMap?.source}
          onLocate={() => locateMe(here => { setSheetOpen(false); map?.moveTo(here, 4); })}
          onToggleMapArea={toggleMapArea} onHideNearby={() => setNearbyMap(null)}
          onPlaceAtCenter={() => {
            const center = map?.getCenter();
            if (center) finishMovingPin(center);
          }}
          onFinishMoving={finishMovingPin} />
      </main>

      <StatsDialog open={statsOpen} places={places} onClose={() => setStatsOpen(false)} onFocusPlace={focusPlace} />
      {visitPlace && <VisitDialog key={visitPlace.id} place={visitPlace} onChange={editVisit} onClose={() => setVisitPlaceId(null)} />}
      {sharePlace && <SharePlaceDialog place={sharePlace} onClose={() => setSharePlace(null)} />}
      {collectionsOpen && (
        <CollectionsDialog places={places} collections={collections} initialCollection={collection}
          onChange={editCollectionMembers} onRename={renamePlaceCollection} onClose={() => setCollectionsOpen(false)} />
      )}
      {removed && (
        <div className="undo-notice">
          <p role="status">“{removed.place.name}”{josa(removed.place.name, '을', '를')} 삭제했어요.</p>
          <button type="button" className="btn btn--secondary" onClick={undoDelete}>되돌리기</button>
          <button type="button" className="tool tool--icon" aria-label="삭제 알림 닫기" onClick={clearRemoved}>✕</button>
        </div>
      )}
    </div>
  );
}
