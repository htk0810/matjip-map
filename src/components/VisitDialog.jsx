import { useState } from 'react';
import { today } from '../lib/places.js';
import LibraryDialog from './LibraryDialog.jsx';

export default function VisitDialog({ place, onChange, onClose }) {
  const [previous, setPrevious] = useState('');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [message, setMessage] = useState('');
  const days = [...(place.visits || [])].sort().reverse();

  function edit(day = '', feedback = '') {
    setPrevious(day);
    setDate(day || today());
    setNote(place.visitNotes?.[day] || '');
    setMessage(feedback);
  }

  function save(event) {
    event.preventDefault();
    const error = onChange(previous, date, note);
    if (error) setMessage(error);
    else edit('', '방문 기록을 저장했어요.');
  }

  return (
    <LibraryDialog title="방문 기록" subtitle={place.name} onClose={onClose}>
      <form className="dialog-section form-row" onSubmit={save}>
        <label htmlFor="visit-date">방문 날짜</label>
        <input id="visit-date" className="field" type="date" value={date} required max={today()}
          onChange={e => setDate(e.target.value)} />
        <label htmlFor="visit-note">먹은 메뉴와 메모</label>
        <textarea id="visit-note" className="field" value={note} onChange={e => setNote(e.target.value)} rows={2} />
        <div className="btn-row">
          <button className="btn btn--primary" type="submit">{previous ? '방문 수정 저장' : '방문 추가'}</button>
          {previous && <button className="btn btn--secondary" type="button" onClick={() => edit()}>수정 취소</button>}
        </div>
      </form>
      {message && <p role="status" className="dialog-status">{message}</p>}
      <ul className="record-list">
        {days.map(day => (
          <li key={day}>
            <div><time dateTime={day}>{day}</time>
              {place.visitNotes?.[day] && <p className="place__memo">{place.visitNotes[day]}</p>}</div>
            <div className="record-list__actions">
              <button type="button" className="tool" aria-label={`${day} 방문 수정`} onClick={() => edit(day)}>수정</button>
              <button type="button" className="tool tool--danger" aria-label={`${day} 방문 삭제`} onClick={() => {
                const error = onChange(day, '', '');
                if (!error && previous === day) edit();
                setMessage(error || '방문 기록을 삭제했어요.');
              }}>삭제</button>
            </div>
          </li>
        ))}
      </ul>
    </LibraryDialog>
  );
}
