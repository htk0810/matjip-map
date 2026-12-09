// 내보내기: 모든 맛집을 JSON 파일로 내려받는다
const backupStatus = document.getElementById('backupStatus');
document.getElementById('exportBtn').onclick = () => {
  const blob = new Blob([JSON.stringify(places, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `맛집지도_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  backupStatus.textContent = `${places.length}곳을 파일로 내보냈어요.`;
  localStorage.setItem('lastBackup', Date.now());
  checkBackup();
};

// 백업 알림: 맛집이 있는데 백업한 적이 없거나 14일이 지났으면 맨 위에 알린다.
// "나중에"를 누르면 3일 동안 다시 띄우지 않는다
const DAY = 24 * 60 * 60 * 1000;
function checkBackup() {
  const notice = document.getElementById('backupNotice');
  const last = Number(localStorage.getItem('lastBackup')) || 0;
  const snoozedUntil = Number(localStorage.getItem('backupSnoozeUntil')) || 0;
  const now = Date.now();
  const due = places.length > 0 && now - last > 14 * DAY && now > snoozedUntil;
  notice.hidden = !due;
  if (due) {
    document.getElementById('backupNoticeText').textContent = last
      ? `💾 마지막 백업이 ${Math.floor((now - last) / DAY)}일 전이에요. 브라우저 데이터를 지우면 맛집 기록도 사라져요.`
      : '💾 아직 백업한 적이 없어요. 브라우저 데이터를 지우면 맛집 기록도 사라져요.';
  }
}
document.getElementById('backupNow').onclick = () => document.getElementById('exportBtn').click();
document.getElementById('backupLater').onclick = () => {
  localStorage.setItem('backupSnoozeUntil', Date.now() + 3 * DAY);
  checkBackup();
};
checkBackup();

// 가져오기: 내보낸 파일을 읽어 지금 기록에 합친다 (이미 있는 맛집은 건너뜀)
const importFile = document.getElementById('importFile');
document.getElementById('importBtn').onclick = () => importFile.click();
importFile.onchange = async () => {
  const file = importFile.files[0];
  importFile.value = '';   // 같은 파일을 다시 골라도 동작하게
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data)) throw new Error();
    const ids = new Set(places.map(p => p.id));
    const valid = data.filter(p =>
      p && typeof p.name === 'string' && typeof p.lat === 'number' && typeof p.lng === 'number' && COLORS[p.status]);
    const added = valid.filter(p => !ids.has(p.id));
    places.push(...added.map(p => ({
      id: p.id, name: p.name, status: p.status,
      rating: Number(p.rating) || 3, memo: String(p.memo || ''), lat: p.lat, lng: p.lng,
      kakaoId: /^\d+$/.test(p.kakaoId) ? p.kakaoId : undefined,   // 숫자 id만 받는다
      tag: TAGS.includes(p.tag) ? p.tag : undefined,
      visits: Array.isArray(p.visits) ? p.visits.filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort() : undefined
    })));
    save(); render();
    const skipped = data.length - added.length;
    backupStatus.textContent = `${added.length}곳을 가져왔어요.` + (skipped ? ` (이미 있거나 잘못된 ${skipped}곳은 건너뜀)` : '');
  } catch {
    backupStatus.textContent = '파일을 읽지 못했어요. 이 지도에서 내보낸 JSON 파일인지 확인해 주세요.';
  }
};
