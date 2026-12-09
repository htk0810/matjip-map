// 맛집 목록: 카드 하나에 이름·분류·거리·별점·방문 기록·메모와 버튼들
import { COLORS, LABELS, TAG_ICONS, NO_TAG_ICON, distanceTo, formatDistance, visitText, today, kakaoLink } from '../lib/places.js';

function PlaceCard({ p, myPos, onFocus, onEdit, onShare, onDelete, onAgain, onVisits }) {
  const visitedToday = p.visits?.includes(today());
  return (
    <li className="place" id={`saved-place-${p.id}`}>
      {/* 카드 본문을 누르면 지도에서 그 가게로 이동 */}
      <button type="button" className="place__main" onClick={() => onFocus(p)}>
        <span className="place__pin" style={{ background: COLORS[p.status] }} aria-hidden="true">
          {TAG_ICONS[p.tag] || NO_TAG_ICON}
        </span>
        <span className="place__text">
          <span className="place__name">{p.name}</span>
          <span className="place__meta">
            {LABELS[p.status]}{p.tag ? ` · ${p.tag}` : ''}
            {myPos ? ` · ${formatDistance(distanceTo(myPos, p))}` : ''}
            {p.status === 'visited' && p.rating > 0 && <span className="stars" aria-label={`별점 ${p.rating}점`}> {'★'.repeat(p.rating)}</span>}
          </span>
          {visitText(p) && <span className="place__meta">{visitText(p)}</span>}
          {p.collections?.length > 0 && <span className="place__meta">{p.collections.join(' · ')}</span>}
          {p.memo && <span className="place__memo">{p.memo}</span>}
        </span>
      </button>
      <div className="place__actions">
        <a className="link" href={kakaoLink(p)} target="_blank" rel="noopener">카카오맵</a>
        <button type="button" className="link-button" aria-label={`${p.name} 방문 기록`} onClick={() => onVisits(p)}>방문 기록</button>
        <span className="place__tools">
          {p.status === 'visited' && (
            visitedToday
              ? <button type="button" className="tool" disabled>오늘 방문함</button>
              : <button type="button" className="tool" onClick={() => onAgain(p)}>또 갔어요</button>
          )}
          <button type="button" className="tool tool--icon" aria-label={`${p.name} 수정`} title="수정" onClick={() => onEdit(p)}>✎</button>
          <button type="button" className="tool tool--icon" aria-label={`${p.name} 공유`} title="공유" onClick={() => onShare(p)}>↗</button>
          <button type="button" className="tool tool--icon tool--danger" aria-label={`${p.name} 삭제`} title="삭제" onClick={() => onDelete(p)}>✕</button>
        </span>
      </div>
    </li>
  );
}

export default function PlaceList({ shown, total, searching, ...handlers }) {
  if (total === 0) {
    return <p className="empty">지도를 누르거나 가게를 검색해서 첫 맛집을 추가해 보세요.</p>;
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
