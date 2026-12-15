/*
  캘린더형 할일 앱 - 설정과 상태 (settings.js)
  하는 일: HTML 요소 찾아두기, 상수(저장 이름, 미리보기 개수), 화면 상태 변수
  수정 예: 달력 칸 미리보기 개수 → MAX_PREVIEW, 요일 이름 → WEEK_NAMES
  ※ 다른 js 파일들이 여기 변수를 쓰므로 HTML에서 가장 먼저 불러옵니다.
*/

// ===== 0) HTML 요소 찾아두기 =====
const monthTitle = document.getElementById("monthTitle");
const calendarGrid = document.getElementById("calendarGrid");
const dayTitle = document.getElementById("dayTitle");
const todoForm = document.getElementById("todoForm");
const todoText = document.getElementById("todoText");
const todoTime = document.getElementById("todoTime");
const todoColor = document.getElementById("todoColor");
const todoMemo = document.getElementById("todoMemo");
const todoList = document.getElementById("todoList");
const emptyMsg = document.getElementById("emptyMsg");
const dayStats = document.getElementById("dayStats");
// 일기 칸 (js/diary.js 에서 사용)
const diaryTitle = document.getElementById("diaryTitle");
const diaryBody = document.getElementById("diaryBody");
const diaryStatus = document.getElementById("diaryStatus");
const diaryDeleteBtn = document.getElementById("diaryDeleteBtn");

const STORAGE_KEY = "calendarTodos";   // localStorage 저장 이름
const DIARY_KEY = "calendarDiary";    // 일기 저장 이름 (할일과 따로 저장)
const WEEK_NAMES = ["일", "월", "화", "수", "목", "금", "토"];
// 영어 이름: 필기체 제목에 사용 (달력 "December", 상세 "Wednesday")
const MONTH_EN = ["January", "February", "March", "April", "May", "June",
                  "July", "August", "September", "October", "November", "December"];
const WEEK_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MAX_PREVIEW = 3;                  // 달력 칸에 보여줄 할일 최대 개수

// ----- 상태 변수 (지금 화면이 어떤 상태인지 기억) -----
let data = {};               // 전체 할일 데이터 (날짜 키 → 배열)
let diary = {};              // 전체 일기 데이터 (날짜 키 → { title, body, updatedAt })
let viewYear = 0;            // 달력에 보이는 연도
let viewMonth = 0;           // 달력에 보이는 달 (0 = 1월, 11 = 12월. JS Date 규칙)
let selectedKey = "";        // 상세 화면에서 보고 있는 날짜 키 ("" = 선택 안 함)
let openId = null;           // 펼쳐진 할일의 id (한 번에 하나만)
let editingId = null;        // 수정 중인 할일의 id
let openedFromCalendar = false; // 달력에서 날짜를 눌렀는지 (작은 화면에서 할일 공책으로 스크롤할지 결정)


