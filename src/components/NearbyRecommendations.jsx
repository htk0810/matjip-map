import { useState } from 'react';
import { findNearbyFood, getCurrentLocation } from '../lib/nearby.js';
import { SearchResults } from './SearchBox.jsx';

export default function NearbyRecommendations({ places, onOpen, onPosition, onPick, onQuickSave, onOpenSaved, onShowMap, onClearMap, getMapCenter }) {
  const [state, setState] = useState(null);
  const busy = state?.busy;

  async function recommend() {
    onOpen();
    onClearMap();
    setState({ busy: true, message: '현재 위치를 찾는 중…' });
    let center;
    try {
      center = await getCurrentLocation();
    } catch (error) {
      setState({ message: error.message, canUseMap: true });
      return;
    }
    onPosition(center);
    await searchAround(center, 'location');
  }

  function recommendFromMap() {
    const center = getMapCenter();
    if (!center) {
      setState({ message: '지도가 열리면 다시 눌러 주세요.', canUseMap: true });
      return;
    }
    onClearMap();
    searchAround(center, 'map');
  }

  async function searchAround(center, source) {
    const canUseMap = source === 'map';
    const origin = canUseMap ? '지도 중심' : '내 위치';
    setState({ busy: true, message: '가까운 가게를 찾는 중…' });
    try {
      const { results, partial } = await findNearbyFood(center);
      let message = results.length ? `${origin} 1km 안 · 가까운 순 ${results.length}곳` : `${origin} 1km 안에 음식점이나 카페를 찾지 못했어요.`;
      if (partial) message = results.length
        ? `${message}. 일부 장소를 불러오지 못했어요.`
        : '일부 장소를 불러오지 못했어요. 다시 시도해 주세요.';
      setState({ results, message, canUseMap, source });
    } catch {
      setState({ message: '주변 맛집을 불러오지 못했어요. 인터넷 연결을 확인한 뒤 다시 눌러 주세요.', canUseMap, source });
    }
  }

  return (
    <div className="nearby-tools">
      <button type="button" className="btn btn--secondary btn--wide nearby-button" disabled={busy}
        aria-describedby="nearby-radius" aria-expanded={!!state} aria-controls="nearby-results" onClick={recommend}>
        <span>{state?.source === 'map' ? '내 위치로 찾기' : state?.results?.length ? '주변 맛집 다시 찾기' : '주변 맛집 추천'}</span>
        <span id="nearby-radius" className="nearby-button__range" aria-hidden="true">반경 1km</span>
      </button>
      <section className="notice" id="nearby-results" aria-label="내 주변 음식점·카페" hidden={!state}>
        <div className="search__status">
          <p className="muted" role="status">{state?.message}</p>
          {!busy && <button type="button" className="link-button" onClick={() => {
            setState(null);
            onClearMap();
          }}>닫기</button>}
        </div>
        {state?.canUseMap && (
          <>
            {!state.source && <p className="muted">지도를 원하는 동네로 옮긴 뒤 검색할 수도 있어요.</p>}
            <button type="button" className="btn btn--secondary" onClick={recommendFromMap}>지도 중심으로 찾기</button>
          </>
        )}
        {state?.results?.length > 0 && (
          <>
            <button type="button" className="btn btn--secondary" onClick={() => onShowMap(state.results, state.source)}>
              주변 추천 지도에서 모아 보기
            </button>
            <SearchResults results={state.results} places={places} onPick={onPick}
              onQuickSave={onQuickSave} onOpenSaved={onOpenSaved} />
          </>
        )}
      </section>
    </div>
  );
}
