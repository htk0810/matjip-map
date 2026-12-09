import { distanceTo } from './places.js';

const RADIUS = 1000;
const LIMIT = 6;
const CATEGORIES = ['FD6', 'CE7'];

async function locationErrorMessage(error, permissions) {
  if (error.code === 3) return '현재 위치를 찾는 시간이 초과됐어요. 다시 시도해 주세요.';
  if (error.code !== 1) return '기기에서 현재 위치를 가져오지 못했어요. 위치 서비스가 켜져 있는지 확인해 주세요.';

  let state;
  try {
    state = (await permissions?.query({ name: 'geolocation' }))?.state;
  } catch {
    // Some browsers provide geolocation without a permission status.
  }
  if (state === 'granted') {
    return '사이트 위치 권한은 허용됐지만 기기에서 위치를 받지 못했어요. 기기의 위치 서비스와 브라우저 앱의 위치 권한을 확인해 주세요.';
  }
  if (state === 'prompt') {
    return '위치 허용이 완료되지 않았어요. 다시 눌러 권한 요청에서 허용을 선택해 주세요.';
  }
  return '위치 접근이 차단됐어요. 사이트의 위치 권한과 기기의 위치 서비스를 확인해 주세요.';
}

export async function getCurrentLocation({ geolocation, permissions } = navigator) {
  if (globalThis.isSecureContext === false) throw new Error('HTTPS 주소에서 앱을 열어 주세요.');
  const policy = globalThis.document?.permissionsPolicy ?? globalThis.document?.featurePolicy;
  if (policy?.allowsFeature('geolocation') === false) {
    throw new Error('지금 열린 화면에서는 위치를 사용할 수 없어요. 맛집 지도를 새 브라우저 탭에서 열어 주세요.');
  }
  if (!geolocation) throw new Error('이 브라우저는 위치 기능을 지원하지 않아요.');

  try {
    return await new Promise((resolve, reject) => {
      geolocation.getCurrentPosition(
        ({ coords }) => resolve([coords.latitude, coords.longitude]),
        reject,
        { enableHighAccuracy: false, timeout: 12_000, maximumAge: 60_000 }
      );
    });
  } catch (error) {
    throw new Error(await locationErrorMessage(error, permissions));
  }
}

function searchCategory(maps, category, center) {
  let timeout;
  return new Promise((resolve, reject) => {
    timeout = setTimeout(() => reject(new Error('Kakao search timed out')), 8000);
    maps.load(() => {
      try {
        const location = new maps.LatLng(center[0], center[1]);
        new maps.services.Places().categorySearch(category, (results, status) => {
          if (status === maps.services.Status.OK && Array.isArray(results)) resolve(results);
          else if (status === maps.services.Status.ZERO_RESULT) resolve([]);
          else reject(new Error('Kakao category search failed'));
        }, { location, radius: RADIUS, sort: maps.services.SortBy.DISTANCE, size: LIMIT });
      } catch (error) {
        reject(error);
      }
    });
  }).finally(() => clearTimeout(timeout));
}

export async function findNearbyFood(center, maps = window.kakao?.maps) {
  if (!maps) throw new Error('Kakao Maps is unavailable');
  const categories = await Promise.allSettled(CATEGORIES.map(code => searchCategory(maps, code, center)));
  const succeeded = categories.filter(category => category.status === 'fulfilled');
  if (!succeeded.length) throw new Error('Kakao category search failed');

  const candidates = new Map();
  for (const { value } of succeeded) {
    for (const place of value) {
      if (!place?.id || !place.place_name || !String(place.y ?? '').trim() || !String(place.x ?? '').trim()) continue;
      const id = String(place.id);
      if (candidates.has(id)) continue;
      const lat = Number(place.y);
      const lng = Number(place.x);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) continue;
      const distanceMeters = distanceTo(center, { lat, lng });
      if (distanceMeters <= RADIUS) candidates.set(id, { ...place, distanceMeters });
    }
  }

  const results = [...candidates.values()].sort((a, b) => a.distanceMeters - b.distanceMeters).slice(0, LIMIT);
  return { results, partial: succeeded.length < CATEGORIES.length };
}
