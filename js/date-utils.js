/*
  캘린더형 할일 앱 - 날짜 도우미 (date-utils.js)
  하는 일: Date ↔ "YYYY-MM-DD" 날짜 키 변환
*/

// ===== 2) 날짜 도우미 함수 =====

// 숫자를 두 자리 문자열로 (3 → "03")
function pad(n) {
  return String(n).padStart(2, "0");
}

// Date 객체 → "YYYY-MM-DD" 날짜 키
function toDateKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// "YYYY-MM-DD" → Date 객체 (형식이 틀리면 null)
function parseDateKey(key) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  // 2026-02-31 같은 없는 날짜 걸러내기
  return toDateKey(date) === key ? date : null;
}


