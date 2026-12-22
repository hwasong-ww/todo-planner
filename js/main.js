/*
  캘린더형 할일 앱 - 시작 (main.js)
  하는 일: 버튼과 이벤트 연결, 데이터 불러오고 첫 화면 표시, 로그인 확인
  ※ 다른 js 파일의 함수를 쓰므로 HTML에서 가장 마지막에 불러옵니다.
*/

// ===== 7) 이벤트 연결과 시작 =====
document.getElementById("prevBtn").addEventListener("click", () => changeMonth(-1));
document.getElementById("nextBtn").addEventListener("click", () => changeMonth(1));
document.getElementById("todayBtn").addEventListener("click", goToday);
document.getElementById("backBtn").addEventListener("click", backToCalendar);
todoForm.addEventListener("submit", addTodo);

// 일기: 글자를 칠 때마다 자동 저장, 읽기 화면 누르면 쓰기, 입력칸을 벗어나면 읽기, 지우기 버튼
diaryTitle.addEventListener("input", saveDiaryEntry);
diaryBody.addEventListener("input", saveDiaryEntry);
diaryBody.addEventListener("blur", endDiaryEdit);
diaryRead.addEventListener("click", startDiaryEdit);
diaryDeleteBtn.addEventListener("click", deleteDiary);
document.getElementById("diaryPrevBtn").addEventListener("click", () => moveDiaryDay(-1));
document.getElementById("diaryNextBtn").addEventListener("click", () => moveDiaryDay(1));

// 가계부 폼 (js/money.js)
document.getElementById("moneyForm").addEventListener("submit", addMoney);
setupMoneyForm();   // 가계부 추가 폼 select 채우기 (js/money.js)
document.getElementById("extraForm").addEventListener("submit", addExtra);
document.getElementById("recurringForm").addEventListener("submit", addRecurring);
// 가계부·일기 목록 위의 ‹ › : 달 이동 (작은 화면에서는 달력이 숨겨지므로)
document.querySelectorAll(".side-prev").forEach((b) => b.addEventListener("click", () => changeMonth(-1)));
document.querySelectorAll(".side-next").forEach((b) => b.addEventListener("click", () => changeMonth(1)));

// 하단 탭
document.querySelectorAll("#tabBar button").forEach((button) => {
  button.addEventListener("click", () => {
    const tab = button.dataset.tab;
    if (tab === "calendar") {
      location.hash = selectedKey || "";        // 고른 날짜 화면으로 (없으면 달력만)
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else if (tab === "today") {
      // [오늘] 탭은 언제나 오늘 할일 (일기 화면에서 눌러도 할일로)
      openedFromCalendar = true;
      location.hash = toDateKey(new Date());
    } else if (tab === "diary") {
      // 일기 화면: 고른 날짜(없으면 오늘)의 일기
      openDiary(selectedKey || toDateKey(new Date()));
    } else {
      location.hash = tab;                      // "#money" 또는 "#list"
    }
  });
});

window.addEventListener("hashchange", handleRoute);   // 주소 # 이 바뀔 때마다 화면 갱신
setupAuthForm();                                      // 로그인 화면 버튼 (js/auth.js)

// 시작: 데이터 불러오고, 오늘이 있는 달로 달력 맞춘 뒤 주소에 맞는 화면 표시
loadAll();
if (!currentUserId()) applyRecurring();   // 이 기기 저장일 때만 바로. 로그인했으면 계정 데이터를 받은 뒤에 (sync.js)
const now = new Date();
viewYear = now.getFullYear();
viewMonth = now.getMonth();
handleRoute();
renderMoney();
renderDiaryList();
startAuth();                              // 로그인 확인 → 동기화 또는 로그인 화면
