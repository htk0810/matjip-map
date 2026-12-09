// 나의 맛집 통계 창 (브라우저 기본 <dialog>를 써서 Esc·바깥 클릭·포커스 이동을 브라우저가 처리한다)
import { useEffect, useRef } from 'react';
import { computeStats } from '../lib/stats.js';
import { today } from '../lib/places.js';

export default function StatsDialog({ open, places, onClose, onFocusPlace }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const s = computeStats(places, today());
  const max = Math.max(1, ...s.monthly.map(x => x.count));
  const PlaceLink = ({ item }) => (
    <button type="button" className="link-button"
      onClick={() => { const p = places.find(x => x.id === item.id); if (p) { onClose(); onFocusPlace(p); } }}>
      {item.name}
    </button>
  );

  return (
    <dialog ref={ref} className="stats" onClose={onClose}
      onClick={e => { if (e.target === ref.current) onClose(); }}   // 카드 바깥(어두운 부분)을 누르면 닫힘
      aria-labelledby="statsTitle">
      <div className="stats__card">
        <div className="stats__head">
          <h2 id="statsTitle">나의 맛집 통계</h2>
          <button type="button" className="tool tool--icon" aria-label="통계 닫기" onClick={onClose}>✕</button>
        </div>

        <dl className="figures">
          {[['전체 맛집', s.total], ['가본 곳', s.visited], ['가고 싶은 곳', s.want],
            ['이번 달 방문', s.visitsThisMonth], ['올해 방문', s.visitsThisYear]].map(([label, n]) => (
            <div key={label} className="figure"><dt>{label}</dt><dd>{n}</dd></div>
          ))}
        </dl>

        <h3>월별 방문</h3>
        <div className="bars" role="img" aria-label={s.monthly.map(x => `${Number(x.month.slice(5))}월 ${x.count}번`).join(', ')}>
          {s.monthly.map(x => (
            <div key={x.month} className="bar">
              <span className="bar__count">{x.count || ''}</span>
              <span className="bar__fill" style={{ height: `${Math.round(x.count / max * 80)}px` }} />
              <span className="bar__label">{Number(x.month.slice(5))}월</span>
            </div>
          ))}
        </div>

        <h3>자주 간 음식 종류</h3>
        {s.topTags.length
          ? <ol className="rank">{s.topTags.map(t => <li key={t.tag}>{t.tag} <span className="muted">{t.count}번</span></li>)}</ol>
          : <p className="muted">아직 방문 기록이 없어요. “또 갔어요”를 눌러 기록해 보세요.</p>}

        <h3>단골 TOP 3</h3>
        {s.regulars.length
          ? <ol className="rank">{s.regulars.map(r => <li key={r.id}><PlaceLink item={r} /> <span className="muted">{r.count}번</span></li>)}</ol>
          : <p className="muted">아직 두 번 이상 간 곳이 없어요.</p>}

        <h3>별점 5점 맛집</h3>
        {s.fiveStars.length
          ? <ul className="rank">{s.fiveStars.map(f => <li key={f.id}><PlaceLink item={f} /></li>)}</ul>
          : <p className="muted">아직 별점 5점을 준 곳이 없어요.</p>}

        <h3>최근 방문</h3>
        {s.recent.length
          ? <ul className="rank">{s.recent.map((r, i) => <li key={i}><PlaceLink item={r} /> <span className="muted">{r.date.slice(5).replace('-', '/')}</span></li>)}</ul>
          : <p className="muted">아직 방문 기록이 없어요.</p>}
      </div>
    </dialog>
  );
}
