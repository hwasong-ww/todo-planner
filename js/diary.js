/*
  캘린더형 할일 앱 - 날짜별 일기 (diary.js)
  하는 일: 선택한 날짜의 일기 보여주기, 입력하면 바로 자동 저장, 일기 지우기
  화면 두 가지:
    - 쓰기: 줄 노트 입력칸(#diaryBody). 글이 없을 때, 또는 읽기 화면을 눌렀을 때
    - 읽기: 한 줄씩 보여주고 줄마다 ㄴ 번역 화살표(#diaryRead). 글이 있고 입력칸을 벗어났을 때 (번역은 js/translate.js)
  데이터: storage.js 의 diary 객체. 본문은 줄 목록 lines [{ ko, ja, jaSrc, en, enSrc }]
  수정 예: 일기 입력칸 → todo.html 의 #diaryBox, 모양 → css/day.css 의 "일기" 부분
  ※ Notion 등 외부 서비스와 연결하지 않습니다 (PRD UR-15, UR-16).
*/

// ===== 일기 기능 =====
let diaryEditing = false;   // 쓰기 화면을 보고 있는지 (날짜를 바꾸면 calendar.js 가 false 로)

// 선택한 날짜의 일기를 화면에 채우기
function renderDiary() {
  if (!selectedKey) return;
  const entry = getDiary(selectedKey);
  diaryTitle.value = entry ? entry.title : "";
  diaryBody.value = diaryText(entry);

  // 본문이 있고 쓰는 중이 아니면 읽기 화면 (줄마다 번역 화살표)
  const hasText = !!diaryText(entry).trim();
  const reading = hasText && !diaryEditing;
  diaryBody.hidden = reading;
  diaryRead.hidden = !reading;
  transChips.hidden = !hasText;
  if (hasText) renderTranslation(entry);   // js/translate.js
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

// 읽기 화면을 누르면 쓰기 화면으로 바꾸고 커서 놓기
function startDiaryEdit() {
  diaryEditing = true;
  renderDiary();
  diaryBody.focus();
}

// 입력칸을 벗어나면 읽기 화면으로
function endDiaryEdit() {
  diaryEditing = false;
  renderDiary();
}

// 본문이 바뀌면 줄 목록을 다시 만들되, 예전 번역은 최대한 살림
//  1) 글이 똑같은 예전 줄 → 번역 그대로
//  2) 같은 자리의 예전 줄을 고친 것 → 번역은 남기되 "고친 줄"(흐리게, 다시 번역 가능)
function rebuildLines(oldLines, text) {
  const newTexts = text.split("\n");
  const result = new Array(newTexts.length);
  const used = new Set();

  newTexts.forEach((ko, i) => {                       // 1) 같은 글 찾기
    const j = oldLines.findIndex((line, k) => !used.has(k) && line.ko === ko);
    if (j >= 0) { used.add(j); result[i] = Object.assign({}, oldLines[j]); }
  });
  newTexts.forEach((ko, i) => {                       // 2) 남은 줄은 같은 자리 것
    if (result[i]) return;
    if (i < oldLines.length && !used.has(i)) {
      used.add(i);
      result[i] = Object.assign({}, oldLines[i], { ko: ko });
    } else {
      result[i] = { ko: ko };
    }
  });
  return result;
}

// [자동 저장] 제목·본문에 글자를 칠 때마다 호출됨
// ※ refresh()를 쓰지 않는 이유: 입력칸을 다시 그리면 커서 위치가 사라지기 때문.
//    대신 저장만 하고, 달력의 ✎ 표시가 생기거나 없어질 때만 달력을 다시 그립니다.
function saveDiaryEntry() {
  if (!selectedKey) return;
  const old = getDiary(selectedKey);
  const hadDiary = !!old;                     // 저장 전에 일기가 있었는지

  const title = diaryTitle.value.trim();
  const text = diaryBody.value;               // 본문은 줄바꿈·공백 그대로
  if (title || text.trim()) {
    diary[selectedKey] = {
      title: title,
      lines: rebuildLines(old ? old.lines : [], text),
      full: old ? old.full : {},              // 전체 번역은 그대로 두고, 글이 바뀌면 화면에서 "고친 글"로 표시
      updatedAt: Date.now(),
    };
  } else {
    delete diary[selectedKey];                // 둘 다 비면 그날 일기 없음
    markDeleted("planner_diary", selectedKey); // 글을 다 지운 것 = 일기 지우기 (UR-44)
  }
  saveDiary();

  const hasDiary = !!getDiary(selectedKey);
  if (hadDiary !== hasDiary) renderCalendar();   // ✎ 표시가 바뀔 때만 달력 다시 그리기
  renderDiaryList();                            // 아래 일기 목록은 입력칸과 따로라 바로 고쳐 보여 줌
  showDiaryStatus(getDiary(selectedKey));
}

// [일기 지우기] 확인 후 그날 일기 삭제
function deleteDiary() {
  if (!getDiary(selectedKey)) return;
  if (!confirm("이 날의 일기를 지울까요? (번역도 함께 지워져요)")) return;
  delete diary[selectedKey];
  markDeleted("planner_diary", selectedKey);
  diaryEditing = false;
  refresh();   // 저장 + 달력·상세·일기 다시 그리기
}


// ===== 일기 목록 (#listView, 하단 탭 [목록]) =====
// 보고 있는 달의 일기를 최근 날짜부터: 날짜 · 제목 · 첫 줄 · 번역 줄 수. 누르면 그날로 이동
function renderDiaryList() {
  setTitle(document.getElementById("listTitle"), "Diary", `${viewYear}년 ${viewMonth + 1}월`);
  const box = document.getElementById("diaryList");
  box.innerHTML = "";
  const prefix = `${viewYear}-${pad(viewMonth + 1)}`;
  const keys = Object.keys(diary).filter((key) => key.startsWith(prefix)).sort().reverse();

  keys.forEach((key) => {
    const entry = diary[key];
    const date = parseDateKey(key);
    const item = document.createElement("button");
    item.type = "button";
    item.className = "diary-item";
    // 일기 화면에서 지금 쓰고 있는 날은 표시
    if (routeView === "diary" && key === selectedKey) item.classList.add("is-current");
    // 일기를 쓰던 중 누르면 입력칸이 먼저 접히면서 목록이 밀려 클릭이 빗나갈 수 있음
    // → 누르는 순간(mousedown)에는 입력칸을 그대로 두고, 클릭 때 저장(blur)한 뒤 이동
    item.addEventListener("mousedown", (event) => event.preventDefault());
    item.addEventListener("click", () => {
      if (document.activeElement) document.activeElement.blur();
      openDiary(key);
    });

    // 왼쪽: 날짜 숫자 + 요일
    const day = document.createElement("span");
    day.className = "diary-item-day";
    const num = document.createElement("strong");
    num.textContent = date.getDate();
    day.append(num, WEEK_EN[date.getDay()].slice(0, 3).toUpperCase());

    // 오른쪽: 제목, 첫 줄, 번역 정보
    const text = document.createElement("span");
    text.className = "diary-item-text";
    const firstLine = entry.lines.map((l) => l.ko).find((ko) => ko.trim()) || "";
    const jaCount = entry.lines.filter((l) => l.ja).length;
    const enCount = entry.lines.filter((l) => l.en).length;
    const meta = [jaCount ? `日本語 ${jaCount}줄` : "", enCount ? `English ${enCount}줄` : ""].filter(Boolean).join(" · ") || "번역 없음";
    [["diary-item-title", entry.title || "제목 없음"], ["diary-item-first", firstLine], ["diary-item-meta", meta]].forEach(([cls, value]) => {
      const span = document.createElement("span");
      span.className = cls;
      span.textContent = value;
      text.appendChild(span);
    });

    item.append(day, text);
    box.appendChild(item);
  });
  if (!keys.length) {
    const empty = document.createElement("p");
    empty.className = "empty-msg";
    empty.textContent = "이 달에 쓴 일기가 없어요.";
    box.appendChild(empty);
  }
}


// 일기 화면 ‹ › : 하루 전 / 하루 뒤 일기로
function moveDiaryDay(step) {
  const date = parseDateKey(selectedKey) || new Date();
  openDiary(toDateKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() + step)));
}
