// 알림: 친구가 보낸 맛집, 공유 링크 오류, 오래 묵은 가고 싶은 곳, 백업 알림
import { useEffect, useRef } from 'react';
import { isDuplicate, sharePhotoSrc } from '../lib/share.js';
import { daysSince } from '../lib/places.js';

export function ShareErrorNotice({ message, onClose }) {
  const notice = useRef(null);
  useEffect(() => { notice.current.focus(); }, [message]);
  return (
    <section className="notice notice--shared" tabIndex={-1} ref={notice} aria-label="공유 링크 안내">
      <p role="alert">{message}</p>
      <div className="btn-row"><button type="button" className="btn btn--secondary" onClick={onClose}>닫기</button></div>
    </section>
  );
}

export function SharedNotice({ shared, places, adding, mapReady, onAdd, onAddAll, onClose, onFocus }) {
  return (
    <section className="notice notice--shared" aria-labelledby="sharedTitle">
      <h2 id="sharedTitle" className="notice__title">친구가 보낸 맛집 {shared.length}곳</h2>
      <ul className="shared-list">
        {shared.map((s, i) => {
          const dup = isDuplicate(s, places);
          return (
            <li key={i}>
              <button type="button" className="shared-list__name" disabled={!mapReady} onClick={() => onFocus(s, i)}>
                {s.photo && <img className="shared-list__photo" src={sharePhotoSrc(s.photo)} alt="친구가 보낸 메뉴 사진" />}
                <span>{s.name}{s.tag && <span className="muted"> · {s.tag}</span>}</span>
              </button>
              <button type="button" className="tool" disabled={dup || adding} onClick={() => onAdd(s)}>{dup ? '이미 있음' : '추가'}</button>
            </li>
          );
        })}
      </ul>
      <div className="btn-row">
        <button type="button" className="btn btn--secondary" disabled={adding || shared.every(s => isDuplicate(s, places))} onClick={onAddAll}>
          모두 내 지도에 추가
        </button>
        <button type="button" className="btn btn--secondary" onClick={onClose}>닫기</button>
      </div>
    </section>
  );
}

export function BackupNotice({ daysAgo, onBackup, onLater }) {
  return (
    <section className="notice" aria-label="백업 알림">
      <p>
        {daysAgo == null ? '아직 백업한 적이 없어요.' : `마지막 백업이 ${daysAgo}일 전이에요.`}
        {' '}브라우저 데이터를 지우면 맛집 기록도 사라져요.
      </p>
      <div className="btn-row">
        <button type="button" className="btn btn--secondary" onClick={onBackup}>지금 백업</button>
        <button type="button" className="btn btn--secondary" onClick={onLater}>나중에</button>
      </div>
    </section>
  );
}

// 가고 싶은 곳으로 저장한 지 30일이 넘은 곳 (오래된 순 최대 3곳)
export function StaleWantsNotice({ places, onFocus, onWent, onNotInterested, onLater }) {
  return (
    <section className="notice" aria-labelledby="staleWantsTitle">
      <h2 id="staleWantsTitle" className="notice__title">오래 기다린 가고 싶은 곳</h2>
      <p className="muted">저장한 지 한 달이 넘었어요. 이번 주에 가 볼까요?</p>
      <ul className="results">
        {places.map(p => (
          <li key={p.id} className="search-result">
            <button type="button" className="result" onClick={() => onFocus(p)} aria-label={`${p.name} 지도에서 보기`}>
              <span className="result__text">
                <span className="result__name">{p.name}</span>
                <span className="result__meta">{[p.tag, `${daysSince(p.wantSince)}일 전 저장`].filter(Boolean).join(' · ')}</span>
              </span>
            </button>
            <div className="btn-row">
              <button type="button" className="tool" onClick={() => onWent(p)} aria-label={`${p.name} 갔어요`}>갔어요</button>
              <button type="button" className="tool" onClick={() => onNotInterested(p)} aria-label={`${p.name} 관심 없어요`}>관심 없어요</button>
            </div>
          </li>
        ))}
      </ul>
      <div className="btn-row">
        <button type="button" className="link-button" onClick={onLater}>다음에 볼게요</button>
      </div>
    </section>
  );
}
