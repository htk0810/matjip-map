// 공유: 맛집 목록을 링크로 보내고(#share=…), 친구가 보낸 링크를 열면 그 맛집들을 보여 준다
import { useEffect, useState } from 'react';
import { encodeShare, decodeShare, isDuplicate } from '../lib/share.js';

function toPlace(s) {
  return { id: crypto.randomUUID(), name: s.name, status: 'want', memo: s.memo, lat: s.lat, lng: s.lng, kakaoId: s.kakaoId, tag: s.tag };
}

export default function useSharedLink({ map, places, setPlaces, setMessage, setSheetOpen }) {
  const [shared, setShared] = useState(null);         // 친구가 보낸 맛집 목록

  // ───── 공유 보내기 ─────
  async function shareList(list, label) {
    if (list.length === 0) return setMessage('공유할 맛집이 없어요.');
    const url = `${location.origin}${location.pathname}#share=${await encodeShare(list)}`;
    const text = `${label} 맛집 ${list.length}곳을 보냈어요.`;
    if (navigator.share) {
      try {
        await navigator.share({ title: '포크스팟', text, url });
        return setMessage('');
      } catch (e) {
        if (e.name === 'AbortError') return;   // 사용자가 공유 창을 닫음
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setMessage(`${label} ${list.length}곳 링크를 복사했어요. 카톡 등에 붙여넣어 보내세요.`);
    } catch {
      setMessage('링크를 복사하지 못했어요. 브라우저의 클립보드 권한을 확인해 주세요.');
    }
  }

  // ───── 공유 받기: 주소에 #share=가 있으면 친구가 보낸 맛집을 보여준다 ─────
  useEffect(() => {
    if (!map) return;
    async function handleSharedLink() {
      if (!location.hash.startsWith('#share=')) return;
      const code = location.hash.slice('#share='.length);
      history.replaceState(null, '', location.pathname + location.search);   // 새로고침해도 다시 안 뜨게 주소에서 지운다
      let list;
      try {
        list = await decodeShare(code);
      } catch {
        return setMessage('공유 링크를 읽지 못했어요. 링크가 잘리지 않았는지 확인해 주세요.');
      }
      if (list.length === 0) return;
      setShared(list);
      setSheetOpen(true);
      map.fitPositions(list.map(s => [s.lat, s.lng]), { minLevel: 4 });
    }
    handleSharedLink();
    window.addEventListener('hashchange', handleSharedLink);   // 페이지가 열린 채로 다른 공유 링크를 열어도 받게
    return () => window.removeEventListener('hashchange', handleSharedLink);
  }, [map]);

  function addShared(s) {
    if (!isDuplicate(s, places)) setPlaces(ps => [...ps, toPlace(s)]);
  }
  function addAllShared() {
    const fresh = [];
    shared.forEach(s => { if (!isDuplicate(s, [...places, ...fresh])) fresh.push(s); });
    setPlaces(ps => [...ps, ...fresh.map(toPlace)]);
    setMessage(`${fresh.length}곳을 “가고 싶은 곳”에 추가했어요.`);
  }

  return { shared, closeShared: () => setShared(null), shareList, addShared, addAllShared };
}
