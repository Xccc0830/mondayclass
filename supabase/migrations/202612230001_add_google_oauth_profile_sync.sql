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
    check (avatar_url is null or avatar_url ~ '^https?://');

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
    when v_raw_avatar ~ '^https?://' then v_raw_avatar
    else null
  end;
  v_auth_provider text := coalesce(
    nullif(btrim(v_app_meta->>'provider'), ''),
    'email'
  );
  v_google_linked boolean := (
    v_auth_provider = 'google'
    or (
      jsonb_typeof(v_app_meta->'providers') = 'array'
      and (v_app_meta->'providers') ? 'google'
    )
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
    auth_provider = coalesce(
      nullif(btrim(excluded.auth_provider), ''),
      public.profiles.auth_provider
    ),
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
    coalesce(
      nullif(
        btrim(
          (case when jsonb_typeof(u.raw_app_meta_data) = 'object' then u.raw_app_meta_data else '{}'::jsonb end)->>'provider'
        ),
        ''
      ),
      'email'
    ) as auth_provider,
    (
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
      )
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
  case when nu.raw_avatar_url ~ '^https?://' then nu.raw_avatar_url else null end,
  nu.auth_provider,
  nu.google_linked
from normalized_users nu
on conflict (user_id) do update
set
  email = coalesce(excluded.email, public.profiles.email),
  display_name = coalesce(excluded.display_name, public.profiles.display_name),
  avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
  auth_provider = coalesce(
    nullif(btrim(excluded.auth_provider), ''),
    public.profiles.auth_provider
  ),
  google_linked = (public.profiles.google_linked or excluded.google_linked),
  updated_at = now();
