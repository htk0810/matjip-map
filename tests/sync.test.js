import test from 'node:test';
import assert from 'node:assert/strict';
import { reconcilePlaces, samePlaces, syncPlaces } from '../src/lib/placeSync.js';

test('first sync keeps records already on either device, including legacy numeric IDs', () => {
  const phone = { id: 123, name: '휴대폰' };
  const mac = { id: 'new-id', name: '맥' };
  assert.deepEqual(reconcilePlaces([], [phone], [mac]), [mac, phone]);
});

test('only changed fields are uploaded and visit, collection and memo changes are combined', () => {
  const base = { id: 1, name: '가게', tag: '한식', memo: '처음', visits: ['2026-12-01'], collections: ['이전', '공통'] };
  const local = { ...base, name: '새 이름', visits: ['2026-12-01', '2026-12-02'], collections: ['공통', '휴대폰'], memo: '휴대폰 메모' };
  const remote = { ...base, tag: '분식', visits: ['2026-12-01', '2026-12-03'], collections: ['이전', '공통', '맥'], memo: '맥 메모' };
  const [updated] = reconcilePlaces([base], [local], [remote]);
  assert.deepEqual(updated, {
    id: 1, name: '새 이름', tag: '분식', memo: '맥 메모\n\n휴대폰 메모',
    visits: ['2026-12-01', '2026-12-02', '2026-12-03'], collections: ['공통', '맥', '휴대폰']
  });
  assert.deepEqual(reconcilePlaces([base], [local], [updated]), [updated]);
});

test('deletion wins when an offline device edits a record that was already synchronized', () => {
  const before = { id: 1, memo: '원래 내용' };
  const edit = { ...before, memo: '오프라인 수정' };
  const another = { id: 2, memo: '다른 가게' };
  assert.deepEqual(reconcilePlaces([before], [edit], [another]), [another]);
  assert.deepEqual(reconcilePlaces([before], [], [another, edit]), [another]);
  assert.equal(samePlaces([before], [{ memo: '원래 내용', id: 1, tag: undefined }]), true);
});

test('a concurrent write is fetched and combined on retry, with no repeat write after success', async () => {
  const first = { id: 1, name: '기존' };
  const local = { id: 2, name: '로컬' };
  const other = { id: 3, name: '다른 기기' };
  let row = { revision: 1, places: [first] };
  let writes = 0;
  const remote = {
    read: async () => row,
    write: async (owner, revision, places) => {
      assert.equal(owner, 'account');
      writes++;
      if (writes === 1) row = { revision: 2, places: [first, other] };
      if (row.revision !== revision) return false;
      row = { revision: revision + 1, places };
      return true;
    }
  };
  const saved = await syncPlaces(remote, 'account', [first], [first, local]);
  assert.deepEqual(saved, [first, other, local]);
  assert.deepEqual(await syncPlaces(remote, 'account', saved, saved), saved);
  assert.equal(writes, 2);
});

test('두 기기의 같은 맛집 수정이 충돌해도 양쪽 메모와 방문 기록을 보존한다', async () => {
  const original = { id: 'demo', name: '예시 식당', memo: '처음 저장', visits: ['2026-12-01'] };
  const base = [original];
  const phone = [{ ...original, memo: '휴대폰: 국수가 맛있었어요.', visits: ['2026-12-01', '2026-12-03'] }];
  const laptop = [{ ...original, memo: '노트북: 조용한 좌석이 있어요.', visits: ['2026-12-01', '2026-12-05'] }];
  let row = { revision: 1, places: base };
  const attemptedRevisions = [];
  const remote = {
    read: async () => row,
    write: async (_owner, revision, places) => {
      attemptedRevisions.push(revision);
      if (attemptedRevisions.length === 1) row = { revision: 2, places: laptop };
      if (row.revision !== revision) return false;
      row = { revision: revision + 1, places };
      return true;
    }
  };

  const result = await syncPlaces(remote, 'demo-account', base, phone);
  assert.deepEqual(attemptedRevisions, [1, 2]);
  assert.deepEqual(row, {
    revision: 3,
    places: [{
      ...original,
      memo: '노트북: 조용한 좌석이 있어요.\n\n휴대폰: 국수가 맛있었어요.',
      visits: ['2026-12-01', '2026-12-03', '2026-12-05']
    }]
  });
  assert.deepEqual(result, row.places);
  assert.deepEqual(await syncPlaces(remote, 'demo-account', laptop, laptop), result);
  assert.deepEqual(attemptedRevisions, [1, 2]);
});

test('sync merges notes from different visit dates and drops notes for deleted visits', () => {
  const base = { id: 9, visits: ['2024-01-01', '2024-01-02'], visitNotes: { '2024-01-01': '국수' } };
  const local = { ...base, visits: ['2024-01-02', '2024-01-03'], visitNotes: { '2024-01-03': '만두' } };
  const remote = { ...base, visitNotes: { '2024-01-01': '냉면', '2024-01-02': '비빔면' } };
  const [merged] = reconcilePlaces([base], [local], [remote]);
  assert.deepEqual(merged.visits, ['2024-01-02', '2024-01-03']);
  assert.deepEqual(merged.visitNotes, { '2024-01-02': '비빔면', '2024-01-03': '만두' });
  assert.equal(samePlaces([merged], [{ ...merged, visitNotes: { '2024-01-03': '만두', '2024-01-02': '비빔면' } }]), true);
});

test('sync keeps each pin coordinate pair and linked place ID together', () => {
  const base = { id: 1, lat: 37.5, lng: 127, kakaoId: '1' };
  const local = { ...base, lat: 37.51 };
  const remote = { ...base, lat: 37.6, lng: 127.1, kakaoId: '2', memo: '다른 기기 메모' };
  assert.deepEqual(reconcilePlaces([base], [local], [remote]), [{ ...local, memo: '다른 기기 메모' }]);
});
