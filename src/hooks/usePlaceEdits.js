// 저장한 맛집 기록 고치기: 방문 기록(또 갔어요·날짜 수정)과 모음(넣기·빼기·이름 바꾸기)
import { withVisit, changeVisit, validVisitDate, today, changeCollectionMembers, renameCollection } from '../lib/places.js';

export default function usePlaceEdits({ setPlaces, visitPlaceId, collection, setSelectedCollection }) {
  function visitAgain(p) {
    setPlaces(ps => ps.map(x => (x.id === p.id ? withVisit(x) : x)));
  }

  // 방문 날짜 하나를 고치거나 더한다. 실패하면 안내 문구를, 성공하면 빈 문자열을 돌려준다
  function editVisit(previous, day, note) {
    if (day && (!validVisitDate(day) || day > today())) return '방문 가능한 날짜를 선택해 주세요.';
    let error = '맛집이 삭제됐어요.';
    setPlaces(current => current.map(place => {
      if (place.id !== visitPlaceId) return place;
      const next = changeVisit(place, previous, day, note);
      error = next ? '' : '이미 기록한 날짜이거나 방문 내역이 변경됐어요.';
      return next || place;
    }));
    return error;
  }

  // 고른 맛집들을 모음에 넣거나 뺀다. 실제로 바뀐 개수를 돌려준다
  function editCollectionMembers(ids, name, add) {
    let count = 0;
    setPlaces(current => {
      const changed = new Set(current.filter(place => ids.has(place.id)
        && Boolean(place.collections?.includes(name)) !== add).map(place => place.id));
      count = changed.size;
      return count ? changeCollectionMembers(current, changed, name, add) : current;
    });
    return count;
  }

  // 같은 이름의 모음이 이미 있으면 바꾸지 않고 false를 돌려준다
  function renamePlaceCollection(previous, next) {
    let renamed = false;
    setPlaces(current => {
      if (current.some(place => place.collections?.includes(next))) return current;
      renamed = true;
      return renameCollection(current, previous, next);
    });
    if (renamed && collection === previous) setSelectedCollection(next);
    return renamed;
  }

  return { visitAgain, editVisit, editCollectionMembers, renamePlaceCollection };
}
