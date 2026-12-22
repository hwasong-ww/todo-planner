/*
  캘린더형 할일 앱 - 일기 번역 (translate.js)
  하는 일: 일기 읽기 화면에 번역 칩 [日本] [EN] │ [한줄] [전체] 과 번역문 그리기, DeepL 번역 요청
    - 한줄: 줄마다 아래에 ㄴ 화살표 → 누르면 그 줄만 번역해서 화살표 옆에 표시
    - 전체: 위에 한글 전체, 아래에 [전체 번역] 버튼 → 번역문 전체
    - 번역한 뒤 한글을 고치면 번역문을 흐리게 보여 주고, 화살표·버튼을 다시 누르면 새로 번역
  번역 요청: Vercel 서버 함수 api/translate.js → DeepL (키는 Vercel 환경 변수에만 있음, 이 파일에는 없음)
  고른 언어·방식은 이 기기에 기억 (PRD 미결 13 → 기억하기로)
*/

// ===== 1) 설정 =====
const TRANS_PREF_KEY = "plannerTransPref";
const TRANS_LANGS = {
  ja: { chip: "日本", name: "日本語" },
  en: { chip: "EN", name: "English" },
};
// ㄴ 화살표 모양 (디자인 결정, CLAUDE.md 10절)
const ARROW_PATH = "M6 4v11h12M14 11l4 4-4 4";
let transPref = readJson(TRANS_PREF_KEY, { lang: "ja", mode: "line" });   // { lang: "ja"|"en", mode: "line"|"full" }
let transPending = "";   // 번역 중인 것 ("line:3" 또는 "full") → 화살표를 흐리게

// 칩 하나 만들기 (고른 칩은 잉크색 바탕: css/day.css .trans-chip[aria-pressed="true"])
function makeChip(label, pressed, onClick) {
  const chip = document.createElement("button");
  chip.type = "button";
  chip.className = "trans-chip";
  chip.textContent = label;
  chip.setAttribute("aria-pressed", pressed ? "true" : "false");
  chip.addEventListener("click", onClick);
  return chip;
}

// 고른 언어·방식 바꾸기
function setTransPref(changes) {
  Object.assign(transPref, changes);
  localStorage.setItem(TRANS_PREF_KEY, JSON.stringify(transPref));
  renderDiary();
}


// ===== 2) 화면 그리기 =====
function renderTranslation(entry) {
  // 칩 줄: [日本] [EN] │ [한줄] [전체] (라벨·설명 없음)
  transChips.innerHTML = "";
  const bar = document.createElement("span");
  bar.className = "trans-divider";
  bar.textContent = "│";
  transChips.append(
    makeChip(TRANS_LANGS.ja.chip, transPref.lang === "ja", () => setTransPref({ lang: "ja" })),
    makeChip(TRANS_LANGS.en.chip, transPref.lang === "en", () => setTransPref({ lang: "en" })),
    bar,
    makeChip("한줄", transPref.mode === "line", () => setTransPref({ mode: "line" })),
    makeChip("전체", transPref.mode === "full", () => setTransPref({ mode: "full" })),
  );

  diaryRead.innerHTML = "";
  if (transPref.mode === "line") renderLineMode(entry);
  else renderFullMode(entry);
}

// ㄴ 화살표 버튼
function makeArrowButton(title, onClick, busy) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "trans-arrow" + (busy ? " busy" : "");
  button.title = title;
  button.setAttribute("aria-label", title);
  // 아이콘(svg)은 고정된 모양이라 innerHTML 사용 (사용자 입력 아님)
  button.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ARROW_PATH}"></path></svg>`;
  button.addEventListener("click", (e) => {
    e.stopPropagation();          // 읽기 화면 누름(= 쓰기로 바꾸기)으로 번지지 않게
    if (!busy) onClick();
  });
  return button;
}

// [한줄] 줄마다: 한글 줄 + 아래에 ㄴ 화살표(+ 번역문)
function renderLineMode(entry) {
  const lang = transPref.lang;
  entry.lines.forEach((line, i) => {
    const row = document.createElement("div");
    row.className = "diary-line";

    const ko = document.createElement("div");
    ko.className = "line-ko";
    ko.textContent = line.ko || "\u00a0";    // 빈 줄도 한 줄 높이 유지
    row.appendChild(ko);

    if (line.ko.trim()) {
      const trans = document.createElement("div");
      trans.className = "line-trans";
      const translated = line[lang];
      const stale = translated && line[lang + "Src"] !== line.ko;   // 번역한 뒤 한글을 고침
      trans.appendChild(makeArrowButton(
        stale ? "고친 줄 다시 번역" : `이 줄 ${TRANS_LANGS[lang].name} 번역`,
        () => translateLine(i),
        transPending === `line:${i}`,
      ));
      if (translated) {
        const text = document.createElement("span");
        text.className = "trans-text" + (stale ? " stale" : "");
        text.textContent = translated;
        if (stale) text.title = "한글을 고쳤어요. 화살표를 누르면 다시 번역합니다.";
        trans.appendChild(text);
      }
      row.appendChild(trans);
    }
    diaryRead.appendChild(row);
  });
}

// [전체] 위에 한글 전체, 아래에 번역 전체
function renderFullMode(entry) {
  const lang = transPref.lang;
  const text = diaryText(entry);

  const ko = document.createElement("div");
  ko.className = "full-ko";
  ko.textContent = text;
  diaryRead.appendChild(ko);

  const done = entry.full && entry.full[lang];
  const stale = done && done.src !== text;
  if (!done || stale) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "full-btn";
    const busy = transPending === "full";
    button.textContent = busy ? "번역 중…" : `${stale ? "다시 " : ""}전체 ${TRANS_LANGS[lang].name} 번역`;
    button.disabled = busy;
    button.addEventListener("click", (e) => { e.stopPropagation(); translateFull(); });
    diaryRead.appendChild(button);
  }
  if (done) {
    const trans = document.createElement("div");
    trans.className = "full-trans" + (stale ? " stale" : "");
    trans.textContent = done.text;
    diaryRead.appendChild(trans);
  }
}


// ===== 3) 번역 요청 =====

// 서버 함수에 여러 줄을 한 번에 보내고, 같은 순서의 번역문 배열을 받음
async function translateTexts(texts, lang) {
  if (location.protocol === "file:") throw new Error("번역은 Vercel 주소로 열었을 때 쓸 수 있어요.");
  if (!currentUserId()) throw new Error("번역은 로그인한 뒤에 쓸 수 있어요.");
  const token = await getAccessToken();
  const response = await fetch(TRANSLATE_API, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ texts: texts, target: lang }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || `번역 실패 (${response.status})`);
  return result.translations;
}

// 번역 중 표시를 바꾸고 다시 그리기 (쓰는 중이면 입력칸은 건드리지 않음)
function setTransPending(value) {
  transPending = value;
  if (!diaryEditing) renderDiary();
}

// 오류는 일기 아래 상태 글자에 잠깐 보여 줌
function showTransError(error) {
  diaryStatus.textContent = error.message;
}

// [한줄] 그 줄만 번역
async function translateLine(index) {
  const key = selectedKey;
  const lang = transPref.lang;
  const ko = getDiary(key).lines[index].ko;
  setTransPending(`line:${index}`);
  try {
    const [translated] = await translateTexts([ko], lang);
    const line = getDiary(key) && getDiary(key).lines[index];
    if (line && line.ko === ko) {              // 기다리는 사이에 그 줄을 고치지 않았으면 저장
      line[lang] = translated;
      line[lang + "Src"] = ko;
      saveDiary();
    }
  } catch (e) {
    setTransPending("");
    showTransError(e);     // 다시 그린 뒤에 오류 글자 보여 주기
    return;
  }
  setTransPending("");
}

// [전체] 빈 줄을 뺀 줄들을 한 번에 보내고, 줄 모양 그대로 다시 이어 붙임
async function translateFull() {
  const key = selectedKey;
  const lang = transPref.lang;
  const text = diaryText(getDiary(key));
  const lines = text.split("\n");
  const filled = lines.filter((line) => line.trim());
  setTransPending("full");
  try {
    const translated = await translateTexts(filled, lang);
    let next = 0;
    const joined = lines.map((line) => (line.trim() ? translated[next++] : "")).join("\n");
    const entry = getDiary(key);
    if (entry && diaryText(entry) === text) {
      entry.full = Object.assign({}, entry.full, { [lang]: { text: joined, src: text } });
      saveDiary();
    }
  } catch (e) {
    setTransPending("");
    showTransError(e);     // 다시 그린 뒤에 오류 글자 보여 주기
    return;
  }
  setTransPending("");
}
