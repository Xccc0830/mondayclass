create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'student' check (role in ('student', 'trainer', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "使用者只能讀取自己的帳號角色" on public.profiles;
create policy "使用者只能讀取自己的帳號角色"
  on public.profiles for select
  to authenticated
  using (auth.uid() = user_id);

create or replace function public.create_student_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, role)
  values (new.id, 'student')
  on conflict (user_id) do nothing;
  return new;
end;
$$;

do $$
declare r record;
begin
  for r in
    select t.tgname
    from pg_trigger t
    join pg_proc p on p.oid = t.tgfoid
    where t.tgrelid = 'auth.users'::regclass
      and p.proname = 'handle_new_user'
  loop
    execute format('drop trigger if exists %I on auth.users', r.tgname);
  end loop;
end
$$;

drop trigger if exists create_profile_after_signup on auth.users;
create trigger create_profile_after_signup
  after insert on auth.users
  for each row
  execute function public.create_student_profile();

insert into public.profiles (user_id, role)
select id, 'student' from auth.users
on conflict (user_id) do nothing;

create table if not exists public.health_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  height_cm numeric not null check (height_cm between 50 and 250),
  weight_kg numeric not null check (weight_kg between 20 and 300),
  body_fat_percent numeric not null check (body_fat_percent between 1 and 75),
  age smallint not null check (age between 13 and 120),
  sex text not null check (sex in ('male', 'female')),
  activity_level text not null check (
    activity_level in ('sedentary', 'light', 'moderate', 'high', 'very_high')
  ),
  fitness_goal text not null check (
    fitness_goal in ('fat_loss', 'muscle_gain', 'maintenance')
  ),
  preferred_exercise_type text,
  dietary_restrictions text[] not null default '{}',
  dietary_other text,
  daily_calorie_target numeric check (daily_calorie_target is null or daily_calorie_target > 0),
  daily_carbohydrate_target numeric check (daily_carbohydrate_target is null or daily_carbohydrate_target > 0),
  daily_protein_target numeric check (daily_protein_target is null or daily_protein_target > 0),
  daily_fat_target numeric check (daily_fat_target is null or daily_fat_target > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint dietary_restrictions_valid check (
    dietary_restrictions <@ array['vegetarian', 'vegan', 'dairy_free', 'gluten_free', 'halal', 'other']::text[]
  )
);

alter table public.health_profiles enable row level security;

drop policy if exists "學員只能讀取自己的健康檔案" on public.health_profiles;
create policy "學員只能讀取自己的健康檔案"
  on public.health_profiles for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "學員只能建立自己的健康檔案" on public.health_profiles;
create policy "學員只能建立自己的健康檔案"
  on public.health_profiles for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "學員只能更新自己的健康檔案" on public.health_profiles;
create policy "學員只能更新自己的健康檔案"
  on public.health_profiles for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create or replace function public.set_health_profile_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_health_profiles_updated_at on public.health_profiles;
create trigger set_health_profiles_updated_at
  before update on public.health_profiles
  for each row
  execute function public.set_health_profile_updated_at();

-- 補齊既有帳號缺少的預設學員身分，避免收緊 RLS 後鎖定既有學員
insert into public.profiles (user_id, role)
select id, 'student' from auth.users
on conflict (user_id) do nothing;

-- 強化 health_profiles RLS：除本人 user_id 外，亦須在 profiles 具備 student 角色
drop policy if exists "學員只能讀取自己的健康檔案" on public.health_profiles;
create policy "學員只能讀取自己的健康檔案"
  on public.health_profiles for select
  to authenticated
  using (
    auth.uid() = user_id
    and exists (
      select 1
      from public.profiles p
      where p.user_id = auth.uid()
        and p.role = 'student'
    )
  );

drop policy if exists "學員只能建立自己的健康檔案" on public.health_profiles;
create policy "學員只能建立自己的健康檔案"
  on public.health_profiles for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.profiles p
      where p.user_id = auth.uid()
        and p.role = 'student'
    )
  );

drop policy if exists "學員只能更新自己的健康檔案" on public.health_profiles;
create policy "學員只能更新自己的健康檔案"
  on public.health_profiles for update
  to authenticated
  using (
    auth.uid() = user_id
    and exists (
      select 1
      from public.profiles p
      where p.user_id = auth.uid()
        and p.role = 'student'
    )
  )
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.profiles p
      where p.user_id = auth.uid()
        and p.role = 'student'
    )
  );

-- 擴充 public.profiles 以支援 Google OAuth 帳號資訊同步與身分連結追蹤
alter table public.profiles
  add column if not exists email text,
  add column if not exists display_name text,
  add column if not exists avatar_url text,
  add column if not exists auth_provider text not null default 'email',
  add column if not exists google_linked boolean not null default false,
  add column if not exists updated_at timestamptz not null default now();

alter table public.profiles
  drop constraint if exists profiles_avatar_url_http_check,
  add constraint profiles_avatar_url_http_check
    check (avatar_url is null or avatar_url ~* '^https?://');

alter table public.profiles
  drop constraint if exists profiles_auth_provider_non_empty_check,
  add constraint profiles_auth_provider_non_empty_check
    check (btrim(auth_provider) <> '');

create or replace function public.set_profile_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.set_profile_updated_at();

-- 當使用者透過 Google OAuth 或電子郵件註冊／登入更新 auth.users 時，
-- 自動建立預設 student 角色並同步 Google 顯示名稱、頭像與 Google 連結狀態，且不覆寫既有角色（role）。
create or replace function public.create_student_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_meta jsonb := case
    when jsonb_typeof(new.raw_user_meta_data) = 'object' then new.raw_user_meta_data
    else '{}'::jsonb
  end;
  v_app_meta jsonb := case
    when jsonb_typeof(new.raw_app_meta_data) = 'object' then new.raw_app_meta_data
    else '{}'::jsonb
  end;
  v_email text := nullif(btrim(new.email), '');
  v_display_name text := coalesce(
    nullif(btrim(v_user_meta->>'full_name'), ''),
    nullif(btrim(v_user_meta->>'name'), '')
  );
  v_raw_avatar text := coalesce(
    nullif(btrim(v_user_meta->>'avatar_url'), ''),
    nullif(btrim(v_user_meta->>'picture'), '')
  );
  v_avatar_url text := case
    when v_raw_avatar ~* '^https?://' then v_raw_avatar
    else null
  end;
  v_raw_provider text := nullif(btrim(v_app_meta->>'provider'), '');
  v_auth_provider text := coalesce(v_raw_provider, 'email');
  v_google_linked boolean := coalesce(
    v_auth_provider = 'google'
    or (
      jsonb_typeof(v_app_meta->'providers') = 'array'
      and (v_app_meta->'providers') ? 'google'
    ),
    false
  );
begin
  insert into public.profiles (
    user_id,
    role,
    email,
    display_name,
    avatar_url,
    auth_provider,
    google_linked
  )
  values (
    new.id,
    'student',
    v_email,
    v_display_name,
    v_avatar_url,
    v_auth_provider,
    v_google_linked
  )
  on conflict (user_id) do update
  set
    email = coalesce(excluded.email, public.profiles.email),
    display_name = coalesce(excluded.display_name, public.profiles.display_name),
    avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
    auth_provider = coalesce(v_raw_provider, public.profiles.auth_provider),
    google_linked = (public.profiles.google_linked or excluded.google_linked),
    updated_at = now();

  return new;
end;
$$;

drop trigger if exists create_profile_after_signup on auth.users;
create trigger create_profile_after_signup
  after insert on auth.users
  for each row
  execute function public.create_student_profile();

drop trigger if exists sync_profile_after_auth_user_update on auth.users;
create trigger sync_profile_after_auth_user_update
  after update of email, raw_user_meta_data, raw_app_meta_data on auth.users
  for each row
  execute function public.create_student_profile();

-- 回填既有 auth.users 帳號的 Google OAuth 與電子郵件資料（保留既有 role）
with normalized_users as (
  select
    u.id as user_id,
    nullif(btrim(u.email), '') as email,
    coalesce(
      nullif(
        btrim(
          (case when jsonb_typeof(u.raw_user_meta_data) = 'object' then u.raw_user_meta_data else '{}'::jsonb end)->>'full_name'
        ),
        ''
      ),
      nullif(
        btrim(
          (case when jsonb_typeof(u.raw_user_meta_data) = 'object' then u.raw_user_meta_data else '{}'::jsonb end)->>'name'
        ),
        ''
      )
    ) as display_name,
    coalesce(
      nullif(
        btrim(
          (case when jsonb_typeof(u.raw_user_meta_data) = 'object' then u.raw_user_meta_data else '{}'::jsonb end)->>'avatar_url'
        ),
        ''
      ),
      nullif(
        btrim(
          (case when jsonb_typeof(u.raw_user_meta_data) = 'object' then u.raw_user_meta_data else '{}'::jsonb end)->>'picture'
        ),
        ''
      )
    ) as raw_avatar_url,
    nullif(
      btrim(
        (case when jsonb_typeof(u.raw_app_meta_data) = 'object' then u.raw_app_meta_data else '{}'::jsonb end)->>'provider'
      ),
      ''
    ) as raw_provider,
    coalesce(
      coalesce(
        (case when jsonb_typeof(u.raw_app_meta_data) = 'object' then u.raw_app_meta_data else '{}'::jsonb end)->>'provider',
        ''
      ) = 'google'
      or (
        jsonb_typeof(
          (case when jsonb_typeof(u.raw_app_meta_data) = 'object' then u.raw_app_meta_data else '{}'::jsonb end)->'providers'
        ) = 'array'
        and (
          (case when jsonb_typeof(u.raw_app_meta_data) = 'object' then u.raw_app_meta_data else '{}'::jsonb end)->'providers'
        ) ? 'google'
      ),
      false
    ) as google_linked
  from auth.users u
)
insert into public.profiles (
  user_id,
  role,
  email,
  display_name,
  avatar_url,
  auth_provider,
  google_linked
)
select
  nu.user_id,
  'student',
  nu.email,
  nu.display_name,
  case when nu.raw_avatar_url ~* '^https?://' then nu.raw_avatar_url else null end,
  coalesce(nu.raw_provider, 'email'),
  nu.google_linked
from normalized_users nu
on conflict (user_id) do update
set
  email = coalesce(excluded.email, public.profiles.email),
  display_name = coalesce(excluded.display_name, public.profiles.display_name),
  avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
  auth_provider = coalesce(
    nullif(excluded.auth_provider, 'email'),
    public.profiles.auth_provider
  ),
  google_linked = (public.profiles.google_linked or excluded.google_linked),
  updated_at = now();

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

-- 補齊平台 RLS 政策（UPDATE / DELETE / 教練補件重新提交）與 Supabase Storage Buckets（餐點照片與證照文件）

-- 1. nutrition_plans 補齊 UPDATE / DELETE 政策
drop policy if exists "有效指導教練可更新營養計畫" on public.nutrition_plans;
create policy "有效指導教練可更新營養計畫"
  on public.nutrition_plans for update
  to authenticated
  using (auth.uid() = trainer_id)
  with check (auth.uid() = trainer_id);

drop policy if exists "有效指導教練可刪除營養計畫" on public.nutrition_plans;
create policy "有效指導教練可刪除營養計畫"
  on public.nutrition_plans for delete
  to authenticated
  using (auth.uid() = trainer_id);

-- 2. workout_plans 補齊 DELETE 政策
drop policy if exists "有效指導教練可刪除課表" on public.workout_plans;
create policy "有效指導教練可刪除課表"
  on public.workout_plans for delete
  to authenticated
  using (auth.uid() = trainer_id);

-- 3. trainer_availability_slots 補齊 UPDATE / DELETE 政策
drop policy if exists "教練可更新自己的排程時段" on public.trainer_availability_slots;
create policy "教練可更新自己的排程時段"
  on public.trainer_availability_slots for update
  to authenticated
  using (auth.uid() = trainer_id)
  with check (auth.uid() = trainer_id);

drop policy if exists "教練可刪除自己的排程時段" on public.trainer_availability_slots;
create policy "教練可刪除自己的排程時段"
  on public.trainer_availability_slots for delete
  to authenticated
  using (auth.uid() = trainer_id);

-- 4. trainer_verification_applications 補齊教練於 needs_revision 時重新提交（AC-07-2）
drop policy if exists "教練於需補件時可重新提交申請" on public.trainer_verification_applications;
create policy "教練於需補件時可重新提交申請"
  on public.trainer_verification_applications for update
  to authenticated
  using (
    auth.uid() = trainer_id
    and status = 'needs_revision'
    and exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and p.role = 'trainer'
    )
  )
  with check (
    auth.uid() = trainer_id
    and status = 'pending'
    and exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and p.role = 'trainer'
    )
  );

-- 5. coaching_relationships 允許教練建立或更新指導關係
drop policy if exists "教練可建立自己的指導關係" on public.coaching_relationships;
create policy "教練可建立自己的指導關係"
  on public.coaching_relationships for insert
  to authenticated
  with check (
    auth.uid() = trainer_id
    and exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and p.role = 'trainer'
    )
  );

drop policy if exists "教練可更新自己的指導關係" on public.coaching_relationships;
create policy "教練可更新自己的指導關係"
  on public.coaching_relationships for update
  to authenticated
  using (auth.uid() = trainer_id)
  with check (auth.uid() = trainer_id);

-- 6. Storage Buckets：餐點照片（meal-photos）與教練證照文件（trainer-documents）
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'meal-photos',
    'meal-photos',
    false,
    10485760,
    array['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'trainer-documents',
    'trainer-documents',
    false,
    10485760,
    array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
  )
on conflict (id) do nothing;

-- meal-photos Storage RLS：學員可上傳/讀取/更新/刪除自己目錄，有效指導教練可讀取
drop policy if exists "學員可上傳餐點照片" on storage.objects;
create policy "學員可上傳餐點照片"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'meal-photos'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists "學員與有效指導教練可讀取餐點照片" on storage.objects;
create policy "學員與有效指導教練可讀取餐點照片"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'meal-photos'
    and (
      (storage.foldername(name))[1] = (select auth.uid()::text)
      or exists (
        select 1 from public.coaching_relationships r
        where r.student_id::text = (storage.foldername(name))[1]
          and r.trainer_id = (select auth.uid())
          and r.status = 'active'
      )
    )
  );

drop policy if exists "學員可更新餐點照片" on storage.objects;
create policy "學員可更新餐點照片"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'meal-photos'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  )
  with check (
    bucket_id = 'meal-photos'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists "學員可刪除餐點照片" on storage.objects;
create policy "學員可刪除餐點照片"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'meal-photos'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

-- trainer-documents Storage RLS：教練可管理自己目錄，管理者可讀取審核
drop policy if exists "教練可上傳證照文件" on storage.objects;
create policy "教練可上傳證照文件"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'trainer-documents'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists "教練與管理者可讀取證照文件" on storage.objects;
create policy "教練與管理者可讀取證照文件"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'trainer-documents'
    and (
      (storage.foldername(name))[1] = (select auth.uid()::text)
      or exists (
        select 1 from public.profiles p
        where p.user_id = (select auth.uid()) and p.role = 'admin'
      )
    )
  );

drop policy if exists "教練可更新證照文件" on storage.objects;
create policy "教練可更新證照文件"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'trainer-documents'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  )
  with check (
    bucket_id = 'trainer-documents'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists "教練可刪除證照文件" on storage.objects;
create policy "教練可刪除證照文件"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'trainer-documents'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

-- MondayClass 本機開發與測試種子資料（Seed）
-- 執行 `npx supabase db reset` 時會於套用 `supabase/migrations/` 後自動載入本檔案。
-- 測試帳號密碼皆為：Password123!
--   - 學員：student@mondayclass.test
--   - 教練（已通過且公開）：trainer@mondayclass.test
--   - 教練（需補件，供測試 AC-07-2）：trainer2@mondayclass.test
--   - 系統管理者：admin@mondayclass.test

create extension if not exists pgcrypto;

do $$
declare
  v_student_id uuid := '11111111-1111-4111-8111-111111111101';
  v_trainer_id uuid := '22222222-2222-4222-8222-222222222201';
  v_trainer2_id uuid := '22222222-2222-4222-8222-222222222202';
  v_admin_id uuid := '33333333-3333-4333-8333-333333333301';
  v_password_hash text := crypt('Password123!', gen_salt('bf'));
begin
  -- 1. 建立 Auth 測試帳號
  insert into auth.users (
    id,
    instance_id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    email_change,
    email_change_token_new,
    recovery_token
  ) values
    (
      v_student_id,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      'student@mondayclass.test',
      v_password_hash,
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"林小麥"}'::jsonb,
      now(),
      now(),
      '',
      '',
      '',
      ''
    ),
    (
      v_trainer_id,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      'trainer@mondayclass.test',
      v_password_hash,
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"陳志豪教練"}'::jsonb,
      now(),
      now(),
      '',
      '',
      '',
      ''
    ),
    (
      v_trainer2_id,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      'trainer2@mondayclass.test',
      v_password_hash,
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"張雅婷營養師"}'::jsonb,
      now(),
      now(),
      '',
      '',
      '',
      ''
    ),
    (
      v_admin_id,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      'admin@mondayclass.test',
      v_password_hash,
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"平台管理員"}'::jsonb,
      now(),
      now(),
      '',
      '',
      '',
      ''
    )
  on conflict (id) do nothing;

  insert into auth.identities (
    id,
    user_id,
    identity_data,
    provider,
    provider_id,
    last_sign_in_at,
    created_at,
    updated_at
  ) values
    (
      gen_random_uuid(),
      v_student_id,
      jsonb_build_object('sub', v_student_id::text, 'email', 'student@mondayclass.test'),
      'email',
      v_student_id::text,
      now(),
      now(),
      now()
    ),
    (
      gen_random_uuid(),
      v_trainer_id,
      jsonb_build_object('sub', v_trainer_id::text, 'email', 'trainer@mondayclass.test'),
      'email',
      v_trainer_id::text,
      now(),
      now(),
      now()
    ),
    (
      gen_random_uuid(),
      v_trainer2_id,
      jsonb_build_object('sub', v_trainer2_id::text, 'email', 'trainer2@mondayclass.test'),
      'email',
      v_trainer2_id::text,
      now(),
      now(),
      now()
    ),
    (
      gen_random_uuid(),
      v_admin_id,
      jsonb_build_object('sub', v_admin_id::text, 'email', 'admin@mondayclass.test'),
      'email',
      v_admin_id::text,
      now(),
      now(),
      now()
    )
  on conflict do nothing;

  -- 2. 指派對應角色（auth.users Trigger 預設為 student）
  update public.profiles
  set role = 'trainer', display_name = '陳志豪教練'
  where user_id = v_trainer_id;

  update public.profiles
  set role = 'trainer', display_name = '張雅婷營養師'
  where user_id = v_trainer2_id;

  update public.profiles
  set role = 'admin', display_name = '平台管理員'
  where user_id = v_admin_id;

  -- 3. 學員健康檔案（US-01）
  insert into public.health_profiles (
    user_id,
    height_cm,
    weight_kg,
    body_fat_percent,
    age,
    sex,
    activity_level,
    fitness_goal,
    preferred_exercise_type,
    dietary_restrictions,
    daily_calorie_target,
    daily_carbohydrate_target,
    daily_protein_target,
    daily_fat_target
  ) values (
    v_student_id,
    172,
    68.5,
    19.5,
    27,
    'male',
    'moderate',
    'fat_loss',
    '重量訓練與慢跑',
    '{}'::text[],
    2100,
    210,
    158,
    70
  )
  on conflict (user_id) do nothing;

  -- 4. 教練公開資料與審核申請（US-03, US-07）
  insert into public.trainer_profiles (
    user_id,
    display_name,
    specialty,
    bio,
    hourly_rate,
    currency,
    session_duration_minutes,
    is_public,
    review_status,
    approved_at
  ) values
    (
      v_trainer_id,
      '陳志豪教練',
      '肌力與體能訓練',
      'NSCA-CSCS 認證教練，專長為增肌減脂週期化訓練與動作矯正。',
      1800,
      'TWD',
      60,
      true,
      'approved',
      now()
    ),
    (
      v_trainer2_id,
      '張雅婷營養師',
      '運動營養與減脂飲食',
      '國家高考營養師，擅長外食族備餐與三大營養素比例規劃。',
      1500,
      'TWD',
      60,
      false,
      'needs_revision',
      null
    )
  on conflict (user_id) do nothing;

  insert into public.trainer_verification_applications (
    id,
    trainer_id,
    license_name,
    document_path,
    status,
    reviewer_id,
    review_comment,
    reviewed_at
  ) values
    (
      '44444444-4444-4444-8444-444444444401',
      v_trainer_id,
      'NSCA-CSCS 肌力與體能專家證照',
      '22222222-2222-4222-8222-222222222201/nsca-cscs.pdf',
      'approved',
      v_admin_id,
      '證照效期與編號核對無誤，核准公開接案。',
      now()
    ),
    (
      '44444444-4444-4444-8444-444444444402',
      v_trainer2_id,
      '國家高考營養師證書',
      '22222222-2222-4222-8222-222222222202/rd-license.pdf',
      'needs_revision',
      v_admin_id,
      '請補齊有效期限頁與正面清晰照後重新提交。',
      now()
    )
  on conflict (id) do nothing;

  -- 5. 指導關係（US-04, US-05）
  insert into public.coaching_relationships (
    trainer_id,
    student_id,
    status
  ) values (
    v_trainer_id,
    v_student_id,
    'active'
  )
  on conflict (trainer_id, student_id) do nothing;

  -- 6. 客製化課表與營養計畫（US-04）
  insert into public.workout_plans (
    id,
    trainer_id,
    student_id,
    title,
    scheduled_date,
    exercises,
    status
  ) values (
    '55555555-5555-4555-8555-555555555501',
    v_trainer_id,
    v_student_id,
    '週四下肢肌力訓練',
    '2026-12-24',
    '[{"name":"槓鈴深蹲","sets":4,"reps":8,"suggestedWeightKg":60},{"name":"羅馬尼亞硬舉","sets":3,"reps":10,"suggestedWeightKg":50}]'::jsonb,
    'published'
  )
  on conflict (id) do nothing;

  insert into public.nutrition_plans (
    id,
    trainer_id,
    student_id,
    effective_date,
    daily_calorie_target,
    carb_ratio_percent,
    protein_ratio_percent,
    fat_ratio_percent,
    carb_target_g,
    protein_target_g,
    fat_target_g,
    status
  ) values (
    '66666666-6666-4666-8666-666666666601',
    v_trainer_id,
    v_student_id,
    '2026-12-24',
    2000,
    40,
    30,
    30,
    200,
    150,
    66.7,
    'published'
  )
  on conflict (id) do nothing;

  -- 7. 學員飲食與運動打卡 + 教練回饋（US-02, US-05）
  insert into public.meal_checkins (
    id,
    student_id,
    record_date,
    meal_name,
    calories,
    carbohydrate_g,
    protein_g,
    fat_g
  ) values (
    '77777777-7777-4777-8777-777777777701',
    v_student_id,
    '2026-12-24',
    '雞胸肉地瓜能量碗',
    620,
    58,
    48,
    18
  )
  on conflict (id) do nothing;

  insert into public.workout_checkins (
    id,
    student_id,
    record_date,
    exercise_name,
    started_at,
    duration_minutes,
    notes
  ) values (
    '88888888-8888-4888-8888-888888888801',
    v_student_id,
    '2026-12-24',
    '槓鈴深蹲與核心訓練',
    '2026-12-24T19:00:00+08:00',
    55,
    'RPE 8，組間休息 90 秒'
  )
  on conflict (id) do nothing;

  insert into public.checkin_feedback (
    id,
    trainer_id,
    student_id,
    checkin_type,
    checkin_id,
    comment,
    liked
  ) values (
    '99999999-9999-4999-8999-999999999901',
    v_trainer_id,
    v_student_id,
    'meal',
    '77777777-7777-4777-8777-777777777701',
    '蛋白質攝取很到位，晚上可再補充一點深綠色蔬菜！',
    true
  )
  on conflict (id) do nothing;

  -- 8. 教練開放時段、預約與付款交易（US-03, US-06, US-08）
  insert into public.trainer_availability_slots (
    id,
    trainer_id,
    weekday,
    start_time,
    end_time,
    valid_from,
    valid_to,
    timezone,
    is_exception
  ) values
    (
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01',
      v_trainer_id,
      5,
      '10:00',
      '18:00',
      '2026-12-24',
      '2027-01-31',
      'Asia/Taipei',
      false
    ),
    (
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02',
      v_trainer_id,
      6,
      '10:00',
      '16:00',
      '2026-12-24',
      '2027-01-31',
      'Asia/Taipei',
      false
    )
  on conflict (id) do nothing;

  insert into public.bookings (
    id,
    trainer_id,
    student_id,
    course_title,
    start_at,
    end_at,
    timezone,
    price_amount,
    currency,
    status,
    change_request_type,
    requested_start_at,
    requested_end_at,
    request_status,
    request_reason
  ) values
    (
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb01',
      v_trainer_id,
      v_student_id,
      '肌力與體能一對一指導',
      '2026-12-22T14:00:00+08:00',
      '2026-12-22T15:00:00+08:00',
      'Asia/Taipei',
      1800,
      'TWD',
      'completed',
      null,
      null,
      null,
      null,
      null
    ),
    (
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb02',
      v_trainer_id,
      v_student_id,
      '下肢爆發力專項課',
      '2026-12-28T10:00:00+08:00',
      '2026-12-28T11:00:00+08:00',
      'Asia/Taipei',
      1800,
      'TWD',
      'confirmed',
      'reschedule',
      '2026-12-29T14:00:00+08:00',
      '2026-12-29T15:00:00+08:00',
      'pending',
      '臨時加班希望改至隔天下午'
    )
  on conflict (id) do nothing;

  insert into public.payment_transactions (
    id,
    booking_id,
    amount,
    currency,
    commission_rate_snapshot,
    paid_at,
    refunded_at
  ) values
    (
      'cccccccc-cccc-4ccc-8ccc-cccccccccc01',
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb01',
      1800,
      'TWD',
      0.15,
      '2026-12-22T13:50:00+08:00',
      null
    ),
    (
      'cccccccc-cccc-4ccc-8ccc-cccccccccc02',
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb02',
      1800,
      'TWD',
      0.15,
      '2026-12-24T09:00:00+08:00',
      null
    )
  on conflict (id) do nothing;
end
$$;
