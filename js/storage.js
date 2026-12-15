/*
  캘린더형 할일 앱 - 데이터 저장 (storage.js)
  하는 일: localStorage에 할일 데이터를 읽고 쓰기
  데이터 모양: { "2026-12-09": [ { id, text, time, color, memo, done } ] }
  일기 모양:   { "2026-12-09": { title, body, updatedAt } }  (키 calendarDiary, 할일과 따로)
  수정 예: 저장 방식을 바꾸려면 이 파일만 고치면 됩니다.
*/

// ===== 1) 데이터 저장/불러오기 =====

// localStorage에서 불러오기 (없거나 깨졌으면 빈 객체)
function loadData() {
  try {
    data = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch (e) {
    data = {};
  }
}

// localStorage에 저장하기 (할일이 0개인 날짜는 지워서 깔끔하게)
function saveData() {
  for (const key in data) {
    if (data[key].length === 0) delete data[key];
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// 그 날짜의 할일 배열 가져오기 (없으면 빈 배열)
function getTodos(key) {
  return data[key] || [];
}

// 겹치지 않는 고유번호 만들기 (빠르게 두 번 추가해도 다른 번호가 되도록)
let lastId = 0;
function newId() {
  lastId = Math.max(Date.now(), lastId + 1);
  return lastId;
}




// ===== 2) 일기 저장/불러오기 (할일과 다른 이름 DIARY_KEY 로 저장) =====

// localStorage에서 일기 불러오기 (없거나 깨졌으면 빈 객체)
function loadDiary() {
  try {
    diary = JSON.parse(localStorage.getItem(DIARY_KEY)) || {};
  } catch (e) {
    diary = {};
  }
}

// localStorage에 일기 저장하기 (제목·본문이 모두 빈 날짜는 지움)
function saveDiary() {
  for (const key in diary) {
    if (!diary[key].title && !diary[key].body) delete diary[key];
  }
  localStorage.setItem(DIARY_KEY, JSON.stringify(diary));
}

// 그 날짜의 일기 가져오기 (없으면 null)
function getDiary(key) {
  return diary[key] || null;
}
