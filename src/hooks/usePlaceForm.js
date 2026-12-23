// 맛집 추가·수정 폼: 폼 열기, 지도에서 위치 고르기, 저장·합치기, 검색 결과 바로 저장
import { useEffect, useState } from 'react';
import { tagFromCategory, mergePlaces, findDuplicate, josa, today } from '../lib/places.js';
import { setPhoto, deletePhoto, movePhoto } from '../lib/photos.js';
import { reconcilePlaces } from '../lib/placeSync.js';
import { track } from '../lib/metrics.js';

const PHOTO_FAILED = '사진을 저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.';
const DELETED_ELSEWHERE = '다른 기기에서 이 맛집을 삭제했어요.';

export default function usePlaceForm({ places, setPlaces, map, owner, collection, setMessage, setSheetOpen, revealSavedPlace }) {
  const [form, setForm] = useState(null);             // 열린 폼 { latlng, place?, preset?, moving? }
  const [addSpot, setAddSpot] = useState(null);       // 지도를 눌러 "여기에 추가할까요?"를 묻는 위치

  useEffect(() => { setForm(null); }, [owner]);

  function openForm(latlng, place = null, preset = null) {
    setAddSpot(null);
    map?.closePopup();
    setForm({ latlng, place, preset,
      initialCollections: place?.collections || (!place && collection ? [collection] : []) });
    setSheetOpen(true);
  }
  function onMapClick(latlng) {
    if (form?.moving) finishMovingPin(latlng);
    else if (form && !form.place) setForm({ ...form, latlng });
    else if (!form) setAddSpot(latlng);
  }
  function movePin() {
    map?.closePopup();
    setForm(current => ({ ...current, moving: true }));
    setSheetOpen(false);
  }
  function finishMovingPin(latlng) {
    setForm(current => current && ({ ...current, latlng: latlng || current.latlng, moving: false }));
    setSheetOpen(true);
  }
  function applyKakaoPosition(result) {
    const latlng = [Number(result.y), Number(result.x)];
    if (!latlng.every(Number.isFinite)) return;
    setForm(current => current && ({ ...current, latlng, preset: { ...current.preset, kakaoId: result.id } }));
    map?.moveTo(latlng, 3);
  }

  function savePlace(data, photo) {
    let saved;
    if (form.place) {
      const current = places.find(p => p.id === form.place.id);
      if (!current) {
        setForm(null);
        return setMessage(DELETED_ELSEWHERE);
      }
      saved = { ...form.place, ...data, lat: form.latlng[0], lng: form.latlng[1],
        kakaoId: form.preset?.kakaoId ?? form.place.kakaoId };
      if (saved.status === 'want' && current.status !== 'want') saved.wantSince = today();
      [saved] = reconcilePlaces([form.place], [saved], [current]);
      setPlaces(ps => ps.map(p => (p.id === saved.id ? saved : p)));
    } else {
      saved = { id: crypto.randomUUID(), ...data, lat: form.latlng[0], lng: form.latlng[1], kakaoId: form.preset?.kakaoId,
        wantSince: data.status === 'want' ? today() : undefined };
      setPlaces(ps => [...ps, saved]);
      track('save');
    }
    // 사진은 맛집 목록과 따로 이 기기(IndexedDB)에 저장한다
    if (photo !== undefined) {
      (photo ? setPhoto(saved.id, photo) : deletePhoto(saved.id)).catch(() => setMessage(PHOTO_FAILED));
    }
    revealSavedPlace(saved);
    setForm(null);
  }

  function mergePlace(target, incoming, photo) {
    const sourceId = form.place?.id;
    const current = places.find(p => p.id === sourceId);
    if (form.place && !current) {
      setForm(null);
      return setMessage(DELETED_ELSEWHERE);
    }
    const [source] = current ? reconcilePlaces([form.place], [incoming], [current]) : [incoming];
    const merged = mergePlaces(target, source);
    setPlaces(ps => ps.filter(p => sourceId === undefined || p.id !== sourceId)
      .map(p => p.id === target.id ? merged : p));
    // 사진: 폼에서 새로 골랐으면 합쳐진 가게 사진으로 쓰고, "사진 빼기"면 원래 가게 사진만 지운다.
    // 손대지 않았으면 원래 가게 사진을 합쳐진 가게로 옮긴다 (합쳐진 가게 사진이 이미 있으면 그쪽을 남긴다)
    const photoFailed = () => setMessage(PHOTO_FAILED);
    if (photo) setPhoto(target.id, photo).catch(photoFailed);
    if (photo !== undefined) {
      if (sourceId !== undefined) deletePhoto(sourceId).catch(() => {});
    } else if (sourceId !== undefined) {
      movePhoto(sourceId, target.id).catch(photoFailed);
    }
    revealSavedPlace(merged);
    setForm(null);
    setMessage(`“${merged.name}” 기록을 합쳤어요.`);
  }

  // 카카오 검색 결과를 눌렀을 때: 그 자리로 이동하고 이름·업종을 채운 폼을 연다
  function pickSearchResult(r) {
    const latlng = [Number(r.y), Number(r.x)];
    map?.moveTo(latlng, 3);
    openForm(latlng, null, { name: r.place_name, kakaoId: r.id, tag: tagFromCategory(r.category_name) });
  }

  // 검색 결과를 폼 없이 "가고 싶은 곳"으로 바로 저장한다. 이미 있으면 합치기 폼을 연다
  function quickSave(r) {
    const saved = {
      id: crypto.randomUUID(), name: r.place_name, status: 'want', memo: '',
      lat: Number(r.y), lng: Number(r.x), kakaoId: r.id, tag: tagFromCategory(r.category_name),
      collections: collection ? [collection] : undefined, wantSince: today()
    };
    if (!Number.isFinite(saved.lat) || !Number.isFinite(saved.lng)) return;
    let duplicate;
    setPlaces(current => {
      duplicate = findDuplicate(saved, current);
      return duplicate ? current : [...current, saved];
    });
    if (duplicate) {
      map?.moveTo([saved.lat, saved.lng], 3);
      return openForm([saved.lat, saved.lng], null, {
        name: saved.name, kakaoId: saved.kakaoId, tag: saved.tag, status: 'want'
      });
    }
    track('save');
    revealSavedPlace(saved);
    setMessage(`“${saved.name}”${josa(saved.name, '을', '를')} 가고 싶은 곳에 저장했어요.`);
    return true;
  }

  return {
    form, setForm, addSpot, setAddSpot, openForm, onMapClick, movePin, finishMovingPin,
    applyKakaoPosition, savePlace, mergePlace, pickSearchResult, quickSave
  };
}
