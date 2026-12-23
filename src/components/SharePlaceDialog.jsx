import { useEffect, useState } from 'react';
import { getPhoto, setPhoto, shrinkPhoto, shrinkSharePhoto } from '../lib/photos.js';
import { track } from '../lib/metrics.js';
import { makeShareUrl, sharePhotoSrc, toBase64Url } from '../lib/share.js';
import LibraryDialog from './LibraryDialog.jsx';

async function photoLink(place, saved) {
  const thumbnail = await shrinkSharePhoto(saved);
  const photo = toBase64Url(new Uint8Array(await thumbnail.arrayBuffer()));
  return { photo, withPhoto: await makeShareUrl([place], photo) };
}

export default function SharePlaceDialog({ place, onClose }) {
  const [links, setLinks] = useState(null);
  const [includePhoto, setIncludePhoto] = useState(false);
  const [status, setStatus] = useState('');
  const [savingPhoto, setSavingPhoto] = useState(false);

  useEffect(() => {
    let active = true;
    async function prepare() {
      const plain = await makeShareUrl([place]);
      if (!active) return;
      let attachment;
      let photoFailed = false;
      try {
        const saved = await getPhoto(place.id);
        if (saved) attachment = await photoLink(place, saved);
      } catch {
        photoFailed = true;
      }
      if (active) setLinks({ plain, ...attachment, photoFailed });
    }
    prepare().catch(() => { if (active) setStatus('공유 링크를 만들지 못했어요.'); });
    return () => { active = false; };
  }, [place]);

  async function pickMenuPhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setSavingPhoto(true);
    setStatus('');
    try {
      const saved = await shrinkPhoto(file);
      const attachment = await photoLink(place, saved);
      await setPhoto(place.id, saved);
      setLinks(current => ({ ...current, ...attachment, photoFailed: false }));
      setStatus('메뉴 사진을 저장했어요.');
    } catch {
      setStatus('메뉴 사진을 저장하지 못했어요. 다른 사진을 골라 주세요.');
    } finally {
      setSavingPhoto(false);
    }
  }

  const url = !savingPhoto && (includePhoto ? links?.withPhoto : links?.plain);
  async function send(copy) {
    setStatus('');
    try {
      if (copy) {
        await navigator.clipboard.writeText(url);
        track('share');
        setStatus(includePhoto ? '메뉴 사진이 포함된 링크를 복사했어요.' : '맛집 링크를 복사했어요.');
      } else {
        await navigator.share({ title: place.name, url });
        track('share');
        onClose();
      }
    } catch (error) {
      if (error.name === 'AbortError') return;
      setStatus(copy ? '링크를 복사하지 못했어요. 브라우저의 클립보드 권한을 확인해 주세요.'
        : '공유할 수 없어요. 링크 복사를 이용해 주세요.');
    }
  }

  return (
    <LibraryDialog title="맛집 공유" subtitle={place.name} onClose={onClose}>
      {links?.withPhoto && (
        <div className="dialog-section form-row">
          <img className="share-photo-preview" src={sharePhotoSrc(links.photo)} alt="공유할 메뉴 사진 미리보기" />
          <label className="share-photo-option">
            <input type="checkbox" checked={includePhoto} onChange={event => {
              setIncludePhoto(event.target.checked);
              setStatus('');
            }} />
            먹은 메뉴 사진 함께 보내기
          </label>
          <p className="muted">사진을 넣으면 링크를 받은 사람이 볼 수 있어요.</p>
        </div>
      )}
      {links?.photoFailed && <p className="muted">메뉴 사진을 준비하지 못했어요. 맛집 링크는 보낼 수 있어요.</p>}
      {links && !links.photoFailed && !links.withPhoto && (
        <div className="dialog-section form-row">
          <p className="muted">사진을 추가하면 이 맛집에 저장돼요.</p>
          <label className="btn btn--secondary photo-field__pick">
            메뉴 사진 추가
            <input type="file" accept="image/*" disabled={savingPhoto} onChange={pickMenuPhoto} />
          </label>
        </div>
      )}
      <div className="btn-row">
        {navigator.share && <button type="button" className="btn btn--primary" disabled={!url} onClick={() => send(false)}>공유하기</button>}
        <button type="button" className="btn btn--secondary" disabled={!url} onClick={() => send(true)}>링크 복사</button>
      </div>
      <p className="dialog-status" role="status">
        {savingPhoto ? '메뉴 사진을 저장하고 있어요.' : status || (!links ? '공유 링크를 준비하고 있어요.' : '')}
      </p>
    </LibraryDialog>
  );
}
