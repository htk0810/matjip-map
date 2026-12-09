// 오늘 뭐 먹지?: 지금 필터에 맞는 맛집 중 하나를 룰렛처럼 돌려서 고른다
const pickBtn = document.getElementById('pickBtn');
const pickStatus = document.getElementById('pickStatus');
pickBtn.onclick = () => {
  const pool = places.filter(matches);
  if (pool.length === 0) {
    pickStatus.textContent = places.length
      ? '지금 고른 필터에 맞는 맛집이 없어요. 필터를 바꿔 보세요.'
      : '고를 맛집이 없어요. 먼저 맛집을 추가해 주세요.';
    return;
  }
  pickBtn.disabled = true;
  let turns = 0;
  const timer = setInterval(() => {
    pickStatus.textContent = '🎲 ' + pool[Math.floor(Math.random() * pool.length)].name;
    if (++turns < 12) return;
    clearInterval(timer);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    pickStatus.textContent = `👉 오늘은 "${pick.name}" 어때요?`;
    pickBtn.disabled = false;
    setSheet(false);
    map.flyTo([pick.lat, pick.lng], 16);
    markerLayer.eachLayer(m => { if (m.placeId === pick.id) m.openPopup(); });
  }, 80);
};
