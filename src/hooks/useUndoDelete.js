// 삭제와 되돌리기: 지운 맛집을 잠시 기억했다가 "되돌리기"로 원래 자리에 다시 넣는다
import { useEffect, useRef, useState } from 'react';
import { josa } from '../lib/places.js';
import { deletePhoto } from '../lib/photos.js';

export default function useUndoDelete({ places, setPlaces, setMessage, onRestore }) {
  const [removed, setRemoved] = useState(null);       // { place, index } 마지막으로 지운 맛집

  // 삭제한 가게의 사진은 "되돌리기"를 더는 못 할 때(알림을 닫거나 다른 가게를 지울 때) 이 기기에서 지운다
  const latestPlaces = useRef(places);
  latestPlaces.current = places;
  useEffect(() => {
    if (!removed) return undefined;
    const id = removed.place.id;
    return () => {
      if (!latestPlaces.current.some(p => p.id === id)) deletePhoto(id).catch(() => {});
    };
  }, [removed]);

  function deletePlace(p) {
    let deleted;
    setPlaces(current => {
      const index = current.findIndex(place => place.id === p.id);
      if (index < 0) return current;
      deleted = { place: current[index], index };
      return current.filter(place => place.id !== p.id);
    });
    if (deleted) setRemoved(deleted);
  }

  function undoDelete() {
    if (!removed) return;
    setPlaces(current => {
      if (current.some(place => place.id === removed.place.id)) return current;
      const next = [...current];
      next.splice(removed.index, 0, removed.place);
      return next;
    });
    onRestore(removed.place);
    setMessage(`“${removed.place.name}”${josa(removed.place.name, '을', '를')} 복구했어요.`);
    setRemoved(null);
  }

  return { removed, deletePlace, undoDelete, clearRemoved: () => setRemoved(null) };
}
