import test from 'node:test';
import assert from 'node:assert/strict';
import { markSent } from '../src/lib/metrics.js';

test('같은 단계는 하루에 한 번만 보낸다', () => {
  const first = markSent({}, 'save', '2026-12-24');
  assert.deepEqual(first, { save: '2026-12-24' });
  assert.equal(markSent(first, 'save', '2026-12-24'), null);
  assert.deepEqual(markSent(first, 'save', '2026-12-25'), { save: '2026-12-25' });
});

test('단계마다 따로 센다', () => {
  assert.deepEqual(markSent({ visit: '2026-12-24' }, 'search', '2026-12-24'), { visit: '2026-12-24', search: '2026-12-24' });
});

test('정해진 단계 이름이 아니면 보내지 않는다', () => {
  assert.equal(markSent({}, 'searchQuery:성수카페', '2026-12-24'), null);
});
