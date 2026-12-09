// 맛집 공유 링크: 맛집 정보를 압축해서 링크의 # 뒤에 담는다. # 뒤는 서버로 전송되지 않는다.
// 담는 것: [이름, 위도, 경도, 음식 종류, 카카오 장소 id, 메모]. 별점·방문 기록·가본 곳 여부는 뺀다
import { TAGS, distance } from './places.js';

export function toBase64Url(bytes) {
  let bin = '';
  bytes.forEach(b => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function fromBase64Url(text) {
  const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, c => c.charCodeAt(0));
}
export async function encodeShare(list) {
  const rows = list.map(p => [p.name, +p.lat.toFixed(5), +p.lng.toFixed(5), p.tag || '', p.kakaoId || '', p.memo || '']);
  const stream = new Blob([JSON.stringify(rows)]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return toBase64Url(new Uint8Array(await new Response(stream).arrayBuffer()));
}
export async function decodeShare(code) {
  const stream = new Blob([fromBase64Url(code)]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const rows = JSON.parse(await new Response(stream).text());
  if (!Array.isArray(rows)) throw new Error('형식 오류');
  // 남이 만든 링크일 수 있으니 하나하나 확인하고, 이상한 값은 버린다
  return rows.slice(0, 300).filter(r => Array.isArray(r)
      && typeof r[0] === 'string' && r[0].trim() && typeof r[1] === 'number' && typeof r[2] === 'number')
    .map(r => ({
      name: r[0].slice(0, 100),
      lat: r[1], lng: r[2],
      tag: TAGS.includes(r[3]) ? r[3] : undefined,
      kakaoId: /^\d+$/.test(r[4]) ? r[4] : undefined,
      memo: typeof r[5] === 'string' ? r[5].slice(0, 500) : ''
    }));
}

// 친구가 보낸 맛집이 내 기록에 이미 있는지: 같은 카카오 장소이거나, 같은 이름이 50m 안
export function isDuplicate(s, places) {
  return places.some(p => (s.kakaoId && p.kakaoId === s.kakaoId)
    || (p.name === s.name && distance([p.lat, p.lng], [s.lat, s.lng]) < 50));
}
