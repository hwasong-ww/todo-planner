/*
  캘린더형 할일 앱 - 가계부 (money.js)
  하는 일: 달력에서 보고 있는 달의 가계부 화면 (#moneyView)
    - 위: 이번 달 수입 · 지출 · 남은 돈
    - [내역]     지출/수입, 고정/변동(보라/노랑), 카테고리를 칩으로 골라 적기. 날짜별로 묶어 보기
    - 카드 납입: 카드값을 낸 기록. [내역]에 회색 줄로만 남고 어떤 지출 합계에도 안 들어감 (UR-49)
    - [주별·월별] 주마다 지출·수입 합계, 지출 카테고리 막대, 고정비/변동비 합계
    - 부대비용 내역: [내역]에 묶음마다 "부대비용" 한 줄로 보이고, 누르면 그 묶음의 품목 화면 (주소 #money/부대비용/묶음번호)
    - 카테고리 내역: [주별·월별]의 지출 카테고리를 누르면 그 카테고리의 이 달 지출만 (주소 #money/카테고리)
    - [부대비용] 제목 + 품목·비용 체크리스트. 체크(결제)한 품목만 그날 지출로 [내역]에 자동 추가
    - [매달 자동] 월세·관리비·통신비·보험·적금 같은 고정비 규칙. 매달 그 날짜에 고정 지출로 자동 추가
  데이터: settings.js 의 money, recurring, extras, extraItems (저장은 storage.js saveMoney → refresh())
  색: css/base.css 의 --fixed(보라) / --variable(노랑) / --income / --expense, 숫자 글꼴 --num(나눔고딕)
*/

// ===== 1) 상태와 도우미 =====
let moneyTab = "list";        // 지금 보고 있는 하위 화면: list / stats / extra / recurring
let moneyFlow = "all";        // 내역 거르기: all 전체 / out 지출 / in 수입 / card 카드 납입
const moneyForm = { io: "out", fixed: false, category: "", pay: PAY_METHODS[0] };   // 추가 폼에서 고른 값 (io: out 지출 / in 수입 / card 카드 납입, 카테고리 "" = 아직 안 고름)
let moneyEditingId = null;    // 수정 상자를 연 내역 줄 id (null = 없음, UR-42)
let moneyCategoryName = "";   // 내역을 보고 있는 지출 카테고리 ("" = 안 봄, UR-46)
let moneyExtraId = "";        // 품목을 보고 있는 부대비용 묶음 번호 글자 ("" = 안 봄, UR-47)
let moneyScrollY = 0;         // 카테고리·부대비용 줄을 누를 때의 스크롤 위치 (돌아올 때 그 자리로)

// 금액 글자: 9500 → "₩9,500"
function won(amount) {
  return "₩" + Number(amount).toLocaleString("ko-KR");
}

// 달력 칸용 짧은 글자: 59000 → "5.9만", 9500 → "9,500"
function shortWon(amount) {
  if (amount >= 10000) return (Math.round(amount / 1000) / 10).toString() + "만";
  return amount.toLocaleString("ko-KR");
}

// "1,200" 이나 "₩5000" 처럼 적어도 숫자만 골라냄
function parseAmount(text) {
  return Number(String(text).replace(/[^\d]/g, "")) || 0;
}

// 날짜 키 → "12월 9일 수요일"
function dateLabel(key) {
  const date = parseDateKey(key);
  return `${date.getMonth() + 1}월 ${date.getDate()}일 ${WEEK_NAMES[date.getDay()]}요일`;
}

// 보고 있는 달 "2026-12"
function viewMonthKey() {
  return `${viewYear}-${pad(viewMonth + 1)}`;
}

// 보고 있는 달의 내역
function monthRows() {
  const prefix = viewMonthKey();
  return money.filter((m) => m.date.startsWith(prefix));
}

// 합계 도우미
function sumAmount(rows) {
  return rows.reduce((total, m) => total + m.amount, 0);
}

// 카드 납입 기록인지 (UR-49): 카드로 쓴 날 이미 지출로 잡았으므로 합계에는 넣지 않음
function isCardPayment(m) {
  return m.io === "out" && m.category === CARD_PAYMENT_CATEGORY;
}

// 합계에 들어가는 지출인지. ※ 지출을 더할 때는 m.io 대신 꼭 이 함수를 쓸 것
function isSpending(m) {
  return m.io === "out" && !isCardPayment(m);
}

// 줄 종류: "out" 지출 / "in" 수입 / "card" 카드 납입 (거르기 칩, 추가 폼·수정 상자의 첫 select)
function flowOf(m) {
  return isCardPayment(m) ? "card" : m.io;
}

// 그날 지출 합계 (달력 칸 오른쪽 아래 빨간 숫자, js/calendar.js)
function daySpend(key) {
  return sumAmount(money.filter((m) => m.date === key && isSpending(m)));
}

// 요소 만들기 도우미: el("div", "클래스", "글자")
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;   // 입력값도 textContent 로만 넣음
  return node;
}

// 둥근 칩 버튼 (고른 칩은 잉크색 바탕)
function moneyChip(label, pressed, onClick) {
  const chip = el("button", "m-chip", label);
  chip.type = "button";
  chip.setAttribute("aria-pressed", pressed ? "true" : "false");
  chip.addEventListener("click", onClick);
  return chip;
}


// ===== 2) 화면 전체 =====
function renderMoney() {
  setTitle(document.getElementById("moneyTitle"), "Budget", `${viewYear}년 ${viewMonth + 1}월`);

  // 이번 달 수입 · 지출 · 남은 돈
  const rows = monthRows();
  const totalIn = sumAmount(rows.filter((m) => m.io === "in"));
  const totalOut = sumAmount(rows.filter(isSpending));   // 카드 납입은 빠짐 (UR-49)
  document.getElementById("moneyIn").textContent = won(totalIn);
  document.getElementById("moneyOut").textContent = won(totalOut);
  renderPayTotals(rows.filter(isSpending));
  document.getElementById("moneyLeft").textContent = (totalIn - totalOut < 0 ? "−" : "") + won(Math.abs(totalIn - totalOut));

  // 하위 칩 [내역] [주별·월별] [부대비용] [매달 자동]
  const tabs = document.getElementById("moneyTabs");
  tabs.innerHTML = "";
  [["list", "내역"], ["stats", "주별·월별"], ["extra", "부대비용"], ["recurring", "매달 자동"]].forEach(([id, label]) => {
    tabs.appendChild(moneyChip(label, moneyTab === id, () => { moneyTab = id; renderMoney(); }));
  });

  // 고른 하위 화면만 보이기
  ["list", "stats", "extra", "recurring"].forEach((id) => {
    document.getElementById("money-" + id).hidden = moneyTab !== id;
  });

  // 카테고리 내역 화면이면 하위 화면 대신 그것만 (UR-46)
  const categoryPane = document.getElementById("money-category");
  moneyView.classList.toggle("in-category", !!moneyCategoryName);
  categoryPane.hidden = !moneyCategoryName;
  if (moneyCategoryName) {
    document.getElementById("money-" + moneyTab).hidden = true;
    renderMoneyCategory(rows);
    return;
  }

  if (moneyTab === "list") renderMoneyList(rows);
  if (moneyTab === "stats") renderMoneyStats(rows);
  if (moneyTab === "extra") renderExtras();
  if (moneyTab === "recurring") renderRecurring();
}


// ===== 3) [내역] =====
function renderMoneyList(rows) {
  // 거르기 칩 [전체] [지출] [수입] [카드 납입]
  const flow = document.getElementById("moneyFlow");
  flow.innerHTML = "";
  [["all", "전체"], ["out", "지출"], ["in", "수입"], ["card", "카드 납입"]].forEach(([id, label]) => {
    flow.appendChild(moneyChip(label, moneyFlow === id, () => { moneyFlow = id; renderMoney(); }));
  });

  // 추가 폼: 날짜 기본값 = 고른 날짜(보고 있는 달이면) → 오늘 → 그 달 1일
  const dateInput = document.getElementById("moneyDate");
  if (!dateInput.value.startsWith(viewMonthKey())) {
    const today = toDateKey(new Date());
    dateInput.value = selectedKey.startsWith(viewMonthKey()) ? selectedKey :
                      today.startsWith(viewMonthKey()) ? today : `${viewMonthKey()}-01`;
  }
  // 다른 기기에서 넣은 카테고리도 보이게 목록 다시 채우기 (고른 값은 유지)
  if (document.activeElement !== document.getElementById("moneyCategory")) fillCategoryOptions();
  updateMoneyForm();

  // 날짜별로 묶어서 (최근 날짜 위)
  const list = document.getElementById("moneyRows");
  list.innerHTML = "";
  const shown = rows.filter((m) => moneyFlow === "all" || flowOf(m) === moneyFlow);
  appendRowsByDate(list, shown, true);   // 부대비용은 묶음마다 한 줄로 (UR-47)
  if (!shown.length) list.appendChild(el("p", "empty-msg m-empty", "이 달 내역이 없어요."));
}

// 내역 줄을 날짜별로 묶어 넣기, 최근 날짜 위 ([내역]·카테고리 내역 같이 씀)
// groupExtras: true면 같은 날 같은 묶음의 부대비용 품목들을 "부대비용" 한 줄로 합침 ([내역]만)
function appendRowsByDate(box, rows, groupExtras = false) {
  const shownExtras = new Set();   // 이미 한 줄로 넣은 "날짜/묶음 번호"
  const sorted = [...rows].sort((a, b) => (a.date === b.date ? b.id - a.id : a.date < b.date ? 1 : -1));
  sorted.forEach((m, i) => {
    if (i === 0 || sorted[i - 1].date !== m.date) box.appendChild(el("div", "m-date", dateLabel(m.date)));
    const extra = groupExtras ? extraOfRow(m) : null;
    if (!extra) { box.appendChild(createMoneyRow(m)); return; }
    const groupKey = `${m.date}/${extra.id}`;
    if (shownExtras.has(groupKey)) return;
    shownExtras.add(groupKey);
    box.appendChild(createExtraGroupRow(extra, sorted.filter((r) => r.date === m.date && extraOfRow(r) === extra)));
  });
}

// 내역 줄이 부대비용에서 온 것이면 그 묶음, 아니면 null
// ※ 수정 상자에서 카테고리나 수입/지출을 바꾼 품목은 보통 내역 줄로 봄
function extraOfRow(m) {
  if (!m.extra_item_id || m.io !== "out" || m.category !== EXTRA_CATEGORY) return null;
  const item = extraItems.find((it) => it.id === m.extra_item_id);
  return (item && extras.find((x) => x.id === item.extra_id)) || null;
}

// 부대비용 폴더 아이콘: 손으로 그린 느낌의 회색 폴더 (크기는 글씨에 맞춤, 색은 css/money.css .m-folder) (UR-47)
function folderIcon() {
  const SVG = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "9.6 11 26 21.5");
  svg.setAttribute("class", "m-folder");
  svg.setAttribute("aria-hidden", "true");
  // 폴더 테두리 선만 (안은 비어서 줄 바탕색이 그대로 보임)
  const line = document.createElementNS(SVG, "path");
  line.setAttribute("d", "M11.4 12.9C13.5 12.6 15.6 12.7 17.4 12.8C19.6 13 20.2 16.9 22.6 17.1C26.4 17.3 30.2 16.9 33.7 17.1C34 21.6 33.6 26.2 33.6 30.7C29.7 30.8 25.8 30.3 21.8 30.2C18.3 30.1 14.8 30.4 11.3 30C11.1 24.3 11.4 18.6 11.4 12.9Z");
  svg.appendChild(line);
  return svg;
}

// [내역]의 부대비용 한 줄: [폴더 아이콘 부대비용 / 묶음 제목 · 품목 3개] [−₩90,000]. 누르면 품목 화면 (UR-47)
function createExtraGroupRow(extra, rows) {
  const row = el("button", "m-row m-extra-row " + (rows.every((m) => m.fixed) ? "fixed" : "variable"));
  row.type = "button";
  row.title = `${extra.title} 품목 보기`;
  row.addEventListener("click", () => openMoneyExtra(extra.id));
  const textBox = el("span", "m-row-text");
  const name = el("span", "m-name", EXTRA_CATEGORY);
  name.prepend(folderIcon());   // 글씨 앞에 폴더 아이콘
  textBox.append(name, el("span", "m-meta", `${extra.title} · 품목 ${rows.length}개`));
  row.append(textBox, el("span", "m-amount out", "−" + won(sumAmount(rows))));
  return row;
}

// 맨 위 "전체 지출" 아래 결제수단별 합계 한 줄: 신용카드 · 체크카드 · 현금 · 계좌이체 (UR-38·49)
// (+ 신용·체크로 나누기 전의 "카드", 결제수단이 없는 내역은 있을 때만)
function payTotals(outs) {
  const rest = [OLD_CARD_PAY, ""].filter((pay) => outs.some((m) => (m.pay || "") === pay));
  return PAY_METHODS.concat(rest)
    .map((pay) => [payLabel(pay), sumAmount(outs.filter((m) => (m.pay || "") === pay))]);
}

// 결제수단 이름: "" → "미지정", 예전 "카드" → "카드(구분 전)"
function payLabel(pay) {
  if (!pay) return "미지정";
  return pay === OLD_CARD_PAY ? "카드(구분 전)" : pay;
}

// select에 결제수단 넣기 (추가 폼·수정 상자 같이 씀)
// current: 지금 줄의 결제수단. 목록에 없으면(예전 "카드", 미지정) 맨 앞에 넣어, 다른 칸만 고쳐도 저절로 바뀌지 않게
function payOptionsInto(select, current) {
  const list = PAY_METHODS.includes(current) ? PAY_METHODS : [current].concat(PAY_METHODS);
  list.forEach((pay) => select.appendChild(new Option(payLabel(pay), pay)));
}
function renderPayTotals(outs) {
  const box = document.getElementById("moneyPayTotals");
  box.innerHTML = "";
  payTotals(outs).forEach(([pay, sum]) => {
    const item = el("span", "m-pay-total", pay + " ");
    item.appendChild(el("b", "num out", won(sum)));
    box.appendChild(item);
  });
}

// 추가 폼: 지출/수입 · 변동/고정 · 카테고리를 select로 먼저 고르고, 카테고리를 고르면 내용·금액 입력 (UR-35)
// 처음 한 번만 (main.js에서) 부름: 카테고리 목록 채우기 + 바꿀 때마다 moneyForm에 기억
function setupMoneyForm() {
  const ioSelect = document.getElementById("moneyIo");
  const fixedSelect = document.getElementById("moneyFixed");
  const categorySelect = document.getElementById("moneyCategory");

  fillCategoryOptions();   // 고정/변동에 맞는 카테고리 목록

  // 결제수단: 신용카드 / 체크카드 / 현금 / 계좌이체
  const paySelect = document.getElementById("moneyPay");
  payOptionsInto(paySelect, moneyForm.pay);
  paySelect.addEventListener("change", () => { moneyForm.pay = paySelect.value; });

  ioSelect.addEventListener("change", () => { moneyForm.io = ioSelect.value; updateMoneyForm(); });
  // 고정/변동을 바꾸면 카테고리 목록도 바뀌고, 고른 카테고리는 처음부터 다시
  fixedSelect.addEventListener("change", () => {
    moneyForm.fixed = fixedSelect.value === "fixed";
    moneyForm.category = "";
    fillCategoryOptions();
    updateMoneyForm();
  });
  categorySelect.addEventListener("change", () => {
    moneyForm.category = categorySelect.value;
    updateMoneyForm();
    // 고르자마자 다음 칸으로: [기타]면 직접 입력 칸, 아니면 내용 칸
    document.getElementById(moneyForm.category === CUSTOM_CATEGORY ? "moneyCustom" : "moneyName").focus();
  });
  updateMoneyForm();
}

// 직접 넣은 카테고리: 내역에 쓰인 카테고리 중 기본 목록에 없는 것 (고정/변동 따로) (UR-41)
// ※ 따로 저장하지 않고 내역에서 찾으므로 다른 기기에도 자동으로 따라감
function customCategories(fixed) {
  const builtIn = (fixed ? FIXED_CATEGORIES : VARIABLE_CATEGORIES).concat([CUSTOM_CATEGORY, EXTRA_CATEGORY, CARD_PAYMENT_CATEGORY]);
  const found = money.filter((m) => !!m.fixed === fixed && m.category && !builtIn.includes(m.category))
                     .map((m) => m.category);
  return [...new Set(found)];
}

// 카테고리 select 채우기: 맨 앞 "카테고리" 안내(고를 수 없음) + 고정 또는 변동 목록
// + 직접 넣은 카테고리 + 맨 끝 "기타 (직접 입력)" (UR-40·41)
function fillCategoryOptions() {
  categoryOptionsInto(document.getElementById("moneyCategory"), moneyForm.fixed, "");
}

// select 하나에 카테고리 목록 넣기 (추가 폼·수정 상자 같이 씀)
// current: 지금 줄의 카테고리. 목록에 없으면(예: 부대비용, 예전 카테고리) 맨 앞에 넣어 그대로 고를 수 있게
function categoryOptionsInto(select, fixed, current) {
  select.innerHTML = "";
  const guide = new Option("카테고리", "");
  guide.disabled = true;
  select.appendChild(guide);
  const list = (fixed ? FIXED_CATEGORIES : VARIABLE_CATEGORIES).concat(customCategories(fixed));
  if (current && current !== CUSTOM_CATEGORY && !list.includes(current)) list.unshift(current);
  list.forEach((category) => select.appendChild(new Option(category, category)));
  select.appendChild(new Option("기타 (직접 입력)", CUSTOM_CATEGORY));
}

// [기타]에 쓴 이름 정리: 앞뒤·겹친 빈칸 없애기. 비었으면 "기타"
// 이미 있는 카테고리 이름이면 그 이름 그대로 → 새로 늘어나지 않음 (UR-42)
function cleanCategory(text) {
  return text.trim().replace(/\s+/g, " ") || CUSTOM_CATEGORY;
}

// select 값을 moneyForm에 맞추고, 카테고리를 골랐을 때만 내용·금액 칸 열기
function updateMoneyForm() {
  document.getElementById("moneyIo").value = moneyForm.io;
  document.getElementById("moneyFixed").value = moneyForm.fixed ? "fixed" : "variable";
  document.getElementById("moneyCategory").value = moneyForm.category;
  document.getElementById("moneyPay").value = moneyForm.pay;
  const isCard = moneyForm.io === "card";   // 카드 납입: 변동/고정·카테고리·결제수단 없이 내용·금액·날짜만 (UR-49)
  document.getElementById("moneyFixed").hidden = isCard;
  document.getElementById("moneyCategory").hidden = isCard;
  document.getElementById("moneyPay").hidden = moneyForm.io !== "out";   // 지출에만 결제수단
  document.getElementById("moneyCustomRow").hidden = isCard || moneyForm.category !== CUSTOM_CATEGORY;   // [기타]만 직접 입력
  document.getElementById("moneyCardNote").hidden = !isCard;
  document.getElementById("moneyName").placeholder = isCard ? "카드 이름 (예: 신한카드)" : "내용 (예: 점심)";
  const ready = isCard || !!moneyForm.category;
  document.getElementById("moneyName").disabled = !ready;
  document.getElementById("moneyAmount").disabled = !ready;
}

// 줄의 형광펜 색 클래스: 카드 납입 = 회색 (UR-49), 수입 = 세이지, 지출은 고정 = 보라 / 변동 = 노랑 (UR-45)
function rowColor(m) {
  if (isCardPayment(m)) return "card-pay";
  if (m.io === "in") return "income";
  return m.fixed ? "fixed" : "variable";
}

// 내역 한 줄: [이름 / 카테고리·고정·지출·매달 자동] [−₩9,500] [✕]
// 줄을 누르면 수정 상자로 바뀜 (할일 수정처럼, UR-42)
function createMoneyRow(m) {
  if (m.id === moneyEditingId) return createMoneyEditBox(m);
  const row = el("div", "m-row " + rowColor(m));
  row.title = "눌러서 고치기";
  row.addEventListener("click", () => { moneyEditingId = m.id; renderMoney(); });
  const textBox = el("span", "m-row-text");
  const extraTitle = m.extra_item_id ? extraTitleOf(m.extra_item_id) : "";
  const isCard = isCardPayment(m);
  const meta = isCard ? `${CARD_PAYMENT_CATEGORY} · 합계에 안 들어감` : `${m.category} · ${m.fixed ? "고정" : "변동"} ${m.io === "in" ? "수입" : "지출"}` +
               (m.pay ? ` · ${payLabel(m.pay)}` : "") +
               (m.recurring_id ? " · 매달 자동" : "") + (extraTitle ? ` · ${extraTitle}` : "");
  textBox.append(el("span", "m-name", m.name || m.category), el("span", "m-meta", meta));

  const amount = el("span", "m-amount " + flowOf(m), (isCard ? "" : m.io === "in" ? "+" : "−") + won(m.amount));   // 납입은 부호 없이
  const del = el("button", "m-del", "✕");
  del.type = "button";
  del.title = "지우기";
  del.addEventListener("click", (event) => {
    event.stopPropagation();   // 줄 누르기(수정)로 번지지 않게
    deleteMoney(m.id);
  });
  row.append(textBox, amount, del);
  return row;
}

// 수정 상자: 추가 폼과 같은 칸 (지출/수입 · 변동/고정 · 카테고리 · 결제수단 / 기타 이름 / 내용·금액 / 날짜) + 저장·취소 (UR-42)
function createMoneyEditBox(m) {
  const box = el("div", "m-edit edit-box " + rowColor(m));
  const draft = {
    io: flowOf(m), fixed: !!m.fixed,
    category: isCardPayment(m) ? "" : m.category,        // 카드 납입을 지출로 바꾸면 카테고리를 새로 고르게
    pay: m.io === "out" && !isCardPayment(m) ? (m.pay || "") : PAY_METHODS[0],
  };

  // ① select 4개
  const selects = el("div", "money-form-row money-selects");
  const ioSelect = document.createElement("select");
  ioSelect.append(new Option("지출", "out"), new Option("수입", "in"), new Option("카드 납입", "card"));
  const fixedSelect = document.createElement("select");
  fixedSelect.append(new Option("변동", "variable"), new Option("고정", "fixed"));
  const categorySelect = document.createElement("select");
  const paySelect = document.createElement("select");
  payOptionsInto(paySelect, draft.pay);
  ioSelect.className = "m-io"; fixedSelect.className = "m-fixed";
  categorySelect.className = "m-category"; paySelect.className = "m-pay";
  selects.append(ioSelect, fixedSelect, categorySelect, paySelect);

  // ② [기타]를 고르면 보이는 이름 칸
  const customRow = el("div", "money-form-row");
  const customInput = document.createElement("input");
  customInput.type = "text";
  customInput.maxLength = 12;
  customInput.placeholder = "카테고리 직접 입력";
  customInput.className = "m-custom";
  customRow.appendChild(customInput);

  // ③ 내용 · 금액, ④ 날짜
  const nameRow = el("div", "money-form-row");
  const nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.maxLength = 50;
  nameInput.placeholder = "내용";
  nameInput.value = m.name;
  nameInput.className = "m-edit-name";
  const amountInput = document.createElement("input");
  amountInput.type = "text";
  amountInput.inputMode = "numeric";
  amountInput.className = "num m-edit-amount";
  amountInput.value = m.amount.toLocaleString("ko-KR");
  nameRow.append(nameInput, amountInput);
  const dateInput = document.createElement("input");
  dateInput.type = "date";
  dateInput.value = m.date;

  // 고른 값에 맞춰 칸 보이기·숨기기
  function sync() {
    ioSelect.value = draft.io;
    fixedSelect.value = draft.fixed ? "fixed" : "variable";
    categorySelect.value = draft.category;
    paySelect.value = draft.pay;
    const isCard = draft.io === "card";                 // 카드 납입은 내용·금액·날짜만 (UR-49)
    fixedSelect.hidden = isCard;
    categorySelect.hidden = isCard;
    paySelect.hidden = draft.io !== "out";              // 지출에만 결제수단
    customRow.hidden = isCard || draft.category !== CUSTOM_CATEGORY;
  }
  categoryOptionsInto(categorySelect, draft.fixed, draft.category);
  ioSelect.addEventListener("change", () => { draft.io = ioSelect.value; sync(); });
  fixedSelect.addEventListener("change", () => {
    draft.fixed = fixedSelect.value === "fixed";
    draft.category = "";                                // 목록이 바뀌므로 다시 고르기
    categoryOptionsInto(categorySelect, draft.fixed, "");
    sync();
  });
  categorySelect.addEventListener("change", () => {
    draft.category = categorySelect.value;
    sync();
    if (draft.category === CUSTOM_CATEGORY) customInput.focus();
  });
  paySelect.addEventListener("change", () => { draft.pay = paySelect.value; });
  sync();

  // 저장 / 취소 / 지우기
  const btns = el("div", "detail-btns");
  const saveBtn = el("button", "save-btn", "저장");
  saveBtn.type = "button";
  saveBtn.addEventListener("click", () => {
    const amount = parseAmount(amountInput.value);
    const isCard = draft.io === "card";
    if (!isCard && !draft.category) { alert("카테고리를 골라 주세요."); return; }
    if (!amount) { alert("금액을 숫자로 적어 주세요."); amountInput.focus(); return; }
    if (!parseDateKey(dateInput.value)) { alert("날짜를 골라 주세요."); return; }
    updateMoney(m.id, {
      io: isCard ? "out" : draft.io, fixed: isCard ? false : draft.fixed,
      category: isCard ? CARD_PAYMENT_CATEGORY : draft.category === CUSTOM_CATEGORY ? cleanCategory(customInput.value) : draft.category,
      pay: draft.io === "out" ? draft.pay : "",
      name: nameInput.value.trim(), amount: amount, date: dateInput.value,
    });
  });
  const cancelBtn = el("button", "", "취소");
  cancelBtn.type = "button";
  cancelBtn.addEventListener("click", () => { moneyEditingId = null; renderMoney(); });
  const delBtn = el("button", "del-btn", "지우기");
  delBtn.type = "button";
  delBtn.addEventListener("click", () => deleteMoney(m.id));
  btns.append(saveBtn, cancelBtn, delBtn);

  const dateRow = el("div", "money-form-row");
  dateRow.appendChild(dateInput);
  box.append(selects, customRow, nameRow, dateRow, btns);
  return box;
}

// [수정 저장] 내역 한 줄 고치기 → 수정 상자 닫기
function updateMoney(id, changes) {
  const row = money.find((m) => m.id === id);
  if (!row) return;
  Object.assign(row, changes);
  moneyEditingId = null;
  // 다른 달로 옮겼으면 그 달로 따라가기 (고친 줄이 바로 보이게)
  const moved = parseDateKey(row.date);
  if (moved && !row.date.startsWith(viewMonthKey())) { viewYear = moved.getFullYear(); viewMonth = moved.getMonth(); }
  refresh();
}

// [추가] 내역 한 줄
function addMoney(event) {
  event.preventDefault();
  const nameInput = document.getElementById("moneyName");
  const amountInput = document.getElementById("moneyAmount");
  const date = document.getElementById("moneyDate").value;
  const amount = parseAmount(amountInput.value);
  const isCard = moneyForm.io === "card";   // 카드 납입 기록 (UR-49)
  if (!isCard && !moneyForm.category) { alert("카테고리를 먼저 골라 주세요."); return; }
  if (!parseDateKey(date)) { alert("날짜를 골라 주세요."); return; }
  if (!amount) { alert("금액을 숫자로 적어 주세요."); amountInput.focus(); return; }

  money.push({
    id: newId(), date: date, io: isCard ? "out" : moneyForm.io, fixed: isCard ? false : moneyForm.fixed,
    // [기타]면 직접 입력한 이름을 카테고리로 (비어 있으면 "기타")
    category: isCard ? CARD_PAYMENT_CATEGORY : moneyForm.category === CUSTOM_CATEGORY
      ? cleanCategory(document.getElementById("moneyCustom").value) : moneyForm.category,
    name: nameInput.value.trim(), amount: amount,
    pay: moneyForm.io === "out" ? moneyForm.pay : "",   // 지출만 결제수단 기억
    recurring_id: null, extra_item_id: null,
  });
  nameInput.value = "";
  amountInput.value = "";
  // 직접 넣은 카테고리는 바로 목록에 추가하고 그것을 골라 둠 (다음 입력이 편하게)
  const customInput = document.getElementById("moneyCustom");
  if (!isCard && moneyForm.category === CUSTOM_CATEGORY && customInput.value.trim()) {
    moneyForm.category = cleanCategory(customInput.value);
    customInput.value = "";
    fillCategoryOptions();
    updateMoneyForm();
  }
  nameInput.focus();
  refresh();
}

// [지우기] 부대비용에서 온 줄이면 그 품목 체크도 풀기
function deleteMoney(id) {
  const row = money.find((m) => m.id === id);
  if (!row || !confirm(`"${row.name || row.category}" 내역을 지울까요?`)) return;
  if (row.extra_item_id) {
    const item = extraItems.find((it) => it.id === row.extra_item_id);
    if (item) item.checked = false;
  }
  money = money.filter((m) => m.id !== id);
  markDeleted("planner_money", id);   // [삭제]로 지운 줄만 서버에서도 지움 (UR-44)
  if (moneyEditingId === id) moneyEditingId = null;
  refresh();
}


// ===== 4) [주별·월별] =====
function renderMoneyStats(rows) {
  const box = document.getElementById("money-stats");
  box.innerHTML = "";

  // 주별: 일요일~토요일, 그 달 안의 날짜만
  box.appendChild(el("span", "m-section", "WEEKLY"));
  const table = el("div", "m-table");
  const head = el("div", "m-trow m-thead");
  head.append(el("span", "", "주"), el("span", "num", "지출"), el("span", "num", "수입"));
  table.appendChild(head);

  const lastDay = new Date(viewYear, viewMonth + 1, 0).getDate();
  let weekNo = 1;
  for (let day = 1; day <= lastDay; ) {
    const start = day;
    const weekday = new Date(viewYear, viewMonth, day).getDay();
    const end = Math.min(lastDay, day + (6 - weekday));          // 그 주 토요일 (또는 말일)
    const inWeek = rows.filter((m) => { const d = Number(m.date.slice(8)); return d >= start && d <= end; });
    const row = el("div", "m-trow");
    const label = el("span", "", `${weekNo}주 `);
    label.appendChild(el("small", "", `${viewMonth + 1}/${start}~${end}`));
    row.append(label,
      el("span", "num out", won(sumAmount(inWeek.filter(isSpending)))),
      el("span", "num in", won(sumAmount(inWeek.filter((m) => m.io === "in")))));
    table.appendChild(row);
    day = end + 1;
    weekNo++;
  }
  box.appendChild(table);

  // 월별: 지출 카테고리 막대 (큰 순서)
  box.appendChild(el("span", "m-section", "MONTHLY · 지출 카테고리"));
  const outs = rows.filter(isSpending);
  const byCategory = {};
  outs.forEach((m) => { byCategory[m.category] = (byCategory[m.category] || 0) + m.amount; });
  const categories = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  const max = categories.length ? categories[0][1] : 1;
  categories.forEach(([name, amount]) => {
    const item = el("button", "m-cat");   // 누르면 그 카테고리의 이 달 내역 (UR-46)
    item.type = "button";
    item.title = `${name} 내역 보기`;
    item.addEventListener("click", () => openMoneyCategory(name));
    const line = el("div", "m-cat-line");
    line.append(el("span", "", name), el("span", "num", won(amount)));
    const bar = el("div", "m-bar");
    const fill = el("div", "m-bar-fill");
    fill.style.width = `${Math.max(3, (amount / max) * 100)}%`;
    bar.appendChild(fill);
    item.append(line, bar);
    box.appendChild(item);
  });
  if (!categories.length) box.appendChild(el("p", "empty-msg m-empty", "이 달 지출이 없어요."));

  // 결제수단별 지출 합계: 신용카드 / 체크카드 / 현금 / 계좌이체 (+ 고르지 않은 예전·자동 내역은 "미지정") (UR-37·49)
  box.appendChild(el("span", "m-section", "MONTHLY · 결제수단"));
  const payTable = el("div", "m-table");
  payTotals(outs).forEach(([pay, sum]) => {
    const row = el("div", "m-trow m-pay-row");
    row.append(el("span", "", pay), el("span", "num out", won(sum)));
    payTable.appendChild(row);
  });
  const allRow = el("div", "m-trow m-pay-row m-pay-all");   // 맨 아래: 전체 지출
  allRow.append(el("span", "", "전체 지출"), el("span", "num out", won(sumAmount(outs))));
  payTable.appendChild(allRow);
  // 이 달에 낸 카드값: 참고로만 보여 줌 (위 합계에는 안 들어감) (UR-49)
  const cardPayments = rows.filter(isCardPayment);
  if (cardPayments.length) {
    const cardRow = el("div", "m-trow m-pay-row m-pay-card");
    cardRow.append(el("span", "", `${CARD_PAYMENT_CATEGORY} (합계에 안 들어감)`), el("span", "num", won(sumAmount(cardPayments))));
    payTable.appendChild(cardRow);
  }
  box.appendChild(payTable);

  // 고정비 / 변동비 합계
  const foot = el("div", "m-fixed-foot");
  const fixedLabel = el("span", "m-legend fixed", "고정비 ");
  fixedLabel.appendChild(el("b", "num", won(sumAmount(outs.filter((m) => m.fixed)))));
  const varLabel = el("span", "m-legend variable", "변동비 ");
  varLabel.appendChild(el("b", "num", won(sumAmount(outs.filter((m) => !m.fixed)))));
  foot.append(fixedLabel, varLabel);
  box.appendChild(foot);
}

// ===== 4-1) 지출 카테고리 하나의 이 달 내역 (UR-46) =====
// [주별·월별]에서 카테고리를 누르면 주소를 #money/카테고리 로 바꿈
// → handleRoute()(js/calendar.js)가 이 화면을 열고, 브라우저·휴대폰 뒤로가기로도 돌아올 수 있음
function openMoneyCategory(name) {
  moneyScrollY = window.scrollY;
  location.hash = "money/" + encodeURIComponent(name);
}

// [내역]에서 부대비용 줄을 누르면 주소를 #money/부대비용/묶음번호 로 바꿈 (UR-47)
function openMoneyExtra(extraId) {
  moneyScrollY = window.scrollY;
  location.hash = `money/${encodeURIComponent(EXTRA_CATEGORY)}/${extraId}`;
}

// 주소에서 읽은 카테고리(+ 부대비용 묶음 번호) 기억하기 ("" = 보통 가계부 화면). 카테고리 화면에서 돌아온 것이면 true
// 카테고리 이름 속 "/"는 주소에서 %2F로 바뀌므로, 그냥 "/"는 묶음 번호 앞에만 있음
function setMoneyCategory(encodedPath) {
  const [encodedName, extraId = ""] = encodedPath.split("/");
  let name = "";
  try { name = decodeURIComponent(encodedName); } catch (e) { name = ""; }   // 잘못된 주소면 보통 가계부로
  const isBack = !!moneyCategoryName && !name;
  if (name !== moneyCategoryName || extraId !== moneyExtraId) moneyEditingId = null;   // 화면이 바뀌면 열어 둔 수정 상자 닫기
  if (name) moneyTab = extraId ? "list" : "stats";         // 돌아가면 [내역] 또는 [주별·월별]
  moneyCategoryName = name;
  moneyExtraId = name ? extraId : "";
  return isBack;
}

// 부대비용 묶음 화면도 같은 모양: 이름 자리에 묶음 제목, 그 묶음의 품목만 (UR-47)
// 화면: [‹ 주별·월별] 또는 [‹ 내역] / 이름 + 합계 / 건수·비율·결제수단별 합계 / 날짜별 내역 줄 (누르면 수정)
function renderMoneyCategory(rows) {
  const box = document.getElementById("money-category");
  box.innerHTML = "";
  const outs = rows.filter(isSpending);
  const extra = extras.find((x) => String(x.id) === moneyExtraId);
  const mine = moneyExtraId
    ? outs.filter((m) => extra && extraOfRow(m) === extra)
    : outs.filter((m) => m.category === moneyCategoryName);
  const sum = sumAmount(mine);

  const back = moneyChip(moneyExtraId ? "‹ 내역" : "‹ 주별·월별", false, () => { location.hash = "money"; });
  back.classList.add("m-cat-back");
  box.appendChild(back);

  const head = el("div", "m-cat-head");
  const title = el("h3", "m-cat-name", extra ? extra.title : moneyCategoryName);
  if (extra) title.prepend(folderIcon());   // 부대비용 묶음이면 [내역] 줄과 같은 폴더 아이콘
  head.append(title, el("span", "num out m-cat-sum", won(sum)));
  box.appendChild(head);

  if (!mine.length) {
    box.appendChild(el("p", "empty-msg m-empty", `${viewMonth + 1}월에는 이 ${moneyExtraId ? "부대비용" : "카테고리"} 지출이 없어요.`));
    return;
  }

  // 예: "3건 · 전체 지출의 24%" / "카드 ₩30,000 · 현금 ₩5,000" (쓴 결제수단만)
  const info = el("p", "m-cat-info", `${moneyExtraId ? EXTRA_CATEGORY + " · " : ""}${mine.length}건 · 전체 지출의 ${Math.round((sum / sumAmount(outs)) * 100)}%`);
  const pays = payTotals(mine).filter(([, paySum]) => paySum > 0);
  info.append(document.createElement("br"), pays.map(([pay, paySum]) => `${pay} ${won(paySum)}`).join(" · "));
  box.appendChild(info);

  const list = el("div");
  appendRowsByDate(list, mine);
  box.appendChild(list);
}


// ===== 5) [부대비용] 제목 + 품목 체크리스트 =====
function extraTitleOf(itemId) {
  const item = extraItems.find((it) => it.id === itemId);
  const extra = item && extras.find((x) => x.id === item.extra_id);
  return extra ? extra.title : "";
}

function renderExtras() {
  const box = document.getElementById("extraCards");
  box.innerHTML = "";
  // 새 부대비용 폼의 날짜 기본값
  const dateInput = document.getElementById("extraDate");
  if (!dateInput.value) dateInput.value = selectedKey || toDateKey(new Date());

  [...extras].sort((a, b) => (a.date < b.date ? 1 : -1)).forEach((extra) => box.appendChild(createExtraCard(extra)));
  if (!extras.length) box.appendChild(el("p", "empty-msg m-empty", "아직 부대비용이 없어요. 아래에서 제목을 써서 만들어 보세요."));
}

function createExtraCard(extra) {
  const items = extraItems.filter((it) => it.extra_id === extra.id);
  const paid = items.filter((it) => it.checked);
  const card = el("div", "extra-card");

  // 제목 줄: 제목 · 날짜 · 결제 2/4 · ✕
  const head = el("div", "extra-head");
  head.appendChild(el("span", "extra-title", extra.title));
  head.appendChild(el("span", "extra-progress", `${dateLabel(extra.date)} · 결제 ${paid.length}/${items.length}`));
  const del = el("button", "m-del", "✕");
  del.type = "button";
  del.title = "부대비용 지우기";
  del.addEventListener("click", () => deleteExtra(extra.id));
  head.appendChild(del);
  card.appendChild(head);

  // 품목: [□ 체크] 이름 비용 ✕ — 이름·비용은 바로 눌러 고치는 칸 (UR-43)
  items.forEach((item) => {
    const row = el("div", "extra-item" + (item.checked ? " checked" : ""));
    const check = el("button", "extra-check", item.checked ? "✓" : "");
    check.type = "button";
    check.title = item.checked ? "결제 취소" : "결제했어요 (그날 지출로 추가)";
    check.addEventListener("click", () => toggleExtraItem(item.id));
    const remove = el("button", "m-del", "✕");
    remove.type = "button";
    remove.title = "품목 지우기";
    remove.addEventListener("click", () => deleteExtraItem(item.id));
    // 이름 칸: 누르면 바로 고치기, 다른 곳을 누르거나 Enter면 저장
    const nameEdit = el("input", "extra-name");
    nameEdit.value = item.name;
    nameEdit.maxLength = 40;
    nameEdit.title = "눌러서 이름 고치기";
    nameEdit.addEventListener("change", () => updateExtraItem(item.id, { name: nameEdit.value.trim() }));
    // 비용 칸: 누르면 숫자 전체가 선택돼서 그냥 지우고 새로 쓰면 됨
    const costEdit = el("input", "num extra-cost");
    costEdit.value = item.cost.toLocaleString("ko-KR");
    costEdit.inputMode = "numeric";
    costEdit.title = "눌러서 금액 고치기";
    costEdit.addEventListener("focus", () => costEdit.select());
    costEdit.addEventListener("change", () => updateExtraItem(item.id, { cost: parseAmount(costEdit.value) }));
    [nameEdit, costEdit].forEach((input) => input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); input.blur(); }   // Enter = 저장
    }));
    row.append(check, nameEdit, costEdit, remove);
    card.appendChild(row);
  });

  // 품목 추가 줄
  const add = el("form", "extra-add");
  const nameInput = el("input");
  nameInput.placeholder = "품목";
  nameInput.maxLength = 40;
  const costInput = el("input", "num");
  costInput.placeholder = "비용";
  costInput.inputMode = "numeric";
  const addBtn = el("button", "m-add-btn", "+");
  addBtn.type = "submit";
  addBtn.title = "품목 추가";
  add.append(nameInput, costInput, addBtn);
  add.addEventListener("submit", (e) => {
    e.preventDefault();
    addExtraItem(extra.id, nameInput.value.trim(), parseAmount(costInput.value));
  });
  card.appendChild(add);

  // 합계 줄
  const foot = el("div", "extra-foot");
  foot.appendChild(el("span", "", `결제 완료 ${won(sumCost(paid))}`));
  const total = el("span", "", "합계 ");
  total.appendChild(el("b", "num", won(sumCost(items))));
  foot.appendChild(total);
  card.appendChild(foot);
  return card;
}

function sumCost(items) {
  return items.reduce((total, it) => total + it.cost, 0);
}

// 새 부대비용 묶음
function addExtra(event) {
  event.preventDefault();
  const titleInput = document.getElementById("extraTitle");
  const date = document.getElementById("extraDate").value;
  const title = titleInput.value.trim();
  if (!title) { titleInput.focus(); return; }
  if (!parseDateKey(date)) { alert("결제할 날짜를 골라 주세요."); return; }
  extras.push({ id: newId(), title: title, date: date });
  titleInput.value = "";
  refresh();
}

function addExtraItem(extraId, name, cost) {
  if (!name) { alert("품목 이름을 적어 주세요."); return; }
  extraItems.push({ id: newId(), extra_id: extraId, name: name, cost: cost, checked: false });
  refresh();
}

// 품목 이름·비용 고치기. 이미 결제(체크)한 품목이면 내역의 그 지출도 같이 고침 (UR-43)
function updateExtraItem(itemId, changes) {
  const item = extraItems.find((it) => it.id === itemId);
  if (!item) return;
  if ("name" in changes && !changes.name) { refresh(); return; }   // 이름을 비우면 원래대로
  Object.assign(item, changes);
  const spent = money.find((m) => m.extra_item_id === itemId);
  if (spent) { spent.name = item.name; spent.amount = item.cost; }
  refresh();
}

// 체크하면 그 묶음 날짜의 변동 지출로 추가, 체크를 풀면 그 지출도 지움 (PRD F-27)
function toggleExtraItem(itemId) {
  const item = extraItems.find((it) => it.id === itemId);
  const extra = item && extras.find((x) => x.id === item.extra_id);
  if (!extra) return;
  item.checked = !item.checked;
  markDeleted("planner_money", money.filter((m) => m.extra_item_id === item.id).map((m) => m.id));
  money = money.filter((m) => m.extra_item_id !== item.id);
  if (item.checked) {
    money.push({
      id: newId(), date: extra.date, io: "out", fixed: false, category: EXTRA_CATEGORY,
      name: item.name, amount: item.cost, recurring_id: null, extra_item_id: item.id,
    });
  }
  refresh();
}

function deleteExtraItem(itemId) {
  const item = extraItems.find((it) => it.id === itemId);
  if (!item || !confirm(`"${item.name}" 품목을 지울까요?${item.checked ? " (내역의 지출도 지워져요)" : ""}`)) return;
  markDeleted("planner_extra_items", itemId);
  markDeleted("planner_money", money.filter((m) => m.extra_item_id === itemId).map((m) => m.id));
  extraItems = extraItems.filter((it) => it.id !== itemId);
  money = money.filter((m) => m.extra_item_id !== itemId);
  refresh();
}

function deleteExtra(extraId) {
  const extra = extras.find((x) => x.id === extraId);
  if (!extra || !confirm(`"${extra.title}" 부대비용을 지울까요? (품목과 결제한 지출도 함께 지워져요)`)) return;
  const itemIds = extraItems.filter((it) => it.extra_id === extraId).map((it) => it.id);
  markDeleted("planner_extras", extraId);
  markDeleted("planner_extra_items", itemIds);
  markDeleted("planner_money", money.filter((m) => itemIds.includes(m.extra_item_id)).map((m) => m.id));
  extraItems = extraItems.filter((it) => it.extra_id !== extraId);
  money = money.filter((m) => !itemIds.includes(m.extra_item_id));
  extras = extras.filter((x) => x.id !== extraId);
  refresh();
}


// ===== 6) [매달 자동] 고정비 규칙 =====
function renderRecurring() {
  // 빠른 입력 칩: 월세·관리비·통신비·보험·적금
  const presets = document.getElementById("recurringPresets");
  presets.innerHTML = "";
  RECURRING_PRESETS.forEach(([name, category]) => {
    presets.appendChild(moneyChip(name, false, () => {
      document.getElementById("recurringName").value = name;
      document.getElementById("recurringCategory").value = category;
      document.getElementById("recurringAmount").focus();
    }));
  });

  // 카테고리 선택칸 (처음 한 번만 채움)
  const select = document.getElementById("recurringCategory");
  if (!select.options.length) {
    MONEY_CATEGORIES.forEach((category) => select.appendChild(new Option(category, category)));
  }

  const list = document.getElementById("recurringRows");
  list.innerHTML = "";
  [...recurring].sort((a, b) => a.day - b.day).forEach((rule) => {
    const row = el("div", "m-row fixed");
    const textBox = el("span", "m-row-text");
    textBox.append(el("span", "m-name", rule.name), el("span", "m-meta", `${rule.category} · 매달 ${rule.day}일`));
    const del = el("button", "m-del", "✕");
    del.type = "button";
    del.title = "규칙 지우기";
    del.addEventListener("click", () => deleteRecurring(rule.id));
    row.append(textBox, el("span", "m-amount out", "−" + won(rule.amount)), del);
    list.appendChild(row);
  });
  if (!recurring.length) list.appendChild(el("p", "empty-msg m-empty", "규칙이 없어요. 위 칩을 눌러 빠르게 넣어 보세요."));
}

function addRecurring(event) {
  event.preventDefault();
  const name = document.getElementById("recurringName").value.trim();
  const category = document.getElementById("recurringCategory").value;
  const day = Math.min(31, Math.max(1, parseInt(document.getElementById("recurringDay").value, 10) || 1));
  const amount = parseAmount(document.getElementById("recurringAmount").value);
  if (!name || !amount) { alert("이름과 금액을 적어 주세요."); return; }
  recurring.push({ id: newId(), name: name, category: category, amount: amount, day: day, last_month: "" });
  document.getElementById("recurringName").value = "";
  document.getElementById("recurringAmount").value = "";
  applyRecurring();     // 이번 달 것부터 바로 들어감
  refresh();
}

// 규칙만 지움 (이미 들어간 내역은 남김 → 지우려면 [내역]에서 ✕)
function deleteRecurring(id) {
  const rule = recurring.find((r) => r.id === id);
  if (!rule || !confirm(`"${rule.name}" 매달 자동을 멈출까요? (이미 들어간 내역은 남아요)`)) return;
  recurring = recurring.filter((r) => r.id !== id);
  markDeleted("planner_recurring", id);
  refresh();
}

// 이번 달에 아직 안 넣은 규칙을 고정 지출로 추가 (앱을 열 때 한 번)
// ※ 번호를 규칙+달로 정해서(같은 달이면 같은 번호) 두 기기에서 동시에 넣어도 한 줄만 남음
// ※ last_month 에 넣은 달을 적어 두어, 내역에서 지운 줄이 다시 생기지 않음
function applyRecurring() {
  const now = new Date();
  const monthKey = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  let changed = false;

  recurring.forEach((rule) => {
    if (rule.last_month === monthKey) return;
    const id = rule.id * 1000 + (now.getFullYear() % 10) * 12 + now.getMonth();
    if (!money.some((m) => m.id === id)) {
      money.push({
        id: id, date: `${monthKey}-${pad(Math.min(rule.day, lastDay))}`, io: "out", fixed: true,
        category: rule.category, name: rule.name, amount: rule.amount, recurring_id: rule.id, extra_item_id: null,
      });
    }
    rule.last_month = monthKey;
    changed = true;
  });
  if (changed) saveMoney();
}
