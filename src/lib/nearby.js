import { distanceTo } from './places.js';

const RADIUS = 1000;
const LIMIT = 6;
const CATEGORIES = ['FD6', 'CE7'];

export function getCurrentLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('이 브라우저는 위치 기능을 지원하지 않아요.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve([coords.latitude, coords.longitude]),
      error => reject(new Error(error.code === 1
        ? '브라우저에서 위치 권한을 허용한 뒤 다시 눌러 주세요.'
        : '현재 위치를 찾지 못했어요. 잠시 후 다시 시도해 주세요.')),
      { enableHighAccuracy: true, timeout: 10_000 }
    );
  });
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
