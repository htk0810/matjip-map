// 지도 앱에서 "공유 → 복사"한 글을 검색창에 붙여 넣었을 때 가게 이름과 주소를 뽑는다.
// 앱마다 문구 형식이 다르고 바뀔 수 있어서, 특정 형식에 기대지 않는다:
// 링크와 "[카카오맵]" 같은 앱 이름표를 걷어내고, 주소처럼 보이는 줄은 주소로, 남은 첫 줄은 이름으로 본다.
// 짧은 링크(kko.to, naver.me)는 브라우저에서 열어 볼 수 없어서 링크만으로는 가게를 알 수 없다.

const URL_PATTERN = /https?:\/\/\S+|\b(?:kko\.to|naver\.me|map\.naver\.com|place\.map\.kakao\.com|map\.kakao\.com)\/\S*/gi;
const APP_LABEL = /^\s*\[?\s*(카카오\s*맵|카카오맵|kakao\s*map|네이버\s*지도|naver\s*map)\s*\]?\s*[:：]?\s*/i;
const ADDRESS_LINE = /^(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주|충청|전라|경상)\S*\s+\S+[시군구](?=\s|$)/;

// 붙여 넣은 글이 지도 앱 공유 문구로 보이면 { name, address } 를, 링크만 있으면 { linkOnly: true } 를,
// 평범한 검색어면 null 을 돌려준다
export function parsePastedPlace(text) {
  const raw = String(text || '');
  const hasLink = URL_PATTERN.test(raw);
  URL_PATTERN.lastIndex = 0;
  const lines = raw.split(/\r?\n/);
  const hasLabel = lines.some(line => APP_LABEL.test(line));
  if (!hasLink && !hasLabel && lines.filter(line => line.trim()).length < 2) return null;

  let name = '';
  let address = '';
  for (const line of lines) {
    const cleaned = line.replace(URL_PATTERN, '').replace(APP_LABEL, '').trim();
    if (!cleaned) continue;
    if (!address && ADDRESS_LINE.test(cleaned)) address = cleaned;
    else if (!name) name = cleaned;
  }
  if (!name) return hasLink || hasLabel ? { linkOnly: true } : null;
  name = name.slice(0, 60);
  return { name, address, query: searchQuery(name, address) };
}

// 지점이 많은 이름(스타벅스 등)은 전국 결과 15곳 안에 그 지점이 없을 수 있어서, 주소의 시·군·구를 앞에 붙여 검색한다
function searchQuery(name, address) {
  const area = address.split(/\s+/).slice(1, 3).filter(word => /[시군구]$/.test(word)).pop();
  return area && !name.includes(area) ? `${area} ${name}` : name;
}

// 붙여 넣은 주소와 같은 동네의 결과를 앞으로 올린다 (도로명·지번 주소 중 겹치는 낱말이 많은 순)
export function rankByAddress(results, address) {
  const words = String(address || '').split(/\s+/).filter(word => word.length > 1);
  if (!words.length) return results;
  const score = result => {
    const text = `${result.road_address_name || ''} ${result.address_name || ''}`;
    return words.filter(word => text.includes(word)).length;
  };
  return results.map((result, index) => ({ result, index, score: score(result) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(item => item.result);
}

// 안드로이드 공유 목록(manifest의 share_target)으로 열리면 주소에 ?share_title=…&share_text=…&share_url=… 이 붙는다.
// 앱마다 어느 칸에 무엇을 넣는지 달라서(이름이 제목에만 있거나, 본문에 링크만 있거나) 세 칸을 한 글로 이어 붙여
// 붙여넣기와 같은 방법으로 읽는다. 본문을 먼저 둬야 "[카카오맵] 가게이름" 같은 본문의 이름이 제목보다 앞선다
export const SHARE_PARAMS = ['share_text', 'share_title', 'share_url'];
export function sharedTargetText(search) {
  const params = new URLSearchParams(search || '');
  const parts = SHARE_PARAMS.map(key => (params.get(key) || '').trim()).filter(Boolean);
  return parts.length ? [...new Set(parts)].join('\n') : null;
}
