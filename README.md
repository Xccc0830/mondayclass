# MondayClass

健身教練平台，使用 Next.js App Router、TypeScript Strict、Tailwind CSS 與 Supabase SSR。

在 VS Code 中，根目錄設定檔收合於 `package.json` 下，點開左側箭頭即可查看；產生的建置、套件及測試結果目錄則不顯示。這只改變檔案總管顯示方式，不會移動或刪除檔案。複製、移動或刪除收合的 `package.json` 前，請先展開並確認選取範圍，以免連同底下檔案一起操作。

## 驗收時快速找檔案

專案依照「頁面 → 元件 → 資料處理 → 資料庫」分層，以下連結可直接開啟對應檔案。

| 老師可能詢問的功能 | 頁面入口 | 主要介面或處理程式 |
| --- | --- | --- |
| 登入、註冊與 Google 登入 | [登入頁](./app/login/page.tsx)、[登入回呼](./app/auth/callback/route.ts) | [認證操作](./actions/auth/authActions.ts) |
| 學員健康檔案 | [健康檔案頁](<./app/(student)/profile/page.tsx>) | [健康檔案表單](./components/features/profile/health-profile-form.tsx)、[檔案儲存](./actions/profile/profileActions.ts) |
| 飲食與運動打卡 | [每日打卡頁](<./app/(student)/checkins/page.tsx>) | [打卡介面](./components/features/checkins/checkin-workspace.tsx) |
| 瀏覽與預約教練 | [教練預約頁](<./app/(student)/trainers/page.tsx>) | [預約介面](./components/features/booking/trainer-booking-workspace.tsx) |
| 教練課表、營養計畫與學員回饋 | [教練工作台頁](<./app/(trainer)/trainer/page.tsx>) | [教練工作台介面](./components/features/trainer/trainer-workspace.tsx) |
| 管理者資格審核 | [資格審核頁](<./app/(admin)/admin/reviews/page.tsx>) | [審核介面](./components/features/admin/review-console.tsx) |
| 管理者營運統計 | [營運統計頁](<./app/(admin)/admin/analytics/page.tsx>) | [統計介面](./components/features/admin/analytics-dashboard.tsx) |

### 資料夾分工

| 位置 | 用途 |
| --- | --- |
| [app/](./app/) | 網站頁面與路由；`(student)`、`(trainer)`、`(admin)` 是路由分組，括號名稱不會出現在網址中。 |
| [components/](./components/) | 可重用的導覽與各功能的操作介面。 |
| [actions/](./actions/) | 依 `auth/` 認證、`profile/` 健康檔案及 `platform/` 平台功能分組的 Server Actions。 |
| [lib/domain/](./lib/domain/) | 表單驗證、數值計算、業務規則與展示資料。 |
| [lib/repositories/](./lib/repositories/) | 健康檔案及平台功能的資料讀取與儲存。 |
| [lib/supabase/](./lib/supabase/) | Supabase 連線、使用者身分與角色權限判斷。 |
| [supabase/migrations/](./supabase/migrations/) | 資料表、觸發器及資料列層級安全性（RLS）的資料庫遷移。 |
| [types/](./types/) | TypeScript 與資料庫資料型別。 |
| [e2e/](./e2e/) | 瀏覽器端到端測試；單元測試以 `*.test.ts` 放在對應程式附近。 |
| [docs/](./docs/) | 使用者故事、系統架構、同儕檢核及分工文件。 |

驗收時也可從 [middleware.ts](./middleware.ts) 說明登入狀態與頁面導向，從 [角色驗證](./lib/supabase/role-auth.ts) 說明角色檢查，從 [平台資料操作](./actions/platform/platformActions.ts) 與 [資料存取](./lib/repositories/platform.ts) 說明資料如何寫入及讀取。

## 本機啟動

1. 安裝 Node.js 22 及套件：

   ```sh
   npm install
   ```

2. 在 `.env.local` 設定 Supabase 專案網址、Publishable Key（或 ANON Key）及本機網站網址：

   ```dotenv
   NEXT_PUBLIC_SUPABASE_URL=你的_Supabase_專案網址
   NEXT_PUBLIC_SUPABASE_ANON_KEY=你的_Publishable_或_ANON_Key
   NEXT_PUBLIC_SITE_URL=http://localhost:3001
   ```

   請勿填入 Service Role Key、分享環境檔或提交本機環境設定。
3. 在 Supabase SQL Editor 依序套用 [`supabase/migrations/`](./supabase/migrations/) 內的所有遷移（或透過 Supabase GitHub 整合／`npx supabase db push` 自動套用），建立帳號角色、健康檔案資料表、Google OAuth 個人資料同步 Trigger 與 RLS 政策。
4. 在 Supabase Authentication 設定允許的重新導向網址，包含本機的 `http://localhost:3001/auth/callback`（以及部署網域的 `https://<your-domain>/auth/callback`）。
5. **啟用 Google 登入（OAuth）**：
   - 於 [Google Cloud Console](https://console.cloud.google.com/apis/credentials) 建立 OAuth 2.0 用戶端 ID（網頁應用程式），並在「已授權的重新導向 URI」加入雲端回呼網址 `https://<your-project-ref>.supabase.co/auth/v1/callback`（本機 Supabase CLI 則加入 `http://127.0.0.1:54321/auth/v1/callback`）。
   - **雲端專案**：於 Supabase Dashboard 前往 **Authentication → Providers → Google** 啟用並填入 Client ID / Secret，或在 `.env.local` 設定 `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` 與 `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_SECRET` 後執行 `npx supabase config push`。
   - **本機 Supabase CLI**：[`supabase/config.toml`](./supabase/config.toml) 已啟用 `[auth.external.google]`，設定環境變數後執行 `npx supabase start` 即可使用；詳細說明請見 [`supabase/README.md`](./supabase/README.md)。
6. 執行 `npm run dev -- --port 3001`，開啟 <http://localhost:3001>。若伺服器已在執行，不需重複啟動。

## 驗證

```sh
npm run typecheck
npm run lint
npm test
npx playwright install chromium
npm run test:e2e
npm run build
```

E2E 測試會以開發模式啟動專用測試頁，不需要 Supabase 帳號；正式環境不提供該測試頁。健康檔案的讀寫仍須 Supabase 設定及已套用資料庫遷移。

本機開發環境尚未設定 Supabase，或 Supabase 的帳號／健康檔案資料表尚未建立時，健康檔案頁會切換至本機展示模式，並使用目前分頁的 `sessionStorage` 暫存。關閉分頁即清除；資料不會同步至 Supabase，請勿在此模式輸入真實敏感資料。資料表存在但發生權限或其他資料庫錯誤時不會降級，以免隱藏正式讀寫問題。

## 同儕檢核與專案文件

- [使用者故事與 Given-When-Then 驗收條件 (`USERSTORY.md`)](./docs/USERSTORY.md)
- [系統架構與工程規範 (`ARCHITECTURE.md`)](./docs/ARCHITECTURE.md)
- [五人分工成果與四關同儕檢核報告 (`docs/PEER_REVIEW_REPORT.md`)](./docs/PEER_REVIEW_REPORT.md)

