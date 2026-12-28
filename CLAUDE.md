# CLAUDE.md — HTML실습 / todo (캘린더형 할일 관리 앱)

이 문서는 코드를 고치기 전에 읽는 **설계·코딩 규칙** 문서입니다. 요구사항은 [PRD.md](PRD.md)에 있습니다.

## 1. 실행 환경
- 브라우저: 최신 Chrome / Edge (Windows PC 작업 폴더: `C:\AIService\Diary\` = 이 저장소 클론. 예전 `C:\AIService\todo\`는 깃허브 연결 없음)
- 실행: `todo.html` 더블클릭. 서버, Node.js, 설치 필요 없음
- 저장 (로그인 안 함): 브라우저 localStorage (할일 `calendarTodos`, 일기 `calendarDiary`, 가계부 `calendarMoney`·`calendarRecurring`·`calendarExtras`·`calendarExtraItems`)
- 저장 (로그인): Supabase 표 `planner_*` + 이 기기 임시 보관본 `이름@사용자번호` → 휴대폰·노트북에서 같은 데이터 (10절)
- 외부 라이브러리: 사용 금지 (Supabase도 라이브러리 없이 `fetch`로 부름)
- **2단계(배포 완료)**: https://todo-planner-mocha.vercel.app — Vercel 주소로 열면 로그인·동기화·번역까지 동작. 더블클릭으로 열어도 로그인·동기화는 되고 번역만 안 됨. 배포 순서는 README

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
│  ├─ money.css           가계부·일기 목록·하단 탭·계정 줄·로그인 화면
│  ├─ months.css          월별 색 (배경·카드·날짜 칸·제목, 1월~12월)
│  └─ responsive.css      작은 화면: 달력 위 + 할일 아래, 하단 탭 고정 (항상 마지막에 불러옴)
├─ js\
│  ├─ config.js           Supabase 주소·공개 키, 번역 함수 주소 (항상 처음에 불러옴)
│  ├─ settings.js         HTML 요소, 상수(카테고리 등), 상태 변수
│  ├─ storage.js          이 기기 저장(localStorage) 읽기·쓰기, 일기 모양 바꾸기
│  ├─ date-utils.js       날짜 ↔ "YYYY-MM-DD" 변환
│  ├─ auth.js             로그인·가입·로그아웃, 로그인 화면, 맨 아래 계정 줄
│  ├─ sync.js             여러 기기 동기화: 바뀐 줄만 올리기, 받아오기, 첫 로그인 합치기
│  ├─ calendar.js         달력 그리기(지출 숫자 포함), 달 이동, 화면 전환(#날짜 / #money / #list), 하단 탭 표시
│  ├─ day-list.js         상세 목록 한 줄씩 그리기, 수정 상자
│  ├─ todo-actions.js     추가·완료·수정·삭제·펼치기, refresh / renderAll
│  ├─ diary.js            날짜별 일기: 쓰기·읽기 화면, 자동 저장, 지우기, 일기 목록
│  ├─ translate.js        일기 번역 칩 [日本][EN]│[한줄][전체], ㄴ 화살표, 번역 요청
│  ├─ money.js            가계부: 내역·주별·월별·부대비용·매달 자동
│  └─ main.js             이벤트 연결, 시작 (항상 마지막에 불러옴)
├─ api\translate.js       번역 서버 함수 (Vercel에서 실행, DeepL 호출, 키는 Vercel 환경 변수)
├─ supabase\schema.sql    Supabase 표 6개 + RLS 만드는 SQL (SQL Editor에 붙여 넣기)
├─ manifest.webmanifest   홈 화면에 추가 (+ icons\)
├─ vercel.json            Vercel 주소 "/" → todo.html
├─ docs\preview\          2단계 화면 시안 원본 (미리보기 페이지)
├─ PRD.md                 요구사항 문서
└─ CLAUDE.md              이 문서
```
오른쪽 카드들(할일·일기·가계부·일기 목록)은 `todo.html`의 `.side-col` 한 칸 안에 위아래로 쌓입니다.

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
| 달력 칸 지출 숫자(−5.9만) | `js/calendar.js` + `js/money.js` + `css/calendar.css` | `daySpend`, `shortWon`, `.spend-mark` |
| 번역 칩·ㄴ 화살표·번역문 모양 | `js/translate.js` + `css/day.css` | `renderTranslation()`, `.trans-chip`, `.trans-arrow`, `.trans-text` |
| 번역 서버(DeepL, 받는 줄 수·글자 수) | `api/translate.js` | `TARGETS`, `MAX_LINES`, `MAX_CHARS` |
| 가계부 카테고리(고정·변동 목록, 기타 직접 입력), 결제수단, 매달 자동 빠른 칩 | `js/settings.js` | `FIXED_CATEGORIES`, `VARIABLE_CATEGORIES`, `CUSTOM_CATEGORY`, `PAY_METHODS`, `RECURRING_PRESETS` |
| 가계부 화면(내역·주별·월별·부대비용·매달 자동) | `js/money.js` + `todo.html` + `css/money.css` | `renderMoney()` 아래 각 함수, `#moneyView` |
| 가계부 색(고정 보라·변동 노랑·수입·지출), 숫자 글꼴 | `css/base.css` | `--fixed` `--variable` `--income-line` `--income` `--expense` `--num` |
| 지출 카테고리 하나의 그달 내역 화면 | `js/money.js` + `css/money.css` | `renderMoneyCategory()`, `.m-cat-head`, `#money-category` |
| 하단 탭 | `todo.html` + `js/main.js` + `css/money.css`·`responsive.css` | `#tabBar`, 탭 연결 부분, `.tab-bar` |
| Supabase 주소·공개 키 (비우면 이 기기 저장만) | `js/config.js` | `SUPABASE_URL`, `SUPABASE_KEY` |
| 로그인 화면 글자 | `todo.html` + `js/auth.js` | `#authView`, `authErrorText()` |
| 동기화 방식(표 ↔ 화면 데이터) | `js/sync.js` + `supabase/schema.sql` | `SYNC_TABLES` |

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
| diary.js | `#diaryView` (`#diaryPrevBtn`, `#diaryDayTitle`, `#diaryNextBtn`, `#diaryBox`: `#diaryTitle`, `#diaryBody`, `#diaryRead`, `#diaryStatus`, `#diaryDeleteBtn`) | 일기 화면 (주소 `#diary/날짜`, 하단 [일기] 탭, 할일 화면과 따로, 날짜마다 1편). 글이 있으면 읽기 화면(`#diaryRead`), 누르면 쓰기(`#diaryBody`) |
| translate.js | `#transChips` | 번역 칩 한 줄 (본문이 있을 때만) |
| money.js | `#moneyView` (`#moneyTabs`, `#money-list` / `#money-stats` / `#money-category` / `#money-extra` / `#money-recurring`) | 가계부 (주소 `#money`, 지출 카테고리 하나의 그달 내역은 `#money/카테고리`, 부대비용 묶음 하나의 품목은 `#money/부대비용/묶음번호`) |
| diary.js | `#listView` (`#diaryList`) | 일기 목록 (주소 `#list`) |
| auth.js | `#authView`, `#accountBar` | 로그인 화면, 맨 아래 "이메일 · 저장됨 · 로그아웃" |
| main.js | `#tabBar` | 하단 탭 (휴대폰 아래 고정, PC 맨 위 한 줄) |

날짜를 고르면 `body`에 `has-day` 클래스가 붙어 할일 영역이 보입니다. 주소가 `#diary/날짜`면 `view-diary`(달력 숨김, 일기 카드 위 + 일기 목록 아래, 할일 화면에는 일기 칸 없음), `#money`면 `view-money`, `#list`면 `view-list` 클래스가 붙어 오른쪽(작은 화면은 달력 대신) 화면이 바뀝니다. 주소 해시(`#2026-12-09`)가 기준이며 `hashchange` 이벤트로 처리합니다. 작은 화면(900px 이하)에서는 달력이 위, 할일이 아래에 쌓이고, 날짜를 누르면 할일로 스크롤, `▲ 달력` 버튼은 맨 위로 스크롤합니다.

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
- 수입 형광펜 색 고르기: https://claude.ai/artifact/4zWqqo79dWmzu6msLykEr1 (가계부 수입 줄)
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
| calendar.js | `openDay(key)` / `openDiary(key)` / `backToCalendar()` | 주소 해시 바꾸기 (할일 `#날짜` / 일기 `#diary/날짜`, 일기 화면에서 달력 누르면 그날 일기) |
| calendar.js | `handleRoute()` | 해시를 읽고 알맞은 화면 표시 |
| day-list.js | `renderDayList()` | 정렬 후 한 줄씩 그리기 |
| day-list.js | `createTodoRow(todo)` | 한 줄(+펼침 영역) 요소 만들기 |
| todo-actions.js | `addTodo` / `toggleTodo` / `updateTodo` / `deleteTodo` | 할일 CRUD |
| todo-actions.js | `toggleExpand(id)` | 한 줄 펼치기/접기 |
| todo-actions.js | `refresh()` | 할일·일기 저장 + 달력·상세·일기 다시 그리기 |
| diary.js | `renderDiary()` | 선택한 날짜의 일기를 입력칸에 채우기 |
| diary.js | `saveDiaryEntry()` | 입력할 때마다 자동 저장 (✎ 표시가 바뀔 때만 달력 다시 그림) |
| diary.js | `deleteDiary()` | 확인 후 그날 일기 지우기 |
| diary.js | `startDiaryEdit()` / `endDiaryEdit()` / `rebuildLines()` | 읽기↔쓰기 전환 / 본문이 바뀌면 줄 목록 다시 만들기(번역 살림) |
| diary.js | `renderDiaryList()` / `moveDiaryDay(step)` | 그달 일기 목록 (누르면 그날 일기 화면) / 일기 화면 ‹ › 하루 이동 |
| storage.js | `loadAll()` / `loadMoney()` / `saveMoney()` / `storageKey()` | 전체 불러오기 / 가계부 / 저장 이름(로그인 시 `@사용자번호`) |
| auth.js | `signIn` / `signUp` / `signOut` / `getAccessToken` / `restRequest` | 로그인·가입·로그아웃 / 토큰(만료 전 새로 받기) / 표 읽기·쓰기 |
| sync.js | `scheduleSync()` / `pushChanges()` / `syncNow()` / `offerLocalUpload()` | 0.8초 뒤 올리기 예약 / 바뀐 줄만 올리기 / 올리고 받아오기 / 첫 로그인 합치기 |
| sync.js | `markDeleted(표, 기준값)` / `loadSynced()` / `saveSynced()` | [삭제]로 지운 줄 적어 두기(적힌 줄만 서버에서 지움) / 마지막으로 올린 상태를 탭 메모리 기준으로 (UR-44) |
| translate.js | `renderTranslation()` / `translateLine(i)` / `translateFull()` | 칩·번역문 그리기 / 그 줄만 / 전체 |
| money.js | `renderMoney()` / `addMoney` / `deleteMoney` / `toggleExtraItem` / `applyRecurring()` | 가계부 그리기 / 내역 추가·삭제 / 부대비용 체크 → 지출 / 이번 달 자동 고정비 |
| money.js | `fillCategoryOptions()` / `customCategories(fixed)` | 고정/변동에 맞는 카테고리 + 직접 넣은 카테고리 + 기타(직접 입력)로 select 채우기 / 내역에서 기본 목록에 없는 카테고리 찾기 (UR-40·41) |
| money.js | `setupMoneyForm()` / `updateMoneyForm()` | 가계부 추가 폼 select(지출/수입·변동/고정·카테고리·결제수단) 채우기 / 카테고리를 골라야 내용·금액 칸 열기 (UR-35) |
| money.js | `payTotals(outs)` / `renderPayTotals(outs)` | 결제수단별 지출 합계 / 맨 위 "전체 지출" 아래 신용카드·체크카드·현금·계좌이체 (UR-37·38·49) |
| money.js | `createMoneyEditBox(m)` / `updateMoney(id, changes)` / `categoryOptionsInto(select, fixed, current)` / `cleanCategory(text)` | 내역 줄 누르면 수정 상자 / 고친 값 저장 / 카테고리 select 채우기(추가 폼·수정 상자 같이) / 직접 입력 이름 정리 (UR-42) |
| money.js | `isSpending(m)` / `isCardPayment(m)` / `flowOf(m)` | 합계에 들어가는 지출인지 / 카드 납입 기록인지 / 줄 종류(out·in·card). **지출을 더할 때는 `m.io === "out"` 대신 꼭 `isSpending()`** (UR-49) |
| money.js | `payLabel(pay)` / `payOptionsInto(select, current)` | 결제수단 이름("" → 미지정, 예전 "카드" → 카드(구분 전)) / 결제수단 select 채우기 (UR-49) |
| money.js | `rowColor(m)` | 내역 줄 형광펜 클래스: 카드 납입 회색 / 수입 세이지 / 고정 보라 / 변동 노랑 (UR-45) |
| money.js | `openMoneyCategory(name)` / `setMoneyCategory(주소 글자)` / `renderMoneyCategory(rows)` / `appendRowsByDate(box, rows, groupExtras)` | 카테고리 누르면 주소 `#money/카테고리`로 / 주소에서 카테고리 기억 / 그달 그 카테고리 내역 그리기 / 날짜별로 묶어 줄 넣기 (UR-46) |
| money.js | `extraOfRow(m)` / `createExtraGroupRow(extra, rows)` / `openMoneyExtra(extraId)` | 내역 줄이 온 부대비용 묶음 찾기 / [내역]의 "부대비용" 한 줄 / 누르면 주소 `#money/부대비용/묶음번호`로, 화면은 `renderMoneyCategory()`가 같이 그림 (UR-47) |
| money.js | `folderIcon()` | 부대비용 줄·묶음 화면 제목 앞 회색 폴더 아이콘(SVG). 크기·색은 money.css `.m-folder` (UR-47) |
| money.js | `updateExtraItem(itemId, changes)` | 부대비용 품목 이름·금액 바로 고치기 (결제한 품목이면 내역 지출도 같이, UR-43) |
| todo-actions.js | `renderAll()` | 저장 없이 화면 전체 다시 그리기 (동기화 뒤) |

## 8. 코딩 규칙
- 모든 코드에 한글 주석, 초보자가 읽기 쉬운 이름 사용
- 사용자 입력은 `textContent`로만 화면에 넣기 (`innerHTML`에 입력값 금지)
- 데이터를 바꾼 뒤에는 반드시 `refresh()` 호출 (예외: 일기 자동 저장 `saveDiaryEntry()`는 입력칸을 다시 그리면 커서가 사라지므로 저장만 하고 필요할 때만 달력을 다시 그림)
- 색상은 `css/base.css` `:root` 변수와 `css/months.css`로만 관리 (다른 CSS 안에 HEX 직접 쓰지 않기)
- 새 달 색이 어두우면 카드 위 글자가 보이는지 꼭 확인하고 `--on-card` 등을 지정
- 사용자가 색을 골라야 할 때는 색 고르기 페이지를 만들어 보여주고 확인받기
- `<button>`에 `display: flex`를 쓰면 `align-items`를 꼭 직접 적기 (예전 아이폰 Safari는 버튼 기본값이 `flex-start`라 안쪽 줄·막대 폭이 줄어듦, UR-48)
- 새 JS 파일을 만들면 `todo.html`에서 `main.js` 위에 추가
- 저장은 항상 `storage.js`의 `save○○()`만 부르기 → 로그인 상태면 sync.js가 알아서 올림. 새 데이터 종류를 만들면 `supabase/schema.sql`(표+RLS)과 `sync.js`의 `SYNC_TABLES`에도 추가
- 비밀 키(DeepL, Supabase service_role)는 코드에 쓰지 않기. `config.js`에는 공개 키만
- 날짜는 항상 날짜 키 문자열로 주고받기 (시간대 오류 방지)

## 9. 현재 한계와 다음 단계 (TODO)
- 여러 기기 사용, 번역, 가계부 → 2단계 배포 완료 (10절). main에 push하면 Vercel이 자동으로 다시 배포
- 동기화 안전장치(UR-44): 서버에서는 **`markDeleted()`로 적어 둔 줄만** 지움. 이유 없이 화면 데이터에서 사라진 줄은 지우지 않고 다시 받아와 되돌림. **새 지우기 기능을 만들면 반드시 `markDeleted(표 이름, id)`를 같이 부를 것** (안 부르면 지워도 서버에 남아 다시 나타남). "올린 상태"는 탭마다 메모리로 비교
- 두 기기에서 같은 줄을 동시에 고치면 나중에 저장한 쪽이 남음 (실시간 반영 없음, 앱을 다시 열거나 돌아올 때 받아옴)
- 주간 보기(시간 칸) 없음 → 3단계
- 반복 일정, 알림 없음
- 일기는 Notion과 연결하지 않음, 예전 Notion 일기도 옮기지 않음 (사용자 결정, PRD UR-15·16)
- 일기 백업(JSON 내보내기/불러오기) 없음 (로그인하면 Supabase에 저장됨). 저장소가 공개이므로 일기·백업 파일은 커밋 금지 (비공개 전환 권장)
- 예전 todo 앱 데이터(localStorage `todo-app-items`)는 옮기지 않음 (사용자 결정)
- 선·잉크·오늘·형광펜 색은 추천 색 사용 중 (원하면 플래너 테마 색 고르기로 변경)
- PC의 파일을 직접 고친 경우가 있으므로, 덮어쓰기 전에 PC 버전과 비교할 것

## 10. 2단계 설계 (여러 기기 · 번역 · 가계부) — 배포 완료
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
             └─ DB: planner_todos, planner_diary, planner_money, planner_recurring,
                    planner_extras, planner_extra_items (모든 표 RLS: 본인 행만, supabase/schema.sql)
```

**바뀐 것**
| 지금 | 2단계 |
|---|---|
| `storage.js`가 localStorage 읽기·쓰기 | `storage.js`는 그대로 localStorage(로그인 시 `@사용자번호`), 저장할 때 `sync.js`가 마지막으로 올린 상태와 비교해 바뀐 줄만 Supabase에 올림. 앱을 열 때·돌아올 때 받아옴 |
| 서버 없음, 더블클릭 실행 | Vercel 주소로 열기. 번역만 서버 함수(`api/translate.js`) |
| 외부 라이브러리 금지 | 그대로 금지. Supabase Auth·REST를 `fetch`로 직접 부름 (PRD 미결 9 → fetch) |
| 일기: 제목 + 본문 | 본문을 줄 목록으로 저장, 줄마다 `{ ko, ja, jaSrc, en, enSrc }`(Src = 번역할 때의 한글), 전체 번역은 `full.ja / full.en = { text, src }`. 예전 `{ title, body }`는 불러올 때 자동 변환 |

**추가된 파일**: `js/config.js`, `js/auth.js`, `js/sync.js`, `js/translate.js`, `js/money.js`, `css/money.css`, `api/translate.js`, `supabase/schema.sql`, `vercel.json`, `manifest.webmanifest` + `icons/`, `docs/preview/`(시안 원본).

**script 순서**: config → settings → storage → date-utils → auth → sync → calendar → day-list → todo-actions → diary → translate → money → main

**정한 기본값 (PRD 미결 9~15, 추천안으로 진행)**: fetch만 사용 / 이메일+비밀번호 / 고친 줄 번역은 흐리게 + 다시 번역 / 언어·방식 기억 / 하단 탭 5개 + 일기 목록 + 홈 화면 추가 / 매달 자동은 가계부 [매달 자동] 칩 화면

**디자인 결정**
- 일기 번역: 맨 위 한 줄에 칩 `[日本] [EN] │ [한줄] [전체]`, 라벨·설명 없음, 고른 칩은 잉크색 바탕. 기분 칸 없음
- 한줄 번역: 줄 아래 ㄴ 화살표(아이콘 `M6 4v11h12M14 11l4 4-4 4`) → 그 줄만. 전체: 위 한글 전체, 아래 번역 전체
- 번역문 글꼴: Zen Old Mincho 14px, 색 `#3D527A` (손글씨 글꼴엔 일본어 글자가 없음)
- 금액·지출 숫자 글꼴: **나눔고딕(Nanum Gothic)**, `font-variant-numeric: tabular-nums`. base.css `--num`, 클래스 `.num`. 달력 날짜 숫자는 지금 `--serif` 유지
- 가계부 색: 고정비 `#6F5687`/`#E8E0EF`(보라), 변동비 `#C9A65A`/`#F3EACB`(노랑), 수입 줄 `#6B8F71`/`#D0DDCF`(세이지, UR-45), 카드 납입 줄 `--record` `#8A857D`/`#E3E0D9`(회색, UR-49), 금액 글자는 수입 `#3D527A`, 지출 `#8E2B25`. base.css `:root`의 `--income-line`, `--income-bg`, `--fixed`, `--fixed-bg`, `--variable`, `--variable-bg`, `--income`, `--expense` (8절 색 규칙)
- 달력 칸: 오른쪽 아래 그날 지출 합계 작은 빨간 숫자(예: −5.9만)
- 가계부 카테고리: 고정 = 관리비·통신·구독·보험·저축·월세·급여, 변동 = 식비·배달·쇼핑·생활비·카페·교통·주거·병원·경조사·적금·편의점, 두 목록 끝에 기타(직접 입력) → 넣은 이름은 다음부터 목록에 나옴(따로 저장 안 하고 내역에서 찾음), 자동 = 부대비용 (UR-40·41). 매달 자동: 월세·관리비·통신비·보험·적금
- 부대비용: 체크한 품목만 그날 지출로 `money`에 추가. [내역]에는 묶음마다 회색 선 폴더 아이콘 + "부대비용" 한 줄 (UR-47)
- 누를 수 있는 가계부 줄에 화살표(›) 표시를 넣지 않음 (부대비용 줄, [주별·월별] 카테고리 줄, 사용자 결정)
- 카드 납입(UR-49): 신용카드는 **쓴 날** 지출로 잡고, 카드값을 낸 것은 회색 줄 기록만. `money`에 io=out, category="카드 납입"(`CARD_PAYMENT_CATEGORY`)으로 저장하고 모든 합계에서 뺌
- 결제수단(지출만): 신용카드·체크카드·현금·계좌이체 (나누기 전 내역은 "카드" 그대로 두고 "카드(구분 전)"으로 표시), `money`의 `pay` (Supabase `planner_money.pay`). 매달 자동·부대비용·예전 내역은 빈 값 → 월별 합계에서 "미지정"

**비밀값·개인정보**
- DeepL 키, Supabase 서비스 키는 코드·저장소·대화창에 넣지 않음 (Vercel 환경 변수, Supabase 설정 화면에 사용자가 직접 입력)
- 브라우저에 들어가는 Supabase 공개 키(publishable, `js/config.js`)는 RLS가 켜져 있어야만 안전함 — `supabase/schema.sql`이 표와 RLS를 함께 만듦
- 번역 함수는 Supabase 로그인 토큰을 확인한 뒤에만 DeepL을 부름. 내 계정을 만든 뒤 Supabase에서 새 가입을 막거나 `ALLOWED_EMAILS`를 넣으면 다른 사람이 DeepL 사용량을 쓰지 못함
- 허용한 사람만 쓰기: Supabase 새 가입 끄기 + Users에서 Add user (앱 전체), 또는 Vercel `ALLOWED_EMAILS` (번역만). 순서는 README "누가 쓸 수 있는지 정하기"
- 이 Supabase 프로젝트는 새 표에 권한을 자동으로 주지 않음 → 표를 만들 때 `authenticated`에 GRANT 필수 (schema.sql 8번)
- 미리보기 페이지는 공개 상태 → 예시 데이터만 사용

