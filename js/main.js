/*
  캘린더형 할일 앱 - 시작 (main.js)
  하는 일: 버튼과 이벤트 연결, 데이터 불러오고 첫 화면 표시
  ※ 다른 js 파일의 함수를 쓰므로 HTML에서 가장 마지막에 불러옵니다.
*/

// ===== 7) 이벤트 연결과 시작 =====
document.getElementById("prevBtn").addEventListener("click", () => changeMonth(-1));
document.getElementById("nextBtn").addEventListener("click", () => changeMonth(1));
document.getElementById("todayBtn").addEventListener("click", goToday);
document.getElementById("backBtn").addEventListener("click", backToCalendar);
todoForm.addEventListener("submit", addTodo);
// 일기: 글자를 칠 때마다 자동 저장, 지우기 버튼
diaryTitle.addEventListener("input", saveDiaryEntry);
diaryBody.addEventListener("input", saveDiaryEntry);
diaryDeleteBtn.addEventListener("click", deleteDiary);
window.addEventListener("hashchange", handleRoute);   // 주소 # 이 바뀔 때마다 화면 갱신

// 시작: 데이터 불러오고, 오늘이 있는 달로 달력 맞춘 뒤 주소에 맞는 화면 표시
loadData();
loadDiary();
const now = new Date();
viewYear = now.getFullYear();
viewMonth = now.getMonth();
handleRoute();
