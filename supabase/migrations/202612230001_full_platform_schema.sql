-- 健身教練平台完整資料表、RLS 與交易函式（US-02 至 US-08）
-- 平台預設時區：Asia/Taipei，結算幣別：TWD

-- 1. 教練資料與資格審核（US-03, US-07）
create table if not exists public.trainer_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(user_id) on delete cascade,
  display_name text not null,
  bio text not null default '',
  specialties text[] not null default '{}',
  session_fee_twd integer not null check (session_fee_twd >= 0),
  session_duration_minutes integer not null default 60 check (session_duration_minutes > 0),
  is_public boolean not null default false,
  qualification_status text not null default 'pending' check (
    qualification_status in ('pending', 'needs_resubmission', 'approved', 'rejected')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.qualification_documents (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references public.trainer_profiles(id) on delete cascade,
  title text not null,
  file_name text not null,
  file_size_bytes integer not null check (file_size_bytes > 0),
  storage_path text not null,
  uploaded_at timestamptz not null default now()
);

create table if not exists public.qualification_reviews (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references public.trainer_profiles(id) on delete cascade,
  status text not null check (status in ('pending', 'needs_resubmission', 'approved', 'rejected')),
  comment text not null default '',
  reviewed_by uuid not null references public.profiles(user_id),
  reviewed_at timestamptz not null default now()
);

-- 2. 指導關係（US-04, US-05）
create table if not exists public.coaching_relationships (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references public.trainer_profiles(id) on delete cascade,
  student_user_id uuid not null references public.profiles(user_id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'ended')),
  created_at timestamptz not null default now(),
  unique (trainer_id, student_user_id)
);

-- 3. 每日飲食與運動打卡及教練回饋（US-02, US-05）
create table if not exists public.food_logs (
  id uuid primary key default gen_random_uuid(),
  student_user_id uuid not null references public.profiles(user_id) on delete cascade,
  log_date date not null,
  meal_name text not null,
  calories integer not null check (calories >= 0),
  carbs_g numeric(6,1) not null check (carbs_g >= 0),
  protein_g numeric(6,1) not null check (protein_g >= 0),
  fat_g numeric(6,1) not null check (fat_g >= 0),
  photo_path text,
  photo_mime_type text check (photo_mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  photo_size_bytes integer check (photo_size_bytes > 0 and photo_size_bytes <= 10485760),
  created_at timestamptz not null default now()
);

create table if not exists public.exercise_logs (
  id uuid primary key default gen_random_uuid(),
  student_user_id uuid not null references public.profiles(user_id) on delete cascade,
  log_date date not null,
  exercise_name text not null,
  performed_at text not null,
  duration_minutes integer not null check (duration_minutes > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.trainer_feedbacks (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references public.trainer_profiles(id) on delete cascade,
  student_user_id uuid not null references public.profiles(user_id) on delete cascade,
  log_type text not null check (log_type in ('food', 'exercise')),
  log_id uuid not null,
  comment text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.trainer_likes (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references public.trainer_profiles(id) on delete cascade,
  log_type text not null check (log_type in ('food', 'exercise')),
  log_id uuid not null,
  created_at timestamptz not null default now(),
  unique (trainer_id, log_type, log_id)
);

-- 4. 動作庫、訓練課表與每日營養計畫（US-04）
create table if not exists public.exercise_library (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  category text not null
);

create table if not exists public.workout_plans (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references public.trainer_profiles(id) on delete cascade,
  student_user_id uuid not null references public.profiles(user_id) on delete cascade,
  title text not null,
  applicable_date date not null,
  weekly_day_label text not null default '',
  status text not null default 'draft' check (status in ('draft', 'published')),
  exercises jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.daily_nutrition_plans (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references public.trainer_profiles(id) on delete cascade,
  student_user_id uuid not null references public.profiles(user_id) on delete cascade,
  target_date date not null,
  calories integer not null check (calories > 0),
  carbs_percent numeric(5,2) not null check (carbs_percent >= 0 and carbs_percent <= 100),
  protein_percent numeric(5,2) not null check (protein_percent >= 0 and protein_percent <= 100),
  fat_percent numeric(5,2) not null check (fat_percent >= 0 and fat_percent <= 100),
  carbs_g integer not null check (carbs_g >= 0),
  protein_g integer not null check (protein_g >= 0),
  fat_g integer not null check (fat_g >= 0),
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint macro_sum_100 check (round(carbs_percent + protein_percent + fat_percent, 2) = 100)
);

-- 5. 排程規則、例外與預約（US-03, US-06）
create table if not exists public.weekly_availability_rules (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references public.trainer_profiles(id) on delete cascade,
  day_of_week integer not null check (day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null check (end_time > start_time),
  effective_from date not null,
  effective_to date not null check (effective_to >= effective_from),
  timezone text not null default 'Asia/Taipei'
);

create table if not exists public.schedule_exceptions (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references public.trainer_profiles(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  reason text not null default ''
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references public.trainer_profiles(id) on delete cascade,
  student_user_id uuid not null references public.profiles(user_id) on delete cascade,
  course_title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  duration_minutes integer not null check (duration_minutes > 0),
  fee_twd integer not null check (fee_twd >= 0),
  timezone text not null default 'Asia/Taipei',
  status text not null default 'confirmed' check (
    status in ('pending', 'confirmed', 'completed', 'cancelled', 'rejected')
  ),
  created_at timestamptz not null default now()
);

create table if not exists public.booking_change_requests (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete cascade,
  request_type text not null check (request_type in ('cancel', 'reschedule')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  requested_starts_at timestamptz,
  requested_ends_at timestamptz,
  student_reason text not null default '',
  decision_reason text,
  requested_at timestamptz not null default now(),
  decided_at timestamptz
);

-- 6. 付款與平台抽成快照（US-08）
create table if not exists public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete restrict,
  student_user_id uuid not null references public.profiles(user_id),
  trainer_id uuid not null references public.trainer_profiles(id),
  amount_twd integer not null check (amount_twd >= 0),
  currency text not null default 'TWD',
  commission_rate numeric(5,4) not null check (commission_rate >= 0 and commission_rate <= 1),
  status text not null default 'succeeded' check (status in ('succeeded', 'refunded')),
  paid_at timestamptz not null default now(),
  refunded_at timestamptz
);

-- 索引
create index if not exists idx_food_logs_student_date on public.food_logs(student_user_id, log_date);
create index if not exists idx_exercise_logs_student_date on public.exercise_logs(student_user_id, log_date);
create index if not exists idx_bookings_trainer_time on public.bookings(trainer_id, starts_at, ends_at);
create index if not exists idx_bookings_student on public.bookings(student_user_id, starts_at);
create index if not exists idx_payments_paid_at on public.payment_transactions(paid_at, status);

-- 啟用 RLS
alter table public.trainer_profiles enable row level security;
alter table public.qualification_documents enable row level security;
alter table public.qualification_reviews enable row level security;
alter table public.coaching_relationships enable row level security;
alter table public.food_logs enable row level security;
alter table public.exercise_logs enable row level security;
alter table public.trainer_feedbacks enable row level security;
alter table public.trainer_likes enable row level security;
alter table public.workout_plans enable row level security;
alter table public.daily_nutrition_plans enable row level security;
alter table public.weekly_availability_rules enable row level security;
alter table public.schedule_exceptions enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_change_requests enable row level security;
alter table public.payment_transactions enable row level security;

-- 最小權限 RLS 範例政策
drop policy if exists "公開且通過審核之教練可檢視" on public.trainer_profiles;
create policy "公開且通過審核之教練可檢視"
  on public.trainer_profiles for select
  using (
    (is_public = true and qualification_status = 'approved')
    or user_id = auth.uid()
    or exists (select 1 from public.profiles p where p.user_id = auth.uid() and p.role = 'admin')
  );

drop policy if exists "僅管理者與本人可存取資格文件" on public.qualification_documents;
create policy "僅管理者與本人可存取資格文件"
  on public.qualification_documents for select
  using (
    exists (
      select 1 from public.trainer_profiles tp
      where tp.id = trainer_id and tp.user_id = auth.uid()
    )
    or exists (select 1 from public.profiles p where p.user_id = auth.uid() and p.role = 'admin')
  );

drop policy if exists "學員本人或授權教練可讀取飲食打卡" on public.food_logs;
create policy "學員本人或授權教練可讀取飲食打卡"
  on public.food_logs for select
  using (
    student_user_id = auth.uid()
    or exists (
      select 1 from public.coaching_relationships cr
      join public.trainer_profiles tp on tp.id = cr.trainer_id
      where cr.student_user_id = food_logs.student_user_id
        and cr.status = 'active'
        and tp.user_id = auth.uid()
    )
  );

drop policy if exists "學員本人可新增刪除飲食打卡" on public.food_logs;
create policy "學員本人可新增刪除飲食打卡"
  on public.food_logs for all
  using (student_user_id = auth.uid())
  with check (student_user_id = auth.uid());

drop policy if exists "學員本人或授權教練可讀取運動打卡" on public.exercise_logs;
create policy "學員本人或授權教練可讀取運動打卡"
  on public.exercise_logs for select
  using (
    student_user_id = auth.uid()
    or exists (
      select 1 from public.coaching_relationships cr
      join public.trainer_profiles tp on tp.id = cr.trainer_id
      where cr.student_user_id = exercise_logs.student_user_id
        and cr.status = 'active'
        and tp.user_id = auth.uid()
    )
  );
