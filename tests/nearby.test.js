import test from 'node:test';
import assert from 'node:assert/strict';
import { findNearbyFood, getCurrentLocation } from '../src/lib/nearby.js';

const center = [37.56, 126.97];
const found = places => [places, 'OK'];
const place = (id, lat) => ({ id, place_name: id, y: String(lat), x: '126.97' });

function mapsWith(responses, calls = []) {
  return {
    load: callback => callback(),
    LatLng: class {
      constructor(lat, lng) { this.lat = lat; this.lng = lng; }
    },
    services: {
      Status: { OK: 'OK', ZERO_RESULT: 'ZERO_RESULT' },
      SortBy: { DISTANCE: 'distance' },
      Places: class {
        categorySearch(category, callback, options) {
          calls.push({ category, options });
          callback(...responses[category]);
        }
      }
    }
  };
}

test('주변 추천은 두 업종을 검색하고, 1km 안의 중복 없는 가게를 거리순으로 최대 6곳 보여 준다', async () => {
  const calls = [];
  const meals = [place('식당3', 37.563), place('멀리 있는 곳', 37.590), place('식당1', 37.561),
    place('식당5', 37.565), place('식당7', 37.567), { id: '잘못된 위치', place_name: '장소', y: '   ', x: '126.97' }];
  const cafes = [place('카페2', 37.562), place('식당1', 37.561), place('카페4', 37.564), place('카페6', 37.566)];
  const result = await findNearbyFood(center, mapsWith({ FD6: found(meals), CE7: found(cafes) }, calls));
  assert.deepEqual(calls.map(call => call.category), ['FD6', 'CE7']);
  for (const { options } of calls) {
    assert.deepEqual([options.location.lat, options.location.lng], center);
    assert.equal(options.radius, 1000);
    assert.equal(options.sort, 'distance');
  }
  assert.deepEqual(result.results.map(p => p.id), ['식당1', '카페2', '식당3', '카페4', '식당5', '카페6']);
  assert.ok(result.results.every(p => p.distanceMeters <= 1000));
  assert.equal(result.partial, false);
});

test('주변 추천은 일부 업종만 실패한 경우 성공한 결과를 유지한다', async () => {
  const restaurant = place('식당', 37.561);
  const result = await findNearbyFood(center, mapsWith({ FD6: found([restaurant]), CE7: [[], 'ERROR'] }));
  assert.deepEqual(result.results.map(p => p.id), ['식당']);
  assert.equal(result.partial, true);
});

test('주변 추천은 모두 실패한 경우와 가까운 가게가 없는 경우를 구분한다', async () => {
  assert.deepEqual(await findNearbyFood(center, mapsWith({ FD6: [[], 'ZERO_RESULT'], CE7: [[], 'ZERO_RESULT'] })),
    { results: [], partial: false });
  await assert.rejects(findNearbyFood(center, mapsWith({ FD6: [[], 'ERROR'], CE7: [[], 'ERROR'] })));
});

test('사이트에서 위치 권한을 허용했는데 위치 접근이 거절되면 기기 설정을 안내한다', async () => {
  const geolocation = { getCurrentPosition: (_, fail) => fail({ code: 1 }) };
  const permissions = { query: async ({ name }) => {
    assert.equal(name, 'geolocation');
    return { state: 'granted' };
  } };
  await assert.rejects(getCurrentLocation({ geolocation, permissions }), /사이트 위치 권한은 허용됐지만/);
});

test('위치 요청이 차단됐거나 시간이 초과됐을 때 다른 안내를 보여 준다', async () => {
  const failed = code => ({ getCurrentPosition: (_, fail) => fail({ code }) });
  await assert.rejects(getCurrentLocation({ geolocation: failed(1), permissions: undefined }), /위치 접근이 차단/);
  await assert.rejects(getCurrentLocation({ geolocation: failed(3) }), /시간이 초과/);
});
