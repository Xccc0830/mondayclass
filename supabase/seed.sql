-- MondayClass 本機開發種子資料（Seed）
-- 執行 `npx supabase db reset` 時會於套用 `supabase/migrations/` 後自動載入本檔案。
-- 學員角色與 Google OAuth 個人資料（email、display_name、avatar_url、auth_provider、google_linked）
-- 會在帳號透過 Supabase Auth 註冊或以 Google OAuth 登入時，由 `auth.users` Trigger 自動同步至 `public.profiles`。

select 1;
