import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePastedPlace, rankByAddress, sharedTargetText } from '../src/lib/pastedPlace.js';

test('평범한 검색어는 공유 문구로 보지 않는다', () => {
  assert.equal(parsePastedPlace('성수 카페'), null);
  assert.equal(parsePastedPlace('  스타벅스  '), null);
  assert.equal(parsePastedPlace(''), null);
});

test('이름 다음 줄에 "카카오맵: 링크"가 붙은 문구에서 이름을 뽑는다', () => {
  assert.deepEqual(parsePastedPlace('각원사\n카카오맵: https://kko.to/IkFdzTQXJs'), { name: '각원사', address: '', query: '각원사' });
});

test('앱 이름표·이름·주소·링크가 줄마다 있는 문구에서 이름과 주소를 나눈다', () => {
  const text = '[네이버 지도]\n로우커피스탠드\n서울 성동구 왕십리로4길 28-2\nhttps://naver.me/abcd1234';
  assert.deepEqual(parsePastedPlace(text), { name: '로우커피스탠드', address: '서울 성동구 왕십리로4길 28-2', query: '성동구 로우커피스탠드' });
});

test('이름표와 이름이 한 줄에 있어도 이름표만 걷어낸다', () => {
  const text = '[카카오맵] 베통 성수\n서울특별시 성동구 연무장7가길 8\nhttps://kko.to/xyz';
  assert.deepEqual(parsePastedPlace(text), { name: '베통 성수', address: '서울특별시 성동구 연무장7가길 8', query: '성동구 베통 성수' });
});

test('주소가 이름보다 먼저 나와도 주소 줄은 이름으로 쓰지 않는다', () => {
  assert.deepEqual(parsePastedPlace('경기 성남시 분당구 판교역로 1\n판교 국수집'),
    { name: '판교 국수집', address: '경기 성남시 분당구 판교역로 1', query: '분당구 판교 국수집' });
});

test('링크만 붙여 넣으면 가게를 알 수 없다고 알려 준다', () => {
  assert.deepEqual(parsePastedPlace('https://naver.me/abcd1234'), { linkOnly: true });
  assert.deepEqual(parsePastedPlace('https://place.map.kakao.com/12345'), { linkOnly: true });
  assert.deepEqual(parsePastedPlace('[카카오맵]\nkko.to/abc'), { linkOnly: true });
});

test('같은 이름 결과 중 붙여 넣은 주소와 겹치는 곳을 앞으로 올린다', () => {
  const results = [
    { id: 'a', road_address_name: '서울 강남구 테헤란로 1' },
    { id: 'b', road_address_name: '서울 성동구 왕십리로4길 28-2' },
    { id: 'c', address_name: '서울 성동구 성수동1가 1' }
  ];
  assert.deepEqual(rankByAddress(results, '서울 성동구 왕십리로4길 28-2').map(r => r.id), ['b', 'c', 'a']);
  assert.deepEqual(rankByAddress(results, '').map(r => r.id), ['a', 'b', 'c']);
});

test('이름에 이미 구 이름이 있으면 검색어에 또 붙이지 않는다', () => {
  assert.equal(parsePastedPlace('성동구청 구내식당\n서울 성동구 고산자로 270').query, '성동구청 구내식당');
});

// 2026-12-24 실제 아이폰 앱에서 "공유 → 복사"한 문구 그대로 (카카오 검색에서 둘 다 같은 가게가 맨 위로 나왔다)
test('실제 카카오맵 공유 문구: 이름표와 가게 이름 한 줄', () => {
  assert.deepEqual(parsePastedPlace('[카카오맵] 노량해전'), { name: '노량해전', address: '', query: '노량해전' });
});

test('실제 네이버 지도 공유 문구: 이름·주소(줄 끝 \\r 포함)·짧은 링크', () => {
  const text = '노량해전 노량진횟집\n서울 동작구 만양로16길 4 1층 노량해전\r\nhttps://naver.me/5rsMb3G7';
  assert.deepEqual(parsePastedPlace(text), {
    name: '노량해전 노량진횟집', address: '서울 동작구 만양로16길 4 1층 노량해전', query: '동작구 노량해전 노량진횟집'
  });
});

test('안드로이드 공유 주소의 본문·제목·링크를 한 글로 이어 붙인다', () => {
  assert.equal(sharedTargetText(''), null);
  assert.equal(sharedTargetText('?metrics=off'), null);
  const text = sharedTargetText('?share_title=%EB%85%B8%EB%9F%89%ED%95%B4%EC%A0%84&share_url=https%3A%2F%2Fnaver.me%2Fabcd');
  assert.equal(text, '노량해전\nhttps://naver.me/abcd');
  assert.deepEqual(parsePastedPlace(text), { name: '노량해전', address: '', query: '노량해전' });
});

test('본문에 이름이 있으면 제목보다 본문의 이름을 쓰고, 칸끼리 똑같은 값은 한 번만 넣는다', () => {
  assert.equal(sharedTargetText('?share_title=a&share_text=a'), 'a');
  const params = new URLSearchParams({ share_title: '카카오맵', share_text: '[카카오맵] 노량해전\nhttps://kko.to/x', share_url: 'https://kko.to/x' });
  const text = sharedTargetText(`?${params}`);
  assert.equal(text, '[카카오맵] 노량해전\nhttps://kko.to/x\n카카오맵\nhttps://kko.to/x');
  assert.equal(parsePastedPlace(text).name, '노량해전');
});
