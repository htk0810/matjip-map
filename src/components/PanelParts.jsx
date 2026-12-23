// 왼쪽 패널(휴대폰은 아래 서랍)의 작은 조각들: 앱 이름과 숫자, 처음 쓰는 사람 안내, 오늘의 후보 목록
import { distanceTo, formatDistance } from '../lib/places.js';

export function BrandHeader({ counts }) {
  return (
    <header className="brand">
      <img src="./icons/icon.svg" alt="" width="44" height="44" />
      <div>
        <h1>포크스팟</h1>
        <div className="brand__counts">
          <span><i className="status-dot" aria-hidden="true" />가본 곳 <b>{counts.visited}</b></span>
          <span><i className="status-dot status-dot--want" aria-hidden="true" />가고 싶은 곳 <b>{counts.want}</b></span>
        </div>
      </div>
    </header>
  );
}

// 처음 쓰는 사람: 무엇부터 하면 되는지 세 줄로 안내 (맛집이 하나라도 생기면 사라진다)
export function Onboarding() {
  return (
    <section className="onboarding" aria-labelledby="onboarding-title">
      <h2 id="onboarding-title">포크스팟 시작하기</h2>
      <ol>
        <li>위 검색창에 가게 이름이나 지도 앱의 공유 문구를 넣고 <b>저장</b>해요.</li>
        <li>또는 지도에서 위치를 누르고 <b>여기에 맛집 추가</b>를 눌러요.</li>
        <li>가본 곳은 <span className="onboarding__visited">빨간 핀</span>, 가고 싶은 곳은 <span className="onboarding__want">파란 핀</span>으로 모여요.</li>
      </ol>
    </section>
  );
}

// "오늘 뭐 먹지?"로 뽑은 후보
export function TodayPicks({ picks, myPos, onFocus, onShowMap }) {
  return (
    <section className="notice" aria-label="오늘의 맛집 후보">
      <div className="search__status">
        <h2 className="notice__title" aria-live="polite">오늘의 후보 {picks.length}곳</h2>
        <button type="button" className="link-button" onClick={onShowMap}>지도에서 모아 보기</button>
      </div>
      <ul className="results">
        {picks.map(p => (
          <li key={p.id}>
            <button type="button" className="result" onClick={() => onFocus(p)}>
              <span className="result__name">{p.name}</span>
              {(p.tag || myPos) && <span className="result__meta">
                {[p.tag, myPos && formatDistance(distanceTo(myPos, p))].filter(Boolean).join(' · ')}
              </span>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
