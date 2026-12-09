// 필터 세 줄: 가본 곳/가고 싶은 곳, 음식 종류(쓰고 있는 것만), 거리
import { TAGS, TAG_ICONS } from '../lib/places.js';

function Chips({ label, options, value, onChange }) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map(o => (
        <button key={o.value} type="button" className="chip" aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function Filters({ filters, setFilters, places, onNear }) {
  const usedTags = TAGS.filter(t => places.some(p => p.tag === t));
  return (
    <div className="filters">
      <Chips label="분류" value={filters.status}
        onChange={status => setFilters(f => ({ ...f, status }))}
        options={[{ value: 'all', label: '전체' }, { value: 'visited', label: '가본 곳' }, { value: 'want', label: '가고 싶은 곳' }]} />
      {usedTags.length > 0 && (
        <Chips label="음식 종류" value={usedTags.includes(filters.tag) ? filters.tag : 'all'}
          onChange={tag => setFilters(f => ({ ...f, tag }))}
          options={[{ value: 'all', label: '모든 종류' }, ...usedTags.map(t => ({ value: t, label: `${TAG_ICONS[t]} ${t}` }))]} />
      )}
      <Chips label="거리" value={filters.near} onChange={onNear}
        options={[{ value: 0, label: '거리 전체' }, { value: 1000, label: '1km 이내' }, { value: 3000, label: '3km 이내' }]} />
    </div>
  );
}
