// 목록·지도에 보여 줄 맛집 고르기: 필터, 내 맛집 검색, 모음, 지도 범위, 정렬을 차례로 적용한다.
// 화면 상태만 받아 결과를 돌려주는 계산이라 React 없이 테스트할 수 있다.
import { matches, matchesSavedSearch, sortPlaces } from './places.js';

export function placeView({ places, filters, myPos, searchScope, savedQuery, selectedCollection, sortOrder, mapBounds }) {
  // 고른 음식 종류의 맛집이 다 지워졌으면 그 필터는 "모든 종류"로 본다
  const tagInUse = filters.tag === 'all' || places.some(p => p.tag === filters.tag);
  const view = { ...filters, tag: tagInUse ? filters.tag : 'all', myPos };
  const activeQuery = searchScope === 'saved' ? savedQuery : '';
  const collections = [...new Set(places.flatMap(p => p.collections || []))].sort((a, b) => a.localeCompare(b, 'ko'));
  // 고른 모음이 없어졌으면(이름 변경·마지막 맛집 삭제) 모음 선택을 푼다
  const collection = collections.includes(selectedCollection) ? selectedCollection : '';
  const collectionPlaces = collection ? places.filter(p => p.collections?.includes(collection)) : places;
  // 거리 필터를 켜면 기본 정렬은 가까운 순이 된다
  const order = sortOrder === 'default' && filters.near ? 'distance' : sortOrder;
  const shown = sortPlaces(collectionPlaces.filter(p => matches(p, view) && matchesSavedSearch(p, activeQuery)
    && (!mapBounds || mapBounds.contains([p.lat, p.lng]))), order, myPos);
  return { view, activeQuery, collections, collection, collectionPlaces, shown };
}
