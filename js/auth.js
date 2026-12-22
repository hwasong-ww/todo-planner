/*
  캘린더형 할일 앱 - 로그인 (auth.js)
  하는 일: Supabase 로그인·가입·로그아웃, 로그인 화면, 화면 맨 아래 계정 줄
  방식: 외부 라이브러리 없이 fetch 로 Supabase Auth 주소를 직접 부름 (PRD 미결 9 → fetch 로 결정)
  로그인 정보(토큰)는 이 기기의 localStorage "plannerSession" 에 보관. 비밀번호는 저장하지 않음
  ※ 로그인하면 휴대폰·노트북 어디서든 같은 할일·일기·가계부를 봅니다 (저장은 js/sync.js)
*/

// ===== 1) 로그인 상태 =====
const SESSION_KEY = "plannerSession";        // 로그인 토큰 보관 이름
const LOCAL_ONLY_KEY = "plannerLocalOnly";   // "1" = 로그인 없이 이 기기에서만 쓰기로 함
let session = readJson(SESSION_KEY, null);   // { access_token, refresh_token, expires_at, user: { id, email } }

// Supabase 연결 설정이 있는지 (config.js 의 주소를 비우면 예전처럼 이 기기에서만 동작)
function cloudEnabled() {
  return !!(SUPABASE_URL && SUPABASE_KEY);
}

// 로그인한 사용자 번호 (로그인 안 했으면 "")
function currentUserId() {
  return session && session.user ? session.user.id : "";
}

function saveSession(newSession) {
  session = newSession;
  if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  else localStorage.removeItem(SESSION_KEY);
}

// Supabase 응답 → 보관할 모양으로 (필요한 것만)
function toSession(res) {
  return {
    access_token: res.access_token,
    refresh_token: res.refresh_token,
    expires_at: res.expires_at || Math.floor(Date.now() / 1000) + (res.expires_in || 3600),
    user: { id: res.user.id, email: res.user.email },
  };
}


// ===== 2) Supabase 주소 부르기 =====

// Auth 주소에 JSON 보내기 (로그인·가입·토큰 새로 받기)
async function authRequest(path, body) {
  const response = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(authErrorText(result));
  return result;
}

// Supabase 오류를 알아보기 쉬운 한국어로
function authErrorText(result) {
  const msg = String(result.msg || result.error_description || result.message || result.error || "");
  if (/invalid login credentials/i.test(msg)) return "이메일 또는 비밀번호가 맞지 않아요.";
  if (/email not confirmed/i.test(msg)) return "메일함의 확인 링크를 먼저 눌러 주세요.";
  if (/already registered/i.test(msg)) return "이미 가입한 이메일이에요. 로그인해 주세요.";
  if (/password/i.test(msg)) return "비밀번호는 6자 이상으로 해 주세요.";
  if (/signups not allowed/i.test(msg)) return "새 가입이 막혀 있어요 (Supabase 설정).";
  return msg || "연결에 실패했어요. 인터넷을 확인해 주세요.";
}

// 토큰이 1분 안에 끝나면 새로 받아 두기
async function getAccessToken() {
  if (!session) return "";
  if (session.expires_at - 60 < Date.now() / 1000) {
    try {
      const res = await authRequest("token?grant_type=refresh_token", { refresh_token: session.refresh_token });
      saveSession(toSession(res));
    } catch (e) {
      // 토큰이 완전히 끝났으면(다른 곳에서 로그아웃 등) 다시 로그인하게 함
      if (navigator.onLine) { signOut(true); }
      throw e;
    }
  }
  return session.access_token;
}

// 데이터 주소(REST) 부르기: 표 이름 + 조건. 로그인 토큰을 붙여 "본인 행"만 오가게 함
async function restRequest(pathAndQuery, options = {}) {
  const token = await getAccessToken();
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${pathAndQuery}`, {
    method: options.method || "GET",
    headers: Object.assign({
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    }, options.headers || {}),
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`저장소 오류 ${response.status}: ${text.slice(0, 200)}`);
  }
  return options.method && options.method !== "GET" ? null : response.json();
}


// ===== 3) 로그인·가입·로그아웃 =====
async function signIn(email, password) {
  const res = await authRequest("token?grant_type=password", { email: email, password: password });
  saveSession(toSession(res));
  localStorage.removeItem(LOCAL_ONLY_KEY);
  await afterLogin();
}

async function signUp(email, password) {
  const res = await authRequest("signup", { email: email, password: password });
  if (res.access_token) {             // 메일 확인을 끈 경우: 바로 로그인됨
    saveSession(toSession(res));
    localStorage.removeItem(LOCAL_ONLY_KEY);
    await afterLogin();
    return "";
  }
  return "가입 메일을 보냈어요. 메일의 확인 링크를 누른 뒤 여기서 로그인해 주세요.";
}

// 로그아웃: 이 기기의 로그인 토큰을 지우고 로그인 화면으로 (계정 데이터 임시 보관본도 지움)
function signOut(silent) {
  if (!silent && !confirm("로그아웃할까요? (데이터는 계정에 남아 있어요)")) return;
  const userId = currentUserId();
  if (userId) {
    [STORAGE_KEY, DIARY_KEY, MONEY_KEY, RECURRING_KEY, EXTRAS_KEY, EXTRA_ITEMS_KEY, SYNCED_KEY]
      .forEach((key) => localStorage.removeItem(`${key}@${userId}`));
  }
  saveSession(null);
  loadAll();
  refresh();
  showAuthView();
}

// 로그인 직후: 계정 데이터 불러오기 (+ 이 기기에만 있던 데이터를 올릴지 묻기)
async function afterLogin() {
  hideAuthView();
  loadAll();          // 이 계정의 임시 보관본 (처음이면 비어 있음)
  refresh();
  await syncNow({ askUpload: true });
}


// ===== 4) 로그인 화면 =====
function showAuthView(message) {
  authView.hidden = false;
  document.getElementById("authMsg").textContent = message || "";
  renderAccountBar();
}

function hideAuthView() {
  authView.hidden = true;
  renderAccountBar();
}

// 로그인 폼 버튼 연결 (main.js 에서 한 번 부름)
function setupAuthForm() {
  const form = document.getElementById("authForm");
  const emailInput = document.getElementById("authEmail");
  const passwordInput = document.getElementById("authPassword");
  const msg = document.getElementById("authMsg");

  // 공통: 버튼을 잠시 막고 결과 글자 보여주기
  async function run(action) {
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    if (!email || !password) { msg.textContent = "이메일과 비밀번호를 적어 주세요."; return; }
    form.classList.add("busy");
    msg.textContent = "연결 중…";
    try {
      const result = await action(email, password);
      msg.textContent = result || "";
      passwordInput.value = "";
    } catch (e) {
      msg.textContent = e.message;
    }
    form.classList.remove("busy");
  }

  form.addEventListener("submit", (e) => { e.preventDefault(); run(signIn); });
  document.getElementById("signUpBtn").addEventListener("click", () => run(signUp));
  // 로그인 없이: 예전처럼 이 기기(브라우저)에만 저장
  document.getElementById("localOnlyBtn").addEventListener("click", () => {
    localStorage.setItem(LOCAL_ONLY_KEY, "1");
    hideAuthView();
  });
}

// 맨 아래 계정 줄: "이메일 · 저장됨 · 로그아웃" 또는 "이 기기에만 저장 중 · 로그인"
function renderAccountBar() {
  accountBar.innerHTML = "";
  if (!cloudEnabled()) return;   // 설정이 없으면 표시 안 함

  const info = document.createElement("span");
  const button = document.createElement("button");
  button.type = "button";
  button.className = "account-btn";

  if (currentUserId()) {
    info.textContent = session.user.email;
    const status = document.createElement("span");
    status.id = "syncStatus";
    status.className = "sync-status";
    status.textContent = syncStatusText;      // js/sync.js 가 바꿈
    button.textContent = "로그아웃";
    button.addEventListener("click", () => signOut(false));
    accountBar.append(info, status, button);
  } else {
    info.textContent = "이 기기에만 저장 중";
    button.textContent = "로그인";
    button.addEventListener("click", () => showAuthView());
    accountBar.append(info, button);
  }
}

// 시작할 때: 로그인되어 있으면 동기화, 아니면 로그인 화면 (이 기기에서만 쓰기로 했으면 그대로)
function startAuth() {
  renderAccountBar();
  if (!cloudEnabled()) return;
  if (currentUserId()) {
    syncNow({ askUpload: false });
  } else if (localStorage.getItem(LOCAL_ONLY_KEY) !== "1") {
    showAuthView();
  }
}
