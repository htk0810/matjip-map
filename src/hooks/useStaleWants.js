// 오래 묵은 가고 싶은 곳 다시 꺼내기: 30일 넘게 가지 않은 곳을 보여 주고 "갔어요 / 관심 없어요 / 다음에 볼게요"로 정리한다
import { useState } from 'react';
import { staleWants, markVisited, josa } from '../lib/places.js';

const DAY = 24 * 60 * 60 * 1000;
const SNOOZE_KEY = 'staleWantsSnoozeUntil';
const SNOOZE_DAYS = 7;

export default function useStaleWants({ places, setPlaces, deletePlace, setMessage }) {
  const [snoozeUntil, setSnoozeUntil] = useState(() => Number(localStorage.getItem(SNOOZE_KEY)) || 0);
  const stale = Date.now() < snoozeUntil ? [] : staleWants(places);

  function markWentThere(p) {
    setPlaces(ps => ps.map(x => (x.id === p.id ? markVisited(x) : x)));
    setMessage(`“${p.name}”${josa(p.name, '을', '를')} 가본 곳으로 옮기고 오늘 방문을 기록했어요. 날짜는 방문 기록에서 고칠 수 있어요.`);
  }

  function later() {
    const until = Date.now() + SNOOZE_DAYS * DAY;
    localStorage.setItem(SNOOZE_KEY, until);
    setSnoozeUntil(until);
  }

  return { stale, markWentThere, notInterested: deletePlace, later };
}
