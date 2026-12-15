// 맛집 사진: 이 기기 브라우저의 IndexedDB에만 저장한다 (맛집 id → 사진 Blob).
// localStorage는 용량이 작고(약 5MB) 맛집 목록은 동기화로 서버에 올라가서, 사진은 따로 둔다.
import { useEffect, useState } from 'react';
import { MAX_SHARE_PHOTO_BYTES } from './share.js';

const DB_NAME = 'forkspot-photos';
const STORE = 'photos';
const CHANGED = 'forkspot-photo-change';   // 사진이 바뀌면 보여 주는 곳들이 다시 읽도록 알리는 이벤트
const MAX_SIDE = 800;                       // 긴 변을 이 크기로 줄여 저장 (사진 한 장 100~200KB 정도)

let opening;
function openDb() {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { opening = null; reject(request.error); };
  });
  return opening;
}

async function run(mode, work) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = work(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(request?.result);
    tx.onerror = () => reject(tx.error);
  });
}

// 예전 맛집 id는 숫자, 새 id는 글자라서 저장 열쇠는 항상 글자로 맞춘다
const keyOf = id => String(id);

export const getPhoto = id => run('readonly', store => store.get(keyOf(id)));

export async function setPhoto(id, blob) {
  await run('readwrite', store => store.put(blob, keyOf(id)));
  window.dispatchEvent(new CustomEvent(CHANGED, { detail: keyOf(id) }));
}

export async function deletePhoto(id) {
  await run('readwrite', store => store.delete(keyOf(id)));
  window.dispatchEvent(new CustomEvent(CHANGED, { detail: keyOf(id) }));
}

// 합치기: 원래 가게의 사진을 합쳐진 가게로 옮긴다. 합쳐진 가게에 사진이 이미 있으면 그쪽을 남긴다
export async function movePhoto(fromId, toId) {
  const blob = await getPhoto(fromId);
  if (!blob) return;
  if (!(await getPhoto(toId))) await setPhoto(toId, blob);
  await deletePhoto(fromId);
}

// 고른 사진을 긴 변 800px JPEG로 줄인다. 휴대폰 원본(수 MB)을 그대로 넣지 않기 위해서
function jpegThumbnail(bitmap, maxSide, quality) {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob(
    blob => blob ? resolve(blob) : reject(new Error('사진을 줄이지 못했어요.')), 'image/jpeg', quality));
}

export async function shrinkPhoto(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    return await jpegThumbnail(bitmap, MAX_SIDE, 0.82);
  } finally {
    bitmap.close();
  }
}

export async function shrinkSharePhoto(file) {
  const bitmap = await createImageBitmap(file);
  try {
    for (const [side, quality] of [[240, 0.65], [192, 0.5], [144, 0.45], [112, 0.4]]) {
      const photo = await jpegThumbnail(bitmap, side, quality);
      if (photo.size <= MAX_SHARE_PHOTO_BYTES) return photo;
    }
    throw new Error('공유할 사진을 줄이지 못했어요.');
  } finally {
    bitmap.close();
  }
}

// 화면에서 쓰는 사진 주소(blob: URL). 사진이 없으면 null
export function usePhotoUrl(id) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (id == null) return undefined;
    let current = null;
    let alive = true;
    const load = () => getPhoto(id).then(blob => {
      if (!alive) return;
      if (current) URL.revokeObjectURL(current);
      current = blob ? URL.createObjectURL(blob) : null;
      setUrl(current);
    }).catch(() => {});
    const onChange = e => { if (e.detail === keyOf(id)) load(); };
    load();
    window.addEventListener(CHANGED, onChange);
    return () => {
      alive = false;
      window.removeEventListener(CHANGED, onChange);
      if (current) URL.revokeObjectURL(current);
    };
  }, [id]);
  return url;
}
