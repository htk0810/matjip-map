// 내 위치 찾기와 거리 필터(1km·3km): 위치가 아직 없으면 먼저 찾고 필터를 건다
import { useState } from 'react';
import { getCurrentLocation } from '../lib/nearby.js';

export default function useMyLocation({ map, setMessage, setFilters }) {
  const [myPos, setMyPos] = useState(null);           // 내 위치 [위도, 경도]

  async function locateMe(onFound) {
    setMessage('위치를 찾는 중…');
    let here;
    try {
      here = await getCurrentLocation();
    } catch (error) {
      setMessage(error.message);
      return;
    }
    setMyPos(here);
    setMessage('');
    onFound(here);
  }
  function applyNear(meters, here = myPos) {
    setFilters(f => ({ ...f, near: meters }));
    if (meters && here) map?.fitRadius(here, meters);
  }
  function onNear(meters) {
    if (meters && !myPos) locateMe(here => applyNear(meters, here));
    else applyNear(meters);
  }

  return { myPos, setMyPos, locateMe, onNear };
}
