-- 擴充 MondayClass 平台資料表（US-02 ~ US-08）
-- 含約束、索引、RLS 最小權限政策與跨角色授權檢查

-- 1. 教練公開資料與資格審核狀態（US-03, US-07）
create table if not exists public.trainer_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (btrim(display_name) <> ''),
  specialty text not null check (btrim(specialty) <> ''),
  bio text,
  hourly_rate numeric not null check (hourly_rate > 0),
  currency text not null default 'TWD' check (btrim(currency) <> ''),
  session_duration_minutes integer not null check (session_duration_minutes between 15 and 240),
  is_public boolean not null default false,
  review_status text not null default 'pending'
    check (review_status in ('pending', 'needs_revision', 'approved', 'rejected')),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trainer_public_requires_approved
    check (not is_public or review_status = 'approved')
);

alter table public.trainer_profiles enable row level security;

drop policy if exists "公開且通過審核的教練資料可被已登入使用者讀取" on public.trainer_profiles;
create policy "公開且通過審核的教練資料可被已登入使用者讀取"
  on public.trainer_profiles for select
  to authenticated
  using (
    (is_public and review_status = 'approved')
    or auth.uid() = user_id
    or exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and p.role = 'admin'
    )
  );

drop policy if exists "管理者可更新教練審核狀態" on public.trainer_profiles;
create policy "管理者可更新教練審核狀態"
  on public.trainer_profiles for update
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and p.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and p.role = 'admin'
    )
  );

-- 2. 教練專業資格審核申請（US-07）
create table if not exists public.trainer_verification_applications (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references auth.users (id) on delete cascade,
  license_name text not null check (btrim(license_name) <> ''),
  document_path text not null check (btrim(document_path) <> ''),
  status text not null default 'pending'
    check (status in ('pending', 'needs_revision', 'approved', 'rejected')),
  reviewer_id uuid references auth.users (id),
  review_comment text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_verification_apps_trainer_id
  on public.trainer_verification_applications (trainer_id);

alter table public.trainer_verification_applications enable row level security;

drop policy if exists "申請教練與管理者可讀取資格審核申請" on public.trainer_verification_applications;
create policy "申請教練與管理者可讀取資格審核申請"
  on public.trainer_verification_applications for select
  to authenticated
  using (
    auth.uid() = trainer_id
    or exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and p.role = 'admin'
    )
  );

drop policy if exists "教練可提交自己的資格審核申請" on public.trainer_verification_applications;
create policy "教練可提交自己的資格審核申請"
  on public.trainer_verification_applications for insert
  to authenticated
  with check (
    auth.uid() = trainer_id
    and status = 'pending'
    and exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and p.role = 'trainer'
    )
  );

drop policy if exists "管理者可審核資格申請" on public.trainer_verification_applications;
create policy "管理者可審核資格申請"
  on public.trainer_verification_applications for update
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and p.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and p.role = 'admin'
    )
  );

-- 3. 教練與學員指導關係（US-04, US-05）
create table if not exists public.coaching_relationships (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references auth.users (id) on delete cascade,
  student_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'ended')),
  created_at timestamptz not null default now(),
  constraint coaching_rel_unique unique (trainer_id, student_id)
);

alter table public.coaching_relationships enable row level security;

drop policy if exists "當事教練與學員可檢視指導關係" on public.coaching_relationships;
create policy "當事教練與學員可檢視指導關係"
  on public.coaching_relationships for select
  to authenticated
  using (auth.uid() = trainer_id or auth.uid() = student_id);

-- 4. 每日飲食打卡（US-02, US-05）
create table if not exists public.meal_checkins (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users (id) on delete cascade,
  record_date date not null,
  meal_name text not null check (btrim(meal_name) <> ''),
  calories numeric not null check (calories >= 0),
  carbohydrate_g numeric not null check (carbohydrate_g >= 0),
  protein_g numeric not null check (protein_g >= 0),
  fat_g numeric not null check (fat_g >= 0),
  photo_path text,
  photo_mime_type text check (
    photo_mime_type is null
    or photo_mime_type in ('image/jpeg', 'image/png', 'image/webp')
  ),
  photo_size_bytes integer check (
    photo_size_bytes is null
    or (photo_size_bytes > 0 and photo_size_bytes <= 10485760)
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_meal_checkins_student_date
  on public.meal_checkins (student_id, record_date);

alter table public.meal_checkins enable row level security;

drop policy if exists "學員本人與有效指導教練可讀取飲食打卡" on public.meal_checkins;
create policy "學員本人與有效指導教練可讀取飲食打卡"
  on public.meal_checkins for select
  to authenticated
  using (
    auth.uid() = student_id
    or exists (
      select 1 from public.coaching_relationships r
      where r.student_id = meal_checkins.student_id
        and r.trainer_id = auth.uid()
        and r.status = 'active'
    )
  );

drop policy if exists "學員只能新增自己的飲食打卡" on public.meal_checkins;
create policy "學員只能新增自己的飲食打卡"
  on public.meal_checkins for insert
  to authenticated
  with check (
    auth.uid() = student_id
    and exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and p.role = 'student'
    )
  );

drop policy if exists "學員只能修改或刪除自己的飲食打卡" on public.meal_checkins;
create policy "學員只能修改或刪除自己的飲食打卡"
  on public.meal_checkins for update
  to authenticated
  using (auth.uid() = student_id)
  with check (auth.uid() = student_id);

drop policy if exists "學員只能刪除自己的飲食打卡" on public.meal_checkins;
create policy "學員只能刪除自己的飲食打卡"
  on public.meal_checkins for delete
  to authenticated
  using (auth.uid() = student_id);

-- 5. 每日運動打卡（US-02, US-05）
create table if not exists public.workout_checkins (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users (id) on delete cascade,
  record_date date not null,
  exercise_name text not null check (btrim(exercise_name) <> ''),
  started_at timestamptz not null,
  duration_minutes integer not null check (duration_minutes > 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_workout_checkins_student_date
  on public.workout_checkins (student_id, record_date);

alter table public.workout_checkins enable row level security;

drop policy if exists "學員本人與有效指導教練可讀取運動打卡" on public.workout_checkins;
create policy "學員本人與有效指導教練可讀取運動打卡"
  on public.workout_checkins for select
  to authenticated
  using (
    auth.uid() = student_id
    or exists (
      select 1 from public.coaching_relationships r
      where r.student_id = workout_checkins.student_id
        and r.trainer_id = auth.uid()
        and r.status = 'active'
    )
  );

drop policy if exists "學員只能新增自己的運動打卡" on public.workout_checkins;
create policy "學員只能新增自己的運動打卡"
  on public.workout_checkins for insert
  to authenticated
  with check (
    auth.uid() = student_id
    and exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and p.role = 'student'
    )
  );

drop policy if exists "學員只能修改自己的運動打卡" on public.workout_checkins;
create policy "學員只能修改自己的運動打卡"
  on public.workout_checkins for update
  to authenticated
  using (auth.uid() = student_id)
  with check (auth.uid() = student_id);

drop policy if exists "學員只能刪除自己的運動打卡" on public.workout_checkins;
create policy "學員只能刪除自己的運動打卡"
  on public.workout_checkins for delete
  to authenticated
  using (auth.uid() = student_id);

-- 6. 教練打卡回饋與點讚（US-05）
create table if not exists public.checkin_feedback (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references auth.users (id) on delete cascade,
  student_id uuid not null references auth.users (id) on delete cascade,
  checkin_type text not null check (checkin_type in ('meal', 'workout')),
  checkin_id uuid not null,
  comment text not null check (btrim(comment) <> ''),
  liked boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_checkin_feedback_target
  on public.checkin_feedback (checkin_type, checkin_id);

alter table public.checkin_feedback enable row level security;

drop policy if exists "教練與當事學員可讀取回饋" on public.checkin_feedback;
create policy "教練與當事學員可讀取回饋"
  on public.checkin_feedback for select
  to authenticated
  using (auth.uid() = trainer_id or auth.uid() = student_id);

drop policy if exists "有效指導教練可新增回饋" on public.checkin_feedback;
create policy "有效指導教練可新增回饋"
  on public.checkin_feedback for insert
  to authenticated
  with check (
    auth.uid() = trainer_id
    and exists (
      select 1 from public.coaching_relationships r
      where r.trainer_id = auth.uid()
        and r.student_id = checkin_feedback.student_id
        and r.status = 'active'
    )
  );

drop policy if exists "教練只能修改或刪除自己的回饋" on public.checkin_feedback;
create policy "教練只能修改或刪除自己的回饋"
  on public.checkin_feedback for update
  to authenticated
  using (auth.uid() = trainer_id)
  with check (auth.uid() = trainer_id);

drop policy if exists "教練只能刪除自己的回饋" on public.checkin_feedback;
create policy "教練只能刪除自己的回饋"
  on public.checkin_feedback for delete
  to authenticated
  using (auth.uid() = trainer_id);

-- 7. 客製化訓練課表（US-04）
create table if not exists public.workout_plans (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references auth.users (id) on delete cascade,
  student_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (btrim(title) <> ''),
  scheduled_date date not null,
  exercises jsonb not null default '[]'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.workout_plans enable row level security;

drop policy if exists "教練可檢視自己建立的課表，學員僅檢視已發布課表" on public.workout_plans;
create policy "教練可檢視自己建立的課表，學員僅檢視已發布課表"
  on public.workout_plans for select
  to authenticated
  using (
    auth.uid() = trainer_id
    or (auth.uid() = student_id and status = 'published')
  );

drop policy if exists "有效指導教練可建立或更新課表" on public.workout_plans;
create policy "有效指導教練可建立或更新課表"
  on public.workout_plans for insert
  to authenticated
  with check (
    auth.uid() = trainer_id
    and exists (
      select 1 from public.coaching_relationships r
      where r.trainer_id = auth.uid()
        and r.student_id = workout_plans.student_id
        and r.status = 'active'
    )
  );

drop policy if exists "有效指導教練可更新課表" on public.workout_plans;
create policy "有效指導教練可更新課表"
  on public.workout_plans for update
  to authenticated
  using (auth.uid() = trainer_id)
  with check (auth.uid() = trainer_id);

-- 8. 客製化每日營養計畫（US-02, US-04）
create table if not exists public.nutrition_plans (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references auth.users (id) on delete cascade,
  student_id uuid not null references auth.users (id) on delete cascade,
  effective_date date not null,
  daily_calorie_target numeric not null check (daily_calorie_target > 0),
  carb_ratio_percent numeric not null check (carb_ratio_percent >= 0),
  protein_ratio_percent numeric not null check (protein_ratio_percent >= 0),
  fat_ratio_percent numeric not null check (fat_ratio_percent >= 0),
  carb_target_g numeric not null check (carb_target_g >= 0),
  protein_target_g numeric not null check (protein_target_g >= 0),
  fat_target_g numeric not null check (fat_target_g >= 0),
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint nutrition_macro_ratio_sum_100
    check (carb_ratio_percent + protein_ratio_percent + fat_ratio_percent = 100)
);

alter table public.nutrition_plans enable row level security;

drop policy if exists "教練可檢視自己建立的營養計畫，學員僅檢視已發布版本" on public.nutrition_plans;
create policy "教練可檢視自己建立的營養計畫，學員僅檢視已發布版本"
  on public.nutrition_plans for select
  to authenticated
  using (
    auth.uid() = trainer_id
    or (auth.uid() = student_id and status = 'published')
  );

drop policy if exists "有效指導教練可建立營養計畫" on public.nutrition_plans;
create policy "有效指導教練可建立營養計畫"
  on public.nutrition_plans for insert
  to authenticated
  with check (
    auth.uid() = trainer_id
    and exists (
      select 1 from public.coaching_relationships r
      where r.trainer_id = auth.uid()
        and r.student_id = nutrition_plans.student_id
        and r.status = 'active'
    )
  );

-- 9. 教練可預約時段與例外封鎖（US-03, US-06）
create table if not exists public.trainer_availability_slots (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references auth.users (id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null,
  valid_from date not null,
  valid_to date not null,
  timezone text not null default 'Asia/Taipei',
  is_exception boolean not null default false,
  created_at timestamptz not null default now(),
  constraint availability_time_valid
    check (end_time > start_time and valid_to >= valid_from)
);

alter table public.trainer_availability_slots enable row level security;

drop policy if exists "已登入使用者可查詢公開教練時段" on public.trainer_availability_slots;
create policy "已登入使用者可查詢公開教練時段"
  on public.trainer_availability_slots for select
  to authenticated
  using (
    auth.uid() = trainer_id
    or exists (
      select 1 from public.trainer_profiles tp
      where tp.user_id = trainer_availability_slots.trainer_id
        and tp.is_public = true
        and tp.review_status = 'approved'
    )
  );

drop policy if exists "教練只能管理自己的排程時段" on public.trainer_availability_slots;
create policy "教練只能管理自己的排程時段"
  on public.trainer_availability_slots for insert
  to authenticated
  with check (
    auth.uid() = trainer_id
    and exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and p.role = 'trainer'
    )
  );

-- 10. 課程預約與取消／改期申請（US-03, US-06, US-08）
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references auth.users (id) on delete cascade,
  student_id uuid not null references auth.users (id) on delete cascade,
  course_title text not null check (btrim(course_title) <> ''),
  start_at timestamptz not null,
  end_at timestamptz not null,
  timezone text not null default 'Asia/Taipei',
  price_amount numeric not null check (price_amount >= 0),
  currency text not null default 'TWD' check (btrim(currency) <> ''),
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'completed', 'cancelled', 'rejected')),
  change_request_type text
    check (change_request_type is null or change_request_type in ('cancel', 'reschedule')),
  requested_start_at timestamptz,
  requested_end_at timestamptz,
  request_status text
    check (request_status is null or request_status in ('pending', 'approved', 'rejected')),
  request_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint booking_time_valid check (end_at > start_at)
);

create index if not exists idx_bookings_trainer_start
  on public.bookings (trainer_id, start_at);

alter table public.bookings enable row level security;

drop policy if exists "預約當事人與管理者可讀取預約" on public.bookings;
create policy "預約當事人與管理者可讀取預約"
  on public.bookings for select
  to authenticated
  using (
    auth.uid() = student_id
    or auth.uid() = trainer_id
    or exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and p.role = 'admin'
    )
  );

drop policy if exists "學員只能建立公開且已通過審核教練之預約" on public.bookings;
create policy "學員只能建立公開且已通過審核教練之預約"
  on public.bookings for insert
  to authenticated
  with check (
    auth.uid() = student_id
    and status = 'pending'
    and exists (
      select 1 from public.trainer_profiles tp
      where tp.user_id = bookings.trainer_id
        and tp.is_public = true
        and tp.review_status = 'approved'
    )
  );

drop policy if exists "預約當事人可更新取消或改期狀態" on public.bookings;
create policy "預約當事人可更新取消或改期狀態"
  on public.bookings for update
  to authenticated
  using (auth.uid() = student_id or auth.uid() = trainer_id)
  with check (auth.uid() = student_id or auth.uid() = trainer_id);

-- 11. 付款交易與平台抽成快照（US-08）
create table if not exists public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete restrict,
  amount numeric not null check (amount >= 0),
  currency text not null default 'TWD' check (btrim(currency) <> ''),
  commission_rate_snapshot numeric not null check (commission_rate_snapshot between 0 and 1),
  paid_at timestamptz not null,
  refunded_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_payment_transactions_paid_at
  on public.payment_transactions (paid_at);

alter table public.payment_transactions enable row level security;

drop policy if exists "僅管理者可讀取平台交易紀錄" on public.payment_transactions;
create policy "僅管理者可讀取平台交易紀錄"
  on public.payment_transactions for select
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and p.role = 'admin'
    )
  );
