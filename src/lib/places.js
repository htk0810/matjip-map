// 맛집 데이터 계산 (화면과 상관없는 순수 함수만). 자동 테스트가 이 파일을 직접 불러온다

export const COLORS = { visited: '#c93a2c', want: '#2f6db5' };
export const LABELS = { visited: '가본 곳', want: '가고 싶은 곳' };
export const TAGS = ['한식', '중식', '일식', '양식', '분식', '카페', '술집', '기타'];
// 음식 종류별 지도 핀 그림. 종류가 없는 가게는 NO_TAG_ICON
export const TAG_ICONS = { 한식: '🍚', 중식: '🥟', 일식: '🍣', 양식: '🍝', 분식: '🍢', 카페: '☕', 술집: '🍺', 기타: '🍴' };
export const NO_TAG_ICON = '🍽️';   // 📍는 빨간 바탕에 묻혀서 잘 안 보였다

// 두 좌표 사이 거리(미터). 하버사인 공식
export function distance(a, b) {
  const R = 6371000, rad = d => d * Math.PI / 180;
  const dLat = rad(b[0] - a[0]), dLng = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
export const distanceTo = (myPos, p) => (myPos ? distance(myPos, [p.lat, p.lng]) : null);

export function formatDistance(m) {
  const rounded = Math.round(m / 10) * 10;   // 먼저 반올림해야 995m가 "1000m"로 나오지 않는다
  return rounded < 1000 ? `${rounded}m` : `${(m / 1000).toFixed(1)}km`;
}

// 모든 필터(상태·음식 종류·거리)를 통과하는 맛집인지
// f = { status: 'all'|'visited'|'want', tag: 'all'|태그, near: 미터(0이면 끔), myPos: [위도, 경도] | null }
export function matches(p, f) {
  return (f.status === 'all' || p.status === f.status)
    && (f.tag === 'all' || p.tag === f.tag)
    && (!f.near || (f.myPos != null && distanceTo(f.myPos, p) <= f.near));
}
export const ALL_FILTERS = { status: 'all', tag: 'all', near: 0 };

const searchableText = value => (value || '').normalize('NFC').toLowerCase().replace(/\s+/g, '');

export function matchesSavedSearch(place, query) {
  const keyword = searchableText(query);
  return [place.name, place.memo, ...Object.values(place.visitNotes || {})]
    .some(value => searchableText(value).includes(keyword));
}

export function sortPlaces(places, order, myPos) {
  if (order === 'distance' && myPos) {
    return [...places].sort((a, b) => distanceTo(myPos, a) - distanceTo(myPos, b));
  }
  if (order === 'added') return [...places].reverse();
  if (order === 'visited') {
    const lastVisit = p => (p.visits || []).reduce((latest, date) => date > latest ? date : latest, '');
    return [...places].reverse().sort((a, b) => lastVisit(b).localeCompare(lastVisit(a)));
  }
  return places;
}

export function pickUnvisited(places, random = Math.random) {
  const pool = places.filter(p => p.status === 'want');
  const picks = [];
  while (pool.length && picks.length < 3) {
    picks.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  }
  return picks;
}

export function cleanCollectionNames(names) {
  if (!Array.isArray(names)) return [];
  return [...new Set(names.filter(name => typeof name === 'string')
    .map(name => name.normalize('NFC').trim().replace(/\s+/g, ' ').slice(0, 40))
    .filter(Boolean))];
}

export function changeCollectionMembers(places, ids, name, add) {
  return places.map(place => {
    if (!ids.has(place.id)) return place;
    const names = place.collections || [];
    const collections = add ? cleanCollectionNames([...names, name]) : names.filter(item => item !== name);
    return { ...place, collections: collections.length ? collections : undefined };
  });
}

export function renameCollection(places, previous, name) {
  return places.map(place => place.collections?.includes(previous)
    ? { ...place, collections: cleanCollectionNames(place.collections.map(item => item === previous ? name : item)) }
    : place);
}

// 방문 기록: p.visits에 방문한 날짜('2026-12-10')를 쌓는다. 같은 날은 한 번만
export function today() {
  return new Date().toLocaleDateString('sv-SE');   // 내 컴퓨터 시간 기준 YYYY-MM-DD
}
// 원본을 바꾸지 않고, 오늘이 추가된 새 맛집 객체를 돌려준다 (React 상태는 새 객체로 바꿔야 화면이 다시 그려진다)
export function withVisit(p, day = today()) {
  const visits = p.visits || [];
  return visits.includes(day) ? p : { ...p, visits: [...visits, day].sort() };
}
// ───── 오래 묵은 가고 싶은 곳 ─────
// wantSince: 가고 싶은 곳이 된 날(YYYY-MM-DD). 이 칸이 생기기 전에 저장한 맛집은 날짜를 몰라서 비어 있고, 대상에서 빠진다
export const STALE_WANT_DAYS = 30;
export function daysSince(day, now = today()) {
  return Math.round((Date.parse(`${now}T00:00:00Z`) - Date.parse(`${day}T00:00:00Z`)) / 86400000);
}
// 가고 싶은 곳이 된 지 30일이 넘은 곳을 오래된 순으로 최대 limit곳
export function staleWants(places, now = today(), limit = 3) {
  return places
    .filter(p => p.status === 'want' && p.wantSince && daysSince(p.wantSince, now) >= STALE_WANT_DAYS)
    .sort((a, b) => a.wantSince.localeCompare(b.wantSince))
    .slice(0, limit);
}
// 가본 곳으로 옮기고 오늘 방문을 기록한다
export function markVisited(p, day = today()) {
  return { ...withVisit(p, day), status: 'visited' };
}

export function validVisitDate(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const parsed = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === day;
}
export function changeVisit(place, previous, day, note = '') {
  const dates = place.visits || [];
  if (previous && !dates.includes(previous)) return null;
  if (day && (!validVisitDate(day) || day > today() || (previous !== day && dates.includes(day)))) return null;

  const visits = dates.filter(date => date !== previous);
  const visitNotes = { ...place.visitNotes };
  delete visitNotes[previous];
  if (day) {
    visits.push(day);
    if (note.trim()) visitNotes[day] = note.trim();
  }
  return {
    ...place, status: day ? 'visited' : place.status, visits: visits.sort(),
    visitNotes: Object.keys(visitNotes).length ? visitNotes : undefined
  };
}

function notesForDates(visits, ...notes) {
  const entries = visits.flatMap(day => {
    const lines = [...new Set(notes.map(n => n?.[day]).filter(note => typeof note === 'string' && note.trim()))];
    return lines.length ? [[day, lines.join('\n\n')]] : [];
  });
  return entries.length ? Object.fromEntries(entries) : undefined;
}
export function visitText(p) {
  if (!p.visits || p.visits.length === 0) return '';
  const last = p.visits.reduce((latest, date) => date > latest ? date : latest, '').slice(5).replace('-', '/');
  return `방문 ${p.visits.length}번 · 마지막 ${last}`;
}

// 중복 확인: 이미 저장한 가게 중 같은 가게로 보이는 것을 찾는다. 없으면 undefined
// 같은 가게로 보는 기준: ① 같은 카카오 장소이거나
//   ② 띄어쓰기를 뺀 이름이 한쪽에 들어 있고(카츠디나인 ⊂ 카츠 디나인 신대방삼거리 본점) 300m 안
export const DUPLICATE_METERS = 300;
function sameName(a, b) {
  const x = a.replace(/\s+/g, '').toLowerCase();
  const y = b.replace(/\s+/g, '').toLowerCase();
  return x.length >= 2 && y.length >= 2 && (x.includes(y) || y.includes(x));   // 한 글자 이름은 너무 흔해서 제외
}
export function findDuplicate(c, list) {
  const others = list.filter(p => p.id !== c.id);
  const sameKakaoPlace = c.kakaoId && others.find(p => p.kakaoId && String(p.kakaoId) === String(c.kakaoId));
  return sameKakaoPlace || others.find(p => !(c.kakaoId && p.kakaoId)
    && sameName(c.name, p.name) && distance([c.lat, c.lng], [p.lat, p.lng]) <= DUPLICATE_METERS);
}

export function mergePlaces(existing, incoming) {
  const location = incoming.kakaoId ? incoming : existing;
  const visited = existing.status === 'visited' || incoming.status === 'visited';
  const notes = [...new Set([existing.memo, incoming.memo].map(note => note?.trim()).filter(Boolean))];
  const visits = [...new Set([...(existing.visits || []), ...(incoming.visits || [])])].sort();
  const collections = cleanCollectionNames([...(existing.collections || []), ...(incoming.collections || [])]);
  return {
    ...existing,
    name: location.name,
    lat: location.lat,
    lng: location.lng,
    kakaoId: location.kakaoId,
    status: visited ? 'visited' : 'want',
    rating: existing.status === 'visited' ? existing.rating ?? incoming.rating : incoming.rating ?? existing.rating,
    tag: location.tag || existing.tag || incoming.tag,
    memo: notes.join('\n\n'),
    visits: visits.length ? visits : undefined,
    visitNotes: notesForDates(visits, existing.visitNotes, incoming.visitNotes),
    collections: collections.length ? collections : undefined,
    // 둘 다 가고 싶은 곳이면 더 일찍 저장한 날을 남긴다
    wantSince: visited ? existing.wantSince : [existing.wantSince, incoming.wantSince].filter(Boolean).sort()[0]
  };
}

// 카카오 업종("음식점 > 술집 > 호프,요리주점")을 우리 태그로 바꾼다. 못 맞추면 빈 값
export function tagFromCategory(category) {
  const parts = (category || '').split('>').map(s => s.trim());
  for (const t of TAGS) if (parts.includes(t)) return t;
  if (parts.includes('간식') || parts.includes('제과,베이커리')) return '카페';
  return parts[0] === '음식점' ? '기타' : '';
}

export function groupKakaoResults(results) {
  const food = [];
  const other = [];
  for (const result of results) {
    const category = result.category_group_code;
    const top = result.category_name?.split('>')[0].trim();
    const isFood = category === 'FD6' || category === 'CE7'
      || (!category && (top === '음식점' || top === '카페' || top === '술집'));
    (isFood ? food : other).push(result);
  }
  return { food, other };
}

// 카카오맵 링크: 검색으로 추가한 가게는 상세 페이지, 직접 찍은 가게는 이름 검색 결과로
export function kakaoLink(p) {
  return p.kakaoId
    ? `https://place.map.kakao.com/${p.kakaoId}`
    : `https://map.kakao.com/link/search/${encodeURIComponent(p.name)}`;
}

// 카카오맵 길찾기 링크: 출발지는 카카오맵이 지금 위치로 잡는다.
// 형식이 "이름,위도,경도"라서 이름 안의 쉼표는 빈칸으로 바꾼다
export function directionsLink(p) {
  const name = String(p.name || '맛집').replace(/,/g, ' ');
  return `https://map.kakao.com/link/to/${encodeURIComponent(name)},${p.lat},${p.lng}`;
}

// 가져오기 파일 한 줄을 검사해서 안전한 맛집 객체로 바꾼다. 쓸 수 없으면 null
export function cleanImported(p) {
  if (!p || typeof p.name !== 'string' || !p.name.trim()
    || !Number.isFinite(p.lat) || Math.abs(p.lat) > 90
    || !Number.isFinite(p.lng) || Math.abs(p.lng) > 180
    || !Object.hasOwn(COLORS, p.status)) return null;
  const collections = cleanCollectionNames(p.collections);
  const visits = Array.isArray(p.visits) ? [...new Set(p.visits.filter(validVisitDate))].sort() : undefined;
  const rating = Number(p.rating);
  return {
    id: (typeof p.id === 'string' && p.id) || Number.isSafeInteger(p.id) ? p.id : crypto.randomUUID(),
    name: p.name, status: p.status,
    rating: Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : undefined,
    memo: String(p.memo || ''), lat: p.lat, lng: p.lng,
    kakaoId: /^\d+$/.test(p.kakaoId) ? p.kakaoId : undefined,   // 숫자 id만 받는다
    tag: TAGS.includes(p.tag) ? p.tag : undefined,
    collections: collections.length ? collections : undefined,
    visits,
    visitNotes: notesForDates(visits || [], p.visitNotes),
    wantSince: validVisitDate(p.wantSince) ? p.wantSince : undefined
  };
}

// 이름 뒤 조사 고르기: 마지막 글자에 받침이 있으면 앞(을·과·이), 없으면 뒤(를·와·가).
// 한글이 아닌 글자로 끝나면(영어·숫자) 받침을 알 수 없어서 "을(를)"처럼 둘 다 쓴다
export function josa(word, withFinal, withoutFinal) {
  const code = String(word ?? '').trim().slice(-1).charCodeAt(0) - 0xac00;
  if (!(code >= 0 && code <= 11171)) return `${withFinal}(${withoutFinal})`;
  return code % 28 ? withFinal : withoutFinal;
}
