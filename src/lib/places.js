// 맛집 데이터 계산 (화면과 상관없는 순수 함수만). 자동 테스트가 이 파일을 직접 불러온다

export const COLORS = { visited: '#c93a2c', want: '#2f6db5' };
export const LABELS = { visited: '가본 곳', want: '가고 싶은 곳' };
export const TAGS = ['한식', '중식', '일식', '양식', '분식', '카페', '술집', '기타'];
// 음식 종류별 지도 핀 그림. 종류가 없는 가게는 NO_TAG_ICON
export const TAG_ICONS = { 한식: '🍚', 중식: '🥟', 일식: '🍣', 양식: '🍝', 분식: '🍢', 카페: '☕', 술집: '🍺', 기타: '🍴' };
export const NO_TAG_ICON = '🍽️';   // 📍는 빨간 바탕에 묻혀서 잘 안 보였다

// 두 좌표 사이 거리(미터). Leaflet의 map.distance와 같은 공식(하버사인)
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

// 방문 기록: p.visits에 방문한 날짜('2026-12-10')를 쌓는다. 같은 날은 한 번만
export function today() {
  return new Date().toLocaleDateString('sv-SE');   // 내 컴퓨터 시간 기준 YYYY-MM-DD
}
// 원본을 바꾸지 않고, 오늘이 추가된 새 맛집 객체를 돌려준다 (React 상태는 새 객체로 바꿔야 화면이 다시 그려진다)
export function withVisit(p, day = today()) {
  const visits = p.visits || [];
  return visits.includes(day) ? p : { ...p, visits: [...visits, day] };
}
export function visitText(p) {
  if (!p.visits || p.visits.length === 0) return '';
  const last = p.visits[p.visits.length - 1].slice(5).replace('-', '/');   // '12/10'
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
  return list.find(p => p.id !== c.id && (
    (c.kakaoId && p.kakaoId === c.kakaoId)
    || (sameName(c.name, p.name) && distance([c.lat, c.lng], [p.lat, p.lng]) <= DUPLICATE_METERS)
  ));
}

// 카카오 업종("음식점 > 술집 > 호프,요리주점")을 우리 태그로 바꾼다. 못 맞추면 빈 값
export function tagFromCategory(category) {
  const parts = (category || '').split('>').map(s => s.trim());
  for (const t of TAGS) if (parts.includes(t)) return t;
  if (parts.includes('간식') || parts.includes('제과,베이커리')) return '카페';
  return parts[0] === '음식점' ? '기타' : '';
}

// 카카오맵 링크: 검색으로 추가한 가게는 상세 페이지, 직접 찍은 가게는 이름 검색 결과로
export function kakaoLink(p) {
  return p.kakaoId
    ? `https://place.map.kakao.com/${p.kakaoId}`
    : `https://map.kakao.com/link/search/${encodeURIComponent(p.name)}`;
}

// 가져오기 파일 한 줄을 검사해서 안전한 맛집 객체로 바꾼다. 쓸 수 없으면 null
export function cleanImported(p) {
  if (!p || typeof p.name !== 'string' || typeof p.lat !== 'number' || typeof p.lng !== 'number' || !COLORS[p.status]) return null;
  return {
    id: p.id, name: p.name, status: p.status,
    rating: Number(p.rating) || 3, memo: String(p.memo || ''), lat: p.lat, lng: p.lng,
    kakaoId: /^\d+$/.test(p.kakaoId) ? p.kakaoId : undefined,   // 숫자 id만 받는다
    tag: TAGS.includes(p.tag) ? p.tag : undefined,
    visits: Array.isArray(p.visits) ? p.visits.filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort() : undefined
  };
}
