// 사용 지표: 방문 → 검색 → 저장 → 지도 상세 → 공유 단계를 익명으로 센다.
// 이름·이메일·위치·검색어·가게 이름은 보내지 않는다. 이 브라우저에서 만든 무작위 번호와 단계 이름만 보낸다.
// 같은 단계는 하루에 한 번만 보낸다(얼마나 많이가 아니라 "그 단계까지 갔는가"를 보려고).
import { supabase } from './supabase.js';
import { today } from './places.js';

export const EVENTS = ['visit', 'search', 'save', 'detail', 'share'];
const VISITOR_KEY = 'forkspot.visitor';
const SENT_KEY = 'forkspot.metrics.sent';      // { 단계: 마지막으로 보낸 날짜 }
const OFF_KEY = 'forkspot.metrics.off';        // 주소에 ?metrics=off 를 붙여 한 번 열면 이 브라우저는 세지 않는다 (만든 사람 기기용)

// 오늘 이미 보낸 단계면 null, 아니면 오늘을 기록한 새 기록을 돌려준다
export function markSent(sent, event, day) {
  if (!EVENTS.includes(event) || sent[event] === day) return null;
  return { ...sent, [event]: day };
}

function readJson(key) {
  try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
}

function enabled() {
  if (!supabase || navigator.webdriver) return false;                 // 동기화 미설정, 자동화 테스트 브라우저
  if (location.hostname !== 'htk0810.github.io') return false;        // 개발 서버에서는 세지 않는다
  if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return false;   // 추적 거부 설정 존중
  if (new URLSearchParams(location.search).get('metrics') === 'off') localStorage.setItem(OFF_KEY, '1');
  return localStorage.getItem(OFF_KEY) !== '1';
}

export function track(event) {
  try {
    if (!enabled()) return;
    const next = markSent(readJson(SENT_KEY), event, today());
    if (!next) return;
    localStorage.setItem(SENT_KEY, JSON.stringify(next));
    let visitor = localStorage.getItem(VISITOR_KEY);
    if (!visitor) {
      visitor = crypto.randomUUID();
      localStorage.setItem(VISITOR_KEY, visitor);
    }
    // 결과를 기다리지 않는다. 통계가 실패해도 앱 동작에는 영향이 없다
    supabase.from('usage_events').insert({ visitor, event }).then(() => {}, () => {});
  } catch {
    // 저장 공간이 막힌 브라우저 등: 세지 않고 넘어간다
  }
}
