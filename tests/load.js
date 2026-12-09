// 브라우저용 js 파일을 고치지 않고 Node에서 불러오는 도우미.
// 화면(document), 지도(L, map), 저장소(localStorage) 같은 브라우저 부분은 가짜로 채운다.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// 아무 속성이나 읽고 불러도 조용히 넘어가는 가짜 화면 요소
function fakeElement() {
  return new Proxy(function () {}, {
    get: (target, key) => (key === Symbol.toPrimitive ? () => '' : fakeElement()),
    set: () => true,
    apply: () => fakeElement()
  });
}

// 두 좌표 사이 거리(미터). Leaflet의 map.distance와 같은 방식(하버사인 공식)
function distance(a, b) {
  const R = 6371000, rad = d => d * Math.PI / 180;
  const dLat = rad(b[0] - a[0]), dLng = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// files: 불러올 js 파일 이름들(브라우저와 같은 순서로)
function loadApp(files) {
  const store = {};
  const context = vm.createContext({
    console, Blob, Response, CompressionStream, DecompressionStream, atob, btoa,
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: k => { delete store[k]; }
    },
    document: fakeElement(),
    L: fakeElement(),
    map: { distance }
  });
  for (const file of files) {
    const code = fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8');
    vm.runInContext(code, context, { filename: file });
  }
  // run('코드'): 앱 안에서 코드를 실행하고 결과를 돌려준다.
  // 결과는 JSON으로 한 번 바꿔서 꺼낸다(앱 쪽 객체를 테스트 쪽에서 그대로 비교하기 위해)
  async function run(code) {
    const result = await vm.runInContext(`(async () => (${code}))()`, context);
    return result === undefined ? undefined : JSON.parse(JSON.stringify(result));
  }
  return { run, exec: code => vm.runInContext(code, context) };
}

module.exports = { loadApp, distance };
