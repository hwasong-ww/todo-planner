/*
  캘린더형 할일 앱 - 번역 서버 함수 (api/translate.js)
  실행 환경: Vercel Functions (Node.js 18 이상, 기본 fetch 사용). 이 파일은 브라우저가 아니라 Vercel 서버에서 실행됩니다.
  하는 일: 일기 줄들을 받아 DeepL 로 번역해서 돌려줌
  요청:  POST /api/translate   머리글 Authorization: Bearer <Supabase 로그인 토큰>
         본문 { "texts": ["한글 줄", ...], "target": "ja" | "en" }
  응답:  { "translations": ["번역문", ...] }  (보낸 순서 그대로)

  Vercel 환경 변수 (Vercel 대시보드 > Project > Settings > Environment Variables 에 사용자가 직접 입력):
    DEEPL_API_KEY    DeepL 키 (필수. 무료 키는 끝이 ":fx" → 무료 주소로 자동 연결)
    ALLOWED_EMAILS   번역을 쓸 수 있는 이메일, 쉼표로 구분 (선택. 비우면 로그인한 사람 누구나)
    SUPABASE_URL / SUPABASE_KEY  (선택. 비우면 아래 기본값 = js/config.js 와 같은 공개 값)
  ※ DeepL 키는 이 파일·저장소·브라우저 어디에도 넣지 않습니다.
*/

// Supabase 공개 주소·공개 키 (js/config.js 와 같은 값. 공개되어도 되는 값)
const SUPABASE_URL = process.env.SUPABASE_URL || "https://rrayojdklovdjhecfrnp.supabase.co";
const SUPABASE_KEY = process.env.SUPABASE_KEY || "sb_publishable_P41fuXPeE7ohqoJaAYL4dg_Hnrz4dSs";

// 앱의 언어 이름 → DeepL 언어 코드
const TARGETS = { ja: "JA", en: "EN-US" };
const MAX_LINES = 100;        // 한 번에 받는 줄 수
const MAX_CHARS = 10000;      // 한 번에 받는 글자 수 (DeepL 사용량 보호)

module.exports = async function handler(req, res) {
  // 1) POST 만 받음
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "POST 로만 요청할 수 있어요." });
  }
  const deeplKey = process.env.DEEPL_API_KEY;
  if (!deeplKey) return res.status(500).json({ error: "Vercel 환경 변수 DEEPL_API_KEY 가 없어요." });

  // 2) 로그인한 사람인지 Supabase 에 확인 (다른 사람이 DeepL 사용량을 쓰지 못하게)
  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Bearer ")) return res.status(401).json({ error: "로그인이 필요해요." });
  const userRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: SUPABASE_KEY, Authorization: auth },
  });
  if (!userRes.ok) return res.status(401).json({ error: "로그인이 끝났어요. 다시 로그인해 주세요." });
  const user = await userRes.json();
  const allowed = (process.env.ALLOWED_EMAILS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (allowed.length && !allowed.includes(String(user.email).toLowerCase())) {
    return res.status(403).json({ error: "번역을 쓸 수 없는 계정이에요." });
  }

  // 3) 받은 내용 확인
  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  const texts = Array.isArray(body.texts) ? body.texts.map(String) : [];
  const target = TARGETS[body.target];
  if (!target) return res.status(400).json({ error: "target 은 ja 또는 en 이어야 해요." });
  if (!texts.length || texts.length > MAX_LINES) return res.status(400).json({ error: `한 번에 1~${MAX_LINES}줄까지 보낼 수 있어요.` });
  if (texts.join("").length > MAX_CHARS) return res.status(400).json({ error: `한 번에 ${MAX_CHARS}자까지 번역할 수 있어요.` });

  // 4) DeepL 에 번역 요청 (무료 키 ":fx" → api-free 주소)
  const host = deeplKey.endsWith(":fx") ? "https://api-free.deepl.com" : "https://api.deepl.com";
  const deeplRes = await fetch(`${host}/v2/translate`, {
    method: "POST",
    headers: { Authorization: `DeepL-Auth-Key ${deeplKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ text: texts, source_lang: "KO", target_lang: target }),
  });
  if (!deeplRes.ok) {
    const status = deeplRes.status;
    const message = status === 456 ? "이번 달 DeepL 번역 사용량을 다 썼어요." :
                    status === 403 ? "DeepL 키가 맞지 않아요 (Vercel 환경 변수 확인)." :
                    `DeepL 오류 (${status})`;
    return res.status(502).json({ error: message });
  }
  const result = await deeplRes.json();
  return res.status(200).json({ translations: result.translations.map((t) => t.text) });
};
