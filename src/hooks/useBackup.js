// 백업: 맛집 목록을 JSON 파일로 저장·불러오기, 오래 백업하지 않았으면 알림
import { useState } from 'react';
import { cleanImported } from '../lib/places.js';

const DAY = 24 * 60 * 60 * 1000;
const readNumber = key => Number(localStorage.getItem(key)) || 0;

export default function useBackup({ places, setPlaces, owner, setMessage }) {
  const [lastBackup, setLastBackup] = useState(() => readNumber('lastBackup'));
  const [snoozeUntil, setSnoozeUntil] = useState(() => readNumber('backupSnoozeUntil'));

  function exportPlaces() {
    const blob = new Blob([JSON.stringify(places, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `맛집지도_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    const now = Date.now();
    localStorage.setItem('lastBackup', now);
    setLastBackup(now);
    setMessage(`${places.length}곳을 파일로 내보냈어요.`);
  }

  async function importPlaces(ev) {
    const activeOwner = owner;
    const file = ev.target.files[0];
    ev.target.value = '';   // 같은 파일을 다시 골라도 동작하게
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data)) throw new Error();
      const incoming = data.map(cleanImported).filter(Boolean);
      let added = [];
      const applied = setPlaces(ps => {
        const ids = new Set(ps.map(p => p.id));
        added = incoming.filter(p => {
          if (ids.has(p.id)) return false;
          ids.add(p.id);
          return true;
        });
        return [...ps, ...added];
      }, activeOwner ?? null);
      if (!applied) return;
      const skipped = data.length - added.length;
      setMessage(`${added.length}곳을 가져왔어요.` + (skipped ? ` (이미 있거나 잘못된 ${skipped}곳은 건너뜀)` : ''));
    } catch {
      setMessage('파일을 읽지 못했어요. 이 지도에서 내보낸 JSON 파일인지 확인해 주세요.');
    }
  }

  function snoozeBackup() {
    const until = Date.now() + 3 * DAY;
    localStorage.setItem('backupSnoozeUntil', until);
    setSnoozeUntil(until);
  }

  // 맛집이 있는데 백업한 적이 없거나 14일이 지났으면 알린다. "나중에"는 3일 동안 숨김
  const now = Date.now();
  const backupDue = places.length > 0 && now - lastBackup > 14 * DAY && now > snoozeUntil;
  const daysAgo = lastBackup ? Math.floor((now - lastBackup) / DAY) : null;

  return { exportPlaces, importPlaces, snoozeBackup, backupDue, daysAgo };
}
