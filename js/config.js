/*
  캘린더형 할일 앱 - 연결 설정 (config.js)
  하는 일: Supabase(로그인·저장) 주소와 "공개 키"를 적어 두는 곳
  ※ 여기 있는 키는 브라우저에 공개되어도 되는 키(publishable)입니다.
     표마다 RLS(본인 행만)가 켜져 있어야 안전합니다 → supabase/schema.sql
  ※ 비밀 키(service_role, DeepL 키)는 절대 여기에 쓰지 마세요. DeepL 키는 Vercel 환경 변수에만 넣습니다.
  수정 예: 로그인 없이 이 기기에서만 쓰려면 SUPABASE_URL 을 "" 로 비우면 됩니다.
*/

const SUPABASE_URL = "https://rrayojdklovdjhecfrnp.supabase.co";          // Supabase 프로젝트 주소
const SUPABASE_KEY = "sb_publishable_P41fuXPeE7ohqoJaAYL4dg_Hnrz4dSs";    // 공개 키 (publishable)
const TRANSLATE_API = "/api/translate";   // 번역 서버 함수 주소 (Vercel 에서 열었을 때만 동작)
