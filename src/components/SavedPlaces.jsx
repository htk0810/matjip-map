// "내 맛집" 영역: 접히는 필터·모음 칸, 목록 머리(개수·정렬)와 맛집 카드 목록
import Filters from './Filters.jsx';
import PlaceList from './PlaceList.jsx';

export function SavedFilters({
  active, view, setFilters, places, onNear, mapReady, mapAreaOnly, onToggleMapArea,
  collections, collection, onCollection, onManageCollections, onShareCollection
}) {
  return (
    <details className="saved-filters">
      <summary>{active ? '필터 및 모음 · 적용 중' : '필터 및 모음'}</summary>
      <div className="panel__filters">
        <Filters filters={view} setFilters={setFilters} places={places} onNear={onNear} />
        <button type="button" className="chip panel__map-area" aria-pressed={mapAreaOnly}
          disabled={!mapReady} onClick={onToggleMapArea}>이 지도 안의 맛집만 보기</button>
        {places.length > 0 && (
          <div className="collection-filter">
            {collections.length > 0 && (
              <select className="field" aria-label="맛집 모음" value={collection}
                onChange={e => onCollection(e.target.value)}>
                <option value="">모든 모음</option>
                {collections.map(name => <option key={name} value={name}>{name}</option>)}
              </select>
            )}
            <button type="button" className="btn btn--secondary" onClick={onManageCollections}>모음 관리</button>
            {collection && (
              <button type="button" className="btn btn--secondary" onClick={onShareCollection}>
                모음 공유
              </button>
            )}
          </div>
        )}
      </div>
    </details>
  );
}

export function SavedList({ shown, total, sortOrder, onSort, listProps }) {
  return (
    <section className="saved-list" aria-labelledby="saved-list-title">
      <div className="list-head">
        <h2 id="saved-list-title" tabIndex={-1}>맛집 {shown.length}곳</h2>
        {shown.length !== total && <span className="muted">전체 {total}곳 중</span>}
        {total > 0 && (
          <select aria-label="맛집 정렬" className="field list-head__sort" value={sortOrder}
            onChange={e => onSort(e.target.value)}>
            <option value="default">기본순</option>
            <option value="added">최근 추가순</option>
            <option value="visited">최근 방문순</option>
            <option value="distance">거리순</option>
          </select>
        )}
      </div>
      <PlaceList shown={shown} total={total} {...listProps} />
    </section>
  );
}
