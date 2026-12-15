/*
  캘린더형 할일 앱 - 날짜별 일기 (diary.js)
  하는 일: 선택한 날짜의 일기 보여주기, 입력하면 바로 자동 저장, 일기 지우기
  데이터: storage.js 의 diary 객체 (localStorage 키 calendarDiary, 할일과 따로 저장)
  수정 예: 일기 입력칸 → todo.html 의 #diaryBox, 모양 → css/day.css 의 "일기" 부분
  ※ Notion 등 외부 서비스와 연결하지 않습니다 (PRD UR-15, UR-16).
*/

// ===== 일기 기능 =====

// 선택한 날짜의 일기를 입력칸에 채우기
function renderDiary() {
  if (!selectedKey) return;
  const entry = getDiary(selectedKey);
  diaryTitle.value = entry ? entry.title : "";
  diaryBody.value = entry ? entry.body : "";
  showDiaryStatus(entry);
}

// 저장 상태 글자: "저장됨 오후 3:20" 또는 빈칸
function showDiaryStatus(entry) {
  if (!entry) {
    diaryStatus.textContent = "";
    diaryDeleteBtn.style.display = "none";   // 지울 일기가 없으면 버튼 숨김
    return;
  }
  const time = new Date(entry.updatedAt).toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" });
  diaryStatus.textContent = `저장됨 ${time}`;
  diaryDeleteBtn.style.display = "";
}

// [자동 저장] 제목·본문에 글자를 칠 때마다 호출됨
// ※ refresh()를 쓰지 않는 이유: 입력칸을 다시 그리면 커서 위치가 사라지기 때문.
//    대신 저장만 하고, 달력의 ✎ 표시가 생기거나 없어질 때만 달력을 다시 그립니다.
function saveDiaryEntry() {
  if (!selectedKey) return;
  const hadDiary = !!getDiary(selectedKey);   // 저장 전에 일기가 있었는지

  const title = diaryTitle.value.trim();
  const body = diaryBody.value.trim();
  if (title || body) {
    diary[selectedKey] = { title: title, body: diaryBody.value, updatedAt: Date.now() };   // 본문은 줄바꿈·공백 그대로
  } else {
    delete diary[selectedKey];                // 둘 다 비면 그날 일기 없음
  }
  saveDiary();

  const hasDiary = !!getDiary(selectedKey);
  if (hadDiary !== hasDiary) renderCalendar(); // ✎ 표시가 바뀔 때만 달력 다시 그리기
  showDiaryStatus(getDiary(selectedKey));
}

// [일기 지우기] 확인 후 그날 일기 삭제
function deleteDiary() {
  if (!getDiary(selectedKey)) return;
  if (!confirm("이 날의 일기를 지울까요?")) return;
  delete diary[selectedKey];
  refresh();   // 저장 + 달력·상세·일기 다시 그리기
}
