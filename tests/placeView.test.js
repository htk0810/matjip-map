import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_FILTERS } from '../src/lib/places.js';
import { placeView } from '../src/lib/placeView.js';

const places = [
  { id: 'a', name: '성수 칼국수', status: 'visited', tag: '한식', lat: 37.54, lng: 127.05, collections: ['데이트'] },
  { id: 'b', name: '연남 카페', status: 'want', tag: '카페', lat: 37.56, lng: 126.92 },
  { id: 'c', name: '성수 베이글', status: 'want', tag: '디저트', lat: 37.545, lng: 127.056, collections: ['데이트'] }
];
const base = { places, filters: ALL_FILTERS, myPos: null, searchScope: 'kakao', savedQuery: '',
  selectedCollection: '', sortOrder: 'default', mapBounds: null };
const names = result => result.shown.map(p => p.name).sort();

test('지운 음식 종류로 걸러 둔 필터는 모든 종류로 본다', () => {
  const result = placeView({ ...base, filters: { ...ALL_FILTERS, tag: '양식' } });
  assert.equal(result.view.tag, 'all');
  assert.equal(result.shown.length, 3);
});

test('내 맛집 검색어는 검색 범위가 "내 맛집"일 때만 적용된다', () => {
  assert.equal(placeView({ ...base, savedQuery: '성수' }).shown.length, 3);
  assert.deepEqual(names(placeView({ ...base, searchScope: 'saved', savedQuery: '성수' })), ['성수 베이글', '성수 칼국수']);
});

test('없어진 모음을 고르고 있으면 모음 선택을 풀고 전체를 보여 준다', () => {
  assert.deepEqual(names(placeView({ ...base, selectedCollection: '데이트' })), ['성수 베이글', '성수 칼국수']);
  const gone = placeView({ ...base, selectedCollection: '혼밥' });
  assert.equal(gone.collection, '');
  assert.equal(gone.shown.length, 3);
});

test('지도 범위 보기는 범위 안의 맛집만 남긴다', () => {
  const mapBounds = { contains: ([lat]) => lat < 37.55 };
  assert.deepEqual(names(placeView({ ...base, mapBounds })), ['성수 베이글', '성수 칼국수']);
});

test('거리 필터를 켜면 기본 정렬이 가까운 순이 된다', () => {
  const myPos = [37.545, 127.056];
  const result = placeView({ ...base, myPos, filters: { ...ALL_FILTERS, near: 30000 } });
  assert.deepEqual(result.shown.map(p => p.id), ['c', 'a', 'b']);
});
