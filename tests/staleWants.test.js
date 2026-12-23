import test from 'node:test';
import assert from 'node:assert/strict';
import { staleWants, daysSince, markVisited, mergePlaces, cleanImported } from '../src/lib/places.js';

const want = (id, wantSince) => ({ id, name: id, status: 'want', lat: 37.5, lng: 127, wantSince });

test('날짜 차이를 일 단위로 센다', () => {
  assert.equal(daysSince('2026-11-24', '2026-12-24'), 30);
  assert.equal(daysSince('2026-12-24', '2026-12-24'), 0);
});

test('30일 넘은 가고 싶은 곳만 오래된 순으로 최대 3곳 고른다', () => {
  const places = [
    want('29일', '2026-11-25'), want('30일', '2026-11-24'), want('60일', '2026-10-25'),
    want('날짜없음', undefined), { ...want('가본곳', '2026-01-01'), status: 'visited' },
    want('45일', '2026-11-09'), want('90일', '2026-09-25')
  ];
  assert.deepEqual(staleWants(places, '2026-12-24').map(p => p.id), ['90일', '60일', '45일']);
  assert.deepEqual(staleWants(places, '2026-12-24', 10).map(p => p.id), ['90일', '60일', '45일', '30일']);
});

test('갔어요: 가본 곳으로 바꾸고 그날 방문을 더한다', () => {
  const p = markVisited({ ...want('a', '2026-10-01'), visits: ['2026-01-01'] }, '2026-12-24');
  assert.equal(p.status, 'visited');
  assert.deepEqual(p.visits, ['2026-01-01', '2026-12-24']);
});

test('두 가고 싶은 곳을 합치면 더 이른 저장일을 남긴다', () => {
  assert.equal(mergePlaces(want('a', '2026-12-01'), want('b', '2026-10-01')).wantSince, '2026-10-01');
  assert.equal(mergePlaces(want('a', undefined), want('b', '2026-10-01')).wantSince, '2026-10-01');
});

test('기록 파일을 불러올 때 올바른 저장일만 남긴다', () => {
  assert.equal(cleanImported(want('a', '2026-10-01')).wantSince, '2026-10-01');
  assert.equal(cleanImported(want('b', '어제')).wantSince, undefined);
});
