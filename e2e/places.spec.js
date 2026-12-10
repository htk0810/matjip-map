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
