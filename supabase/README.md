# 기기 간 동기화 설정

1. Supabase 프로젝트의 SQL Editor에서 `migrations/20261210000000_place_libraries.sql`을 실행한다.
2. Supabase Authentication에서 이메일 로그인을 켠다. **Confirm signup**과 **Magic Link** 이메일 본문에 `{{ .Token }}`을 넣어 인증 코드가 전달되도록 설정한다. 프로젝트 기본 메일의 수신자 제한에 해당하는 경우 [SMTP 설정](https://supabase.com/docs/guides/auth/auth-smtp)을 사용한다.
3. GitHub 저장소의 **Settings → Secrets and variables → Actions → Variables**에 `VITE_SUPABASE_URL`과 `VITE_SUPABASE_PUBLISHABLE_KEY`를 등록하고 `deploy` 워크플로를 실행한다. 로컬 개발에서는 같은 이름으로 `.env.local`에 지정한다. 브라우저에 포함되는 키는 프로젝트의 publishable 키를 사용한다.

각 기기에서 동일한 이메일과 이메일로 받은 인증 코드로 로그인한다. 처음 로그인한 뒤 이전에 이 브라우저에 저장한 기록이 있다면 **이 기기의 맛집 가져오기**로 계정 기록과 합칠 수 있다. 다른 기기에서도 같은 방식으로 가져올 수 있다. 연결이 끊긴 동안 로그인 상태로 저장한 변경사항은 이 브라우저에 보관하고, 연결이 돌아오면 동기화한다.
