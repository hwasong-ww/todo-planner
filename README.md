# 캘린더형 할일 관리 (todo-planner)

월 달력에서 날짜를 누르면 그날 할일·일기·가계부를 관리하는 웹앱입니다. 인쇄용 미니멀 플래너 느낌으로 디자인했습니다. 로그인하면 휴대폰·노트북 어디서든 같은 데이터를 봅니다.

![12월 화면](docs/screenshots/pick-12.png)

## 실행 방법
- **이 기기에서만**: `todo.html`을 Chrome이나 Edge로 열고 [로그인 없이 이 기기에서만 쓰기]. 데이터는 브라우저 localStorage에 저장
- **여러 기기 (2단계)**: 아래 "배포하기"를 한 번 해 두고 Vercel 주소로 열어 로그인
- 글꼴은 Google Fonts에서 불러오므로 인터넷 연결 시 제대로 보임

## 배포하기 (한 번만)
비밀 키(DeepL 키, Supabase service_role 키)는 코드·저장소·대화창에 넣지 말고 각 서비스 설정 화면에 직접 입력합니다.

1. **Supabase 표 만들기**: Supabase 대시보드 → 프로젝트 → SQL Editor에 [`supabase/schema.sql`](supabase/schema.sql)을 붙여 넣고 Run. 표 6개(`planner_*`)와 "본인 행만" 잠금(RLS)이 함께 만들어집니다. 같은 프로젝트의 다른 실습 표는 건드리지 않습니다.
2. **Vercel 연결**: vercel.com → Add New → Project → GitHub 저장소 `todo-planner` 가져오기 → Framework Preset은 Other, 빌드 설정 없이 Deploy.
3. **DeepL 키 넣기**: Vercel 프로젝트 → Settings → Environment Variables에 `DEEPL_API_KEY` = 내 DeepL 키 → 저장 후 Redeploy. (선택) `ALLOWED_EMAILS` = 번역을 쓸 내 이메일
4. **Supabase 로그인 설정**: Authentication → URL Configuration의 Site URL을 Vercel 주소로. 혼자 쓴다면 Email의 Confirm email을 꺼도 됩니다(켜 두면 가입 메일의 링크를 눌러야 로그인 가능).
5. Vercel 주소로 열어 [처음이면 가입하기] → 로그인. 이 기기에 쓰던 할일·일기가 있으면 계정에 합칠지 물어봅니다.
6. 내 계정을 만든 뒤에는 아래 "누가 쓸 수 있는지 정하기"대로 허용한 사람만 쓰게 하는 것을 권장합니다 (다른 사람이 가입해 번역 사용량을 쓰지 못하게).
7. 휴대폰: Vercel 주소를 열고 아이폰 Safari는 공유 → [홈 화면에 추가], 안드로이드 Chrome은 ⋮ → [홈 화면에 추가]

## 누가 쓸 수 있는지 정하기 (허용한 사람만)
코드는 고치지 않고 설정만으로 합니다. 두 방법 중 하나를 고릅니다.

**A. 앱 전체를 허용제로 (추천: 아는 사람 몇 명만 쓸 때)** — 허용한 사람만 로그인, 번역도 함께 막힘
1. Supabase → Authentication → Sign In / Providers에서 **Allow new users to sign up**을 끄고 저장 (이메일 로그인 스위치는 켜 둠)
2. 허용할 사람이 생기면 Authentication → Users → **Add user → Create new user**에서 그 사람 이메일과 임시 비밀번호를 넣고 **Auto Confirm User**를 체크해 만들기
3. 다이어리 주소와 이메일·비밀번호를 그 사람에게 전달 (각자 데이터는 본인만 보임, RLS)
4. 허용을 취소하려면 Users에서 그 사람을 삭제 (그 사람 데이터도 함께 지워짐)

**B. 번역만 허용제로** — 가입·사용은 자유, DeepL 번역만 허용한 사람
1. Vercel 프로젝트 → Settings → Environment Variables에서 Key `ALLOWED_EMAILS`, Value에 허용할 이메일을 쉼표로 이어 적기 (**내 이메일도 꼭 포함**)
2. 저장 후 Deployments에서 Redeploy. 사람을 더하거나 뺄 때도 같은 방법

A를 쓰면 `ALLOWED_EMAILS`는 넣지 않아도 됩니다.

※ 무료 Supabase 프로젝트는 1주일 동안 쓰지 않으면 일시 정지될 수 있습니다 (대시보드에서 다시 켜기).

## 기능
- 월 달력: ‹ › 달 이동, TODAY, 오늘은 빨간 펜 타원
- 날짜별 할일: 추가(내용·시간·색·메모), 완료 체크, 수정, 삭제, 한 줄 펼치기
- 달력 칸에는 형광펜 라벨로 할일 미리보기
- 날짜별 일기: 할일 아래 줄 노트에 제목·본문, 입력하면 자동 저장, 일기 있는 날은 달력에 ✎
- 일기 번역 (DeepL): 칩 [日本] [EN] │ [한줄] [전체]. 한줄은 줄 아래 ㄴ 화살표로 그 줄만, 전체는 위 한글·아래 번역. 고친 줄은 흐리게
- 가계부: 지출/수입, 고정(보라)/변동(노랑), 카테고리, 주별·월별 총계, 부대비용 체크리스트(체크하면 지출로), 매달 자동 고정비. 달력 칸에 그날 지출(−5.9만)
- 일기 목록, 하단 탭(달력·오늘·일기·목록·가계부), 홈 화면에 추가
- 로그인·여러 기기 동기화 (Supabase), 인터넷이 끊겨도 이 기기에 저장 후 연결되면 올림
- 월별 색 (`css/months.css`, 현재 12월만 크리스마스 색)
- 반응형: 작은 화면에서는 달력 위, 할일 아래

화면 시안은 [미리보기](https://claude.ai/artifact/9Pds8DLzVs9o1zE96FnBfC)(원본 `docs/preview/`), 요구사항은 PRD.md 2·5절(UR-17~30, F-18~28), 설계는 CLAUDE.md 10절에 있습니다.

## 파일 구성
| 파일 | 역할 |
|---|---|
| `todo.html` | 화면 구조 |
| `css/base.css` | 색 변수, 글꼴, 기본 배치 |
| `css/calendar.css` | 달력 화면 |
| `css/day.css` | 할일 화면 |
| `css/months.css` | 월별 색 |
| `css/money.css` | 가계부·일기 목록·하단 탭·로그인 화면 |
| `css/responsive.css` | 작은 화면 |
| `js/config.js` ~ `js/main.js` | 연결 설정, 설정, 저장, 날짜, 로그인, 동기화, 달력, 목록, 기능, 일기, 번역, 가계부, 시작 (HTML에 적힌 순서대로 불러옴) |
| `api/translate.js` | 번역 서버 함수 (Vercel, DeepL) |
| `supabase/schema.sql` | Supabase 표 + RLS |
| `manifest.webmanifest`, `icons/` | 홈 화면에 추가 |

자세한 설계와 "무엇을 고치려면 어느 파일?"은 [CLAUDE.md](CLAUDE.md), 요구사항과 변경 이력은 [PRD.md](PRD.md)에 있습니다.
