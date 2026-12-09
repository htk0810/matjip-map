// 맛집 지도의 계산 부분 자동 테스트
// 실행: 프로젝트 폴더에서  node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./load');

// 브라우저와 같은 순서로, 화면 없이도 불러올 수 있는 파일만 불러온다
const app = () => loadApp(['util.js', 'data.js', 'share.js']);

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

