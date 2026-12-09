import { useState } from 'react';
import { findNearbyFood, getCurrentLocation } from '../lib/nearby.js';
import { SearchResults } from './SearchBox.jsx';

export default function NearbyRecommendations({ places, onPosition, onPick, onQuickSave, onOpenSaved }) {
  const [state, setState] = useState(null);
  const busy = state?.busy;

  async function recommend() {
    setState({ busy: true, message: '현재 위치를 찾는 중…' });
    let center;
    try {
      center = await getCurrentLocation();
    } catch (error) {
      setState({ message: error.message });
      return;
    }
    onPosition(center);
    setState({ busy: true, message: '가까운 가게를 찾는 중…' });
    try {
      const { results, partial } = await findNearbyFood(center);
      let message = results.length ? `내 위치 1km 안 · 가까운 순 ${results.length}곳` : '1km 안에 음식점이나 카페를 찾지 못했어요.';
      if (partial) message = results.length
        ? `${message}. 일부 장소를 불러오지 못했어요.`
        : '일부 장소를 불러오지 못했어요. 다시 시도해 주세요.';
      setState({ results, message });
    } catch {
      setState({ message: '주변 맛집을 불러오지 못했어요. 인터넷 연결을 확인한 뒤 다시 눌러 주세요.' });
    }
  }

  return (
    <div className="nearby-tools">
      <button type="button" className="btn btn--secondary btn--wide" disabled={busy}
        aria-expanded={!!state} aria-controls="nearby-results" onClick={recommend}>
        {state?.results?.length ? '주변 맛집 다시 찾기' : '주변 맛집 추천'}
      </button>
      <section className="notice" id="nearby-results" aria-label="내 주변 음식점·카페" hidden={!state}>
        <div className="search__status">
          <p className="muted" role="status">{state?.message}</p>
          {!busy && <button type="button" className="link-button" onClick={() => setState(null)}>닫기</button>}
        </div>
        {state?.results?.length > 0 && (
          <SearchResults results={state.results} places={places} onPick={onPick}
            onQuickSave={onQuickSave} onOpenSaved={onOpenSaved} />
        )}
      </section>
    </div>
  );
}
