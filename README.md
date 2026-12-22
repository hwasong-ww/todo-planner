# 캘린더형 할일 관리 (todo-planner)

월 달력에서 날짜를 누르면 그날 할일을 한 줄씩 관리하는 웹앱입니다. 인쇄용 미니멀 플래너 느낌으로 디자인했습니다.

![12월 화면](docs/screenshots/pick-12.png)

## 실행 방법
- `todo.html`을 Chrome이나 Edge로 열면 끝 (서버·설치 필요 없음)
- 데이터는 브라우저 localStorage(할일 `calendarTodos`, 일기 `calendarDiary`)에 저장되어 새로고침해도 유지
- 글꼴은 Google Fonts에서 불러오므로 인터넷 연결 시 제대로 보임

## 기능
- 월 달력: ‹ › 달 이동, TODAY, 오늘은 빨간 펜 타원
- 날짜별 할일: 추가(내용·시간·색·메모), 완료 체크, 수정, 삭제, 한 줄 펼치기
- 달력 칸에는 형광펜 라벨로 할일 미리보기
- 날짜별 일기: 할일 아래 줄 노트에 제목·본문, 입력하면 자동 저장, 일기 있는 날은 달력에 ✎
- 월별 색 (`css/months.css`, 현재 12월만 크리스마스 색)
- 반응형: 작은 화면에서는 달력 위, 할일 아래

## 다음 단계 (2단계, 설계 확정)
휴대폰·노트북에서도 쓰도록 Vercel 배포 + Supabase 저장, 일기 DeepL 번역(한줄/전체), 가계부(고정·변동, 지출·수입, 주별·월별 총계, 부대비용)를 넣을 예정입니다. 화면 시안은 [미리보기](https://claude.ai/artifact/9Pds8DLzVs9o1zE96FnBfC), 요구사항은 PRD.md 2·5절(UR-17~29, F-18~28), 설계는 CLAUDE.md 10절에 있습니다.

## 파일 구성
| 파일 | 역할 |
|---|---|
| `todo.html` | 화면 구조 |
| `css/base.css` | 색 변수, 글꼴, 기본 배치 |
| `css/calendar.css` | 달력 화면 |
| `css/day.css` | 할일 화면 |
| `css/months.css` | 월별 색 |
| `css/responsive.css` | 작은 화면 |
| `js/settings.js` ~ `js/main.js` | 설정, 저장, 날짜, 달력, 목록, 기능, 일기, 시작 (HTML에 적힌 순서대로 불러옴) |

자세한 설계와 "무엇을 고치려면 어느 파일?"은 [CLAUDE.md](CLAUDE.md), 요구사항과 변경 이력은 [PRD.md](PRD.md)에 있습니다.
