# 포크스팟 소개 페이지 디자인 규칙

`intro.html`(190줄)의 `<style>`(9~113행)에 실제로 쓰인 값을 옮겨 적은 문서다. 괄호 안 숫자는 `intro.html`의 줄 번호다. 파일에 값이 없고 브라우저 기본값을 따르는 곳은 "미지정"이라고 적었다. 페이지를 고치면 이 문서의 줄 번호도 같이 고친다.

## 1. 색

### 1-1. 색 토큰 (`:root`, 10~21행)

색은 모두 여기 토큰으로만 쓴다. 새 색이 필요하면 토큰을 먼저 추가한다.

| 토큰 | 값 | 쓰인 곳 |
|---|---|---|
| `--bg` | `#faf8f5` | 페이지 바탕 (26), 건너뛰기 링크 글자 (37) |
| `--text` | `#1e1b18` | 본문 글자 (27), 건너뛰기 링크 바탕 (37), 로고 글자 (44), 포커스 테두리 (71), 바닥글 링크 (103) |
| `--muted` | `#5c554f` | 히어로 부제 (56), 카드 설명 (96), 바닥글 글자 (101) |
| `--primary` | `#c93a2c` | h1 강조 `em` (53), CTA 바탕 (61), CTA 그림자 (64), 카드 아이콘 색 (93) |
| `--primary-dark` | `#a82e22` | CTA hover 바탕 (67) |
| `--on-primary` | `#fff` | CTA 글자 (61) |
| `--primary-soft` | `#f7e3e0` | 카드 아이콘 바탕 (93) |
| `--card` | `#ffffff` | 카드 바탕 (87) |
| `--line` | `#ebe5dd` | 카드 테두리 (87), 바닥글 위 구분선 (98) |

토큰 밖에 직접 쓴 색은 하나다. CTA 그림자의 `rgba(201, 58, 44, 0.25)`(63)로, `color-mix()`를 모르는 옛 브라우저용 대체값이다. 바로 다음 줄(64)의 `color-mix(in srgb, var(--primary) 25%, transparent)`가 지원되는 브라우저에서는 이 값을 덮어쓴다. `--primary`를 바꾸면 63행도 같이 바꾼다.

SVG 아이콘은 `stroke="currentColor"`(139, 146, 153)라서 `.card .ico`의 `color: var(--primary)`를 따른다.

### 1-2. 명암비 (WCAG 2.x 상대 휘도 공식으로 계산)

| 글자 / 앞 요소 | 바탕 | 명암비 | 판정 |
|---|---|---|---|
| `--text` | `--bg` | 16.17:1 | AA 통과 |
| `--text` | `--card` | 17.14:1 | AA 통과 |
| `--muted` | `--bg` | 6.91:1 | AA 통과 |
| `--muted` | `--card` | 7.32:1 | AA 통과 |
| `--primary` (h1 강조, 큰 글자) | `--bg` | 4.80:1 | AA 통과 |
| `--on-primary` (CTA 글자) | `--primary` | 5.09:1 | AA 통과 |
| `--on-primary` (CTA hover) | `--primary-dark` | 6.82:1 | AA 통과 |
| `--bg` (건너뛰기 링크 글자) | `--text` | 16.17:1 | AA 통과 |
| `--primary` 아이콘 선 | `--primary-soft` | 4.13:1 | 그래픽 기준 3:1 통과 |
| 포커스 테두리 `--text` | `--bg` | 16.17:1 | 비텍스트 3:1 통과 |
| `--line` (카드 테두리·구분선) | `--bg` | 1.18:1 | 장식선이라 기준 대상 아님 |

## 2. 글자

### 2-1. 글꼴 순서 (28~29행)

`"Pretendard"`, `"Pretendard Variable"`, `-apple-system`, `BlinkMacSystemFont`, `"Apple SD Gothic Neo"`, `"Noto Sans KR"`, `"Malgun Gothic"`, `system-ui`, `sans-serif`

이 페이지는 Pretendard를 불러오지 않는다. 기기에 설치돼 있을 때만 쓰이고, 아니면 다음 글꼴로 넘어간다.

### 2-2. 요소별 크기·굵기·줄 간격

| 요소 | 글자 크기 | 굵기 | 줄 간격 | 기타 |
|---|---|---|---|---|
| `body` 기본 | 미지정 | 미지정 | `1.6` (30) | `word-break: keep-all` (31) |
| `.brand` 로고 글자 | `1.2rem` (44) | `800` (44) | 상속 | |
| `.hero h1` | `clamp(2rem, 6vw, 3.4rem)` (51) | 미지정 (h1 기본 bold) | `1.25` (51) | `letter-spacing: -0.02em`, `max-width: 18ch` (50~51) |
| `.hero h1 em` | 상속 | 상속 | 상속 | `font-style: normal`, 색 `--primary` (53) |
| `.hero p` 부제 | `clamp(1rem, 2.4vw, 1.15rem)` (56) | 미지정 | 상속 | `max-width: 34em` (55) |
| `.cta` 버튼 | `1.1rem` (62) | `700` (62) | 상속 | |
| `.card h3` | `1.15rem` (95) | 미지정 (h3 기본 bold) | 상속 | |
| `.card p` | 미지정 | 미지정 | 상속 | 색 `--muted` (96) |
| `footer .wrap` | `.9rem` (101) | 미지정 | 상속 | 색 `--muted` |

### 2-3. 표기

앱 화면과 같게 "가본 곳", "가고 싶은 곳"으로 쓴다("가 본"으로 띄우지 않는다).

## 3. 버튼·카드 모양

### 3-1. CTA 버튼 `.cta` (58~68행)

| 속성 | 값 |
|---|---|
| 표시 / 최소 높이 | `display: inline-block`, `min-height: 48px` (59) |
| 안쪽 여백 | `padding: 14px 32px` (60) |
| 모서리 | `border-radius: 999px` (알약형, 60) |
| 바탕 / 글자 | `var(--primary)` / `var(--on-primary)` (61) |
| 그림자 | `0 6px 18px`, `--primary` 25% (63~64) |
| 전환 | `background-color .15s ease, transform .15s ease` (65) |
| hover | 바탕 `var(--primary-dark)`, `translateY(-1px)` (67) |
| active | `translateY(0)` (68) |
| focus | `a:focus-visible`: `outline: 3px solid var(--text)`, `outline-offset: 3px`, `border-radius: 999px` (70~74) |
| 움직임 줄이기 | `prefers-reduced-motion: reduce`일 때 전환과 hover 이동을 끈다 (109~112) |

### 3-2. 카드 `.card` (86~96행)

| 속성 | 값 |
|---|---|
| 바탕 / 테두리 | `var(--card)` / `1px solid var(--line)` (87) |
| 모서리 | `var(--radius)` = `16px` (88) |
| 안쪽 여백 | `padding: 24px` (88) |
| 그림자·hover | 없음 |
| 아이콘 칸 `.ico` | `44×44px`, `border-radius: 12px`, 바탕 `--primary-soft`, 아래 여백 `14px` (90~94). 안의 SVG는 `24×24` |
| 제목 `h3` | `margin: 0 0 6px` (95) |

### 3-3. 그 밖의 모양 요소

| 요소 | 값 |
|---|---|
| 건너뛰기 링크 `.skip` | `padding: 8px 14px`, `border-radius: 8px`, 평소 화면 밖, 포커스 때 `left: 12px; top: 12px` (35~39) |
| 로고 이미지 | `36×36px`, `border-radius: 10px` (46) |
| 로고 포커스 | `border-radius: 10px` (75) |
| 바닥글 링크 | `display: inline-block; padding: 12px 0` (103) → 누르는 높이 약 47px |

쓰인 모서리 값: `8px`, `10px`, `12px`, `16px`, `999px`.

누르는 요소는 높이 44px 이상을 기준으로 한다(CTA 48px, 바닥글 링크 약 47px).

## 4. 간격과 반응형

### 4-1. 레이아웃 틀

- `.wrap`: `max-width: 1040px`, `margin: 0 auto`, `padding: 0 20px` (33). 헤더·히어로·특징·바닥글 모두 이 틀 안에 있어 좌우 시작선이 같다.
- `.wrap`과 같이 쓰는 영역(`.hero`, `.features`)은 `padding-block`으로 위·아래만 정한다(48, 77, 106). `padding` 단축 속성을 쓰면 `.wrap`의 좌우 20px가 사라진다.
- 헤더 줄 높이: `height: 72px` (41)

### 4-2. 세로 간격

| 위치 | 기본 | 720px 이상 |
|---|---|---|
| `.hero` 위·아래 | `56px` / `64px` (48) | `88px` / `96px` (106) |
| h1 아래 | `16px` (50) | 같음 |
| 부제 아래 | `32px` (55) | 같음 |
| `.features` 위·아래 | `8px` / `72px` (77) | 같음 |
| 바닥글 위·아래 | `24px` / `32px` (98) | 같음 |

### 4-3. 가로 간격·격자

| 위치 | 값 |
|---|---|
| 로고 이미지-글자 사이 | `gap: 10px` (43) |
| 카드 격자 | `grid-template-columns: 1fr`, `gap: 16px` (84) |
| 카드 격자 720px 이상 | `repeat(3, 1fr)`, `gap: 20px` (107) |
| 바닥글 항목 사이 | `gap: 8px 16px`, 세로 가운데 맞춤 (100~101) |

### 4-4. 기준점

- `@media (min-width: 720px)` 하나뿐이다 (105). 휴대폰 화면을 먼저 짜고 720px부터 넓힌다.
- 접근성용: `@media (prefers-reduced-motion: reduce)` (109).

## 5. 남은 손볼 점

2026-12-11 점검에서 나온 것 중 아직 고치지 않은 것이다.

- 넓은 화면에서 제목 마지막 줄에 "두세요"만 남는다 (129, `max-width: 18ch` 50행).
- 건너뛰기 링크에 포커스가 가면 `a:focus-visible`의 `border-radius: 999px`(73)가 `.skip`의 `8px`(37)를 덮어쓴다.
- 로고 링크 높이가 36px로 44px 기준보다 작다 (46).
- Pretendard를 불러오지 않는다 (2-1 참고).
