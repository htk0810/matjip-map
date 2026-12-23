// 가게 검색: 카카오 장소 검색으로 찾고, 결과를 누르면 onPick(결과).
// 지도 앱에서 복사한 공유 문구를 붙여 넣으면 가게 이름만 뽑아 바로 검색한다
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { track } from '../lib/metrics.js';
import { findDuplicate, formatDistance, groupKakaoResults, tagFromCategory, TAG_ICONS } from '../lib/places.js';
import { parsePastedPlace, rankByAddress, SHARE_PARAMS, sharedTargetText } from '../lib/pastedPlace.js';

// 카카오 분류 "음식점 > 카페 > 커피전문점 > 스타벅스"에서 세 번째 칸(없으면 그 앞)만 보여 준다.
// 마지막 칸은 체인 이름일 때가 많아 가게 이름과 겹친다
const lastCategory = category => {
  const parts = (category || '').split('>').map(part => part.trim()).filter(Boolean);
  return parts[2] || parts[1] || parts[0] || '';
};

export function SearchResults({ results, places, onPick, onQuickSave, onOpenSaved }) {
  const list = useRef(null);
  const focusAfterSave = useRef(null);
  useLayoutEffect(() => {
    const id = focusAfterSave.current;
    if (id == null) return;
    focusAfterSave.current = null;
    list.current.querySelector(`[data-saved-result="${CSS.escape(id)}"]`)?.focus();
  }, [places]);

  return (
    <ul className="results" ref={list}>
      {results.map(result => {
        const match = onOpenSaved && findDuplicate({
          name: result.place_name, kakaoId: result.id, lat: Number(result.y), lng: Number(result.x)
        }, places);
        const saved = match?.kakaoId && String(match.kakaoId) === String(result.id) ? match : null;
        return (
          <li key={result.id} className="search-result">
            <button type="button" className="result" onClick={() => saved ? onOpenSaved(saved, 'map') : onPick(result)}
              data-saved-result={saved ? result.id : undefined}
              aria-label={saved ? `${result.place_name} 지도에서 보기` : undefined}>
              <span className="result__icon" aria-hidden="true">{TAG_ICONS[tagFromCategory(result.category_name)] || '📍'}</span>
              <span className="result__text">
                <span className="result__name">
                  {result.place_name}
                  {saved && <span className="badge badge--saved">저장됨</span>}
                </span>
                <span className="result__meta">
                  {[lastCategory(result.category_name), result.distanceMeters != null && formatDistance(result.distanceMeters)].filter(Boolean).join(' · ')}
                </span>
                <span className="result__addr">{result.road_address_name || result.address_name}</span>
                {saved && <span className="result__map-link">지도에서 보기</span>}
              </span>
            </button>
            {saved ? (
              <button type="button" className="tool search-result__save" onClick={() => onOpenSaved(saved, 'list')}
                aria-label={`${result.place_name} 내 맛집에서 보기`}>목록에서 보기</button>
            ) : onQuickSave && (
              <button type="button" className="tool search-result__save search-result__save--add" onClick={event => {
                const savedNow = onQuickSave(result);
                if (savedNow && event.detail === 0) focusAfterSave.current = String(result.id);
              }}
                aria-label={`${result.place_name} ${match ? '중복 확인' : '가고 싶은 곳에 저장'}`}>
                {match ? '확인' : '저장'}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// readShareTarget: 안드로이드 공유 목록으로 열렸을 때 주소의 공유 문구를 읽을 검색창(앱의 메인 검색창 하나만)
export default function SearchBox({ places = [], onPick, onQuickSave, onOpenSaved, onFocus, inputId = 'searchInput', readShareTarget = false }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState('');
  const request = useRef(0);

  function search(ev) {
    ev.preventDefault();
    runSearch(query.trim());
  }

  // 공유 문구면 기본 붙여넣기를 막고(한 줄 입력칸에 여러 줄이 이어 붙어 버린다) 이름만 넣어 바로 검색한다
  function onPaste(ev) {
    const pasted = parsePastedPlace(ev.clipboardData?.getData('text'));
    if (!pasted) return;
    ev.preventDefault();
    searchPasted(pasted);
  }

  function searchPasted(pasted) {
    clear();
    if (pasted.linkOnly) {
      setQuery('');
      setStatus('링크만으로는 가게를 알 수 없어요. 지도 앱의 공유 문구를 통째로 붙여 넣거나 가게 이름을 입력해 주세요.');
      return;
    }
    setQuery(pasted.query);
    runSearch(pasted.query, pasted);
  }

  // 공유 목록으로 열렸으면 한 번만 읽고 주소에서 공유 값을 지운다(새로고침해도 다시 검색되지 않게).
  // 앱 이름표 없이 가게 이름 한 줄만 온 경우도 있어서, 공유 문구로 읽히지 않으면 그 글을 그대로 검색한다
  useEffect(() => {
    if (!readShareTarget) return;
    const text = sharedTargetText(location.search);
    if (!text) return;
    const params = new URLSearchParams(location.search);
    SHARE_PARAMS.forEach(key => params.delete(key));
    const rest = params.toString();
    history.replaceState(history.state, '', location.pathname + (rest ? `?${rest}` : '') + location.hash);
    const plain = text.slice(0, 60);
    searchPasted(parsePastedPlace(text) || { name: plain, address: '', query: plain });
    onFocus?.();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // pasted: 붙여 넣은 공유 문구에서 뽑은 { name, address }. 있으면 같은 주소의 결과를 앞으로 올린다
  function runSearch(q, pasted = null) {
    if (!q) return;
    const kakao = window.kakao;
    if (!kakao?.maps) {
      setStatus('검색 기능을 불러오지 못했어요. 인터넷 연결이나 접속 주소를 확인해 주세요.');
      return;
    }
    track('search');
    const searchId = ++request.current;
    setStatus('검색 중…');
    setResults([]);
    // SDK를 autoload=false로 불렀으므로 처음 한 번 load를 거친 뒤에 검색한다
    kakao.maps.load(() => {
      new kakao.maps.services.Places().keywordSearch(q, (found, st) => {
        if (searchId !== request.current) return;
        if (st === kakao.maps.services.Status.ZERO_RESULT) {
          return setStatus(pasted ? `“${q}” 검색 결과가 없어요. 가게 이름만 남기고 다시 검색해 보세요.` : '검색 결과가 없어요.');
        }
        if (st !== kakao.maps.services.Status.OK) return setStatus('검색 중 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.');
        setStatus(pasted ? `공유 문구로 ${found.length}곳을 찾았어요.` : `${found.length}곳을 찾았어요.`);
        setResults(pasted ? rankByAddress(found, pasted.address) : found);
      });
    });
  }

  function clear() {
    request.current++;
    setResults([]);
    setStatus('');
  }
  const { food, other } = groupKakaoResults(results);

  return (
    <div className="search">
      <form className="search__form" onSubmit={search} role="search">
        <label htmlFor={inputId} className="visually-hidden">가게 이름 검색</label>
        <input id={inputId} className="field" type="search" placeholder="예: 성수 카페, 지도 앱 공유 문구"
          value={query} onPaste={onPaste} onChange={e => {
            const next = e.target.value;
            setQuery(next);
            if (next.trim() !== query.trim()) clear();
          }} onFocus={onFocus} autoComplete="off" />
        <button type="submit" className="btn btn--secondary">검색</button>
      </form>
      {status && (
        <div className="search__status">
          <p className="muted" role="status">{status}</p>
          {results.length > 0 && <button type="button" className="link-button" onClick={clear}>결과 닫기</button>}
        </div>
      )}
      {food.length > 0 && (
        <section className="search-group" aria-label="음식점·카페·술집">
          <h3 className="search-group__title">음식점·카페·술집</h3>
          <SearchResults results={food} places={places} onPick={onPick} onQuickSave={onQuickSave} onOpenSaved={onOpenSaved} />
        </section>
      )}
      {other.length > 0 && (
        <details key={request.current} className="search-group" open={food.length === 0}>
          <summary className="search-group__title">기타 장소 {other.length}곳</summary>
          <SearchResults results={other} places={places} onPick={onPick} onOpenSaved={onOpenSaved} />
        </details>
      )}
    </div>
  );
}
