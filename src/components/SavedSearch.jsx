export default function SavedSearch({ scope, onScope, query, onQuery, onFocus, children }) {
  return (
    <div className="search">
      <div className="chips search-scopes" role="group" aria-label="검색 범위">
        <button type="button" className="chip" aria-pressed={scope === 'kakao'} onClick={() => onScope('kakao')}>카카오 검색</button>
        <button type="button" className="chip" aria-pressed={scope === 'saved'} onClick={() => onScope('saved')}>내 맛집</button>
      </div>
      {scope === 'saved' ? (
        <input type="search" className="field" aria-label="내 맛집 찾기" placeholder="저장한 가게 이름·메모 검색"
          value={query} onChange={e => onQuery(e.target.value)} onFocus={onFocus} />
      ) : children}
    </div>
  );
}
