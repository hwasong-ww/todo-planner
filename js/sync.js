/*
  캘린더형 할일 앱 - 여러 기기 동기화 (sync.js)
  하는 일: 로그인했을 때 할일·일기·가계부를 Supabase 표에 올리고(push), 받아오기(pull)
  방식:
    - 화면은 항상 이 기기의 데이터(메모리 + localStorage 임시 보관본)로 바로 그림 → 빠르고, 인터넷이 끊겨도 쓸 수 있음
    - 마지막으로 올린 상태(스냅숏)와 비교해서 "바뀐 줄만" 올리고, 없어진 줄은 지움
    - 앱을 열 때·다시 볼 때(휴대폰에서 돌아왔을 때) 계정 데이터를 받아와서 다른 기기에서 쓴 내용을 반영
  표 이름: supabase/schema.sql (planner_todos, planner_diary, planner_money, planner_recurring, planner_extras, planner_extra_items)
*/

// ===== 1) 표 ↔ 화면 데이터 연결 =====
const SYNCED_KEY = "plannerSynced";       // 마지막으로 올린 상태 보관 이름 (+ "@사용자번호")
const LOCAL_UPLOADED_KEY = "plannerLocalUploaded";   // 이 기기 데이터를 계정에 합쳤는지
let syncStatusText = "";                  // 계정 줄에 보이는 글자 ("저장됨" 등)
let syncTimer = null;                     // 올리기 예약 타이머
let syncing = false;                      // 지금 주고받는 중인지
let editCount = 0;                        // 데이터가 바뀐 횟수 (받아오는 사이에 고쳤는지 확인용)
let lastPullAt = 0;                       // 마지막으로 받아온 시각
let syncAgain = null;                     // 올리는 중에 "받아오기"를 부르면, 끝난 뒤 이어서 할 일

// 표마다: 기준 칸(key), 화면 데이터 → 표 행(toRows), 표 행 → 화면 데이터(fromRows)
// ※ 행의 칸 순서·이름을 항상 같게 만들어야 "바뀐 줄" 비교가 정확합니다.
const SYNC_TABLES = [
  {
    name: "planner_todos", key: "id",
    toRows: () => Object.keys(data).flatMap((date) => data[date].map((t) => ({
      id: t.id, date: date, text: t.text, time: t.time || "", color: t.color, memo: t.memo || "", done: !!t.done,
    }))),
    fromRows: (rows) => {
      data = {};
      rows.forEach((r) => {
        if (!data[r.date]) data[r.date] = [];
        data[r.date].push({ id: r.id, text: r.text, time: r.time, color: r.color, memo: r.memo, done: r.done });
      });
    },
  },
  {
    name: "planner_diary", key: "date",
    toRows: () => Object.keys(diary).map((date) => ({
      date: date, title: diary[date].title || "", lines: diary[date].lines,
      trans_full: diary[date].full || {}, updated_at: diary[date].updatedAt || 0,
    })),
    fromRows: (rows) => {
      diary = {};
      rows.forEach((r) => {
        diary[r.date] = { title: r.title, lines: r.lines || [], full: r.trans_full || {}, updatedAt: Number(r.updated_at) };
      });
    },
  },
  {
    name: "planner_money", key: "id",
    toRows: () => money.map((m) => ({
      id: m.id, date: m.date, io: m.io, fixed: !!m.fixed, category: m.category, name: m.name || "",
      amount: m.amount, pay: m.pay || "", recurring_id: m.recurring_id || null, extra_item_id: m.extra_item_id || null,
    })),
    fromRows: (rows) => { money = rows; },
  },
  {
    name: "planner_recurring", key: "id",
    toRows: () => recurring.map((r) => ({
      id: r.id, name: r.name, category: r.category, amount: r.amount, day: r.day, last_month: r.last_month || "",
    })),
    fromRows: (rows) => { recurring = rows; },
  },
  {
    name: "planner_extras", key: "id",
    toRows: () => extras.map((x) => ({ id: x.id, title: x.title, date: x.date })),
    fromRows: (rows) => { extras = rows; },
  },
  {
    name: "planner_extra_items", key: "id",
    toRows: () => extraItems.map((it) => ({
      id: it.id, extra_id: it.extra_id, name: it.name, cost: it.cost, checked: !!it.checked,
    })),
    fromRows: (rows) => { extraItems = rows; },
  },
];

// 지금 화면 데이터의 스냅숏: { 표이름: { 기준값: "행 JSON" } }
function makeSnapshot() {
  const snapshot = {};
  SYNC_TABLES.forEach((table) => {
    snapshot[table.name] = {};
    table.toRows().forEach((row) => { snapshot[table.name][row[table.key]] = JSON.stringify(row); });
  });
  return snapshot;
}

// 마지막으로 올린 상태는 "이 화면(탭)의 메모리"를 기준으로 씀 (UR-44)
// ※ 예전에는 localStorage 것만 읽어서, 오래 열어 둔 탭이 다른 탭·기기가 새로 받아온 줄을
//    "내가 지운 줄"로 잘못 알고 서버에서 지웠음. 이제는 이 탭이 직접 올리거나 받은 상태와만 비교함
let syncedMemory = null;        // { key: 저장 이름, snapshot }
function loadSynced() {
  const key = storageKey(SYNCED_KEY);
  if (!syncedMemory || syncedMemory.key !== key) {
    syncedMemory = { key: key, snapshot: readJson(key, {}) };   // 처음 열 때만 이 기기 보관본에서
  }
  return syncedMemory.snapshot;
}

function saveSynced(snapshot) {
  const key = storageKey(SYNCED_KEY);
  syncedMemory = { key: key, snapshot: snapshot };
  localStorage.setItem(key, JSON.stringify(snapshot));
}

// ===== 안전장치: [삭제]를 누른 줄만 서버에서 지움 (UR-44) =====
// 지우는 함수(deleteTodo, deleteMoney 등)가 markDeleted()로 "지운 줄"을 적어 둠.
// 적어 두지 않았는데 화면 데이터에서 사라진 줄은 무슨 이유든 서버에서 지우지 않고, 서버에서 다시 받아와 채움
const DELETED_KEY = "plannerDeleted";     // { 표 이름: [지운 줄 기준값, ...] } (+ "@사용자번호")
let needRefill = false;                   // 이유 없이 사라진 줄이 있어서 다시 받아와야 하는지

function loadDeleted() {
  return readJson(storageKey(DELETED_KEY), {});
}
function saveDeleted(marks) {
  localStorage.setItem(storageKey(DELETED_KEY), JSON.stringify(marks));
}
// 사용자가 지운 줄 적어 두기 (로그인 안 했으면 할 일 없음)
function markDeleted(tableName, keys) {
  if (!currentUserId()) return;
  const marks = loadDeleted();
  const list = new Set(marks[tableName] || []);
  [].concat(keys).forEach((key) => list.add(String(key)));
  marks[tableName] = [...list];
  saveDeleted(marks);
}

// 받아온 데이터를 임시 보관본에 쓰기 (다시 올리기 예약은 하지 않음)
function writeCaches() {
  localStorage.setItem(storageKey(STORAGE_KEY), JSON.stringify(data));
  localStorage.setItem(storageKey(DIARY_KEY), JSON.stringify(diary));
  localStorage.setItem(storageKey(MONEY_KEY), JSON.stringify(money));
  localStorage.setItem(storageKey(RECURRING_KEY), JSON.stringify(recurring));
  localStorage.setItem(storageKey(EXTRAS_KEY), JSON.stringify(extras));
  localStorage.setItem(storageKey(EXTRA_ITEMS_KEY), JSON.stringify(extraItems));
}


// ===== 2) 올리기 (push): 바뀐 줄만 =====

// storage.js 의 save○○() 가 부름: 0.8초 동안 더 고치지 않으면 올림 (일기를 칠 때 글자마다 보내지 않도록)
function scheduleSync() {
  editCount++;
  setSyncStatus("저장 대기");
  clearTimeout(syncTimer);
  syncTimer = setTimeout(pushNow, 800);
}

async function pushNow() {
  if (!currentUserId()) return;
  if (syncing) { syncTimer = setTimeout(pushNow, 800); return; }
  syncing = true;
  try {
    await pushChanges();
    setSyncStatus("저장됨");
  } catch (e) {
    console.warn(e);
    setSyncStatus("오프라인 · 연결되면 저장");
    syncTimer = setTimeout(pushNow, 30000);   // 30초 뒤 다시 시도
  }
  syncing = false;
  if (needRefill && !syncAgain) syncAgain = {};   // 사라진 줄이 있었으면 바로 받아와서 되돌리기
  if (syncAgain) { const options = syncAgain; syncAgain = null; syncNow(options); }
}

async function pushChanges() {
  const synced = loadSynced();
  const userId = currentUserId();

  for (const table of SYNC_TABLES) {
    const before = synced[table.name] || {};
    const rows = table.toRows();
    const nowKeys = new Set(rows.map((row) => String(row[table.key])));

    // 새로 생기거나 바뀐 줄 → 넣거나 덮어쓰기 (upsert)
    const changed = rows.filter((row) => before[row[table.key]] !== JSON.stringify(row));
    for (let i = 0; i < changed.length; i += 200) {
      const chunk = changed.slice(i, i + 200);
      await restRequest(`${table.name}?on_conflict=user_id,${table.key}`, {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: chunk.map((row) => Object.assign({ user_id: userId }, row)),
      });
      chunk.forEach((row) => { before[row[table.key]] = JSON.stringify(row); });
    }

    // 없어진 줄 → [삭제]를 누른 줄만 지우기
    const marks = loadDeleted();
    const marked = new Set(marks[table.name] || []);
    const gone = Object.keys(before).filter((key) => !nowKeys.has(key));
    const removed = gone.filter((key) => marked.has(key));
    const vanished = gone.filter((key) => !marked.has(key));
    if (vanished.length) {
      // 누르지 않았는데 사라짐 → 서버는 그대로 두고, 다시 받아와서 화면에 되돌림
      console.warn(`${table.name}: ${vanished.length}줄이 [삭제] 없이 사라져서 서버에서 지우지 않았어요.`);
      vanished.forEach((key) => { delete before[key]; });
      needRefill = true;
    }
    for (let i = 0; i < removed.length; i += 100) {
      const chunk = removed.slice(i, i + 100);
      await restRequest(`${table.name}?${table.key}=in.(${chunk.map(encodeURIComponent).join(",")})`, { method: "DELETE" });
      chunk.forEach((key) => { delete before[key]; });
    }
    // 서버에서 지운 줄, 이미 서버에 없던 줄은 적어 둔 목록에서 빼기
    if (marks[table.name]) {
      marks[table.name] = marks[table.name].filter((key) => nowKeys.has(key) ? false : before[key] !== undefined);
      saveDeleted(marks);
    }

    synced[table.name] = before;
    saveSynced(synced);   // 표 하나 끝날 때마다 보관 (중간에 끊겨도 다시 보내지 않게)
  }
}


// ===== 3) 받아오기 (pull) + 처음 로그인 처리 =====

// 표 하나의 모든 행 (1000줄씩 나눠 받기)
async function fetchAllRows(tableName) {
  const all = [];
  for (let offset = 0; ; offset += 1000) {
    const rows = await restRequest(`${tableName}?select=*&order=${tableName === "planner_diary" ? "date" : "id"}&limit=1000&offset=${offset}`);
    rows.forEach((row) => { delete row.user_id; });
    all.push(...rows);
    if (rows.length < 1000) return all;
  }
}

// 올리고 → 받아오기. 시작할 때, 로그인했을 때, 앱으로 돌아왔을 때 부름
async function syncNow(options = {}) {
  if (!currentUserId()) return;
  if (syncing) { syncAgain = options; return; }   // 올리는 중이면 끝난 뒤에
  syncing = true;
  clearTimeout(syncTimer);
  setSyncStatus("동기화 중…");
  try {
    await pushChanges();
    needRefill = false;
    const editsBefore = editCount;
    const pulled = {};
    for (const table of SYNC_TABLES) pulled[table.name] = await fetchAllRows(table.name);

    // 받는 사이에 이 기기에서 고친 게 없을 때만 바꿔 끼움 (고친 게 있으면 다음 번에)
    if (editCount === editsBefore) {
      SYNC_TABLES.forEach((table) => table.fromRows(pulled[table.name]));
      writeCaches();
      saveSynced(makeSnapshot());
      lastPullAt = Date.now();
    }
    syncing = false;

    if (options.askUpload) offerLocalUpload();
    applyRecurring();        // js/money.js: 이번 달 자동 고정비 (계정 데이터를 받은 뒤에 해야 두 번 생기지 않음)
    renderAll();
    setSyncStatus("저장됨");
  } catch (e) {
    console.warn(e);
    syncing = false;
    setSyncStatus("오프라인 · 이 기기에 저장됨");
  }
}

// 첫 로그인: 로그인 없이 이 기기에 저장했던 데이터가 있으면 계정에 합칠지 묻기 (한 번만)
function offerLocalUpload() {
  if (localStorage.getItem(LOCAL_UPLOADED_KEY) === "1") return;
  const local = readLocalOnlyData();
  const todoCount = Object.values(local.data).reduce((sum, list) => sum + list.length, 0);
  const diaryCount = Object.keys(local.diary).length;
  const moneyCount = local.money.length;
  if (!todoCount && !diaryCount && !moneyCount && !local.extras.length) return;

  const ok = confirm(`이 기기에 로그인 없이 저장한 할일 ${todoCount}개, 일기 ${diaryCount}편, 가계부 ${moneyCount}줄이 있어요.\n계정에 합칠까요? (같은 날짜 일기가 계정에 이미 있으면 계정 것을 둡니다)`);
  localStorage.setItem(LOCAL_UPLOADED_KEY, "1");
  if (!ok) return;

  // 할일: 같은 번호가 없을 때만 추가
  for (const date in local.data) {
    if (!data[date]) data[date] = [];
    local.data[date].forEach((todo) => {
      if (!data[date].some((t) => t.id === todo.id)) data[date].push(todo);
    });
  }
  // 일기: 그 날짜 일기가 계정에 없을 때만
  for (const date in local.diary) {
    if (!diary[date]) diary[date] = upgradeDiaryEntry(local.diary[date]);
  }
  // 가계부: 같은 번호가 없을 때만
  const mergeById = (target, source) => source.forEach((row) => {
    if (!target.some((r) => r.id === row.id)) target.push(row);
  });
  mergeById(money, local.money);
  mergeById(recurring, local.recurring);
  mergeById(extras, local.extras);
  mergeById(extraItems, local.extraItems);

  saveData();
  saveDiary();
  saveMoney();   // → 잠시 뒤 계정에 올라감
}

// 계정 줄의 상태 글자 바꾸기
function setSyncStatus(text) {
  syncStatusText = text;
  const el = document.getElementById("syncStatus");
  if (el) el.textContent = text;
}

// 같은 기기의 다른 탭이 데이터를 바꾸면 이 탭도 그 내용으로 다시 읽기 (오래된 내용으로 덮어쓰지 않게, UR-44)
let otherTabTimer = null;
window.addEventListener("storage", (event) => {
  if (!currentUserId() || !event.key || !event.key.endsWith("@" + currentUserId())) return;
  clearTimeout(otherTabTimer);
  otherTabTimer = setTimeout(() => {
    if (syncing || document.visibilityState === "visible") return;   // 지금 쓰고 있는 탭은 건드리지 않음
    loadAll();
    syncedMemory = null;    // 다음 비교는 다른 탭이 저장한 최신 상태로
    renderAll();
  }, 300);
});

// 휴대폰에서 다른 앱을 보다가 돌아왔을 때 / 인터넷이 다시 연결됐을 때
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && currentUserId() && Date.now() - lastPullAt > 30000) {
    syncNow();
  }
});
window.addEventListener("online", () => { if (currentUserId()) pushNow(); });
