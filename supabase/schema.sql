-- =====================================================================
-- 캘린더 플래너 2단계 - Supabase 표 만들기 (schema.sql)
-- 실행 환경: Supabase 대시보드 > SQL Editor 에 붙여 넣고 [Run]
--           (또는 Claude가 Supabase 연결로 한 번 실행)
-- 하는 일: 할일·일기·가계부 표 6개를 만들고, "로그인한 본인 행만" 읽고 쓰게 잠금(RLS) + 로그인 사용자에게 표 권한
-- 이름 규칙: 같은 프로젝트의 다른 실습 표(todo, book 등)와 겹치지 않게 planner_ 로 시작
-- 다시 실행해도 안전 (if not exists / drop policy if exists)
-- =====================================================================

-- ----- 1) 할일 (지금 앱의 할일 한 줄과 같은 항목) -----
create table if not exists public.planner_todos (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id      bigint not null,                 -- 앱이 만드는 고유번호 (Date.now() 기반)
  date    date   not null,                 -- 날짜 키 "YYYY-MM-DD"
  text    text   not null check (char_length(text) between 1 and 100),
  time    text   not null default '',      -- "HH:MM" 또는 ""
  color   text   not null default 'blue',
  memo    text   not null default '',
  done    boolean not null default false,
  primary key (user_id, id)
);

-- ----- 2) 일기 (하루 1편) -----
create table if not exists public.planner_diary (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date       date not null,
  title      text not null default '',
  lines      jsonb not null default '[]',  -- [{ ko, ja, jaSrc, en, enSrc }] 줄마다 한글 + 한줄 번역
  trans_full jsonb not null default '{}',  -- { ja: { text, src }, en: { text, src } } 전체 번역
  updated_at bigint not null default 0,    -- 마지막으로 고친 시각 (Date.now())
  primary key (user_id, date)
);

-- ----- 3) 가계부 한 줄 -----
create table if not exists public.planner_money (
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id            bigint not null,
  date          date   not null,
  io            text   not null check (io in ('out', 'in')),   -- 지출 / 수입
  fixed         boolean not null default false,                 -- 고정비(true) / 변동비(false)
  category      text   not null default '기타',
  name          text   not null default '',
  amount        bigint not null check (amount >= 0),            -- 원 단위
  recurring_id  bigint,                                         -- 매달 자동으로 들어간 줄이면 그 규칙 번호
  extra_item_id bigint,                                         -- 부대비용 품목을 체크해서 들어간 줄이면 그 품목 번호
  pay           text   not null default '',                     -- 결제수단: 신용카드 / 체크카드 / 현금 / 계좌이체 (지출만, UR-37·49. 예전 내역은 "카드")
  primary key (user_id, id)
);
-- 이미 표를 만든 경우: 결제수단 칸만 더하기 (여러 번 실행해도 괜찮음)
alter table public.planner_money add column if not exists pay text not null default '';

-- ----- 4) 매달 자동 고정비 규칙 (월세·관리비·통신비·보험·적금 등) -----
create table if not exists public.planner_recurring (
  user_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id       bigint not null,
  name     text   not null,
  category text   not null default '기타',
  amount   bigint not null check (amount >= 0),
  day      int    not null check (day between 1 and 31),         -- 매달 며칠 (말일보다 크면 말일)
  last_month text not null default '',                           -- 마지막으로 자동 추가한 달 "YYYY-MM" (지운 줄이 다시 생기지 않게)
  primary key (user_id, id)
);

-- ----- 5) 부대비용 묶음 (예: 이사 준비) -----
create table if not exists public.planner_extras (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id      bigint not null,
  title   text   not null,
  date    date   not null,                -- 체크한 품목이 지출로 들어갈 날짜
  primary key (user_id, id)
);

-- ----- 6) 부대비용 품목 (비용 + 체크) -----
create table if not exists public.planner_extra_items (
  user_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id       bigint not null,
  extra_id bigint not null,
  name     text   not null,
  cost     bigint not null check (cost >= 0),
  checked  boolean not null default false,
  primary key (user_id, id)
);

-- ----- 7) 잠금(RLS): 로그인한 본인 행만 보고, 넣고, 고치고, 지울 수 있음 -----
do $$
declare
  t text;
begin
  foreach t in array array['planner_todos', 'planner_diary', 'planner_money',
                           'planner_recurring', 'planner_extras', 'planner_extra_items']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "본인 행만" on public.%I', t);
    execute format(
      'create policy "본인 행만" on public.%I for all to authenticated
         using ((select auth.uid()) = user_id)
         with check ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

-- ----- 8) 표 권한: 로그인한 사용자(authenticated)만 읽기·쓰기 (어떤 행인지는 위 RLS가 거름) -----
-- ※ 이 프로젝트는 새 표에 자동으로 권한을 주지 않아서 꼭 필요합니다. 로그인 안 한 사람(anon)에게는 주지 않음
grant select, insert, update, delete on public.planner_todos, public.planner_diary, public.planner_money,
  public.planner_recurring, public.planner_extras, public.planner_extra_items to authenticated;
revoke truncate, references, trigger on public.planner_todos, public.planner_diary, public.planner_money,
  public.planner_recurring, public.planner_extras, public.planner_extra_items from anon, authenticated;
