/*
  캘린더형 할일 앱 - 할일 기능 (todo-actions.js)
  하는 일: 할일 추가, 완료 체크, 수정 저장, 삭제, 펼치기
  규칙: 데이터를 바꾼 뒤에는 항상 refresh() 호출 (저장 + 화면 다시 그리기)
*/

// ===== 6) 할일 기능 =====

// 공통: 저장하고 달력·상세·일기·가계부를 모두 다시 그림
function refresh() {
  saveData();
  saveDiary();
  saveMoney();
  renderAll();
}

// 화면 전체 다시 그리기 (저장은 하지 않음. 다른 기기 데이터를 받아온 뒤에도 사용)
function renderAll() {
  renderCalendar();
  renderDayList();
  // 일기를 쓰는 중이면 입력칸을 다시 그리지 않음 (커서가 사라지지 않게)
  const typing = document.activeElement === diaryBody || document.activeElement === diaryTitle;
  if (!typing) renderDiary();
  renderMoney();        // js/money.js
  renderDiaryList();    // js/calendar.js (일기 목록)
}

// [추가]
function addTodo(event) {
  event.preventDefault();               // 폼 제출 시 페이지 새로고침 막기
  const text = todoText.value.trim();
  if (!text || !selectedKey) return;    // 빈 내용 또는 날짜 미선택이면 무시

  if (!data[selectedKey]) data[selectedKey] = [];   // 그 날짜 첫 할일이면 배열 만들기
  data[selectedKey].push({
    id: newId(),
    text: text,
    time: todoTime.value,               // 선택 안 하면 ""
    color: todoColor.value,
    memo: todoMemo.value.trim(),
    done: false,
  });

  // 입력칸 비우기 (색상은 계속 쓰도록 유지)
  todoText.value = "";
  todoTime.value = "";
  todoMemo.value = "";
  todoText.focus();
  refresh();
}

// id로 할일 찾기 (선택한 날짜 안에서)
function findTodo(id) {
  return getTodos(selectedKey).find((t) => t.id === id);
}

// [완료 체크] 완료 ↔ 미완료
function toggleTodo(id) {
  const todo = findTodo(id);
  if (todo) todo.done = !todo.done;
  refresh();
}

// [수정] 바뀐 값으로 덮어쓰기
function updateTodo(id, changes) {
  if (!changes.text) {
    alert("할일 내용을 입력해 주세요.");
    return;
  }
  const todo = findTodo(id);
  if (todo) Object.assign(todo, changes);   // changes의 항목을 todo에 복사
  editingId = null;
  refresh();
}

// [삭제] 확인 후 제거
function deleteTodo(id) {
  if (!confirm("이 할일을 삭제할까요?")) return;
  data[selectedKey] = getTodos(selectedKey).filter((t) => t.id !== id);
  markDeleted("planner_todos", id);   // [삭제]로 지운 줄만 서버에서도 지움 (sync.js, UR-44)
  openId = null;
  refresh();
}

// [펼치기] 같은 줄을 다시 누르면 접고, 다른 줄을 누르면 그 줄만 펼침
function toggleExpand(id) {
  openId = openId === id ? null : id;
  editingId = null;
  renderDayList();
}


