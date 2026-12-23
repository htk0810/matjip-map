// 화면 테스트: 사용자가 실제로 누르는 순서대로 맛집 목록 기능을 확인한다.
// 카카오 지도·검색 요청은 막는다. 외부 서버 상태와 상관없이 같은 결과가 나오게 하려고.
import { test, expect } from '@playwright/test';

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const NOODLE = { id: 'e2e-1', name: '골목칼국수', status: 'visited', tag: '한식', rating: 5, memo: '바지락 칼국수',
  lat: 37.5446, lng: 127.0557, visits: ['2026-01-05'] };
const CAFE = { id: 'e2e-2', name: '로스터리 온도', status: 'want', tag: '카페', lat: 37.5462, lng: 127.0598 };

// 브라우저 저장소에 맛집 목록을 넣고 앱을 연다
async function openWith(page, places) {
  await page.route(/kakao\.com|daumcdn\.net/, route => route.abort());
  await page.goto('/');
  await page.evaluate(list => {
    localStorage.clear();
    if (list.length) localStorage.setItem('places', JSON.stringify(list));
  }, places);
  await page.reload();
}

const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('places') || '[]'));
const card = (page, id) => page.locator(`#saved-place-${id}`);
async function openMyPlaces(page) {
  await page.getByRole('button', { name: '내 맛집', exact: true }).click();
}
async function menu(page, id, action) {
  await card(page, id).locator('summary.more__toggle').click();
  await card(page, id).getByRole('button', { name: action, exact: true }).click();
}

test('처음 열면 시작 안내가 보이고, 백업 영역은 불러오기만 보인다', async ({ page }) => {
  await openWith(page, []);
  await expect(page.getByRole('heading', { name: '포크스팟 시작하기' })).toBeVisible();
  await expect(page.getByText('다른 기기에서 쓰던 기록이 있나요?')).toBeVisible();
  await expect(page.getByRole('button', { name: '파일로 저장' })).toHaveCount(0);
});

test('맛집을 수정하면 카드와 저장소에 바로 반영된다', async ({ page }) => {
  await openWith(page, [NOODLE]);
  await openMyPlaces(page);
  await menu(page, NOODLE.id, '수정');
  await page.locator('#placeMemo').fill('들깨 칼국수도 맛있음');
  await page.getByRole('button', { name: '수정 저장' }).click();

  await expect(card(page, NOODLE.id)).toContainText('들깨 칼국수도 맛있음');
  expect((await saved(page))[0].memo).toBe('들깨 칼국수도 맛있음');
});

test('삭제한 맛집을 되돌리기로 살릴 수 있다', async ({ page }) => {
  await openWith(page, [NOODLE, CAFE]);
  await openMyPlaces(page);
  await menu(page, NOODLE.id, '삭제');

  await expect(card(page, NOODLE.id)).toHaveCount(0);
  await expect(page.getByText('“골목칼국수”를 삭제했어요.')).toBeVisible();
  await page.getByRole('button', { name: '되돌리기' }).click();

  await expect(card(page, NOODLE.id)).toBeVisible();
  expect((await saved(page)).map(p => p.id)).toEqual([NOODLE.id, CAFE.id]);
});

test('"또 갔어요"를 누르면 오늘 방문이 기록된다', async ({ page }) => {
  await openWith(page, [NOODLE]);
  await openMyPlaces(page);
  await card(page, NOODLE.id).getByRole('button', { name: '또 갔어요' }).click();

  await expect(card(page, NOODLE.id).getByText('✓ 오늘 방문')).toBeVisible();
  expect((await saved(page))[0].visits).toEqual(['2026-01-05', today()]);
});

test('필터로 가고 싶은 곳만 볼 수 있다', async ({ page }) => {
  await openWith(page, [NOODLE, CAFE]);
  await openMyPlaces(page);
  await page.locator('summary', { hasText: '필터 및 모음' }).click();
  await page.getByRole('button', { name: '가고 싶은 곳', exact: true }).click();

  await expect(card(page, CAFE.id)).toBeVisible();
  await expect(card(page, NOODLE.id)).toHaveCount(0);
});

test('같은 가게로 보이는 두 기록을 합치면 메모와 방문이 한 곳에 남는다', async ({ page }) => {
  const copy = { ...NOODLE, id: 'e2e-3', memo: '김치가 맛있음', visits: ['2026-02-01'], lat: 37.5447 };
  await openWith(page, [NOODLE, copy]);
  await openMyPlaces(page);
  await menu(page, copy.id, '수정');

  await expect(page.getByRole('alert')).toContainText('“골목칼국수”와 같은');
  await page.getByRole('button', { name: '기존 기록과 합치기' }).click();

  const list = await saved(page);
  expect(list).toHaveLength(1);
  expect(list[0].memo).toContain('바지락 칼국수');
  expect(list[0].memo).toContain('김치가 맛있음');
  expect(list[0].visits).toEqual(['2026-01-05', '2026-02-01']);
});

test('기록 파일을 불러오면 없는 맛집만 더해진다', async ({ page }) => {
  await openWith(page, [NOODLE]);
  const file = { name: 'backup.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify([NOODLE, CAFE])) };
  await page.locator('footer.backup input[type=file]').setInputFiles(file);

  await expect(page.getByRole('status').filter({ hasText: '1곳을 가져왔어요.' })).toBeVisible();
  expect((await saved(page)).map(p => p.id)).toEqual([NOODLE.id, CAFE.id]);
});

test('선택한 메뉴 사진만 공유되고 받는 사람이 추가하면 새로고침 후에도 남는다', async ({ page, browser, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openWith(page, [NOODLE]);
  await openMyPlaces(page);
  await menu(page, NOODLE.id, '공유');
  const dialog = page.getByRole('dialog', { name: '맛집 공유' });
  const image = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 560;
    canvas.height = 340;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#c44932';
    ctx.fillRect(0, 0, 560, 340);
    ctx.fillStyle = '#ffe6b4';
    ctx.fillRect(40, 60, 400, 210);
    return canvas.toDataURL('image/jpeg').split(',')[1];
  });
  await dialog.getByLabel('메뉴 사진 추가').setInputFiles({
    name: 'menu.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(image, 'base64')
  });
  await expect(dialog.getByRole('status')).toHaveText('메뉴 사진을 저장했어요.');
  await expect(dialog.getByRole('img', { name: '공유할 메뉴 사진 미리보기' })).toBeVisible();
  const includePhoto = dialog.getByLabel('먹은 메뉴 사진 함께 보내기');
  await expect(includePhoto).toBeVisible();
  await expect(includePhoto).not.toBeChecked();
  await dialog.getByRole('button', { name: '링크 복사' }).click();
  await expect(dialog.getByRole('status')).toHaveText('맛집 링크를 복사했어요.');
  const plain = await page.evaluate(() => navigator.clipboard.readText());
  await includePhoto.check();
  await dialog.getByRole('button', { name: '링크 복사' }).click();
  await expect(dialog.getByRole('status')).toHaveText('메뉴 사진이 포함된 링크를 복사했어요.');
  const withPhoto = await page.evaluate(() => navigator.clipboard.readText());

  const receiver = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    const friend = await receiver.newPage();
    await friend.route(/kakao\.com|daumcdn\.net/, route => route.abort());
    await friend.goto(plain);
    const notice = friend.getByRole('region', { name: '친구가 보낸 맛집 1곳' });
    const sharedPhoto = notice.getByRole('img', { name: '친구가 보낸 메뉴 사진' });
    await expect(notice).toContainText(NOODLE.name);
    await expect(sharedPhoto).toHaveCount(0);

    await friend.goto(withPhoto);
    await expect(sharedPhoto).toBeVisible();
    await expect.poll(() => sharedPhoto.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
    await notice.getByRole('button', { name: '추가', exact: true }).click();
    await expect(notice.getByRole('button', { name: '이미 있음' })).toBeDisabled();
    const [received] = await saved(friend);
    expect(received).toMatchObject({ name: NOODLE.name, status: 'want' });
    expect(received).not.toHaveProperty('photo');
    await friend.reload();
    await openMyPlaces(friend);
    const savedPhoto = card(friend, received.id).locator('.place__thumb');
    await expect(savedPhoto).toBeVisible();
    await expect.poll(() => savedPhoto.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  } finally {
    await receiver.close();
  }
});

test('휴대폰에서 잘못된 공유 링크를 열면 상단 안내가 바로 보인다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route(/kakao\.com|daumcdn\.net/, route => route.abort());
  await page.goto('/#share=invalid-code');
  const notice = page.getByRole('region', { name: '공유 링크 안내' });
  await expect(notice.getByRole('alert')).toHaveText('공유 링크를 읽지 못했어요. 보낸 사람에게 링크를 다시 요청해 주세요.');
  await expect(notice).toBeInViewport();
  await notice.getByRole('button', { name: '닫기', exact: true }).click();
  await expect(notice).toHaveCount(0);
});

// 검색창에 클립보드 글을 붙여 넣는다 (실제 붙여넣기와 같은 paste 이벤트)
async function pasteInto(page, selector, text) {
  await page.locator(selector).evaluate((input, value) => {
    const data = new DataTransfer();
    data.setData('text/plain', value);
    input.focus();
    input.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  }, text);
}

test('지도 앱 링크만 붙여 넣으면 공유 문구를 통째로 넣으라고 안내한다', async ({ page }) => {
  await openWith(page, []);
  await pasteInto(page, '#searchInput', 'https://naver.me/abcd1234');
  await expect(page.locator('#searchInput')).toHaveValue('');
  await expect(page.getByRole('status').filter({ hasText: '링크만으로는 가게를 알 수 없어요' })).toBeVisible();
});

test('평범한 검색어를 붙여 넣으면 그대로 입력된다', async ({ page }) => {
  await openWith(page, []);
  await page.locator('#searchInput').focus();
  await page.evaluate(() => document.execCommand('insertText', false, '성수 카페'));
  await pasteInto(page, '#searchInput', ' 디저트');
  await expect(page.locator('#searchInput')).toHaveValue(/성수 카페/);
  await expect(page.getByRole('status').filter({ hasText: '링크만으로는' })).toHaveCount(0);
});

// 오늘에서 n일 전 날짜 (YYYY-MM-DD)
const daysAgo = n => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

test('한 달 넘게 묵은 가고 싶은 곳을 꺼내 보여 주고 갔어요·관심 없어요로 정리한다', async ({ page }) => {
  await openWith(page, [
    { ...CAFE, id: 'old-1', name: '오래된 빵집', wantSince: daysAgo(60) },
    { ...CAFE, id: 'old-2', name: '묵은 국수집', wantSince: daysAgo(40) },
    { ...CAFE, id: 'new-1', name: '어제 저장한 곳', wantSince: daysAgo(1) },
    { ...CAFE, id: 'legacy', name: '날짜 없는 곳' }
  ]);
  const card = page.getByRole('region', { name: '오래 기다린 가고 싶은 곳' });
  await expect(card.locator('.result__name')).toHaveText(['오래된 빵집', '묵은 국수집']);
  await expect(card).toContainText('60일 전 저장');

  await card.getByRole('button', { name: '오래된 빵집 갔어요' }).click();
  await expect(card.locator('.result__name')).toHaveText(['묵은 국수집']);
  const went = (await saved(page)).find(p => p.id === 'old-1');
  expect(went.status).toBe('visited');
  expect(went.visits).toEqual([today()]);

  await card.getByRole('button', { name: '묵은 국수집 관심 없어요' }).click();
  await expect(card).toHaveCount(0);
  await page.getByRole('button', { name: '되돌리기' }).click();
  await expect(card.locator('.result__name')).toHaveText(['묵은 국수집']);
});

test('다음에 볼게요를 누르면 새로고침해도 한동안 보이지 않는다', async ({ page }) => {
  await openWith(page, [{ ...CAFE, id: 'old-1', name: '오래된 빵집', wantSince: daysAgo(60) }]);
  const card = page.getByRole('region', { name: '오래 기다린 가고 싶은 곳' });
  await card.getByRole('button', { name: '다음에 볼게요' }).click();
  await expect(card).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: '포크스팟' })).toBeVisible();
  await expect(card).toHaveCount(0);
});

test('안드로이드 공유 목록으로 열리면 공유 문구의 가게 이름으로 바로 검색하고 주소의 공유 값을 지운다', async ({ page }) => {
  await openWith(page, []);
  await page.goto('/?share_title=%EC%B9%B4%EC%B9%B4%EC%98%A4%EB%A7%B5&share_text=' +
    encodeURIComponent('[카카오맵] 노량해전\nhttps://kko.to/abcd') + '#keep');
  await expect(page.locator('#searchInput')).toHaveValue('노량해전');
  await expect.poll(() => page.evaluate(() => location.search + location.hash)).toBe('#keep');
  await page.reload();
  await expect(page.locator('#searchInput')).toHaveValue('');
});

test('안드로이드 공유로 링크만 오면 공유 문구를 통째로 넣으라고 안내한다', async ({ page }) => {
  await openWith(page, []);
  await page.goto('/?share_url=' + encodeURIComponent('https://naver.me/abcd1234'));
  await expect(page.getByRole('status').filter({ hasText: '링크만으로는 가게를 알 수 없어요' })).toBeVisible();
});
