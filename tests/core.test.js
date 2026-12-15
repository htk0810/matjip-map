// 맛집 지도의 계산 부분 자동 테스트
// 실행: 프로젝트 폴더에서  npm test   (또는 node --test)
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatDistance, tagFromCategory, today, withVisit, visitText, matches, ALL_FILTERS,
  findDuplicate, cleanImported, matchesSavedSearch, sortPlaces, pickUnvisited, mergePlaces,
  changeVisit, changeCollectionMembers, renameCollection, groupKakaoResults, directionsLink, josa
} from '../src/lib/places.js';
import { computeStats } from '../src/lib/stats.js';
import { encodeShare, decodeShare, toBase64Url, isDuplicate } from '../src/lib/share.js';

test('formatDistance: 1km 미만은 10m 단위, 이상은 0.1km 단위', () => {
  assert.equal(formatDistance(0), '0m');
  assert.equal(formatDistance(114), '110m');
  assert.equal(formatDistance(994), '990m');
  assert.equal(formatDistance(1000), '1.0km');
  assert.equal(formatDistance(1460), '1.5km');
  // 경계값: 995m는 반올림하면 1000m이므로 "1000m"이 아니라 "1.0km"로 보여야 한다
  assert.equal(formatDistance(995), '1.0km');
});

test('tagFromCategory: 카카오 업종을 우리 태그로 바꾼다', () => {
  const cases = {
    '음식점 > 한식 > 육류,고기': '한식',
    '음식점 > 술집 > 호프,요리주점': '술집',
    '음식점 > 카페 > 커피전문점': '카페',
    '음식점 > 간식 > 제과,베이커리': '카페',
    '음식점 > 패스트푸드': '기타',
    '여행 > 관광,명소 > 테마거리': '',
    '': ''
  };
  for (const [category, tag] of Object.entries(cases)) assert.equal(tagFromCategory(category), tag, category);
});

test('방문 기록: 같은 날은 한 번만 세고, 원본은 바꾸지 않는다', () => {
  const p = { visits: ['2026-11-01'] };
  assert.equal(visitText(p), '방문 1번 · 마지막 11/01');
  const once = withVisit(p);
  const twice = withVisit(once);   // 오늘 두 번
  assert.equal(twice.visits.length, 2);
  assert.equal(twice.visits[1], today());
  assert.deepEqual(p.visits, ['2026-11-01'], '원래 객체는 그대로여야 React가 바뀐 것을 안다');
  assert.match(today(), /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(visitText({}), '');
  assert.equal(withVisit({}).visits.length, 1);   // 기록이 없던 맛집도 첫 방문부터 센다
});

test('matches: 상태·음식 종류·거리 필터를 함께 적용한다', () => {
  const list = [
    { name: '가까운한식', status: 'visited', tag: '한식', lat: 37.5670, lng: 126.9925 },
    { name: '중간카페', status: 'want', tag: '카페', lat: 37.5700, lng: 127.0080 },
    { name: '먼한식', status: 'visited', tag: '한식', lat: 37.5100, lng: 127.0600 }
  ];
  const names = f => list.filter(p => matches(p, { ...ALL_FILTERS, myPos: null, ...f })).map(p => p.name);
  assert.deepEqual(names({}), ['가까운한식', '중간카페', '먼한식']);
  assert.deepEqual(names({ status: 'visited' }), ['가까운한식', '먼한식']);
  assert.deepEqual(names({ status: 'visited', tag: '카페' }), []);
  // 위치를 모르면 거리 필터에 아무것도 안 걸린다
  assert.deepEqual(names({ near: 1000 }), []);
  // 을지로3가역 기준
  const myPos = [37.5662, 126.9918];
  assert.deepEqual(names({ near: 1000, myPos }), ['가까운한식']);
  assert.deepEqual(names({ near: 3000, myPos }), ['가까운한식', '중간카페']);
  assert.equal(names({ near: 0, myPos }).length, 3);
});

test('공유 링크: 만들고 풀면 이름·위치·종류·카카오 id·메모만 남는다', async () => {
  const sent = [
    { name: '김치찌개집', status: 'visited', rating: 5, visits: ['2026-12-01'], memo: '돼지 추천',
      lat: 37.567012345, lng: 126.992512345, tag: '한식' },
    { name: '원조만선호프', status: 'want', rating: 3, memo: '<b>굵게</b>',
      lat: 37.5663, lng: 126.9915, tag: '술집', kakaoId: '8213475' }
  ];
  const code = await encodeShare(sent);
  assert.match(code, /^[A-Za-z0-9_-]+$/, '링크에 넣어도 안전한 글자만 써야 한다');
  const got = JSON.parse(JSON.stringify(await decodeShare(code)));   // undefined 값은 빼고 비교
  assert.deepEqual(got, [
    { name: '김치찌개집', lat: 37.56701, lng: 126.99251, tag: '한식', memo: '돼지 추천' },
    { name: '원조만선호프', lat: 37.5663, lng: 126.9915, tag: '술집', kakaoId: '8213475', memo: '<b>굵게</b>' }
  ]);
});

test('공유 링크: 남이 만든 이상한 값은 버리거나 잘라낸다', async () => {
  // 일부러 이상한 줄을 섞은 원본을 직접 압축해서 링크 코드로 만든다
  const rows = [
    ['정상', 37.5, 127.0, '한식', '123', '메모'],
    ['이상한태그·id', 37.5, 127.0, '해킹', '12a; alert(1)', 42],
    ['', 37.5, 127.0],                 // 이름 없음 → 버림
    ['좌표가글자', '37.5', 127.0],     // 위도가 숫자 아님 → 버림
    'not-an-array',                    // 줄 형식 아님 → 버림
    ['가'.repeat(150), 37.5, 127.0]    // 이름이 너무 김 → 100자로 자름
  ];
  const stream = new Blob([JSON.stringify(rows)]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const code = toBase64Url(new Uint8Array(await new Response(stream).arrayBuffer()));
  const got = JSON.parse(JSON.stringify(await decodeShare(code)));
  assert.equal(got.length, 3);
  assert.deepEqual(got[0], { name: '정상', lat: 37.5, lng: 127.0, tag: '한식', kakaoId: '123', memo: '메모' });
  assert.deepEqual(got[1], { name: '이상한태그·id', lat: 37.5, lng: 127.0, memo: '' });
  assert.equal(got[2].name.length, 100);
});

test('공유 링크: 망가진 링크는 오류를 낸다(앱은 이 오류를 잡아 안내 문구를 띄운다)', async () => {
  await assert.rejects(decodeShare('garbage!!'));
  await assert.rejects(decodeShare(''));
});

test('공유 링크: 한 곳에 고른 JPEG만 포함하고 잘못된 사진은 장소 정보에서 제외한다', async () => {
  const place = { name: '카페', lat: 37.5, lng: 127 };
  const photo = toBase64Url(Uint8Array.of(255, 216, 1, 2, 255, 217));
  const [withPhoto] = await decodeShare(await encodeShare([place], photo));
  assert.equal(withPhoto.photo, photo);

  const multiple = await decodeShare(await encodeShare([place, place], photo));
  assert.ok(multiple.every(entry => !Object.hasOwn(entry, 'photo')));

  for (const invalid of ['A', 'data:image/svg+xml;base64,AAAA', 'A'.repeat(11000)]) {
    const [withoutPhoto] = await decodeShare(await encodeShare([place], invalid));
    assert.equal(withoutPhoto.name, place.name);
    assert.ok(!Object.hasOwn(withoutPhoto, 'photo'));
  }
});

test('isDuplicate: 같은 카카오 장소이거나, 같은 이름이 50m 안에 있으면 중복', () => {
  const places = [{ name: '김치찌개집', lat: 37.5670, lng: 126.9925, kakaoId: '111' }];
  assert.equal(isDuplicate({ name: '다른이름', lat: 37.0, lng: 127.0, kakaoId: '111' }, places), true);
  assert.equal(isDuplicate({ name: '김치찌개집', lat: 37.56702, lng: 126.99252 }, places), true);   // 약 3m
  assert.equal(isDuplicate({ name: '김치찌개집', lat: 37.5700, lng: 126.9925 }, places), false);    // 약 330m
  assert.equal(isDuplicate({ name: '다른집', lat: 37.5670, lng: 126.9925 }, places), false);
});

test('computeStats: 방문 수·월별·음식 종류·단골·별점5·최근 방문을 센다', () => {
  const list = [
    { id: 1, name: '단골국밥', status: 'visited', rating: 5, tag: '한식', visits: ['2026-10-03', '2026-11-20', '2026-12-01', '2026-12-08'] },
    { id: 2, name: '동네카페', status: 'visited', rating: 4, tag: '카페', visits: ['2026-12-05', '2026-12-09'] },
    { id: 3, name: '태그없는집', status: 'visited', rating: 5, visits: ['2025-12-24'] },
    { id: 4, name: '가고싶은곳', status: 'want', rating: 3 }
  ];
  const s = computeStats(list, '2026-12-10');
  assert.equal(s.total, 4);
  assert.equal(s.visited, 3);
  assert.equal(s.want, 1);
  assert.equal(s.visitsThisMonth, 4);    // 12/01, 12/08, 12/05, 12/09
  assert.equal(s.visitsThisYear, 6);     // 2025년 방문은 빼고
  assert.deepEqual(s.monthly, [
    { month: '2026-07', count: 0 }, { month: '2026-08', count: 0 }, { month: '2026-09', count: 0 },
    { month: '2026-10', count: 1 }, { month: '2026-11', count: 1 }, { month: '2026-12', count: 4 }
  ]);
  assert.deepEqual(s.topTags, [{ tag: '한식', count: 4 }, { tag: '카페', count: 2 }, { tag: '미분류', count: 1 }]);
  assert.deepEqual(s.regulars, [{ id: 1, name: '단골국밥', count: 4 }, { id: 2, name: '동네카페', count: 2 }]);
  assert.deepEqual(s.fiveStars.map(f => f.name), ['단골국밥', '태그없는집']);
  assert.deepEqual(s.recent.map(r => r.date), ['2026-12-09', '2026-12-08', '2026-12-05', '2026-12-01', '2026-11-20']);
  // 계산이 원래 기록 순서를 바꾸면 안 된다
  assert.deepEqual(list[0].visits, ['2026-10-03', '2026-11-20', '2026-12-01', '2026-12-08']);
});

test('computeStats: 해가 바뀌는 달과 빈 목록도 처리한다', () => {
  const s = computeStats([], '2026-02-15');
  assert.deepEqual(s.monthly.map(x => x.month), ['2025-09', '2025-10', '2025-11', '2025-12', '2026-01', '2026-02']);
  assert.equal(s.total, 0);
  assert.equal(s.visitsThisMonth, 0);
  assert.deepEqual(s.topTags, []);
  assert.deepEqual(s.regulars, []);
  assert.deepEqual(s.recent, []);
});

test('findDuplicate: 같은 카카오 장소, 또는 비슷한 이름이 300m 안이면 중복으로 찾는다', () => {
  const saved = [
    { id: 1, name: '카츠 디나인 신대방삼거리 본점', lat: 37.49851, lng: 126.92924, kakaoId: '1548241074' },
    { id: 2, name: '스타벅스 보라매점', lat: 37.4930, lng: 126.9240, kakaoId: '999' }
  ];
  const dup = c => findDuplicate(c, saved)?.id;
  // 실제로 있었던 일: 지도를 클릭해 "카츠디나인"을 약 200m 떨어진 곳에 넣었다
  assert.equal(dup({ id: 9, name: '카츠디나인', lat: 37.49687, lng: 126.92800 }), 1);
  // 같은 카카오 장소면 이름·위치와 상관없이 중복
  assert.equal(dup({ id: 9, name: '아무이름', lat: 37.0, lng: 127.0, kakaoId: '1548241074' }), 1);
  // 체인점 다른 지점: 이름이 겹쳐도 300m보다 멀면 다른 가게
  assert.equal(dup({ id: 9, name: '스타벅스', lat: 37.5100, lng: 126.9240 }), undefined);
  // 가까워도 이름이 다르면 다른 가게
  assert.equal(dup({ id: 9, name: '김밥천국', lat: 37.49851, lng: 126.92924 }), undefined);
  // 한 글자 이름은 너무 흔해서 이름으로는 비교하지 않는다
  assert.equal(dup({ id: 9, name: '카', lat: 37.49851, lng: 126.92924 }), undefined);
  // 자기 자신은 중복이 아니다(수정할 때)
  assert.equal(findDuplicate(saved[0], saved), undefined);
});

test('cleanImported: 가져오기 파일의 이상한 값은 버리거나 고친다', () => {
  assert.equal(cleanImported({ name: '이름만' }), null);
  assert.equal(cleanImported({ name: 'a', lat: 1, lng: 2, status: 'hacked' }), null);
  const p = cleanImported({ id: 5, name: '집', lat: 37.5, lng: 127, status: 'want', rating: 'x',
    kakaoId: '12;x', tag: '해킹', visits: ['2026-12-02', 'bad', '2026-11-01'] });
  assert.deepEqual(JSON.parse(JSON.stringify(p)), { id: 5, name: '집', status: 'want', memo: '', lat: 37.5, lng: 127,
    visits: ['2026-11-01', '2026-12-02'] });
});

test('백업은 기존 별점을 보존하고 별점 없는 기록에는 임의 점수를 추가하지 않는다', () => {
  const place = { id: 7, name: '식당', lat: 37.5, lng: 127, status: 'visited' };
  assert.equal(cleanImported(place).rating, undefined);
  assert.equal(cleanImported({ ...place, rating: 4 }).rating, 4);
});

test('카카오 결과에서 음식점과 카페를 일반 장소와 분리하며 각 결과 순서를 유지한다', () => {
  const street = { place_name: '노가리골목', category_group_code: 'AT4', category_name: '여행 > 관광,명소' };
  const cafe = { place_name: '카페', category_group_code: 'CE7' };
  const restaurant = { place_name: '식당', category_group_code: 'FD6' };
  const pub = { place_name: '호프', category_name: '음식점 > 술집' };
  const bank = { place_name: '은행', category_group_code: 'BK9' };
  assert.deepEqual(groupKakaoResults([street, cafe, restaurant, pub, bank]), {
    food: [cafe, restaurant, pub], other: [street, bank]
  });
});

test('내 맛집 검색·정렬: 이름과 메모를 찾고, 기록 없는 가게는 최근 방문순에서 뒤로 보낸다', () => {
  const older = { name: '커피 집', memo: 'Flat White 추천', lat: 37.5, lng: 127, visits: ['2026-12-10', '2026-12-01'] };
  const newer = { name: '식당', lat: 37.6, lng: 127 };
  const places = [older, newer];
  assert.equal(matchesSavedSearch(older, '커피집'), true);
  assert.equal(matchesSavedSearch(older, ' flatwhite '), true);
  assert.equal(matchesSavedSearch(newer, '카페'), false);
  assert.deepEqual(sortPlaces(places, 'added'), [newer, older]);
  assert.deepEqual(sortPlaces(places, 'visited'), [older, newer]);
  assert.deepEqual(sortPlaces(places, 'distance', [37.6, 127]), [newer, older]);
  assert.deepEqual(places, [older, newer]);
});

test('추천: 가고 싶은 곳만 중복 없이 최대 세 곳을 뽑는다', () => {
  const places = ['visited', 'want', 'want', 'want', 'want'].map((status, id) => ({ id, status }));
  assert.deepEqual(pickUnvisited(places, () => 0).map(p => p.id), [1, 2, 3]);
  assert.deepEqual(pickUnvisited(places.slice(0, 2)), [places[1]]);
  assert.deepEqual(pickUnvisited(places.slice(0, 1)), []);
});

test('중복 합치기: 카카오 위치와 기존 기록을 보존하고 백업에서 모음을 복원한다', () => {
  const existing = {
    id: 1, name: '카츠디나인', lat: 37.497, lng: 126.928, status: 'visited', rating: 5,
    memo: '안심 추천', visits: ['2026-12-05', '2026-12-01'], collections: ['점심', '친구']
  };
  const incoming = {
    id: 2, name: '카츠디나인 본점', lat: 37.498, lng: 126.929, kakaoId: '123', status: 'want', rating: 3,
    memo: '창가 자리', visits: ['2026-12-05', '2026-12-10'], collections: ['점심', ' 혼밥 ']
  };
  const merged = mergePlaces(existing, incoming);
  assert.equal(merged.id, existing.id);
  assert.equal(merged.name, incoming.name);
  assert.equal(merged.lat, incoming.lat);
  assert.equal(merged.lng, incoming.lng);
  assert.equal(merged.rating, existing.rating);
  assert.equal(merged.memo, '안심 추천\n\n창가 자리');
  assert.deepEqual(merged.visits, ['2026-12-01', '2026-12-05', '2026-12-10']);
  assert.deepEqual(cleanImported(JSON.parse(JSON.stringify(merged))).collections, ['점심', '친구', '혼밥']);
  assert.equal(findDuplicate(incoming, [{ ...existing, kakaoId: '999' }]), undefined);
  assert.equal(findDuplicate(incoming, [existing, { ...existing, id: 3, kakaoId: '123' }]).id, 3);
});

test('방문 편집: 예전 날짜 추가와 이동, 메모 백업, 중복 날짜 및 존재하지 않는 날짜 차단', () => {
  const place = { id: 10, name: '가게', status: 'want', rating: 4, lat: 37.5, lng: 127 };
  const older = changeVisit(place, '', '2024-05-31', '냉면');
  const newer = changeVisit(older, '', '2024-06-02', '만두');
  assert.equal(newer.status, 'visited');
  assert.equal(changeVisit(newer, '', '2024-06-31'), null);
  assert.equal(changeVisit(newer, '', '2024-06-02'), null);
  const edited = changeVisit(newer, '2024-06-02', '2024-05-30', '고기만두');
  assert.deepEqual(edited.visits, ['2024-05-30', '2024-05-31']);
  assert.equal(matchesSavedSearch(edited, '고기만두'), true);
  assert.deepEqual(cleanImported(edited).visitNotes, { '2024-05-30': '고기만두', '2024-05-31': '냉면' });
  const removed = changeVisit(edited, '2024-05-30', '');
  assert.deepEqual(removed.visitNotes, { '2024-05-31': '냉면' });
  assert.deepEqual(older.visitNotes, removed.visitNotes);
});

test('모음 관리: 선택한 맛집만 담거나 빼고 모음 전체의 이름을 바꾼다', () => {
  const places = [{ id: 1, collections: ['점심'] }, { id: 2 }, { id: 3 }];
  const added = changeCollectionMembers(places, new Set([2, 3]), '점심', true);
  const renamed = renameCollection(added, '점심', '단골');
  const removed = changeCollectionMembers(renamed, new Set([2]), '단골', false);
  assert.deepEqual(removed.map(p => p.collections), [['단골'], undefined, ['단골']]);
  assert.equal(places[1].collections, undefined);
});

test('directionsLink: 이름·위도·경도로 카카오 길찾기 링크를 만들고 쉼표는 빈칸으로 바꾼다', () => {
  assert.equal(directionsLink({ name: '커피집도씨', lat: 37.5, lng: 126.9 }),
    `https://map.kakao.com/link/to/${encodeURIComponent('커피집도씨')},37.5,126.9`);
  assert.equal(directionsLink({ name: 'A,B', lat: 1, lng: 2 }),
    `https://map.kakao.com/link/to/${encodeURIComponent('A B')},1,2`);
});

test('josa: 마지막 글자 받침에 맞춰 조사를 고르고, 한글이 아니면 둘 다 쓴다', () => {
  assert.equal(josa('QA테스트가게', '과', '와'), '와');
  assert.equal(josa('모스키친', '과', '와'), '과');
  assert.equal(josa('커피집도씨', '을', '를'), '를');
  assert.equal(josa('스타벅스 보라매공원R점', '을', '를'), '을');
  assert.equal(josa('CU', '을', '를'), '을(를)');
  assert.equal(josa('', '을', '를'), '을(를)');
});
