# CLAUDE.md — HTML실습 / todo (캘린더형 할일 관리 앱)

이 문서는 코드를 고치기 전에 읽는 **설계·코딩 규칙** 문서입니다. 요구사항은 [PRD.md](PRD.md)에 있습니다.

## 1. 실행 환경
- 브라우저: 최신 Chrome / Edge (Windows PC: `C:\AIService\todo\`)
- 실행: `todo.html` 더블클릭. 서버, Node.js, 설치 필요 없음
- 저장: 브라우저 localStorage (할일 키 `calendarTodos`, 일기 키 `calendarDiary`). 다른 브라우저와는 공유되지 않음
- 외부 라이브러리: 사용 금지
- **2단계(설계 확정, 구현 전)**: Vercel 배포 + Supabase 저장으로 휴대폰·노트북에서도 사용. 바뀌는 점은 10절 참고

## 2. 요구사항
PRD.md 2절(UR-xx)과 5절(F-xx)을 따릅니다. 새 요구는 **PRD 2절에 먼저 기록 → 5절 연결 → 12절 변경 이력 → 코드 수정** 순서로 반영합니다.

## 3. 폴더 구조
역할별로 파일을 작게 나눴습니다. 고칠 곳을 찾기 쉽게 하려는 목적입니다.
```
todo\
├─ todo.html              화면 구조 (달력 화면 + 상세 화면), CSS·JS 불러오는 순서
├─ css\
│  ├─ base.css            색 변수(:root), 글꼴, 카드 모양, 두 화면 배치, 색상 클래스(c-blue 등)
│  ├─ calendar.css        달력: 필기체 월 제목, ‹ TODAY › 버튼, 세리프 요일, 선 격자, 형광펜 할일
│  ├─ day.css             상세: 필기체 요일 제목, 밑줄 입력칸, 네모 체크, 손글씨 할일, 메모
│  ├─ months.css          월별 색 (배경·카드·날짜 칸·제목, 1월~12월)
│  └─ responsive.css      작은 화면: 달력 위 + 할일 아래 (항상 마지막에 불러옴)
├─ js\
│  ├─ settings.js         HTML 요소, 상수, 상태 변수 (항상 처음에 불러옴)
│  ├─ storage.js          localStorage 읽기·쓰기
│  ├─ date-utils.js       날짜 ↔ "YYYY-MM-DD" 변환
│  ├─ calendar.js         달력 그리기, 달 이동, 화면 전환(#날짜)
│  ├─ day-list.js         상세 목록 한 줄씩 그리기, 수정 상자
│  ├─ todo-actions.js     추가·완료·수정·삭제·펼치기
│  ├─ diary.js            날짜별 일기: 채우기, 자동 저장, 지우기
│  └─ main.js             이벤트 연결, 시작 (항상 마지막에 불러옴)
├─ PRD.md                 요구사항 문서
└─ CLAUDE.md              이 문서
```
JS는 `import` 없이 일반 `<script>`로 불러옵니다(파일 더블클릭 실행 시 모듈은 브라우저가 막기 때문). 그래서 **`todo.html`의 script 순서가 중요**합니다.

## 4. 수정 가이드 (무엇을 바꾸려면 어느 파일?)
| 바꾸고 싶은 것 | 파일 | 위치 |
|---|---|---|
| 달마다 바뀌는 배경·카드·날짜 칸·월 제목 색 | `css/months.css` | `body[data-month="숫자"]` 블록 |
| 카드가 어두운 달의 글자색 | `css/months.css` | 그 달 블록에 `--on-card`, `--on-card-muted`, `--day-title` 추가 (12월 참고) |
| 선, 잉크, 오늘 동그라미 색 | `css/base.css` | `:root`의 `--line`, `--ink`, `--today` |
| 할일 펜 색 + 형광펜 색 5종 | `css/base.css` | `--blue` / `--blue-bg` 등 |
| 요일 글자색 (일·토·평일) | `css/base.css` | `--sun-text`, `--sat-text`, `--weekday-text` |
| 글꼴 (필기체·세리프·손글씨) | `todo.html` + `css/base.css` | Google Fonts 링크, `--script` `--serif` `--hand` `--body` |
| 날짜 칸 높이, 날짜 숫자, 제목 크기 | `css/calendar.css` | `.day-cell`, `.day-num`, `.cal-header h1 strong` |
| 달력 칸 형광펜 할일 모양 | `css/calendar.css` | `.preview` |
| 상세 할일 글씨, 체크 네모, 메모 | `css/day.css` | `.todo-text`, `.check`, `.todo-detail` |
| 작은 화면 배치 | `css/responsive.css` | `@media` 블록 |
| 화면 글자(요일 SUN~SAT, TODAY, ADD, 맨 아래 로고) | `todo.html` | 해당 태그 |
| 색상 선택지 추가/삭제 | `todo.html` + `css/base.css` | `#todoColor` 옵션, 색 변수와 `.c-색이름` 클래스 |
| 월·요일 영어 이름, 미리보기 개수 | `js/settings.js` | `MONTH_EN`, `WEEK_EN`, `MAX_PREVIEW` |
| 저장 방식, 저장 이름 | `js/storage.js` (+ `settings.js`의 `STORAGE_KEY`) | `loadData`, `saveData` |
| 달력 칸에 보이는 내용, 월별 색 연결 | `js/calendar.js` | `renderCalendar()` (`body.dataset.month`) |
| 할일 한 줄에 보이는 항목, 정렬 기준 | `js/day-list.js` | `createTodoRow()`, `sortTodos()` |
| 수정 상자 입력칸 | `js/day-list.js` | `createEditBox()` |
| 추가·삭제·완료 동작 | `js/todo-actions.js` | `addTodo`, `deleteTodo`, `toggleTodo` |
| 버튼 연결, 첫 화면 | `js/main.js` | 이벤트 연결 부분 |
| 일기 입력칸(제목·본문) | `todo.html` + `css/day.css` | `#diaryBox`, day.css 맨 아래 "일기" 부분 |
| 일기 저장·지우기 동작 | `js/diary.js` (+ `storage.js`의 `loadDiary`·`saveDiary`) | `saveDiaryEntry`, `deleteDiary` |
| 달력 칸 일기 표시(✎) | `js/calendar.js` + `css/calendar.css` | `renderCalendar()`, `.diary-mark` |

색은 직접 HEX를 고치거나, 색 고르기 페이지(월별 색 고르기, 플래너 테마 색 고르기)에서 고른 값을 붙여 넣으면 됩니다.

새 항목(예: "장소")을 추가할 때는 **todo.html(입력칸) → settings.js(요소 찾기) → todo-actions.js(addTodo에 저장) → day-list.js(화면 표시·수정 상자)** 순서로 고칩니다.

## 5. 화면 구성
| 담당 JS | 요소 (id) | 설명 |
|---|---|---|
| calendar.js | `#monthTitle`, `#prevBtn`, `#nextBtn`, `#todayBtn` | 상단 바 |
| calendar.js | `#calendarGrid` | JS가 날짜 칸 42개를 채움 |
| day-list.js | `#dayTitle`, `#backBtn` | 상단 바 |
| day-list.js | `#todoForm` (`#todoText`, `#todoTime`, `#todoColor`, `#todoMemo`) | 추가 폼 |
| day-list.js | `#todoList`, `#emptyMsg`, `#dayStats` | 한 줄씩 목록, 빈 안내, 통계 |
| diary.js | `#diaryBox` (`#diaryTitle`, `#diaryBody`, `#diaryStatus`, `#diaryDeleteBtn`) | 할일 아래 일기 칸 (날짜마다 1편) |

날짜를 고르면 `body`에 `has-day` 클래스가 붙어 할일 영역이 보입니다. 주소 해시(`#2026-12-09`)가 기준이며 `hashchange` 이벤트로 처리합니다. 작은 화면(900px 이하)에서는 달력이 위, 할일이 아래에 쌓이고, 날짜를 누르면 할일로 스크롤, `▲ 달력` 버튼은 맨 위로 스크롤합니다.

## 6. 디자인과 색 관리
**디자인**: 인쇄용 미니멀 플래너. 둥근 카드, 필기체 영어 월 이름(`--script`), 세리프 대문자 요일(`--serif`), 얇은 선 격자, 손글씨 일정(`--hand`)과 형광펜 라벨, 오늘은 빨간 펜 타원.

**색 변수 흐름**
```
base.css :root    기본값 (선·잉크·오늘·펜/형광펜·요일 글자색 + 12월과 같은 기본 배경·카드)
   ↓ 덮어씀
months.css        body[data-month="N"] → --bg, --card, --cell, --title (+ 어두운 달은 --on-card 등)
   ↑ 연결
calendar.js       renderCalendar()에서 document.body.dataset.month = 보고 있는 달
```
| 변수 | 쓰이는 곳 |
|---|---|
| `--bg` | 페이지 배경 |
| `--card` | 달력 카드 |
| `--cell` | 날짜 칸, 요일 줄, 할일 쪽 카드 바탕 |
| `--title` | 달력 필기체 월 제목 (할일 쪽 요일 제목도, `--day-title`이 없으면) |
| `--on-card`, `--on-card-muted` | 카드 위 글자 (TODAY·‹ › 버튼 / 연도·맨 아래 로고) |
| `--day-title` | 할일 쪽 필기체 요일 제목 (선택) |

**색 고르기 페이지** (사용자에게 색을 물어볼 때 사용, 고른 값은 [복사] → 대화창에 붙여 넣기)
- 월별 색 고르기: https://claude.ai/artifact/SzzZmy27DSoiAZEGCLXPUr (1~12월 배경·카드·칸·제목)
- 플래너 테마 색 고르기: https://claude.ai/artifact/YMrqrv3BaugqEBVY9Dt5LV (선·잉크·오늘·형광펜)
- 지금 적용된 색 표는 PRD.md 7.1절(월별), 7.2절(고정). 현재 months.css에는 12월 블록만 있고 1~11월은 base.css 기본 그레이지

## 7. 함수 목록
| 파일 | 함수 | 하는 일 |
|---|---|---|
| storage.js | `loadData()` / `saveData()` | localStorage 읽기 / 쓰기 |
| storage.js | `getTodos(dateKey)` | 그 날짜 할일 배열 (없으면 빈 배열) |
| storage.js | `loadDiary()` / `saveDiary()` / `getDiary(dateKey)` | 일기 읽기 / 쓰기(빈 일기 삭제) / 그 날짜 일기(없으면 null) |
| date-utils.js | `toDateKey(date)` | Date → `"YYYY-MM-DD"` |
| date-utils.js | `parseDateKey(key)` | `"YYYY-MM-DD"` → Date |
| calendar.js | `renderCalendar()` | 현재 연·월의 42칸 그리기 + `body.dataset.month` 설정(월별 색) |
| calendar.js | `setTitle(el, 큰글자, 작은글자)` | 필기체 제목 + 작은 글자 채우기 |
| calendar.js | `changeMonth(step)` / `goToday()` | 달 이동 / 오늘로 |
| calendar.js | `openDay(key)` / `backToCalendar()` | 주소 해시 바꾸기 |
| calendar.js | `handleRoute()` | 해시를 읽고 알맞은 화면 표시 |
| day-list.js | `renderDayList()` | 정렬 후 한 줄씩 그리기 |
| day-list.js | `createTodoRow(todo)` | 한 줄(+펼침 영역) 요소 만들기 |
| todo-actions.js | `addTodo` / `toggleTodo` / `updateTodo` / `deleteTodo` | 할일 CRUD |
| todo-actions.js | `toggleExpand(id)` | 한 줄 펼치기/접기 |
| todo-actions.js | `refresh()` | 할일·일기 저장 + 달력·상세·일기 다시 그리기 |
| diary.js | `renderDiary()` | 선택한 날짜의 일기를 입력칸에 채우기 |
| diary.js | `saveDiaryEntry()` | 입력할 때마다 자동 저장 (✎ 표시가 바뀔 때만 달력 다시 그림) |
| diary.js | `deleteDiary()` | 확인 후 그날 일기 지우기 |

## 8. 코딩 규칙
- 모든 코드에 한글 주석, 초보자가 읽기 쉬운 이름 사용
- 사용자 입력은 `textContent`로만 화면에 넣기 (`innerHTML`에 입력값 금지)
- 데이터를 바꾼 뒤에는 반드시 `refresh()` 호출 (예외: 일기 자동 저장 `saveDiaryEntry()`는 입력칸을 다시 그리면 커서가 사라지므로 저장만 하고 필요할 때만 달력을 다시 그림)
- 색상은 `css/base.css` `:root` 변수와 `css/months.css`로만 관리 (다른 CSS 안에 HEX 직접 쓰지 않기)
- 새 달 색이 어두우면 카드 위 글자가 보이는지 꼭 확인하고 `--on-card` 등을 지정
- 사용자가 색을 골라야 할 때는 색 고르기 페이지를 만들어 보여주고 확인받기
- 새 JS 파일을 만들면 `todo.html`에서 `main.js` 위에 추가
- 날짜는 항상 날짜 키 문자열로 주고받기 (시간대 오류 방지)

## 9. 현재 한계와 다음 단계 (TODO)
- 여러 기기 사용, 번역, 가계부 없음 → 2단계 (10절, 설계 확정)
- 주간 보기(시간 칸) 없음 → 3단계
- 반복 일정, 알림 없음
- 일기는 Notion과 연결하지 않음, 예전 Notion 일기도 옮기지 않음 (사용자 결정, PRD UR-15·16)
- 일기 백업(JSON 내보내기/불러오기) 없음. 저장소가 공개이므로 일기·백업 파일은 커밋 금지 (2단계에서 비공개 전환 권장)
- 예전 todo 앱 데이터(localStorage `todo-app-items`)는 옮기지 않음 (사용자 결정)
- 선·잉크·오늘·형광펜 색은 추천 색 사용 중 (원하면 플래너 테마 색 고르기로 변경)
- PC의 파일을 직접 고친 경우가 있으므로, 덮어쓰기 전에 PC 버전과 비교할 것

## 10. 2단계 설계 (여러 기기 · 번역 · 가계부) — 설계 확정, 구현 전
요구사항은 PRD.md UR-17~29, F-18~28, 4.2절. 화면 시안은 [다이어리 기능별 작동 미리보기](https://claude.ai/artifact/9Pds8DLzVs9o1zE96FnBfC) (기능 칩을 눌러 보기).

**구조**
```
휴대폰 / 노트북 / PC 브라우저
        │  Vercel 주소 (예: todo-planner.vercel.app)
        ▼
   Vercel ─┬─ 화면 파일 (todo.html, css, js) ── 지금 구조 그대로
           └─ api/translate.js ──► DeepL   (키: Vercel 환경 변수 DEEPL_API_KEY)
        │
        ▼
   Supabase ─┬─ 로그인 (Auth)
             └─ DB: todos, diary, money, recurring, extras, extra_items (모든 표 RLS: 본인 행만)
```

**바뀌는 것 (예정)**
| 지금 | 2단계 |
|---|---|
| `storage.js`가 localStorage 읽기·쓰기 | `storage.js`가 Supabase 읽기·쓰기 (다른 파일은 storage 함수만 부르게 유지) |
| 서버 없음, 더블클릭 실행 | Vercel 주소로 열기. 번역만 서버 함수(`api/translate.js`) |
| 외부 라이브러리 금지 | Supabase 공식 라이브러리 예외 여부 **미결** (PRD 미결 9) |
| 일기: 제목 + 본문 | 본문을 줄 목록으로 저장, 줄마다 `{ ko, ja, en }`, 전체 번역은 언어별 따로 |

**추가될 파일 (예정)**: `api/translate.js`(DeepL 호출), `js/auth.js`(로그인), `js/translate.js`(번역 칩·ㄴ 화살표), `js/money.js`(가계부 내역·총계·부대비용), `css/money.css`, `manifest.webmanifest` + 아이콘(홈 화면 추가). 새 JS는 지금 규칙대로 `todo.html`에서 `main.js` 위에 추가.

**디자인 결정**
- 일기 번역: 맨 위 한 줄에 칩 `[日本] [EN] │ [한줄] [전체]`, 라벨·설명 없음, 고른 칩은 잉크색 바탕. 기분 칸 없음
- 한줄 번역: 줄 아래 ㄴ 화살표(아이콘 `M6 4v11h12M14 11l4 4-4 4`) → 그 줄만. 전체: 위 한글 전체, 아래 번역 전체
- 번역문 글꼴: Zen Old Mincho 14px, 색 `#3D527A` (손글씨 글꼴엔 일본어 글자가 없음)
- 금액·지출 숫자 글꼴: **나눔고딕(Nanum Gothic)**, `font-variant-numeric: tabular-nums`. base.css에 `--num` 변수로 추가 예정. 달력 날짜 숫자는 지금 `--serif` 유지
- 가계부 색: 고정비 `#6F5687`/`#E8E0EF`(보라), 변동비 `#C9A65A`/`#F3EACB`(노랑). base.css `:root`에 `--fixed`, `--fixed-bg`, `--variable`, `--variable-bg`로 추가 예정 (8절 색 규칙)
- 달력 칸: 오른쪽 아래 그날 지출 합계 작은 빨간 숫자(예: −5.9만)
- 가계부 카테고리: 식비·카페·교통·주거·관리비·통신·구독·보험·저축·경조사·급여·기타·부대비용. 매달 자동: 월세·관리비·통신비·보험·적금
- 부대비용: 체크한 품목만 그날 지출로 `money`에 추가

**비밀값·개인정보**
- DeepL 키, Supabase 서비스 키는 코드·저장소·대화창에 넣지 않음 (Vercel 환경 변수, Supabase 설정 화면에 사용자가 직접 입력)
- 브라우저에 들어가는 Supabase 공개 키(anon)는 RLS가 켜져 있어야만 안전함 — 표를 만들 때 RLS 먼저
- 미리보기 페이지는 공개 상태 → 예시 데이터만 사용

