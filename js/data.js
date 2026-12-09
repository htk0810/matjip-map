const COLORS = { visited: '#e74c3c', want: '#3498db' };
const LABELS = { visited: '가본 곳', want: '가고 싶은 곳' };

// 저장된 맛집 불러오기 (브라우저 localStorage)
let places = JSON.parse(localStorage.getItem('places') || '[]');
let filter = 'all';      // 가본 곳 / 가고 싶은 곳
let tagFilter = 'all';   // 음식 종류

const TAGS = ['한식', '중식', '일식', '양식', '분식', '카페', '술집', '기타'];
// 음식 종류별 지도 핀 그림. 종류가 없는 가게는 NO_TAG_ICON
const TAG_ICONS = { 한식: '🍚', 중식: '🥟', 일식: '🍣', 양식: '🍝', 분식: '🍢', 카페: '☕', 술집: '🍺', 기타: '🍴' };
const NO_TAG_ICON = '🍽️';   // 📍는 빨간 바탕에 묻혀서 잘 안 보였다

let myPos = null;        // 내 위치 [위도, 경도]. "내 위치" 버튼이나 거리 필터를 누르면 채워진다
let nearFilter = 0;      // 거리 필터(미터). 0이면 거리 상관없음

// 내 위치에서 가게까지 거리(미터). 위치를 모르면 null
function distanceTo(p) {
  return myPos ? map.distance(myPos, [p.lat, p.lng]) : null;
}
function formatDistance(m) {
  const rounded = Math.round(m / 10) * 10;   // 먼저 반올림해야 995m가 "1000m"로 나오지 않는다
  return rounded < 1000 ? `${rounded}m` : `${(m / 1000).toFixed(1)}km`;
}

// 모든 필터(상태·음식 종류·거리)를 통과하는 맛집인지
function matches(p) {
  return (filter === 'all' || p.status === filter)
    && (tagFilter === 'all' || p.tag === tagFilter)
    && (!nearFilter || (myPos && distanceTo(p) <= nearFilter));
}

// 방문 기록: p.visits에 방문한 날짜('2026-12-10')를 쌓는다. 같은 날은 한 번만
function today() {
  return new Date().toLocaleDateString('sv-SE');   // 내 컴퓨터 시간 기준 YYYY-MM-DD
}
function addVisit(p) {
  p.visits = p.visits || [];
  if (!p.visits.includes(today())) p.visits.push(today());
}
function visitText(p) {
  if (!p.visits || p.visits.length === 0) return '';
  const last = p.visits[p.visits.length - 1].slice(5).replace('-', '/');   // '12/10'
  return `방문 ${p.visits.length}번 · 마지막 ${last}`;
}

// 카카오 업종("음식점 > 술집 > 호프,요리주점")을 우리 태그로 바꾼다. 못 맞추면 빈 값
function tagFromCategory(category) {
  const parts = (category || '').split('>').map(s => s.trim());
  for (const t of TAGS) if (parts.includes(t)) return t;
  if (parts.includes('간식') || parts.includes('제과,베이커리')) return '카페';
  return parts[0] === '음식점' ? '기타' : '';
}
