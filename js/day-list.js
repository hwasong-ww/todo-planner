/*
  캘린더형 할일 앱 - 날짜 상세 목록 (day-list.js)
  하는 일: 선택한 날짜의 할일을 한 줄씩 그리기, 펼침 영역, 수정 상자
  수정 예: 한 줄에 보이는 항목 → createTodoRow(), 수정 칸 → createEditBox()
*/

// ===== 5) 상세 화면 그리기 =====

// 시간순 정렬 (시간 없는 할일은 맨 아래). 원본 배열은 건드리지 않음
function sortTodos(todos) {
  return [...todos].sort((a, b) => {
    if (a.time === b.time) return a.id - b.id;   // 시간이 같으면 먼저 만든 것 위로
    if (!a.time) return 1;
    if (!b.time) return -1;
    return a.time < b.time ? -1 : 1;
  });
}

// 선택한 날짜의 할일을 한 줄씩 그림
function renderDayList() {
  if (!selectedKey) return;
  const todos = sortTodos(getTodos(selectedKey));

  todoList.innerHTML = "";
  todos.forEach((todo) => todoList.appendChild(createTodoRow(todo)));

  emptyMsg.style.display = todos.length === 0 ? "block" : "none";
  const doneCount = todos.filter((t) => t.done).length;
  dayStats.textContent = `완료 ${doneCount} / 전체 ${todos.length}`;
}

// 할일 한 줄(<li>) 만들기: 위쪽 요약 줄 + 아래쪽 펼침 영역
function createTodoRow(todo) {
  const li = document.createElement("li");
  li.className = "todo-item";
  if (todo.done) li.classList.add("done");
  if (todo.id === openId) li.classList.add("open");

  // --- (1) 요약 줄: [○ 체크] [색 블록: 제목 / ⏱ 시간] [▾] ---
  const row = document.createElement("div");
  row.className = "todo-row";
  row.addEventListener("click", () => toggleExpand(todo.id)); // 줄 클릭 → 펼치기

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = `check c-${todo.color}`;   // 동그란 체크박스, 할일 색으로
  checkbox.checked = todo.done;
  checkbox.addEventListener("click", (e) => e.stopPropagation()); // 체크할 때 펼쳐지지 않게
  checkbox.addEventListener("change", () => toggleTodo(todo.id));

  // 색 블록 (사진의 일정 블록처럼 연한 배경 + 왼쪽 진한 막대)
  const block = document.createElement("div");
  block.className = `todo-block c-${todo.color}`;

  const text = document.createElement("div");
  text.className = "todo-text";
  text.textContent = todo.text;     // textContent → 입력값이 HTML로 해석되지 않아 안전

  const time = document.createElement("div");
  time.className = "todo-time";
  time.textContent = todo.time || "ALL DAY";   // 시간이 없으면 하루 종일

  block.append(text, time);

  const arrow = document.createElement("span");
  arrow.className = "arrow";
  arrow.textContent = "⌄";

  row.append(checkbox, block, arrow);

  // --- (2) 펼침 영역: 메모 + 버튼, 또는 수정 상자 ---
  const detail = document.createElement("div");
  detail.className = "todo-detail";
  if (todo.id === editingId) {
    detail.appendChild(createEditBox(todo));
  } else {
    const memo = document.createElement("p");
    memo.className = "memo-text" + (todo.memo ? "" : " empty");
    memo.textContent = todo.memo || "메모 없음";

    const btns = document.createElement("div");
    btns.className = "detail-btns";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.textContent = "수정";
    editBtn.addEventListener("click", () => {
      editingId = todo.id;
      renderDayList();
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "del-btn";
    delBtn.textContent = "삭제";
    delBtn.addEventListener("click", () => deleteTodo(todo.id));

    btns.append(editBtn, delBtn);
    detail.append(memo, btns);
  }

  li.append(row, detail);
  return li;
}

// 수정 상자 만들기: 내용, 시간, 색상, 메모 입력칸 + 저장/취소
function createEditBox(todo) {
  const box = document.createElement("div");
  box.className = "edit-box";

  const textInput = document.createElement("input");
  textInput.type = "text";
  textInput.maxLength = 100;
  textInput.value = todo.text;

  const timeInput = document.createElement("input");
  timeInput.type = "time";
  timeInput.value = todo.time;

  // 추가 폼의 색상 선택칸을 복사해서 재사용
  const colorSelect = todoColor.cloneNode(true);
  colorSelect.removeAttribute("id");
  colorSelect.value = todo.color;

  const memoInput = document.createElement("textarea");
  memoInput.rows = 2;
  memoInput.placeholder = "메모";
  memoInput.value = todo.memo;

  const btns = document.createElement("div");
  btns.className = "detail-btns";

  const saveBtn = document.createElement("button");
  saveBtn.type = "button";
  saveBtn.className = "save-btn";
  saveBtn.textContent = "저장";
  saveBtn.addEventListener("click", () => {
    updateTodo(todo.id, {
      text: textInput.value.trim(),
      time: timeInput.value,
      color: colorSelect.value,
      memo: memoInput.value.trim(),
    });
  });

  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.textContent = "취소";
  cancelBtn.addEventListener("click", () => {
    editingId = null;
    renderDayList();
  });

  btns.append(saveBtn, cancelBtn);
  box.append(textInput, timeInput, colorSelect, memoInput, btns);
  return box;
}


