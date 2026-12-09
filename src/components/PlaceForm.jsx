// 맛집 추가·수정 폼. place가 있으면 수정, 없으면 새로 추가(preset은 검색 결과에서 미리 채울 값)
import { useState } from 'react';
import { TAGS, TAG_ICONS, distance, formatDistance, findDuplicate } from '../lib/places.js';

export default function PlaceForm({ place, preset, latlng, places, onSave, onCancel }) {
  const [name, setName] = useState(place?.name ?? preset?.name ?? '');
  const [status, setStatus] = useState(place?.status ?? 'visited');
  const [tag, setTag] = useState(place?.tag ?? preset?.tag ?? '');
  const [rating, setRating] = useState(place?.rating ?? 3);
  const [memo, setMemo] = useState(place?.memo ?? '');
  const [nameError, setNameError] = useState('');
  const [duplicate, setDuplicate] = useState(null);   // 한 번 경고한 중복 가게. 다시 누르면 그대로 저장

  function submit(ev) {
    ev.preventDefault();
    if (!name.trim()) {
      setNameError('가게 이름을 적어 주세요.');
      document.getElementById('placeName').focus();
      return;
    }
    const data = { name: name.trim(), status, tag: tag || undefined, rating: Number(rating), memo: memo.trim() };
    if (!place && !duplicate) {
      // 이미 저장한 가게 같으면 한 번 알려주고, 저장을 한 번 더 누르면 그대로 추가한다
      const dup = findDuplicate({ ...data, lat: latlng[0], lng: latlng[1], kakaoId: preset?.kakaoId }, places);
      if (dup) {
        setDuplicate(dup);
        return;
      }
    }
    onSave(data);
  }

  return (
    <form className="place-form" onSubmit={submit} noValidate>
      <div className="place-form__head">
        <h2>{place ? '맛집 수정' : '새 맛집 추가'}</h2>
        {!place && <p className="muted">지도를 누르면 위치를 옮길 수 있어요.</p>}
      </div>

      <div className="form-row">
        <label htmlFor="placeName">가게 이름</label>
        <input id="placeName" className="field" value={name} autoComplete="off" autoFocus={!preset}
          aria-invalid={nameError ? 'true' : undefined} aria-describedby={nameError ? 'placeNameError' : undefined}
          onChange={e => { setName(e.target.value); setNameError(''); setDuplicate(null); }} />
        {nameError && <p id="placeNameError" className="field__error">{nameError}</p>}
      </div>

      <fieldset className="form-row">
        <legend>분류</legend>
        <div className="segmented">
          {[['visited', '가본 곳'], ['want', '가고 싶은 곳']].map(([v, label]) => (
            <label key={v} className="segmented__item">
              <input type="radio" name="status" value={v} checked={status === v} onChange={() => setStatus(v)} />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="form-row">
        <legend>음식 종류</legend>
        <div className="chips chips--wrap">
          {['', ...TAGS].map(t => (
            <label key={t || 'none'} className="chip chip--radio">
              <input type="radio" name="tag" value={t} checked={tag === t} onChange={() => setTag(t)} />
              <span>{t ? `${TAG_ICONS[t]} ${t}` : '선택 안 함'}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {status === 'visited' && (
        <fieldset className="form-row">
          <legend>별점</legend>
          <div className="stars-input">
            {[1, 2, 3, 4, 5].map(n => (
              <label key={n} className="stars-input__item" title={`${n}점`}>
                <input type="radio" name="rating" value={n} checked={Number(rating) === n} onChange={() => setRating(n)} />
                <span aria-hidden="true" className={n <= rating ? 'on' : ''}>★</span>
                <span className="visually-hidden">{n}점</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="form-row">
        <label htmlFor="placeMemo">메모</label>
        <textarea id="placeMemo" className="field" rows="3" placeholder="추천 메뉴, 분위기 등"
          value={memo} onChange={e => setMemo(e.target.value)} />
      </div>

      {duplicate && (
        <p className="warning" role="alert">
          이미 저장한 “{duplicate.name}”({formatDistance(distance(latlng, [duplicate.lat, duplicate.lng]))} 거리)과
          같은 가게 같아요. 그래도 추가하려면 한 번 더 누르세요.
        </p>
      )}

      <div className="btn-row">
        <button type="submit" className="btn btn--primary">{duplicate ? '그래도 저장' : place ? '수정 저장' : '저장'}</button>
        <button type="button" className="btn btn--secondary" onClick={onCancel}>취소</button>
      </div>
    </form>
  );
}
