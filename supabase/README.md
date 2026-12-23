# 기기 간 동기화 설정

1. Supabase 프로젝트의 SQL Editor에서 `migrations/20261210000000_place_libraries.sql`을 실행한다. 사용 지표도 모으려면 `migrations/20261224000000_usage_events.sql`도 실행한다.
2. Supabase **Authentication → Sign In / Providers**에서 Email이 켜져 있는지 확인한다. **Authentication → URL Configuration**의 Site URL에 배포 주소(`https://htk0810.github.io/matjip-map/`)를 넣고, Redirect URLs에 `https://htk0810.github.io/matjip-map/**`와 `http://localhost:5500/**`를 추가한다. 로그인 메일의 링크를 누르면 이 주소로 돌아와 로그인된다. 기본 메일은 Supabase 조직 멤버 주소로만, 한 시간에 몇 통까지만 보내진다. 다른 사람도 쓰게 하려면 [SMTP 설정](https://supabase.com/docs/guides/auth/auth-smtp)을 한다.
3. GitHub 저장소의 **Settings → Secrets and variables → Actions → Variables**에 `VITE_SUPABASE_URL`과 `VITE_SUPABASE_PUBLISHABLE_KEY`를 등록하고 `deploy` 워크플로를 실행한다. 로컬 개발에서는 같은 이름으로 `.env.local`에 지정한다. 브라우저에 포함되는 키는 프로젝트의 publishable 키를 사용한다.

각 기기에서 같은 이메일을 넣고, 받은 메일의 로그인 링크를 그 기기에서 눌러 로그인한다. 처음 로그인한 뒤 이전에 이 브라우저에 저장한 기록이 있다면 **이 기기의 맛집 가져오기**로 계정 기록과 합칠 수 있다. 다른 기기에서도 같은 방식으로 가져올 수 있다. 연결이 끊긴 동안 로그인 상태로 저장한 변경사항은 이 브라우저에 보관하고, 연결이 돌아오면 동기화한다.
