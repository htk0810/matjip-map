import { useState } from 'react';
import { cleanCollectionNames, matchesSavedSearch } from '../lib/places.js';
import LibraryDialog from './LibraryDialog.jsx';

export default function CollectionsDialog({ places, collections, initialCollection, onChange, onRename, onClose }) {
  const [selected, setSelected] = useState(new Set());
  const [target, setTarget] = useState(initialCollection);
  const [newName, setNewName] = useState('');
  const [rename, setRename] = useState('');
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('');
  const existing = collections.includes(target) ? target : '';
  const [typed] = cleanCollectionNames([newName]);
  const name = existing || typed;
  const validIds = new Set(places.filter(place => selected.has(place.id)).map(place => place.id));
  const shown = places.filter(place => matchesSavedSearch(place, search));

  function toggle(id, checked) {
    setSelected(current => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function changeMembers(add) {
    const count = onChange(validIds, name, add);
    setMessage(count ? `맛집 ${count}곳을 ${add ? '담았어요.' : '뺐어요.'}` : '변경할 맛집이 없어요.');
    if (add && count && !existing) {
      setTarget(name);
      setNewName('');
    }
  }

  function renameTarget(event) {
    event.preventDefault();
    const [next] = cleanCollectionNames([rename]);
    if (!existing || !next || next === existing) return;
    if (!onRename(existing, next)) {
      setMessage('이미 사용 중인 모음 이름이에요.');
      return;
    }
    setTarget(next);
    setRename('');
    setMessage('모음 이름을 바꿨어요.');
  }

  return (
    <LibraryDialog title="맛집 모음 관리" onClose={onClose}>
      <section className="dialog-section form-row" aria-label="모음 선택">
        <label htmlFor="collection-target">대상 모음</label>
        <select id="collection-target" className="field" value={existing}
          onChange={e => { setTarget(e.target.value); setRename(''); setMessage(''); }}>
          <option value="">새 모음</option>
          {collections.map(name => <option key={name} value={name}>{name}</option>)}
        </select>
        {!existing && <input className="field" aria-label="관리할 새 모음 이름" placeholder="새 모음 이름"
          maxLength={40} value={newName} onChange={e => setNewName(e.target.value)} />}
      </section>
      {existing && (
        <form className="collection-filter" onSubmit={renameTarget}>
          <input className="field" aria-label="변경할 모음 이름" placeholder="변경할 모음 이름"
            maxLength={40} value={rename} onChange={e => setRename(e.target.value)} />
          <button type="submit" className="btn btn--secondary" disabled={!rename.trim()}>이름 변경</button>
        </form>
      )}
      <section className="dialog-section form-row" aria-label="맛집 선택">
        <label htmlFor="collection-find">맛집 찾기</label>
        <input id="collection-find" className="field" type="search" value={search} onChange={e => setSearch(e.target.value)} />
        {shown.length ? (
          <ul className="record-list collection-places">
            {shown.map(place => (
              <li key={place.id}>
                <label>
                  <input type="checkbox" checked={selected.has(place.id)}
                    onChange={e => toggle(place.id, e.target.checked)} />
                  <span>{place.name}</span>
                  {existing && place.collections?.includes(existing) && <small className="muted">담겨 있음</small>}
                </label>
              </li>
            ))}
          </ul>
        ) : <p className="muted">조건에 맞는 맛집이 없어요.</p>}
        <p className="muted">선택 {validIds.size}곳</p>
        <div className="btn-row">
          <button type="button" className="btn btn--primary" disabled={!name || !validIds.size}
            onClick={() => changeMembers(true)}>선택한 맛집 담기</button>
          <button type="button" className="btn btn--secondary" disabled={!existing || !validIds.size}
            onClick={() => changeMembers(false)}>선택한 맛집 빼기</button>
        </div>
      </section>
      {message && <p className="dialog-status" role="status">{message}</p>}
    </LibraryDialog>
  );
}
