# Supabase 設定與資料庫遷移（含 Google OAuth）

本目錄管理 MondayClass 的 Supabase CLI 設定、Google OAuth 外部身分驗證設定、資料庫結構遷移（Migrations）與種子資料。

## 目錄結構

- [`config.toml`](./config.toml)：Supabase CLI 設定檔，定義本機 API／資料庫連接埠、Auth 允許回呼白名單（`/auth/callback`）與 `[auth.external.google]` Google OAuth 設定。
- [`migrations/202611160001_create_health_profiles.sql`](./migrations/202611160001_create_health_profiles.sql)：建立 `public.profiles`、`public.health_profiles`、預設學員角色 Trigger 與 RLS 政策。
- [`migrations/202611300001_enforce_student_role_health_profiles_rls.sql`](./migrations/202611300001_enforce_student_role_health_profiles_rls.sql)：強化 `public.health_profiles` RLS，要求同時具備本人 `auth.uid()` 與 `student` 角色。
- [`migrations/202612230001_add_google_oauth_profile_sync.sql`](./migrations/202612230001_add_google_oauth_profile_sync.sql)：擴充 `public.profiles` 以儲存並自動同步 Google OAuth 帳號資訊（`email`、`display_name`、`avatar_url`、`auth_provider`、`google_linked`、`updated_at`），支援首次 Google 註冊與既有信箱帳號自動連結 Google 身分，同時保留既有角色權限（RBAC）。
- [`seed.sql`](./seed.sql)：本機 `supabase db reset` 使用的種子腳本。

## 啟用 Google OAuth 步驟

### 1. Google Cloud Console 建立 OAuth 2.0 憑證

1. 前往 [Google Cloud Console — Credentials](https://console.cloud.google.com/apis/credentials) 建立 **OAuth 2.0 用戶端 ID**（應用程式類型選擇「網頁應用程式」）。
2. 在 **OAuth 同意畫面（Data Access / Scopes）** 確認包含：`openid`、`.../auth/userinfo.email`、`.../auth/userinfo.profile`。
3. 在 **已授權的 JavaScript 來源（Authorized JavaScript origins）** 加入：
   - 本機開發：`http://localhost:3000`
   - 正式網域：`https://<your-production-domain>`
4. 在 **已授權的重新導向 URI（Authorized redirect URIs）** 加入：
   - Supabase 雲端專案回呼網址：`https://<your-project-ref>.supabase.co/auth/v1/callback`
   - Supabase CLI 本機開發回呼網址：`http://127.0.0.1:54321/auth/v1/callback`
5. 記下產生的 **Client ID** 與 **Client Secret**（切勿提交至 Git）。

### 2. Supabase 雲端專案設定（Dashboard 或 CLI）

- **方式 A：透過 Supabase Dashboard**
  1. 開啟 **Authentication → Providers → Google**，開啟 **Enable Sign in with Google**，填入 Google **Client ID** 與 **Client Secret** 並儲存。
  2. 開啟 **Authentication → URL Configuration**，確認 **Site URL** 及 **Redirect URLs** 包含 `http://localhost:3000/auth/callback` 與正式環境的 `https://<your-domain>/auth/callback`。

- **方式 B：透過 Supabase CLI 推送設定（Config as Code）**
  ```sh
  # 驗證 supabase/config.toml 語法與結構
  npx supabase config validate

  # 於專案根目錄 .env.local 設定憑證後，推送 Auth 設定至已連結的雲端專案
  npx supabase link --project-ref <your-project-ref>
  npx supabase config push
  ```

### 3. 本機 Supabase CLI 啟動

1. 於專案根目錄 `.env.local`（或 `.env`）填入：
   ```dotenv
   SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
   SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_SECRET=your-google-client-secret
   ```
2. 啟動本機 Supabase 服務並套用所有遷移：
   ```sh
   npx supabase start
   ```

## Google OAuth 與資料庫角色同步機制

- 使用者首次透過 Google OAuth 登入時，`auth.users` 新增紀錄會觸發 `create_profile_after_signup`（執行 `public.create_student_profile()`），自動於 `public.profiles` 建立預設 `role = 'student'`，並同步寫入 Google 回傳的 `email`、顯示名稱（`full_name` / `name`）、頭像網址（`avatar_url` / `picture`，僅允許 `http(s)://` 網址）、`auth_provider = 'google'` 與 `google_linked = true`。
- 若使用者先前曾以電子郵件註冊，後續改用相同信箱的 Google 帳號登入，Supabase Auth 更新 `auth.users` 時會觸發 `sync_profile_after_auth_user_update`，自動補齊 Google 顯示名稱、頭像與 `google_linked = true`，且**不會覆寫既有 `role`**（確保教練或管理者不會被降級為學員）。
