// 맛집 목록: 카드 하나에 이름·분류·거리·별점·방문 기록·메모와 버튼들
import { useEffect } from 'react';
import { usePhotoUrl } from '../lib/photos.js';
import { COLORS, LABELS, TAG_ICONS, NO_TAG_ICON, distanceTo, formatDistance, visitText, today, kakaoLink, directionsLink } from '../lib/places.js';

// 카드 오른쪽 사진 (없으면 아무것도 안 그림)
function PlaceThumb({ id }) {
  const url = usePhotoUrl(id);
  return url ? <img className="place__thumb" src={url} alt="" /> : null;
}

function PlaceCard({ p, myPos, onFocus, onEdit, onShare, onDelete, onAgain, onVisits }) {
  const visitedToday = p.visits?.includes(today());
  const facts = [p.tag, myPos && formatDistance(distanceTo(myPos, p)), visitText(p)].filter(Boolean);
  // 관리 메뉴(⋯)는 항목을 고르면 닫는다
  const closeMenu = e => { const menu = e.currentTarget.closest('details'); if (menu) menu.open = false; };
  return (
    <li className={`place place--${p.status}`} id={`saved-place-${p.id}`}>
      {/* 카드 본문을 누르면 지도에서 그 가게로 이동 */}
      <button type="button" className="place__main" onClick={() => onFocus(p)}>
        <span className="place__pin" style={{ background: COLORS[p.status] }} aria-hidden="true">
          {TAG_ICONS[p.tag] || NO_TAG_ICON}
        </span>
        <span className="place__text">
          <span className="place__title">
            <span className="place__name">{p.name}</span>
            <span className={`badge badge--${p.status}`}>{LABELS[p.status]}</span>
          </span>
          {p.status === 'visited' && p.rating > 0 && (
            <span className="stars" aria-label={`별점 ${p.rating}점`}>
              {'★'.repeat(p.rating)}<span className="stars__off" aria-hidden="true">{'★'.repeat(5 - p.rating)}</span>
            </span>
          )}
          {facts.length > 0 && <span className="place__meta">{facts.join(' · ')}</span>}
          {p.memo && <span className="place__memo">{p.memo}</span>}
          {p.collections?.length > 0 && (
            <span className="place__collections">
              {p.collections.map(name => <span key={name} className="tag-chip">{name}</span>)}
            </span>
          )}
        </span>
        <PlaceThumb id={p.id} />
      </button>
      <div className="place__bar">
        {p.status === 'visited' && (
          visitedToday
            ? <span className="bar-btn bar-btn--done">✓ 오늘 방문</span>
            : <button type="button" className="bar-btn bar-btn--accent" onClick={() => onAgain(p)}>또 갔어요</button>
        )}
        <a className="bar-btn" href={directionsLink(p)} target="_blank" rel="noopener" aria-label={`${p.name} 길찾기 (카카오맵)`}>길찾기</a>
        <a className="bar-btn" href={kakaoLink(p)} target="_blank" rel="noopener">카카오맵</a>
        <details className="more">
          <summary className="bar-btn more__toggle" aria-label={`${p.name} 관리 메뉴`}>⋯</summary>
          <div className="more__menu" role="group" aria-label={`${p.name} 관리`}>
            <button type="button" onClick={e => { closeMenu(e); onVisits(p); }}>방문 기록</button>
            <button type="button" onClick={e => { closeMenu(e); onEdit(p); }}>수정</button>
            <button type="button" onClick={e => { closeMenu(e); onShare(p); }}>공유</button>
            <button type="button" className="more__danger" onClick={e => { closeMenu(e); onDelete(p); }}>삭제</button>
          </div>
        </details>
      </div>
    </li>
  );
}

export default function PlaceList({ shown, total, searching, ...handlers }) {
  // 열린 ⋯ 메뉴는 바깥을 누르거나 Esc를 누르면 닫는다
  useEffect(() => {
    const close = e => document.querySelectorAll('details.more[open]').forEach(menu => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !menu.contains(e.target)) menu.open = false;
    });
    document.addEventListener('click', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('click', close); document.removeEventListener('keydown', close); };
  }, []);
  if (total === 0) {
    return (
      <div className="empty">
        <strong>아직 저장한 맛집이 없어요</strong>
        <p>가게 이름을 검색하거나 지도에서 위치를 눌러 추가해 보세요.</p>
      </div>
    );
  }
  if (shown.length === 0) {
    return <p className="empty">{searching ? '검색어와 현재 필터에 맞는 맛집이 없어요.' : '지금 고른 필터에 맞는 맛집이 없어요.'}</p>;
  }
  return (
    <ul className="places">
      {shown.map(p => <PlaceCard key={p.id} p={p} {...handlers} />)}
    </ul>
  );
}
