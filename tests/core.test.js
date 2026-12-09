// 맛집 지도의 계산 부분 자동 테스트
// 실행: 프로젝트 폴더에서  node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load');

// 브라우저와 같은 순서로, 화면 없이도 불러올 수 있는 파일만 불러온다
const app = () => loadApp(['util.js', 'data.js', 'stats.js', 'share.js']);

test('escapeHtml: HTML 특수문자를 글자로 바꾼다', async () => {
  const { run } = app();
  assert.equal(await run(`escapeHtml('<b>"맛집" & \\'술집\\'</b>')`),
    '&lt;b&gt;&quot;맛집&quot; &amp; &#39;술집&#39;&lt;/b&gt;');
  assert.equal(await run(`escapeHtml(123)`), '123');
});

test('formatDistance: 1km 미만은 10m 단위, 이상은 0.1km 단위', async () => {
  const { run } = app();
  assert.equal(await run(`formatDistance(0)`), '0m');
  assert.equal(await run(`formatDistance(114)`), '110m');
  assert.equal(await run(`formatDistance(994)`), '990m');
  assert.equal(await run(`formatDistance(1000)`), '1.0km');
  assert.equal(await run(`formatDistance(1460)`), '1.5km');
  // 경계값: 995m는 반올림하면 1000m이므로 "1000m"이 아니라 "1.0km"로 보여야 한다
  assert.equal(await run(`formatDistance(995)`), '1.0km');
});

test('tagFromCategory: 카카오 업종을 우리 태그로 바꾼다', async () => {
  const { run } = app();
  const cases = {
    '음식점 > 한식 > 육류,고기': '한식',
    '음식점 > 술집 > 호프,요리주점': '술집',
    '음식점 > 카페 > 커피전문점': '카페',
    '음식점 > 간식 > 제과,베이커리': '카페',
    '음식점 > 패스트푸드': '기타',
    '여행 > 관광,명소 > 테마거리': '',
    '': ''
  };
  for (const [category, tag] of Object.entries(cases)) {
    assert.equal(await run(`tagFromCategory(${JSON.stringify(category)})`), tag, category);
  }
});

test('방문 기록: 같은 날은 한 번만 세고, 마지막 날짜를 보여준다', async () => {
  const { run, exec } = app();
  exec(`var p = { visits: ['2026-11-01'] }`);
  assert.equal(await run(`visitText(p)`), '방문 1번 · 마지막 11/01');
  exec(`addVisit(p); addVisit(p)`);   // 오늘 두 번
  const visits = await run(`p.visits`);
  assert.equal(visits.length, 2);
  assert.equal(visits[1], await run(`today()`));
  assert.match(await run(`today()`), /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(await run(`visitText({})`), '');
  exec(`var q = {}; addVisit(q)`);   // 기록이 없던 맛집도 첫 방문부터 센다
  assert.equal((await run(`q.visits`)).length, 1);
});

test('matches: 상태·음식 종류·거리 필터를 함께 적용한다', async () => {
  const { run, exec } = app();
  exec(`var list = [
    { name: '가까운한식', status: 'visited', tag: '한식', lat: 37.5670, lng: 126.9925 },
    { name: '중간카페',   status: 'want',    tag: '카페', lat: 37.5700, lng: 127.0080 },
    { name: '먼한식',     status: 'visited', tag: '한식', lat: 37.5100, lng: 127.0600 }
  ]`);
  const names = () => run(`list.filter(matches).map(p => p.name)`);

  assert.deepEqual(await names(), ['가까운한식', '중간카페', '먼한식']);
  exec(`filter = 'visited'`);
  assert.deepEqual(await names(), ['가까운한식', '먼한식']);
  exec(`tagFilter = '카페'`);
  assert.deepEqual(await names(), []);
  exec(`filter = 'all'; tagFilter = 'all'`);

  // 위치를 모르면 거리 필터에 아무것도 안 걸린다
  exec(`nearFilter = 1000; myPos = null`);
  assert.deepEqual(await names(), []);
  // 을지로3가역 기준
  exec(`myPos = [37.5662, 126.9918]`);
  assert.deepEqual(await names(), ['가까운한식']);
  exec(`nearFilter = 3000`);
  assert.deepEqual(await names(), ['가까운한식', '중간카페']);
  exec(`nearFilter = 0`);
  assert.equal((await names()).length, 3);
});

test('공유 링크: 만들고 풀면 이름·위치·종류·카카오 id·메모만 남는다', async () => {
  const { run, exec } = app();
  exec(`var sent = [
    { name: '김치찌개집', status: 'visited', rating: 5, visits: ['2026-12-01'], memo: '돼지 추천',
      lat: 37.567012345, lng: 126.992512345, tag: '한식' },
    { name: '원조만선호프', status: 'want', rating: 3, memo: '<b>굵게</b>',
      lat: 37.5663, lng: 126.9915, tag: '술집', kakaoId: '8213475' }
  ]`);
  const code = await run(`encodeShare(sent)`);
  assert.match(code, /^[A-Za-z0-9_-]+$/, '링크에 넣어도 안전한 글자만 써야 한다');
  const got = await run(`decodeShare(${JSON.stringify(code)})`);
  assert.deepEqual(got, [
    { name: '김치찌개집', lat: 37.56701, lng: 126.99251, tag: '한식', memo: '돼지 추천' },
    { name: '원조만선호프', lat: 37.5663, lng: 126.9915, tag: '술집', kakaoId: '8213475', memo: '<b>굵게</b>' }
  ]);
});

test('공유 링크: 남이 만든 이상한 값은 버리거나 잘라낸다', async () => {
  const { run } = app();
  // 일부러 이상한 줄을 섞은 원본을 직접 압축해서 링크 코드로 만든다
  const rows = [
    ['정상', 37.5, 127.0, '한식', '123', '메모'],
    ['이상한태그·id', 37.5, 127.0, '해킹', '12a; alert(1)', 42],
    ['', 37.5, 127.0],                 // 이름 없음 → 버림
    ['좌표가글자', '37.5', 127.0],     // 위도가 숫자 아님 → 버림
    'not-an-array',                    // 줄 형식 아님 → 버림
    ['가'.repeat(150), 37.5, 127.0]    // 이름이 너무 김 → 100자로 자름
  ];
  const code = await run(`(async () => {
    const stream = new Blob([${JSON.stringify(JSON.stringify(rows))}]).stream()
      .pipeThrough(new CompressionStream('deflate-raw'));
    return toBase64Url(new Uint8Array(await new Response(stream).arrayBuffer()));
  })()`);
  const got = await run(`decodeShare(${JSON.stringify(code)})`);
  assert.equal(got.length, 3);
  assert.deepEqual(got[0], { name: '정상', lat: 37.5, lng: 127.0, tag: '한식', kakaoId: '123', memo: '메모' });
  assert.deepEqual(got[1], { name: '이상한태그·id', lat: 37.5, lng: 127.0, memo: '' });
  assert.equal(got[2].name.length, 100);
});

test('공유 링크: 망가진 링크는 오류를 낸다(앱은 이 오류를 잡아 안내 문구를 띄운다)', async () => {
  const { run } = app();
  await assert.rejects(run(`decodeShare('garbage!!')`));
  await assert.rejects(run(`decodeShare('')`));
});

test('isDuplicate: 같은 카카오 장소이거나, 같은 이름이 50m 안에 있으면 중복', async () => {
  const { run, exec } = app();
  exec(`places = [{ name: '김치찌개집', lat: 37.5670, lng: 126.9925, kakaoId: '111' }]`);
  assert.equal(await run(`isDuplicate({ name: '다른이름', lat: 37.0, lng: 127.0, kakaoId: '111' })`), true);
  assert.equal(await run(`isDuplicate({ name: '김치찌개집', lat: 37.56702, lng: 126.99252 })`), true);   // 약 3m
  assert.equal(await run(`isDuplicate({ name: '김치찌개집', lat: 37.5700, lng: 126.9925 })`), false);    // 약 330m
  assert.equal(await run(`isDuplicate({ name: '다른집', lat: 37.5670, lng: 126.9925 })`), false);
});

test('computeStats: 방문 수·월별·음식 종류·단골·별점5·최근 방문을 센다', async () => {
  const { run, exec } = app();
  exec(`var list = [
    { id: 1, name: '단골국밥', status: 'visited', rating: 5, tag: '한식', visits: ['2026-10-03', '2026-11-20', '2026-12-01', '2026-12-08'] },
    { id: 2, name: '동네카페', status: 'visited', rating: 4, tag: '카페', visits: ['2026-12-05', '2026-12-09'] },
    { id: 3, name: '태그없는집', status: 'visited', rating: 5, visits: ['2025-12-24'] },
    { id: 4, name: '가고싶은곳', status: 'want', rating: 3 }
  ]`);
  const s = await run(`computeStats(list, '2026-12-10')`);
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
  assert.deepEqual(await run(`list[0].visits`), ['2026-10-03', '2026-11-20', '2026-12-01', '2026-12-08']);
});

test('computeStats: 해가 바뀌는 달과 빈 목록도 처리한다', async () => {
  const { run } = app();
  const s = await run(`computeStats([], '2026-02-15')`);
  assert.deepEqual(s.monthly.map(x => x.month), ['2025-09', '2025-10', '2025-11', '2025-12', '2026-01', '2026-02']);
  assert.equal(s.total, 0);
  assert.equal(s.visitsThisMonth, 0);
  assert.deepEqual(s.topTags, []);
  assert.deepEqual(s.regulars, []);
  assert.deepEqual(s.recent, []);
});

test('findDuplicate: 같은 카카오 장소, 또는 비슷한 이름이 300m 안이면 중복으로 찾는다', async () => {
  const { run, exec } = app();
  exec(`var saved = [
    { id: 1, name: '카츠 디나인 신대방삼거리 본점', lat: 37.49851, lng: 126.92924, kakaoId: '1548241074' },
    { id: 2, name: '스타벅스 보라매점', lat: 37.4930, lng: 126.9240, kakaoId: '999' }
  ]`);
  const dup = c => run(`findDuplicate(${JSON.stringify(c)}, saved)?.id`);
  // 실제로 있었던 일: 지도를 클릭해 "카츠디나인"을 약 200m 떨어진 곳에 넣었다
  assert.equal(await dup({ id: 9, name: '카츠디나인', lat: 37.49687, lng: 126.92800 }), 1);
  // 같은 카카오 장소면 이름·위치와 상관없이 중복
  assert.equal(await dup({ id: 9, name: '아무이름', lat: 37.0, lng: 127.0, kakaoId: '1548241074' }), 1);
  // 체인점 다른 지점: 이름이 겹쳐도 300m보다 멀면 다른 가게
  assert.equal(await dup({ id: 9, name: '스타벅스', lat: 37.5100, lng: 126.9240 }), undefined);
  // 가까워도 이름이 다르면 다른 가게
  assert.equal(await dup({ id: 9, name: '김밥천국', lat: 37.49851, lng: 126.92924 }), undefined);
  // 한 글자 이름은 너무 흔해서 이름으로는 비교하지 않는다
  assert.equal(await dup({ id: 9, name: '카', lat: 37.49851, lng: 126.92924 }), undefined);
  // 자기 자신은 중복이 아니다(수정할 때)
  assert.equal(await run(`findDuplicate(saved[0], saved)`), undefined);
});
