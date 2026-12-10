# 포크스팟

가본 맛집과 가고 싶은 맛집을 지도에 모아 두는 개인용 웹 앱이에요. 밥집, 카페, 디저트 가게를 모두 담을 수 있어요.

- 사이트: https://htk0810.github.io/matjip-map/
- 사용한 기술: React 19, Vite 8, 카카오맵 SDK(지도·장소 검색), Supabase(로그인한 기기 사이 동기화, 선택)
- 저장 위치: 기본은 이 브라우저(localStorage)예요. 로그인하면 Supabase에도 저장해서 다른 기기와 맞춰요.

## 바로 실행하기

준비물은 Node.js 22 이상이에요. Node.js를 설치하면 패키지 관리 도구인 `npm`도 같이 깔려요.

```bash
git clone https://github.com/htk0810/matjip-map.git   # 코드 받기 (처음 한 번)
cd matjip-map
npm install     # 필요한 라이브러리 설치 (처음 한 번)
npm run dev     # 개발 서버 실행 → 브라우저에서 http://localhost:5500 열기
npm test        # 계산 함수 자동 테스트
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

화면은 왼쪽 패널(휴대폰에서는 아래 서랍)과 오른쪽 지도 두 부분이에요. 맛집 목록, 필터, 열린 폼 같은 상태는 모두 `App.jsx`가 들고 있어요. 각 화면 조각은 그 상태를 받아서 그리기만 해요.

```mermaid
flowchart LR
  user(["사용자"])

  subgraph app["포크스팟 (브라우저 안 React 앱)"]
    direction TB
    appjsx["App.jsx<br/>상태 전부"]
    panel["왼쪽 패널<br/>가게 찾기 · 내 맛집"]
    map["MapView<br/>카카오 지도 · 핀"]
    lib["usePlaceLibrary<br/>저장 · 동기화"]
    appjsx --> panel
    appjsx --> map
    appjsx --> lib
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
  participant A as App.jsx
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
  push(["git push main"]) --> ci["npm ci"] --> test["npm test"] --> build["npm run build<br/>Supabase 주소·키는<br/>GitHub 저장소 설정값에서"] --> pages(["GitHub Pages<br/>htk0810.github.io/matjip-map"])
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
│   ├── App.jsx                앱 전체 상태와 동작(저장·삭제·검색·공유·백업). 패널과 지도를 배치
│   ├── usePlaceLibrary.js     맛집 목록 읽기·쓰기, 로그인 시 Supabase 동기화
│   ├── styles.css             색·간격 변수, 버튼·카드·지도 위 버튼, 휴대폰 서랍 화면
│   ├── components/            화면 조각 (상태는 App에서 받기만 함)
│   │   ├── MapView.jsx        카카오 지도, 맛집 핀, "여기에 맛집 추가" 말풍선
│   │   ├── SavedSearch.jsx    "가게 찾기 / 내 맛집" 탭
│   │   ├── SearchBox.jsx      카카오 장소 검색과 결과 목록(저장·저장됨 표시)
│   │   ├── NearbyRecommendations.jsx  내 위치 반경 1km 음식점·카페 추천
│   │   ├── PlaceList.jsx      내 맛집 카드 목록 (또 갔어요·카카오맵·방문 기록·⋯ 메뉴)
│   │   ├── PlaceForm.jsx      맛집 추가·수정 폼, 중복 경고
│   │   ├── Filters.jsx        가본 곳/가고 싶은 곳·음식 종류·거리 필터
│   │   ├── CollectionsDialog.jsx  맛집 모음(예: 데이트 코스) 관리
│   │   ├── VisitDialog.jsx    방문 날짜 기록 보기·고치기
│   │   ├── StatsDialog.jsx    나의 맛집 통계
│   │   ├── LibraryDialog.jsx  위 창들이 같이 쓰는 대화상자 틀
│   │   ├── Notices.jsx        친구가 보낸 맛집 알림, 백업 알림
│   │   └── SyncControls.jsx   이메일 인증 코드 로그인과 동기화 상태
│   └── lib/                   화면과 상관없는 계산 (자동 테스트 대상)
│       ├── places.js          거리 계산, 필터, 방문 기록, 중복 찾기, 음식 종류 분류
│       ├── nearby.js          현재 위치 얻기, 주변 음식점·카페 찾기 (카카오 분류 코드 FD6·CE7)
│       ├── share.js           공유 링크 만들기·읽기 (# 뒤에 압축해서 담음)
│       ├── stats.js           통계 계산
│       ├── placeSync.js       두 기기 기록 합치기 규칙
│       └── supabase.js        Supabase 연결 (주소·키가 없으면 동기화 끔)
├── tests/                     node --test 자동 테스트 30개
│   ├── core.test.js           places·share·stats
│   ├── nearby.test.js         주변 추천
│   └── sync.test.js           동기화 합치기
├── supabase/
│   ├── README.md              동기화 설정 방법
│   └── migrations/            Supabase에 기록을 담을 표(place_libraries)를 만드는 SQL
└── .github/workflows/deploy.yml   테스트 → 빌드 → GitHub Pages 배포
```

`node_modules/`(설치한 라이브러리)와 `dist/`(빌드 결과)는 명령을 실행하면 다시 생기는 폴더라 git에 올리지 않아요. 올리지 않을 목록은 `.gitignore`에 적혀 있어요.

## 어디를 고치면 되나

| 바꾸고 싶은 것 | 볼 파일 |
|---|---|
| 색, 간격, 버튼 모양 | `src/styles.css` 맨 위 `:root` 변수 |
| 저장·삭제·공유 같은 동작 | `src/App.jsx` (`savePlace`, `deletePlace`, `shareList` 등) |
| 지도 핀, 지도 위 말풍선 | `src/components/MapView.jsx` |
| 목록 카드 모양 | `src/components/PlaceList.jsx` |
| 거리·중복·분류 계산 | `src/lib/places.js` (고친 뒤 `npm test`) |
| 앱 이름·아이콘 | `index.html`, `public/manifest.json`, `public/icons/` |
