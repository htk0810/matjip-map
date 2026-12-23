// 공유: 맛집 목록을 링크로 보내고(#share=…), 친구가 보낸 링크를 열면 그 맛집들을 보여 준다
import { useEffect, useRef, useState } from 'react';
import { today } from '../lib/places.js';
import { decodeShare, fromBase64Url, isDuplicate, makeShareUrl } from '../lib/share.js';
import { deletePhoto, setPhoto } from '../lib/photos.js';
import { track } from '../lib/metrics.js';

function toPlace(s) {
  return { id: crypto.randomUUID(), name: s.name, status: 'want', memo: s.memo, lat: s.lat, lng: s.lng, kakaoId: s.kakaoId, tag: s.tag, wantSince: today() };
}

export default function useSharedLink({ map, owner, setPlaces, setMessage, setSheetOpen }) {
  const [shared, setShared] = useState(null);         // 친구가 보낸 맛집 목록
  const [shareError, setShareError] = useState('');
  const [adding, setAdding] = useState(false);
  const importing = useRef(false);

  // ───── 공유 보내기 ─────
  async function shareList(list, label) {
    if (list.length === 0) return setMessage('공유할 맛집이 없어요.');
    let url;
    try {
      url = await makeShareUrl(list);
    } catch {
      return setMessage('공유 링크를 만들지 못했어요.');
    }
    const text = `${label} 맛집 ${list.length}곳을 보냈어요.`;
    if (navigator.share) {
      try {
        await navigator.share({ title: '포크스팟', text, url });
        track('share');
        return setMessage('');
      } catch (e) {
        if (e.name === 'AbortError') return;   // 사용자가 공유 창을 닫음
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      track('share');
      setMessage(`${label} ${list.length}곳 링크를 복사했어요. 카톡 등에 붙여넣어 보내세요.`);
    } catch {
      setMessage('링크를 복사하지 못했어요. 브라우저의 클립보드 권한을 확인해 주세요.');
    }
  }

  // ───── 공유 받기: 주소에 #share=가 있으면 친구가 보낸 맛집을 보여준다 ─────
  useEffect(() => {
    let active = true;
    let request = 0;
    async function handleSharedLink() {
      if (!location.hash.startsWith('#share=')) return;
      const hash = location.hash;
      const current = ++request;
      let list;
      try {
        list = await decodeShare(hash.slice('#share='.length));
      } catch {
        list = null;
      }
      if (!active || current !== request || location.hash !== hash) return;
      history.replaceState(null, '', location.pathname + location.search);
      setSheetOpen(true);
      setShared(list?.length ? list : null);
      setShareError(list?.length ? '' : list
        ? '링크에 추가할 맛집이 없어요. 보낸 사람에게 링크를 다시 요청해 주세요.'
        : '공유 링크를 읽지 못했어요. 보낸 사람에게 링크를 다시 요청해 주세요.');
    }
    handleSharedLink();
    window.addEventListener('hashchange', handleSharedLink);   // 페이지가 열린 채로 다른 공유 링크를 열어도 받게
    return () => {
      active = false;
      window.removeEventListener('hashchange', handleSharedLink);
    };
  }, [setSheetOpen]);

  useEffect(() => {
    if (map && shared) map.fitPositions(shared.map(s => [s.lat, s.lng]), { minLevel: 4 });
  }, [map, shared]);

  async function addPlaces(list, showCount) {
    if (importing.current) return;
    importing.current = true;
    setAdding(true);
    const photoEntry = list.find(entry => entry.photo);
    const photoPlace = photoEntry && toPlace(photoEntry);
    let photoSaved = false;
    let saved = false;
    let keptPhoto = false;
    let added = 0;
    try {
      // 사진 쓰기가 끝나야 화면에 추가 완료를 표시해요. 바로 새로고침해도 사진이 남아요.
      if (photoPlace) {
        const jpeg = new Blob([fromBase64Url(photoEntry.photo)], { type: 'image/jpeg' });
        photoSaved = await setPhoto(photoPlace.id, jpeg).then(() => true, () => false);
      }
      saved = setPlaces(current => {
        const next = [...current];
        for (const entry of list) {
          if (isDuplicate(entry, next)) continue;
          if (entry === photoEntry) {
            next.push(photoPlace);
            keptPhoto = true;
          } else {
            next.push(toPlace(entry));
          }
          added++;
        }
        return added ? next : current;
      }, owner ?? null);
      if (saved && keptPhoto && !photoSaved) setMessage('맛집은 추가했지만 메뉴 사진을 저장하지 못했어요.');
      else if (saved && showCount) setMessage(`${added}곳을 “가고 싶은 곳”에 추가했어요.`);
    } catch {
      setMessage('맛집을 추가하지 못했어요. 브라우저 저장 공간을 확인해 주세요.');
    } finally {
      if (photoSaved && (!saved || !keptPhoto)) deletePhoto(photoPlace.id).catch(() => {});
      importing.current = false;
      setAdding(false);
    }
  }

  return {
    shared, adding, closeShared: () => setShared(null), shareList,
    shareError, dismissShareError: () => setShareError(''),
    addShared: entry => addPlaces([entry], false),
    addAllShared: () => addPlaces(shared, true)
  };
}
