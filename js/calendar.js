/*
  캘린더형 할일 앱 - 달력 화면 (calendar.js)
  하는 일: 월 달력 42칸 그리기, 달 이동, 오늘로 이동, 화면 전환(주소 #날짜)
  수정 예: 달력 칸 안에 보이는 내용 → renderCalendar()
*/

// ===== 3) 달력 화면 그리기 =====

// 제목을 "큰 글자 + 작은 글자" 두 부분으로 채우기 (예: <strong>December</strong>2026)
function setTitle(el, boldText, lightText) {
  el.innerHTML = "";
  const strong = document.createElement("strong");
  strong.textContent = boldText;
  el.append(strong, lightText);   // 문자열은 글자 그대로 붙음
}

// 현재 viewYear, viewMonth 달력을 42칸(6주)으로 그림
function renderCalendar() {
  setTitle(monthTitle, MONTH_EN[viewMonth], `${viewYear}`);
  // 지금 보고 있는 달 번호를 body에 붙임 → css/months.css 의 그 달 색이 적용됨
  document.body.dataset.month = viewMonth + 1;   // 필기체 "December" + 작은 "2026"
  calendarGrid.innerHTML = "";

  const todayKey = toDateKey(new Date());
  const firstDay = new Date(viewYear, viewMonth, 1);
  // 달력 첫 칸 = 1일이 속한 주의 일요일 (1일 요일만큼 앞으로)
  const start = new Date(viewYear, viewMonth, 1 - firstDay.getDay());

  for (let i = 0; i < 42; i++) {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const key = toDateKey(date);

    // 날짜 칸 만들기
    const cell = document.createElement("div");
    cell.className = "day-cell";
    if (date.getMonth() !== viewMonth) cell.classList.add("other-month"); // 앞뒤 달
    if (date.getDay() === 0) cell.classList.add("sun");
    if (date.getDay() === 6) cell.classList.add("sat");
    if (key === todayKey) cell.classList.add("today");
    if (key === selectedKey) cell.classList.add("selected");

    // 날짜 숫자
    const num = document.createElement("span");
    num.className = "day-num";
    num.textContent = date.getDate();
    cell.appendChild(num);

    // 일기가 있는 날: 오른쪽 위에 작은 펜 표시 (F-17)
    if (getDiary(key)) {
      const mark = document.createElement("span");
      mark.className = "diary-mark";
      mark.textContent = "✎";
      mark.title = "일기 있음";
      cell.appendChild(mark);
    }

    // 그날 지출 합계: 오른쪽 아래 작은 빨간 숫자 (예: −5.9만, js/money.js)
    const spend = daySpend(key);
    if (spend > 0) {
      const spendMark = document.createElement("span");
      spendMark.className = "spend-mark";
      spendMark.textContent = "−" + shortWon(spend);
      spendMark.title = `지출 ${won(spend)}`;
      cell.appendChild(spendMark);
      cell.classList.add("has-spend");   // 아래쪽에 숫자 자리 비우기
    }

    // 할일 미리보기 (시간순 최대 3개 + "+N개")
    const todos = sortTodos(getTodos(key));
    todos.slice(0, MAX_PREVIEW).forEach((todo) => {
      const p = document.createElement("div");
      p.className = `preview c-${todo.color}` + (todo.done ? " done" : "");
      p.textContent = todo.text;
      cell.appendChild(p);
    });
    if (todos.length > MAX_PREVIEW) {
      const more = document.createElement("div");
      more.className = "more";
      more.textContent = `+${todos.length - MAX_PREVIEW}개`;
      cell.appendChild(more);
    }

    // 칸 클릭 → 그 날짜 상세 화면 열기
    cell.addEventListener("click", () => openDay(key));
    calendarGrid.appendChild(cell);
  }
}

// 달 이동 (step: -1 이전 달, +1 다음 달)
function changeMonth(step) {
  viewMonth += step;
  // 0보다 작거나 11보다 크면 연도를 넘김
  if (viewMonth < 0) { viewMonth = 11; viewYear--; }
  if (viewMonth > 11) { viewMonth = 0; viewYear++; }
  renderCalendar();
  renderMoney();        // 가계부·일기 목록도 같은 달로
  renderDiaryList();
}

// 오늘이 있는 달로 이동하고 오늘 날짜 열기
function goToday() {
  openDay(toDateKey(new Date()));
}


// ===== 4) 화면 전환 =====
// 주소 끝의 #2026-12-09 를 기준으로 화면을 정합니다.
// 이렇게 하면 브라우저 뒤로가기 버튼으로도 달력에 돌아갈 수 있어요.

// 날짜 열기: 주소만 바꾸면 hashchange 이벤트가 handleRoute()를 부름
function openDay(key) {
  // 일기 화면을 보고 있으면 그 날짜의 일기로 (UR-31)
  if (routeView === "diary") { openDiary(key); return; }
  if (location.hash === "#" + key) {
    handleRoute();          // 같은 날짜를 다시 누른 경우 직접 호출
  } else {
    openedFromCalendar = true;
    location.hash = key;
  }
}

// 그 날짜의 일기 화면 열기 (하단 [일기] 탭, 일기 목록, 일기 화면에서 달력 누를 때)
function openDiary(key) {
  openedFromCalendar = true;
  if (location.hash === "#diary/" + key) handleRoute();
  else location.hash = "diary/" + key;
}

// 달력으로 돌아가기: 작은 화면에서 "▲ 달력" 버튼을 누르면 달력이 있는 맨 위로 스크롤
function backToCalendar() {
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// 오른쪽(작은 화면은 아래) 화면 바꾸기: "day" 할일·일기 / "money" 가계부 / "list" 일기 목록
function setRouteView(view) {
  routeView = view;
  document.body.classList.toggle("view-money", view === "money");
  document.body.classList.toggle("view-list", view === "list");
  document.body.classList.toggle("view-diary", view === "diary");
  updateTabBar();
}

// 하단 탭에서 지금 화면 표시 (main.js 에서 탭 버튼 연결)
function updateTabBar() {
  const todayKey = toDateKey(new Date());
  const active = routeView === "money" ? "money" : routeView === "list" ? "list" : routeView === "diary" ? "diary" :
                 selectedKey === todayKey ? "today" : "calendar";
  document.querySelectorAll("#tabBar button").forEach((button) => {
    button.setAttribute("aria-current", button.dataset.tab === active ? "page" : "false");
  });
}

// 주소의 #날짜(또는 #diary/날짜, #money, #money/카테고리, #list)를 읽고 알맞은 화면 보여주기
function handleRoute() {
  const key = location.hash.slice(1);       // 맨 앞 "#" 빼기
  const date = parseDateKey(key);

  // 일기 화면: #diary/2026-12-23 (할일 화면과 따로)
  const diaryDate = key.startsWith("diary/") ? parseDateKey(key.slice(6)) : null;
  if (diaryDate) {
    selectedKey = key.slice(6);
    viewYear = diaryDate.getFullYear();
    viewMonth = diaryDate.getMonth();
    setRouteView("diary");
    setTitle(document.getElementById("diaryDayTitle"), WEEK_EN[diaryDate.getDay()],
             `${diaryDate.getMonth() + 1}월 ${diaryDate.getDate()}일 ${WEEK_NAMES[diaryDate.getDay()]}요일`);
    diaryEditing = false;             // 다른 날짜로 가면 읽기 화면부터
    renderDiary();
    renderCalendar();
    renderDiaryList();                // 일기 카드 아래 그달 일기 목록
    // 일기 화면에는 달력이 없으므로 맨 위부터 보여 줌 (UR-33)
    if (openedFromCalendar) window.scrollTo({ top: 0 });
    openedFromCalendar = false;
    return;
  }

  // 가계부·일기 목록: 고른 날짜는 그대로 두고 화면만 바꿈
  // #money/식비 처럼 뒤에 카테고리가 붙으면 그 카테고리의 이 달 내역 화면 (UR-46)
  // #money/부대비용/묶음번호 면 그 부대비용 묶음의 품목 화면 (UR-47)
  if (key === "money" || key.startsWith("money/") || key === "list") {
    const view = key === "list" ? "list" : "money";
    setRouteView(view);
    renderCalendar();
    if (view === "money") {
      const backFromCategory = setMoneyCategory(key.slice(6));   // "money/" 다음 글자 (없으면 "")
      renderMoney();
      // 카테고리 화면에서 돌아오면 아까 누른 자리로, 카테고리를 열 때는 맨 위로
      if (backFromCategory) { window.scrollTo({ top: moneyScrollY }); return; }
      if (moneyCategoryName) { window.scrollTo({ top: 0 }); return; }
    } else {
      renderDiaryList();
    }
    if (window.innerWidth <= 900) window.scrollTo({ top: 0 });
    return;
  }
  setRouteView("day");

  if (date) {
    selectedKey = key;
    openId = null;
    editingId = null;
    // 선택한 날짜가 있는 달로 달력 맞추기
    viewYear = date.getFullYear();
    viewMonth = date.getMonth();
    document.body.classList.add("has-day");
    // 필기체 "Wednesday" + 작은 "12월 9일 수요일"
    setTitle(dayTitle, WEEK_EN[date.getDay()], `${date.getMonth() + 1}월 ${date.getDate()}일 ${WEEK_NAMES[date.getDay()]}요일`);
    renderDayList();
    if (window.innerWidth > 900) {
      todoText.focus();               // PC: 입력칸에 바로 커서
    } else if (openedFromCalendar) {
      // 작은 화면: 달력 아래에 있는 할일 공책으로 부드럽게 스크롤
      document.getElementById("dayView").scrollIntoView({ behavior: "smooth" });
    }
    openedFromCalendar = false;
  } else {
    // 날짜가 없거나 잘못된 주소 → 달력만 보기
    selectedKey = "";
    document.body.classList.remove("has-day");
    dayTitle.textContent = "날짜를 선택하세요";
  }
  renderCalendar();
  updateTabBar();
}


