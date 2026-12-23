// 앱 전체: 상태(맛집 목록·필터·내 위치·폼)를 들고, 왼쪽(휴대폰은 아래 서랍) 패널과 지도를 그린다
import { useCallback, useEffect, useRef, useState } from 'react';
import { ALL_FILTERS, matches, matchesSavedSearch, pickUnvisited, josa } from './lib/places.js';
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
import { SharedNotice, ShareErrorNotice, BackupNotice, StaleWantsNotice } from './components/Notices.jsx';
import { placeView } from './lib/placeView.js';
import { track } from './lib/metrics.js';
import usePlaceLibrary from './usePlaceLibrary.js';
import useBackup from './hooks/useBackup.js';
import useSharedLink from './hooks/useSharedLink.js';
import useUndoDelete from './hooks/useUndoDelete.js';
import usePlaceEdits from './hooks/usePlaceEdits.js';
import usePlaceForm from './hooks/usePlaceForm.js';
import useMyLocation from './hooks/useMyLocation.js';
import useStaleWants from './hooks/useStaleWants.js';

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
  const [sheetOpen, setSheetOpen] = useState(false);  // 휴대폰 아래 서랍이 펼쳐졌는지
  const [statsOpen, setStatsOpen] = useState(false);
  const [visitPlaceId, setVisitPlaceId] = useState(null);
  const [sharePlace, setSharePlace] = useState(null);
  const [message, setMessage] = useState('');         // 버튼 아래 안내 한 줄
  const [pickIds, setPickIds] = useState([]);
  const [nearbyMap, setNearbyMap] = useState(null);
  const [map, setMap] = useState(null);
  const [mapBounds, setMapBounds] = useState(null);
  const { myPos, setMyPos, locateMe, onNear } = useMyLocation({ map, setMessage, setFilters });
  const { shared, adding, closeShared, shareList, addShared, addAllShared, shareError, dismissShareError } =
    useSharedLink({ map, owner, setPlaces, setMessage, setSheetOpen });
  const backup = useBackup({ places, setPlaces, owner, setMessage });
  const importInput = useRef(null);
  const panelBody = useRef(null);
  const panel = useRef(null);
  const { removed, deletePlace, undoDelete, clearRemoved } =
    useUndoDelete({ places, setPlaces, setMessage, onRestore: place => revealSavedPlace(place) });
  const framedLibrary = useRef(null);
  const staleWants = useStaleWants({ places, setPlaces, deletePlace, setMessage });

  useEffect(() => {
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

  useEffect(() => { track('visit'); }, []);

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

  const { view, activeQuery, collections, collection, collectionPlaces, shown } = placeView({
    places, filters, myPos, searchScope, savedQuery, selectedCollection, sortOrder, mapBounds
  });
  const { visitAgain, editVisit, editCollectionMembers, renamePlaceCollection } =
    usePlaceEdits({ setPlaces, visitPlaceId, collection, setSelectedCollection });

  // 방금 저장·복원한 맛집이 지금 필터·검색·모음·지도 범위에 가려지면 그 조건을 풀어 보이게 한다
  function revealSavedPlace(saved) {
    if (!matches(saved, view)) setFilters(ALL_FILTERS);
    if (!matchesSavedSearch(saved, activeQuery)) setSavedQuery('');
    if (collection && !saved.collections?.includes(collection)) setSelectedCollection('');
    if (mapBounds && !mapBounds.contains([saved.lat, saved.lng])) setMapBounds(null);
  }
  const {
    form, setForm, addSpot, setAddSpot, openForm, onMapClick, movePin, finishMovingPin,
    applyKakaoPosition, savePlace, mergePlace, pickSearchResult, quickSave
  } = usePlaceForm({ places, setPlaces, map, owner, collection, setMessage, setSheetOpen, revealSavedPlace });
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

  // ───── 검색 결과·정렬 ─────
  function openSavedResult(place, view) {
    revealSavedPlace(place);
    if (view === 'list') {
      setSavedQuery('');
      setSearchScope('saved');
      setSheetOpen(true);
    }
    setSavedTarget({ id: place.id, view });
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
            onKakaoPosition={applyKakaoPosition} />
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
            {staleWants.stale.length > 0 && (
              <StaleWantsNotice places={staleWants.stale} onFocus={focusPlace} onWent={staleWants.markWentThere}
                onNotInterested={staleWants.notInterested} onLater={staleWants.later} />
            )}
            <SavedSearch scope={searchScope} onScope={scope => { setSearchScope(scope); setSheetOpen(true); }}
              query={savedQuery} onQuery={setSavedQuery}
              onFocus={() => setSheetOpen(true)}>
              <SearchBox places={places} onPick={pickSearchResult} onQuickSave={quickSave}
                onOpenSaved={openSavedResult} onFocus={() => setSheetOpen(true)} readShareTarget />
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
            <p className="muted metrics-note">서비스 개선을 위해 방문·검색·저장 같은 이용 단계만 익명으로 세요. 이름, 이메일, 위치, 검색어는 보내지 않아요.</p>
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
