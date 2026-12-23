# 포크스팟

가본 맛집과 가고 싶은 맛집을 지도 한 장에 모아 두는 웹 앱이에요. 밥집, 카페, 디저트 가게를 모두 담을 수 있어요.

**[바로 써 보기](https://htk0810.github.io/matjip-map/) · [소개 페이지](https://htk0810.github.io/matjip-map/intro.html)**
회원가입 없이 바로 쓸 수 있고, 휴대폰 홈 화면에 앱처럼 설치할 수도 있어요.

## 30초 데모

빈 지도에서 예시로 성수 카페를 찾아 가고 싶은 곳에 저장하고, 지도에서 핀 상세를 열어요.

![포크스팟 검색, 저장, 지도 핀 상세 열기 순서](docs/images/first-save-demo.gif)

## 내가 내린 설계 결정

문제 가설, 대상 사용자, 기능 우선순위, 성공 지표는 [기획 문서](docs/planning.md)에 정리했어요.

**가입 없이 첫 맛집 저장**

처음 온 사람이 앱을 써 보기 전에 계정을 만들어야 하는 단계를 줄이고 싶었어요. 맛집은 브라우저에 먼저 저장하고, 여러 기기에서 쓰고 싶은 사람만 이메일로 로그인하도록 정했어요. 공개 앱에서 새 브라우저 세션으로 로그인 없이 검색하고, 저장한 장소의 지도 상세까지 열리는 걸 확인했어요. [첫 사용 흐름 점검](docs/first-use-test.md)

**두 기기가 따로 남긴 기록 보존**

같은 맛집을 동시에 고치면 나중에 저장한 목록이 앞선 변경을 덮어쓸 수 있어요. 마지막 동기화 상태를 기준으로 필드별 변경을 합치고, 서버 버전이 달라졌다면 최신 기록을 읽어 다시 병합하도록 정했어요. 자동 테스트에서 저장 충돌을 재현해 양쪽 메모와 방문 날짜가 모두 남는 걸 확인했어요. [동기화 검증 사례](docs/sync-case.md)

| 컴퓨터 | 휴대폰 (밝은 화면 · 어두운 화면) |
|---|---|
| <img src="docs/images/desktop.jpg" alt="컴퓨터 화면: 왼쪽에 맛집 목록, 오른쪽에 핀이 꽂힌 카카오 지도" width="520"> | <img src="docs/images/mobile.jpg" alt="휴대폰 화면: 위에 지도, 아래에 목록 서랍. 밝은 화면과 어두운 화면" width="300"> |

화면 속 가게는 예시 데이터예요.

## 할 수 있는 일

- **저장하기**: 카카오 장소 검색으로 가게를 찾아 저장하거나, 지도를 눌러 직접 핀을 꽂아요. 카카오맵·네이버 지도에서 복사한 공유 문구를 검색창에 붙여 넣으면 가게 이름과 동네를 뽑아 바로 검색해요. 안드로이드에서 홈 화면에 설치했다면 지도 앱의 **공유** 목록에서 포크스팟을 골라도 같은 검색이 열려요. 같은 가게를 두 번 저장하려고 하면 알려 주고, 두 기록을 합칠 수 있어요.
- **기록하기**: 가본 곳에는 별점, 메모, 방문 날짜, 사진 한 장을 남겨요. 다시 가면 "또 갔어요" 한 번으로 방문이 쌓여요.
- **고르기**: 종류·거리·지도 범위로 걸러 보고, "오늘 뭐 먹지?"로 가고 싶은 곳 중 하나를 뽑거나 내 위치 주변 가게를 추천받아요. 가고 싶은 곳으로 저장한 지 30일이 넘은 곳은 앱을 열 때 다시 보여 주고, "갔어요 / 관심 없어요 / 다음에 볼게요"로 정리해요.
- **나누기**: 맛집이나 목록을 링크로 보내요. 맛집 한 곳을 공유할 때 메뉴 사진을 선택해 함께 보낼 수 있고, 받은 사람은 사진을 포함한 기록을 자기 지도에 담을 수 있어요.
- **그 밖에**: 카카오맵 길찾기 연결, 방문 통계, 맛집 모음, 파일 백업, 어두운 화면.

## 사용한 기술

| 부분 | 기술 |
|---|---|
| 화면 | React 19, Vite 8, CSS 직접 작성 (글꼴 Pretendard) |
| 지도·검색 | 카카오맵 JavaScript SDK (지도, 장소 검색, 길찾기 링크) |
| 저장 | 브라우저 localStorage (맛집 기록), IndexedDB (사진) |
| 동기화 (선택)·사용 지표 | Supabase (로그인, 데이터베이스) |
| 테스트·배포 | 계산 테스트 59개 (Node 기본 테스트 도구), 화면 테스트 15개 (Playwright), GitHub Actions → GitHub Pages |

## 사진 저장과 배포

**사진은 브라우저에 저장하고 선택해서 공유해요**
사진을 저장하기 전에 긴 변을 최대 800px로 줄여 IndexedDB에 보관해요. 맛집 한 곳을 공유할 때 메뉴 사진을 선택하면 작은 JPEG를 링크에 담아요. 받은 사람이 맛집을 추가하면 받은 사진도 그 브라우저에 저장해요. [사진 처리 코드](src/lib/photos.js)

**테스트를 통과해야만 배포**
main 브랜치에 올리면 GitHub Actions가 테스트 → 빌드 → GitHub Pages 배포를 차례로 해요. 테스트가 하나라도 실패하면 배포하지 않아요. 기록을 합치는 규칙처럼 틀리면 데이터가 사라지는 계산은 계산 테스트로 확인해요. 수정, 삭제 후 되돌리기, "또 갔어요", 필터, 중복 합치기, 파일 불러오기, 공유 문구 붙여넣기, 안드로이드 공유 목록으로 열기는 실제 Chrome에서 버튼을 눌러 보는 화면 테스트로 확인해요. → `.github/workflows/deploy.yml`, `tests/`, `e2e/`

## 사용 지표

처음 온 사람이 어느 단계에서 떠나는지 보려고 **방문 → 검색 → 저장 → 지도 상세 → 다른 날 다시 방문 → 공유** 여섯 단계를 셉니다(재방문은 방문 기록에서 계산해요).

- **익명으로만 세요.** 브라우저에서 만든 무작위 번호와 단계 이름만 보내요. 이름, 이메일, 위치, 검색어, 가게 이름은 보내지 않고 로그인 계정과도 연결하지 않아요. 앱 화면 아래에도 이 내용을 적어 두었어요.
- **같은 단계는 하루에 한 번만 세요.** 얼마나 많이 눌렀는지가 아니라 그 단계까지 갔는지를 보려는 거예요.
- **세지 않는 경우**: 개발 서버, 자동화 테스트 브라우저, 브라우저의 추적 거부 설정(Do Not Track, GPC)이 켜진 경우, 주소에 `?metrics=off`를 붙여 한 번 연 브라우저(만든 사람 기기용).
- **보는 법**: Supabase 대시보드의 SQL Editor에서 [`supabase/queries/funnel.sql`](supabase/queries/funnel.sql)을 실행하면 단계별 사람 수와 방문 대비 비율이 나와요.
- 기록은 넣기만 할 수 있고 앱에서는 읽을 수 없어요(행 단위 보안). [표 만드는 SQL](supabase/migrations/20261224000000_usage_events.sql) · [지표 코드](src/lib/metrics.js)

## 겪은 문제와 해결

**새로 만든 카카오 앱에서는 지도를 켤 수 없었어요**
카카오맵 무료 사용량은 계정에서 처음 만든 앱 하나에만 붙어서, 새 앱에서는 지도를 켤 수 없었어요. 기존 앱 안에 이 프로젝트 전용 JavaScript 키를 따로 만들고, 그 키를 쓸 수 있는 주소를 개발용 `localhost:5500`과 배포 주소 두 곳으로 제한했어요. 그래서 개발 서버 포트를 5500으로 고정했어요(`vite.config.js`의 `strictPort`).

**시험 중에 넣은 사진이 카드에 나오지 않았어요**
사진 기능을 시험하려고 화면 요소의 id를 읽어 사진을 넣었는데, 카드에 사진이 나오지 않았어요. IndexedDB(브라우저 안의 더 큰 저장소)를 열어 보니 사진은 들어 있었어요. 원인은 키의 종류였어요. 예전 버전에서 만든 가게의 id는 숫자(`1796829661363`)인데, 화면 요소에서 읽은 id는 글자(`"1796829661363"`)예요. IndexedDB는 값의 종류까지 따지기 때문에 이 둘을 서로 다른 키로 봐요. 지금 버전의 가게 id는 처음부터 글자(UUID, 무작위로 만든 고유 문자열)라서, 앞으로 어느 경로로 id가 들어와도 같은 사진을 찾도록 사진 저장소의 키를 항상 글자로 바꿔 쓰게 했어요.

**지운 가게의 사진을 언제 지울지 정해야 했어요**
가게를 지우는 순간 사진도 지우면, "되돌리기"를 눌렀을 때 가게는 돌아오는데 사진은 사라져요. 그렇다고 "목록에 없는 사진을 한꺼번에 지우기"로 하면, 로그인 계정을 바꿨을 때 다른 계정에 저장한 가게의 사진까지 지워져요. 그래서 되돌리기 알림이 닫히는 순간, 즉 더는 되돌릴 수 없게 된 때에 그 가게의 사진만 지우도록 했어요.

## 만든 방식

Claude Code(AI 코딩 도구)와 함께 만들었어요. 어떤 기능을 넣을지, 이름과 로고, 사진을 어디에 저장할지 같은 선택은 제가 했어요. 코드 작성, 테스트, 문제 찾기는 Claude Code와 같이 했어요.

포트폴리오를 다듬으면서 저는 첫 저장 흐름, 동기화 충돌, 첫 사용 테스트를 보여주기로 했어요. Codex와 함께 실제 화면을 캡처하고, 자동화 브라우저에서 저장 후 지도와 목록으로 가는 동선을 점검했어요. 동기화 충돌은 테스트에서 두 기기의 저장 순서를 고정해 재현했어요.

---

아래부터는 코드를 직접 받아 실행하거나 고칠 사람을 위한 내용이에요.

## 바로 실행하기

준비물은 Node.js 22 이상이에요. Node.js를 설치하면 패키지 관리 도구인 `npm`도 같이 깔려요.

```bash
git clone https://github.com/htk0810/matjip-map.git   # 코드 받기 (처음 한 번)
cd matjip-map
npm install     # 필요한 라이브러리 설치 (처음 한 번)
npm run dev     # 개발 서버 실행 → 브라우저에서 http://localhost:5500 열기
npm test        # 계산 함수 자동 테스트
npm run test:e2e  # 화면 테스트 (설치된 Chrome으로 앱을 열어 버튼을 눌러 봄)
npm run build   # 배포용 파일을 dist/ 폴더에 만들기
```

`npm run dev` 후 왼쪽에 "포크스팟" 패널, 오른쪽에 카카오 지도가 보이면 성공이에요.

- **카카오 키**: 따로 설정할 필요 없어요. `index.html`의 카카오 SDK 주소에 이미 들어 있어요.
- **Supabase 설정 없이도 실행돼요.** 그 경우 로그인·동기화 메뉴만 숨겨지고, 기록은 이 브라우저에만 저장돼요. 동기화를 켜려면 `supabase/README.md`를 따라 하세요. 로컬에서는 `.env.local` 파일에 `VITE_SUPABASE_URL`과 `VITE_SUPABASE_PUBLISHABLE_KEY`를 적어요.

포트는 꼭 5500을 쓰세요. 이유는 두 가지예요.

- 카카오 키는 카카오 개발자 사이트에 등록해 둔 주소(`localhost:5500`, `htk0810.github.io`)에서만 작동해요. 다른 포트에서는 지도와 검색이 뜨지 않아요. 5500번이 이미 쓰이고 있으면 그 프로그램을 먼저 끄세요.
- 브라우저는 주소마다 기록을 따로 저장해요. 포트가 바뀌면 저장해 둔 맛집이 안 보여요.

## 이 문서에 나오는 말

| 말 | 뜻 |
|---|---|
| React | 화면을 조각(컴포넌트)으로 나눠 만드는 라이브러리 |
| Vite | 개발 서버를 띄우고 배포용 파일을 만드는 도구 |
| 카카오맵 SDK | 카카오가 주는 지도·장소 검색 기능 묶음 |
| localStorage | 브라우저 안에 작은 데이터를 저장하는 곳. 주소(포트 포함)마다 따로 저장돼요 |
| Supabase | 로그인과 데이터베이스를 빌려 쓰는 온라인 서비스. 여러 기기의 기록을 맞출 때만 써요 |
| GitHub Actions / Pages | 코드를 올리면 자동으로 테스트·빌드하는 기능 / 만든 파일을 웹사이트로 올려 주는 기능 |
| 상태 | 화면이 기억하고 있는 값 (맛집 목록, 열린 폼, 필터 등) |
| 서랍 | 휴대폰 화면에서 아래에서 끌어올리는 목록 패널 |

## 한눈에 보는 구조

화면은 왼쪽 패널(휴대폰에서는 아래 서랍)과 오른쪽 지도 두 부분이에요. 필터, 검색어, 열린 창 같은 화면 상태는 `App.jsx`가 들고 있어요. 추가·수정 폼, 내 위치, 백업, 공유, 삭제 후 되돌리기처럼 한 묶음으로 움직이는 동작은 `src/hooks/`의 훅(상태와 동작을 묶은 함수)으로 나눴어요. 각 화면 조각은 상태를 받아서 그리기만 해요.

```mermaid
flowchart LR
  user(["사용자"])

  subgraph app["포크스팟 (브라우저 안 React 앱)"]
    direction TB
    appjsx["App.jsx<br/>화면 상태"]
    hooks["hooks/<br/>폼 · 위치 · 백업 · 공유 · 되돌리기"]
    panel["왼쪽 패널<br/>가게 찾기 · 내 맛집"]
    map["MapView<br/>카카오 지도 · 핀"]
    lib["usePlaceLibrary<br/>저장 · 동기화"]
    appjsx --> panel
    appjsx --> map
    appjsx --> lib
    appjsx --> hooks
  end

  kakao[("카카오맵 SDK<br/>지도 · 장소 검색")]
  local[("localStorage<br/>이 브라우저")]
  supa[("Supabase<br/>로그인했을 때만")]

  user --> panel
  user --> map
  panel -- 가게 검색 --> kakao
  map -- 지도 그리기 --> kakao
  lib --> local
  lib -. 동기화 .-> supa

  classDef core fill:#fffdf9,stroke:#a83223,stroke-width:2px,color:#28241d
  classDef part fill:#fffdf9,stroke:#625c51,color:#28241d
  classDef ext fill:#ece8df,stroke:#625c51,color:#28241d
  classDef person fill:#c93a2c,stroke:#a83223,color:#fffdf9
  class appjsx core
  class panel,map,lib part
  class kakao,local,supa ext
  class user person
  style app fill:#f7f5ef,stroke:#d6d1c6,color:#28241d
```

## 사용자 흐름: 맛집 하나를 저장하기까지

맛집을 추가하는 길은 두 가지예요. 어느 쪽으로 들어와도 마지막에는 같은 저장 함수(`savePlace`)를 거쳐요.

```mermaid
flowchart TD
  open(["앱 열기"]) --> empty{"저장한 맛집이<br/>있나?"}
  empty -- 없음 --> guide["시작 안내 3줄 표시"]
  empty -- 있음 --> list["내 맛집 목록 · 지도 핀"]
  guide --> how{"어떻게 추가?"}
  list --> how

  how -- 가게 찾기 --> search["검색창에 입력<br/>예: 성수 카페"]
  search --> result["카카오 검색 결과"]
  result -- 저장 버튼 --> quick["바로 저장<br/>(가고 싶은 곳)"]
  result -- 결과 누르기 --> form

  how -- 지도 누르기 --> bubble["말풍선:<br/>여기에 맛집 추가"]
  bubble --> form["추가 폼<br/>이름 · 가본 곳/가고 싶은 곳 · 종류 · 별점 · 메모"]

  form --> dup{"300m 안에<br/>같은 이름?"}
  dup -- 예 --> warn["중복 경고<br/>합치기 또는 그래도 저장"]
  dup -- 아니요 --> save
  warn --> save
  quick --> save["savePlace / quickSave"]
  save --> shown["목록 카드와 지도 핀에 표시"]
  shown --> after["또 갔어요 · 카카오맵 · 방문 기록<br/>⋯ 수정 · 공유 · 삭제(되돌리기)"]

  classDef step fill:#fffdf9,stroke:#625c51,color:#28241d
  classDef ask fill:#ece8df,stroke:#625c51,color:#28241d
  classDef key fill:#c93a2c,stroke:#a83223,color:#fffdf9
  class guide,list,search,result,quick,bubble,form,warn,shown,after step
  class empty,how,dup ask
  class open,save key
```

## 저장과 동기화

```mermaid
sequenceDiagram
  autonumber
  participant U as 사용자
  participant A as App.jsx · hooks
  participant L as usePlaceLibrary
  participant S as localStorage
  participant DB as Supabase

  U->>A: 저장 · 수정 · 삭제
  A->>L: setPlaces(새 목록)
  L->>S: 바로 저장 (저장 이름: 로그아웃이면 places, 로그인이면 matjip.account.사용자id)
  alt 로그인한 상태
    L->>DB: syncPlaces: 지난번에 맞춘 기록과 비교해 바뀐 것만 합쳐 올림
    DB-->>L: 다른 기기에서 바뀐 내용
    L->>S: 합친 결과를 다시 저장
  else 로그인 안 함
    Note over L,S: 이 브라우저에만 남아요. "파일로 저장"으로 백업해요
  end
```

## 배포 흐름

`main` 브랜치에 올리면(`git push`) GitHub Actions(`.github/workflows/deploy.yml`)가 아래 순서로 자동 배포해요. 테스트가 하나라도 실패하면 배포하지 않아요. 실행 결과는 GitHub 저장소의 **Actions** 탭에서 볼 수 있어요. Supabase 주소·키는 저장소 **Settings → Secrets and variables → Actions → Variables**에 넣어 둔 값을 써요.

```mermaid
flowchart LR
  push(["git push main"]) --> ci["npm ci"] --> test["npm test<br/>npm run test:e2e"] --> build["npm run build<br/>Supabase 주소·키는<br/>GitHub 저장소 설정값에서"] --> pages(["GitHub Pages<br/>htk0810.github.io/matjip-map"])
  test -. 실패하면 멈춤 .-> stop["배포 안 함"]

  classDef step fill:#fffdf9,stroke:#625c51,color:#28241d
  classDef key fill:#c93a2c,stroke:#a83223,color:#fffdf9
  classDef bad fill:#ece8df,stroke:#a83223,color:#a83223,stroke-dasharray:4 3
  class ci,test,build step
  class push,pages key
  class stop bad
```

## 디렉토리 구조

```text
사이드/
├── index.html                 페이지 뼈대. 카카오맵 SDK를 불러오고 탭 제목·홈 화면 이름(포크스팟)을 정함
├── vite.config.js             개발 서버 포트 5500 고정, 상대 경로(./) 빌드
├── package.json               실행 명령(dev·build·test)과 의존성
├── public/                    빌드 때 그대로 복사되는 파일
│   ├── manifest.json          홈 화면에 앱으로 추가할 때 쓰는 이름·색·아이콘
│   └── icons/                 포크스팟 로고 (icon.svg, 192·512 PNG, 아이폰용 180 PNG)
├── src/
│   ├── main.jsx               시작점. 글꼴·스타일을 불러오고 <App/>을 그림
│   ├── App.jsx                화면 상태(필터·검색·열린 창)와 추천. 패널과 지도를 배치
│   ├── usePlaceLibrary.js     맛집 목록 읽기·쓰기, 로그인 시 Supabase 동기화
│   ├── styles.css             색·간격 변수, 버튼·카드·지도 위 버튼, 휴대폰 서랍 화면
│   ├── hooks/                 한 묶음으로 움직이는 상태와 동작
│   │   ├── useBackup.js       파일로 저장·불러오기, 백업 알림
│   │   ├── useMyLocation.js   내 위치 찾기, 거리 필터
│   │   ├── usePlaceEdits.js   방문 기록·모음 고치기
│   │   ├── usePlaceForm.js    추가·수정 폼, 저장·합치기, 검색 결과 바로 저장
│   │   ├── useSharedLink.js   공유 링크 보내기·받기
│   │   ├── useStaleWants.js   오래 묵은 가고 싶은 곳 다시 꺼내기
│   │   └── useUndoDelete.js   삭제와 되돌리기, 지운 가게 사진 정리
│   ├── components/            화면 조각 (상태는 App에서 받기만 함)
│   │   ├── MapView.jsx        카카오 지도, 맛집 핀, "여기에 맛집 추가" 말풍선
│   │   ├── MapControls.jsx    지도 위 버튼 (내 위치, 지도 범위, 핀 옮기기 안내)
│   │   ├── PanelParts.jsx     앱 이름·숫자, 시작 안내, 오늘의 후보
│   │   ├── SavedPlaces.jsx    필터·모음 칸, 목록 머리(개수·정렬)
│   │   ├── SavedSearch.jsx    "가게 찾기 / 내 맛집" 탭
│   │   ├── SearchBox.jsx      카카오 장소 검색과 결과 목록(저장·저장됨 표시)
│   │   ├── NearbyRecommendations.jsx  내 위치 반경 1km 음식점·카페 추천
│   │   ├── PlaceList.jsx      내 맛집 카드 목록 (또 갔어요·카카오맵·방문 기록·⋯ 메뉴)
│   │   ├── PlaceForm.jsx      맛집 추가·수정 폼, 중복 경고
│   │   ├── Filters.jsx        가본 곳/가고 싶은 곳·음식 종류·거리 필터
│   │   ├── CollectionsDialog.jsx  맛집 모음(예: 데이트 코스) 관리
│   │   ├── VisitDialog.jsx    방문 날짜 기록 보기·고치기
│   │   ├── SharePlaceDialog.jsx  개별 맛집과 메뉴 사진 공유
│   │   ├── StatsDialog.jsx    나의 맛집 통계
│   │   ├── LibraryDialog.jsx  위 창들이 같이 쓰는 대화상자 틀
│   │   ├── Notices.jsx        친구가 보낸 맛집 알림, 백업 알림
│   │   └── SyncControls.jsx   이메일 로그인 링크와 동기화 상태
│   └── lib/                   화면과 상관없는 계산 (자동 테스트 대상)
│       ├── places.js          거리 계산, 필터, 방문 기록, 중복 찾기, 음식 종류 분류
│       ├── placeView.js       필터·검색·모음·지도 범위·정렬을 적용해 보여 줄 맛집 고르기
│       ├── nearby.js          현재 위치 얻기, 주변 음식점·카페 찾기 (카카오 분류 코드 FD6·CE7)
│       ├── share.js           공유 링크 만들기·읽기 (# 뒤에 압축해서 담음)
│       ├── stats.js           통계 계산
│       ├── placeSync.js       두 기기 기록 합치기 규칙
│       ├── metrics.js         익명 사용 지표 (단계별 하루 한 번)
│       ├── photos.js          맛집 사진 저장 (IndexedDB, 긴 변 800px로 줄임)
│       └── supabase.js        Supabase 연결 (주소·키가 없으면 동기화 끔)
├── tests/                     node --test 자동 테스트 59개
│   ├── core.test.js           places·share·stats
│   ├── metrics.test.js        사용 지표 하루 한 번 규칙
│   ├── nearby.test.js         주변 추천
│   ├── placeView.test.js      보여 줄 맛집 고르기
│   └── sync.test.js           동기화 합치기
├── e2e/places.spec.js         Playwright 화면 테스트 15개
├── playwright.config.js       화면 테스트 설정 (설치된 Chrome 사용, 개발 서버 자동 실행)
├── supabase/
│   ├── README.md              동기화 설정 방법
│   ├── migrations/            Supabase 표를 만드는 SQL (맛집 기록 place_libraries, 사용 지표 usage_events)
│   └── queries/funnel.sql     단계별 이탈 계산 쿼리
└── .github/workflows/deploy.yml   계산 테스트 → 화면 테스트 → 빌드 → GitHub Pages 배포
```

`node_modules/`(설치한 라이브러리)와 `dist/`(빌드 결과)는 명령을 실행하면 다시 생기는 폴더라 git에 올리지 않아요. 올리지 않을 목록은 `.gitignore`에 적혀 있어요.

## 어디를 고치면 되나

| 바꾸고 싶은 것 | 볼 파일 |
|---|---|
| 색, 간격, 버튼 모양 | `src/styles.css` 맨 위 `:root` 변수 |
| 저장·수정·합치기 | `src/hooks/usePlaceForm.js` (`savePlace`, `mergePlace`, `quickSave`) |
| 삭제·되돌리기, 공유, 백업 | `src/hooks/` (`useUndoDelete`, `useSharedLink`, `useBackup`) |
| 지도 핀, 지도 위 말풍선 | `src/components/MapView.jsx` |
| 목록 카드 모양 | `src/components/PlaceList.jsx` |
| 거리·중복·분류 계산 | `src/lib/places.js` (고친 뒤 `npm test`) |
| 붙여 넣은 공유 문구 읽기 | `src/lib/pastedPlace.js` (고친 뒤 `npm test`) |
| 앱 이름·아이콘 | `index.html`, `public/manifest.json`, `public/icons/` |
