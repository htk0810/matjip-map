// 가게 검색: 카카오 장소 검색으로 찾고, 결과를 누르면 onPick(결과)
import { useRef, useState } from 'react';
import { findDuplicate, formatDistance, groupKakaoResults } from '../lib/places.js';

export function SearchResults({ results, places, onPick, onQuickSave, onOpenSaved }) {
  return (
    <ul className="results">
      {results.map(result => {
        const match = onOpenSaved && findDuplicate({
          name: result.place_name, kakaoId: result.id, lat: Number(result.y), lng: Number(result.x)
        }, places);
        const saved = match?.kakaoId && String(match.kakaoId) === String(result.id) ? match : null;
        return (
          <li key={result.id} className="search-result">
            <button type="button" className="result" onClick={() => saved ? onOpenSaved(saved, 'map') : onPick(result)}
              aria-label={saved ? `${result.place_name} 지도에서 보기` : undefined}>
              <span className="result__name">
                {result.place_name}
                <span className="saved" aria-live="polite">{saved ? '✓ 저장됨' : ''}</span>
              </span>
              <span className="result__meta">
                {[result.distanceMeters != null && formatDistance(result.distanceMeters),
                  result.road_address_name || result.address_name].filter(Boolean).join(' · ')}
              </span>
              <span className="result__meta">{result.category_name}</span>
            </button>
            {saved ? (
              <button type="button" className="tool search-result__save" onClick={() => onOpenSaved(saved, 'list')}
                aria-label={`${result.place_name} 내 맛집에서 보기`}>내 맛집에서 보기</button>
            ) : onQuickSave && (
              <button type="button" className="tool search-result__save" onClick={() => onQuickSave(result)}
                aria-label={`${result.place_name} ${match ? '중복 확인' : '가고 싶은 곳에 저장'}`}>
                {match ? '확인' : '+ 저장'}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default function SearchBox({ places = [], onPick, onQuickSave, onOpenSaved, onFocus, inputId = 'searchInput' }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState('');
  const request = useRef(0);

  function search(ev) {
    ev.preventDefault();
    const q = query.trim();
    if (!q) return;
    const kakao = window.kakao;
    if (!kakao?.maps) {
      setStatus('검색 기능을 불러오지 못했어요. 인터넷 연결이나 접속 주소를 확인해 주세요.');
      return;
    }
    const searchId = ++request.current;
    setStatus('검색 중…');
    setResults([]);
    // SDK를 autoload=false로 불렀으므로 처음 한 번 load를 거친 뒤에 검색한다
    kakao.maps.load(() => {
      new kakao.maps.services.Places().keywordSearch(q, (found, st) => {
        if (searchId !== request.current) return;
        if (st === kakao.maps.services.Status.ZERO_RESULT) return setStatus('검색 결과가 없어요.');
        if (st !== kakao.maps.services.Status.OK) return setStatus('검색 중 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.');
        setStatus(`${found.length}곳을 찾았어요.`);
        setResults(found);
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
        <input id={inputId} className="field" type="search" placeholder="가게 이름 검색"
          value={query} onChange={e => setQuery(e.target.value)} onFocus={onFocus} autoComplete="off" />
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
