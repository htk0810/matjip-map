// 맛집 추가·수정 폼. place가 있으면 수정, 없으면 새로 추가(preset은 검색 결과에서 미리 채울 값)
import { useEffect, useRef, useState } from 'react';
import { TAGS, TAG_ICONS, distance, formatDistance, findDuplicate, cleanCollectionNames, today, withVisit, validVisitDate, josa } from '../lib/places.js';
import SearchBox from './SearchBox.jsx';
import { shrinkPhoto, usePhotoUrl } from '../lib/photos.js';

export default function PlaceForm({ place, preset, latlng, places, collections, initialCollections, onSave, onMerge, onCancel, onMovePin, onKakaoPosition, moving }) {
  const [name, setName] = useState(place?.name ?? preset?.name ?? '');
  const [status, setStatus] = useState(place?.status ?? preset?.status ?? 'want');
  const [statusChanged, setStatusChanged] = useState(false);
  const [tag, setTag] = useState(place?.tag ?? preset?.tag ?? '');
  const [rating, setRating] = useState(place?.rating);
  const [visitDay, setVisitDay] = useState('');
  const [memo, setMemo] = useState(place?.memo ?? '');
  const [selectedCollections, setSelectedCollections] = useState(initialCollections);
  const [collectionName, setCollectionName] = useState('');
  const [nameError, setNameError] = useState('');
  const [warnedMatch, setWarnedMatch] = useState(null);
  const [positionSearch, setPositionSearch] = useState(false);
  // 사진: undefined = 그대로, null = 지우기, Blob = 새 사진 (저장 버튼을 눌러야 실제로 바뀐다)
  const [photo, setPhoto] = useState(undefined);
  const [photoError, setPhotoError] = useState('');
  const savedPhotoUrl = usePhotoUrl(place?.id);
  const [newPhotoUrl, setNewPhotoUrl] = useState(null);
  useEffect(() => () => { if (newPhotoUrl) URL.revokeObjectURL(newPhotoUrl); }, [newPhotoUrl]);
  const photoUrl = photo === undefined ? savedPhotoUrl : photo ? newPhotoUrl : null;
  async function pickPhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoError('');
    try {
      const blob = await shrinkPhoto(file);
      setPhoto(blob);
      setNewPhotoUrl(URL.createObjectURL(blob));
    } catch {
      setPhotoError('이 사진은 열 수 없어요. 다른 사진을 골라 주세요.');
    }
  }
  const positionPanel = useRef(null);

  useEffect(() => {
    if (positionSearch) positionPanel.current?.querySelector('input')?.focus();
  }, [positionSearch]);

  const names = cleanCollectionNames([...selectedCollections, collectionName]);
  const fields = { name: name.trim(), status, tag: tag || undefined,
    rating: status === 'visited' ? rating : place?.rating, memo: memo.trim(),
    collections: names.length ? names : undefined };
  const recordVisit = status === 'visited' && place?.status !== 'visited';
  const dayIsValid = !recordVisit || !visitDay || (validVisitDate(visitDay) && visitDay <= today());
  const data = recordVisit && visitDay && dayIsValid ? withVisit({ ...fields, visits: place?.visits }, visitDay) : fields;
  const candidate = {
    ...place, ...data, lat: latlng[0], lng: latlng[1], kakaoId: preset?.kakaoId ?? place?.kakaoId
  };
  const duplicate = data.name ? findDuplicate(candidate, places) : undefined;
  const matchKey = duplicate ? JSON.stringify([duplicate.id, candidate.name, ...latlng]) : null;
  const showDuplicate = duplicate && (place || warnedMatch === matchKey);

  function addCollection() {
    setSelectedCollections(names);
    setCollectionName('');
  }

  function submit(ev) {
    ev.preventDefault();
    if (!data.name) {
      setNameError('가게 이름을 적어 주세요.');
      document.getElementById('placeName').focus();
      return;
    }
    if (!dayIsValid) {
      document.getElementById('placeVisitDay').reportValidity();
      return;
    }
    if (!place && duplicate && !showDuplicate) {
      setWarnedMatch(matchKey);
      return;
    }
    onSave(data, photo);
  }

  return (
    <div className="place-editor" inert={moving}>
    <form id="place-editor-form" className="place-form" onSubmit={submit} noValidate>
      <div className="place-form__head">
        <div className="place-form__title">
          <h2>{place ? '맛집 수정' : '새 맛집 추가'}</h2>
          {/* 닫기는 아래 고정된 "취소" 버튼 하나로 한다 (위·아래에 같은 버튼이 두 개 있으면 헷갈려서) */}
        </div>
        {!place && <p className="muted">지도를 누르면 위치를 옮길 수 있어요.</p>}
      </div>

      <div className="form-row">
        <label htmlFor="placeName">가게 이름</label>
        <input id="placeName" className="field" value={name} autoComplete="off" autoFocus={!preset}
          aria-invalid={nameError ? 'true' : undefined} aria-describedby={nameError ? 'placeNameError' : undefined}
          onChange={e => { setName(e.target.value); setNameError(''); setWarnedMatch(null); }} />
        {nameError && <p id="placeNameError" className="field__error">{nameError}</p>}
      </div>

      {place && (
        <fieldset className="form-row">
          <legend>핀 위치</legend>
          <div className="btn-row">
            <button type="button" className="btn btn--secondary" onClick={onMovePin}>지도에서 옮기기</button>
            <button type="button" className="btn btn--secondary" aria-expanded={positionSearch}
              onClick={() => setPositionSearch(open => !open)}>카카오 위치 찾기</button>
          </div>
          {(latlng[0] !== place.lat || latlng[1] !== place.lng || preset?.kakaoId) &&
            <p className="muted" role="status">수정 저장을 누르면 새 위치가 적용돼요.</p>}
        </fieldset>
      )}

      <fieldset className="form-row">
        <legend>분류</legend>
        <div className="segmented">
          {[['visited', '가본 곳'], ['want', '가고 싶은 곳']].map(([v, label]) => (
            <label key={v} className="segmented__item">
              <input type="radio" name="status" value={v} checked={status === v}
                onChange={() => { setStatus(v); setStatusChanged(true); }} />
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
          <legend>별점 (선택)</legend>
          <div className="stars-input">
            {[1, 2, 3, 4, 5].map(n => (
              <label key={n} className="stars-input__item" title={`${n}점`}>
                <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} />
                <span aria-hidden="true" className={n <= rating ? 'on' : ''}>★</span>
                <span className="visually-hidden">{n}점</span>
              </label>
            ))}
          </div>
          {rating !== undefined && (
            <button type="button" className="link-button rating-reset" onClick={() => setRating(undefined)}>별점 지우기</button>
          )}
        </fieldset>
      )}
      {recordVisit && (
        <div className="form-row">
          <label htmlFor="placeVisitDay">방문 날짜 (선택)</label>
          <input id="placeVisitDay" className="field" type="date" max={today()} value={visitDay}
            onChange={e => setVisitDay(e.target.value)} />
        </div>
      )}

      <div className="form-row">
        <label htmlFor="placeMemo">메모</label>
        <textarea id="placeMemo" className="field" rows="3" placeholder="추천 메뉴, 분위기 등"
          value={memo} onChange={e => setMemo(e.target.value)} />
      </div>

      <div className="form-row">
        <span className="form-label" id="placePhotoLabel">메뉴 사진 (선택)</span>
        {photoUrl ? (
          <div className="photo-field">
            <img src={photoUrl} alt="고른 맛집 사진" className="photo-field__img" />
            <div className="photo-field__actions">
              <label className="btn btn--secondary photo-field__pick">
                사진 바꾸기
                <input type="file" accept="image/*" onChange={pickPhoto} aria-labelledby="placePhotoLabel" />
              </label>
              <button type="button" className="btn btn--secondary" onClick={() => setPhoto(null)}>사진 빼기</button>
            </div>
          </div>
        ) : (
          <label className="photo-field__empty">
            <span aria-hidden="true">📷</span> 사진 고르기
            <input type="file" accept="image/*" onChange={pickPhoto} aria-labelledby="placePhotoLabel" />
          </label>
        )}
        {photoError && <p className="field__error" role="alert">{photoError}</p>}
        <p className="muted">사진은 이 기기에 저장돼요. 맛집을 공유할 때 사진을 함께 보낼 수 있어요.</p>
      </div>

      <fieldset className="form-row">
        <legend>맛집 모음</legend>
        <div className="chips chips--wrap">
          {cleanCollectionNames([...collections, ...selectedCollections]).map(name => (
            <label key={name} className="chip chip--radio">
              <input type="checkbox" checked={selectedCollections.includes(name)}
                onChange={e => setSelectedCollections(e.target.checked
                  ? [...selectedCollections, name]
                  : selectedCollections.filter(item => item !== name))} />
              <span>{name}</span>
            </label>
          ))}
        </div>
        <div className="collection-filter">
          <input type="text" className="field" aria-label="새 모음 이름" placeholder="새 모음 이름 (예: 신대방 점심)"
            value={collectionName} maxLength={40} onChange={e => setCollectionName(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault();
                addCollection();
              }
            }} />
          <button type="button" className="btn btn--secondary" disabled={!collectionName.trim()} onClick={addCollection}>담기</button>
        </div>
      </fieldset>

      {showDuplicate && (
        <p className="warning" role="alert">
          {formatDistance(distance(latlng, [duplicate.lat, duplicate.lng]))} 거리에 있는 “{duplicate.name}”{josa(duplicate.name, '과', '와')} 같은
          가게 같아요. 합치면 두 기록의 메모, 방문 날짜, 맛집 모음이 한 가게에 남아요.
        </p>
      )}

      <div className="btn-row place-form__actions">
        {showDuplicate && (
          <button type="button" className="btn btn--primary" disabled={!dayIsValid} onClick={() => onMerge(duplicate, {
            ...candidate,
            status: place || statusChanged ? candidate.status : duplicate.status,
            rating: place || statusChanged ? candidate.rating : duplicate.rating
          }, photo)}>기존 기록과 합치기</button>
        )}
        <button type="submit" className={showDuplicate ? 'btn btn--secondary' : 'btn btn--primary'}>
          {place ? '수정 저장' : showDuplicate ? '별도로 저장' : '저장'}
        </button>
        <button type="button" className="btn btn--secondary" onClick={onCancel}>취소</button>
      </div>
    </form>
    {positionSearch && (
      <section className="position-search notice" aria-label="카카오 위치 검색" ref={positionPanel}>
        <h3 className="notice__title">새 위치로 사용할 가게</h3>
        <SearchBox inputId="positionSearchInput" onPick={result => {
          onKakaoPosition(result);
          setPositionSearch(false);
        }} />
      </section>
    )}
    </div>
  );
}
