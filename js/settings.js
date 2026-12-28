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
const diaryRead = document.getElementById("diaryRead");       // 일기 읽기 화면 (줄마다 ㄴ 번역 화살표)
const transChips = document.getElementById("transChips");     // 번역 칩 [日本][EN] │ [한줄][전체]
// 가계부·일기 목록 화면 (js/money.js, js/calendar.js)
const moneyView = document.getElementById("moneyView");
const listView = document.getElementById("listView");
// 로그인 화면·계정 줄 (js/auth.js)
const authView = document.getElementById("authView");
const accountBar = document.getElementById("accountBar");

const STORAGE_KEY = "calendarTodos";   // localStorage 저장 이름
const DIARY_KEY = "calendarDiary";    // 일기 저장 이름 (할일과 따로 저장)
// 가계부 저장 이름 (이 기기에만 저장할 때 / 로그인했을 때는 이 이름 + "@사용자번호"로 임시 보관)
const MONEY_KEY = "calendarMoney";           // 가계부 내역
const RECURRING_KEY = "calendarRecurring";   // 매달 자동 고정비 규칙
const EXTRAS_KEY = "calendarExtras";         // 부대비용 묶음
const EXTRA_ITEMS_KEY = "calendarExtraItems";// 부대비용 품목

// 가계부 카테고리 (PRD F-24). 부대비용은 체크한 품목이 자동으로 들어갈 때만 씀
// 가계부 추가 폼: [고정]을 고르면 고정 카테고리만, [변동]을 고르면 변동 카테고리만 보임 (UR-40)
const FIXED_CATEGORIES = ["관리비", "통신", "구독", "보험", "저축", "월세", "급여"];   // + 직접 넣은 카테고리 + 기타
const VARIABLE_CATEGORIES = ["식비", "배달", "쇼핑", "생활비", "카페", "교통", "주거", "병원", "경조사", "적금", "편의점"];   // + 직접 넣은 카테고리 + 기타 (UR-41)
const CUSTOM_CATEGORY = "기타";   // 목록 맨 끝. 고르면 새 카테고리 이름을 직접 입력 → 다음부터 목록에 나옴 (UR-41)
// 전체 카테고리 (매달 자동 규칙의 카테고리 select 등)
const MONEY_CATEGORIES = FIXED_CATEGORIES.concat(VARIABLE_CATEGORIES, [CUSTOM_CATEGORY]);
const EXTRA_CATEGORY = "부대비용";
// 지출 결제수단 (UR-37): 추가 폼 select, 내역 줄, 월별 합계에 쓰임
const PAY_METHODS = ["신용카드", "체크카드", "현금", "계좌이체"];
const OLD_CARD_PAY = "카드";      // 신용·체크로 나누기 전에 적은 내역의 결제수단. 바꾸지 않고 "카드(구분 전)"으로 보임 (UR-49)
// 카드 납입 (UR-49): 카드값을 낸 기록. 이 카테고리의 줄은 지출·결제수단·주별·월별·달력 합계에 모두 안 들어감
// ※ 표 구조를 바꾸지 않으려고 io는 "out" 그대로 두고 카테고리로 구분 (js/money.js isCardPayment)
const CARD_PAYMENT_CATEGORY = "카드 납입";
// 매달 자동 고정비를 빠르게 넣는 버튼 (이름, 카테고리)
const RECURRING_PRESETS = [["월세", "주거"], ["관리비", "관리비"], ["통신비", "통신"], ["보험", "보험"], ["적금", "저축"]];
const WEEK_NAMES = ["일", "월", "화", "수", "목", "금", "토"];
// 영어 이름: 필기체 제목에 사용 (달력 "December", 상세 "Wednesday")
const MONTH_EN = ["January", "February", "March", "April", "May", "June",
                  "July", "August", "September", "October", "November", "December"];
const WEEK_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MAX_PREVIEW = 3;                  // 달력 칸에 보여줄 할일 최대 개수

// ----- 상태 변수 (지금 화면이 어떤 상태인지 기억) -----
let data = {};               // 전체 할일 데이터 (날짜 키 → 배열)
let diary = {};              // 전체 일기 데이터 (날짜 키 → { title, lines: [{ ko, ja, jaSrc, en, enSrc }], full, updatedAt })
let money = [];              // 가계부 내역 [{ id, date, io, fixed, category, name, amount, pay, recurring_id, extra_item_id }]
let recurring = [];          // 매달 자동 규칙 [{ id, name, category, amount, day, last_month }]
let extras = [];             // 부대비용 묶음 [{ id, title, date }]
let extraItems = [];         // 부대비용 품목 [{ id, extra_id, name, cost, checked }]
let routeView = "day";       // 오른쪽(작은 화면은 아래) 화면: "day" 할일·일기 / "money" 가계부 / "list" 일기 목록
let viewYear = 0;            // 달력에 보이는 연도
let viewMonth = 0;           // 달력에 보이는 달 (0 = 1월, 11 = 12월. JS Date 규칙)
let selectedKey = "";        // 상세 화면에서 보고 있는 날짜 키 ("" = 선택 안 함)
let openId = null;           // 펼쳐진 할일의 id (한 번에 하나만)
let editingId = null;        // 수정 중인 할일의 id
let openedFromCalendar = false; // 달력에서 날짜를 눌렀는지 (작은 화면에서 할일 공책으로 스크롤할지 결정)


