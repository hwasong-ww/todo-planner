/*
  캘린더형 할일 앱 - 데이터 저장 (storage.js)
  하는 일: 할일·일기·가계부를 이 기기(localStorage)에 읽고 쓰기
           로그인했을 때는 같은 내용을 "이름@사용자번호"로 임시 보관하고, js/sync.js 가 Supabase로 올림
  데이터 모양:
    할일 data      { "2026-12-09": [ { id, text, time, color, memo, done } ] }
    일기 diary     { "2026-12-09": { title, lines: [ { ko, ja, jaSrc, en, enSrc } ], full: { ja: { text, src } }, updatedAt } }
                   (lines = 본문 한 줄씩. ja/en = 그 줄 번역, jaSrc/enSrc = 번역할 때의 한글 → 다르면 "고친 줄")
    가계부 money   [ { id, date, io: "out"|"in", fixed, category, name, amount, pay, recurring_id, extra_item_id } ]
    recurring / extras / extraItems → settings.js 설명 참고
  규칙: 다른 파일은 save○○() 만 부르면 됩니다. 어디에 저장할지는 이 파일과 sync.js 가 정합니다.
*/

// ===== 1) 저장 위치 =====
// 이 기기에만 저장: "calendarTodos" / 로그인: "calendarTodos@사용자번호" (계정마다 따로)
function storageKey(baseKey) {
  return currentUserId() ? `${baseKey}@${currentUserId()}` : baseKey;
}

// localStorage에서 읽기 (없거나 깨졌으면 기본값)
function readJson(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value === null || value === undefined ? fallback : value;
  } catch (e) {
    return fallback;
  }
}

// localStorage에 쓰고, 로그인 상태면 Supabase로 올리기 예약
function writeJson(baseKey, value) {
  localStorage.setItem(storageKey(baseKey), JSON.stringify(value));
  if (currentUserId()) scheduleSync();   // js/sync.js: 잠시 뒤 바뀐 줄만 올림
}

// 겹치지 않는 고유번호 만들기 (빠르게 두 번 추가해도 다른 번호가 되도록)
let lastId = 0;
function newId() {
  lastId = Math.max(Date.now(), lastId + 1);
  return lastId;
}


// ===== 2) 할일 =====
function loadData() {
  data = readJson(storageKey(STORAGE_KEY), {});
}

// 할일이 0개인 날짜는 지워서 깔끔하게
function saveData() {
  for (const key in data) {
    if (data[key].length === 0) delete data[key];
  }
  writeJson(STORAGE_KEY, data);
}

// 그 날짜의 할일 배열 가져오기 (없으면 빈 배열)
function getTodos(key) {
  return data[key] || [];
}


// ===== 3) 일기 =====
function loadDiary() {
  diary = readJson(storageKey(DIARY_KEY), {});
  // 예전 모양 { title, body } → 새 모양 { title, lines } 로 바꾸기 (1단계에서 쓴 일기)
  for (const key in diary) diary[key] = upgradeDiaryEntry(diary[key]);
}

function upgradeDiaryEntry(entry) {
  if (!entry.lines) {
    entry.lines = String(entry.body || "").split("\n").map((ko) => ({ ko: ko }));
    delete entry.body;
  }
  if (!entry.full) entry.full = {};
  return entry;
}

// 일기 본문 전체 (줄을 줄바꿈으로 이은 글)
function diaryText(entry) {
  return entry ? entry.lines.map((line) => line.ko).join("\n") : "";
}

// 제목도 본문도 비었는지
function isEmptyDiary(entry) {
  return !entry.title && !diaryText(entry).trim();
}

// 빈 일기는 지우고 저장
function saveDiary() {
  for (const key in diary) {
    if (isEmptyDiary(diary[key])) { delete diary[key]; markDeleted("planner_diary", key); }
  }
  writeJson(DIARY_KEY, diary);
}

// 그 날짜의 일기 가져오기 (없으면 null)
function getDiary(key) {
  return diary[key] || null;
}


// ===== 4) 가계부 (내역 + 매달 자동 + 부대비용) =====
function loadMoney() {
  money = readJson(storageKey(MONEY_KEY), []);
  recurring = readJson(storageKey(RECURRING_KEY), []);
  extras = readJson(storageKey(EXTRAS_KEY), []);
  extraItems = readJson(storageKey(EXTRA_ITEMS_KEY), []);
}

function saveMoney() {
  writeJson(MONEY_KEY, money);
  writeJson(RECURRING_KEY, recurring);
  writeJson(EXTRAS_KEY, extras);
  writeJson(EXTRA_ITEMS_KEY, extraItems);
}

// 모든 데이터를 한 번에 불러오기 (시작할 때, 로그인·로그아웃할 때)
function loadAll() {
  loadData();
  loadDiary();
  loadMoney();
}

// 이 기기에만 저장된(로그인 전) 데이터가 있는지 → 첫 로그인 때 "계정에 올릴까요?" 물어볼 때 사용
function readLocalOnlyData() {
  return {
    data: readJson(STORAGE_KEY, {}),
    diary: readJson(DIARY_KEY, {}),
    money: readJson(MONEY_KEY, []),
    recurring: readJson(RECURRING_KEY, []),
    extras: readJson(EXTRAS_KEY, []),
    extraItems: readJson(EXTRA_ITEMS_KEY, []),
  };
}
