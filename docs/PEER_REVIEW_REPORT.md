# 期末驗收準備：五人分工成果整理與四關同儕檢核報告

> 本文件供兩輪同儕檢核使用。檢核員可依據下方的**組員分工與成果連結**，逐項對應**四關審查標準**與**測試 1:1 映射表**進行查核並填寫檢核結果。

---

## 一、五人一組工作分配與工作成果

> 請組員於課堂檢核前，將 `[填入組員姓名 / GitHub ID]` 替換為實際組員資料。

| 角色 | 負責組員 | 評量核心 | 目前專案工作成果與佐證路徑 |
| :--- | :--- | :--- | :--- |
| **1. 產品與規格設計師**<br>*(Product & Spec Owner)* | `[組員 1 / GitHub ID]` | 需求轉化精準度、模組邊界劃分、範疇控制（MVP） | - 撰寫並維護 [USERSTORY.md](./USERSTORY.md)，涵蓋學員（US-01～03）、教練（US-04～06）、管理者（US-07～08）共 8 項 User Story。<br>- 全數統一為 **Given-When-Then** 格式，且每項均含正常路徑與至少 2 個異常／邊界情境（數值邊界、必填缺漏、格式錯誤、重複預約、權限不足等）。<br>- MVP 第一階段聚焦 US-01 垂直閉環交付，避免功能蔓延。 |
| **2. 脈絡架構與合約守門員**<br>*(Context & Contract Architect)* | `[組員 2 / GitHub ID]` | 知識庫治理、全域約束、跨領域介面合約（Contract-First） | - 制定 [.github/copilot-instructions.md](../.github/copilot-instructions.md) 與 [ARCHITECTURE.md](./ARCHITECTURE.md)，規範 Next.js App Router、TypeScript Strict（嚴禁 `any`）、繁體中文用語與 Supabase SSR／RLS 安全原則。<br>- 定義資料表與型別合約：[202611160001_create_health_profiles.sql](../supabase/migrations/202611160001_create_health_profiles.sql)、[types/database.types.ts](../types/database.types.ts)、[types/profile.ts](../types/profile.ts)、[types/profile-action.ts](../types/profile-action.ts)。 |
| **3. 領域全端協作者 A（學員端）**<br>*(Domain Full-Stack Orchestrator - Domain A)* | `[組員 3 / GitHub ID]` | 學員業務模組垂直貫穿交付（UI → Server Action → DB）與邊界防禦 | - 完成 **US-01 健康檔案與目標設定**垂直閉環：<br>  - 前端頁面與互動表單：[app/(student)/profile/](<../app/(student)/profile/>)、[components/features/profile/](../components/features/profile/)。<br>  - 領域驗證與 BMR/TDEE 計算：[lib/domain/profile-validation.ts](../lib/domain/profile-validation.ts)、[lib/domain/energy.ts](../lib/domain/energy.ts)。<br>  - 後端 Server Action 與權限檢查：[actions/profile/profileActions.ts](../actions/profile/profileActions.ts)、[middleware.ts](../middleware.ts)。<br>  - 單元測試覆蓋所有數值邊界、缺漏與權限防禦。 |
| **4. 領域全端協作者 B（教練／管理端）**<br>*(Domain Full-Stack Orchestrator - Domain B)* | `[組員 4 / GitHub ID]` | 教練／管理者模組合約對接、認證與共用基礎建設 | - 完成登入認證流程與回呼處理：[app/login/page.tsx](../app/login/page.tsx)、[actions/auth/authActions.ts](../actions/auth/authActions.ts)、[app/auth/callback/](../app/auth/callback/)。<br>- 建置 Supabase SSR Client 與資料表狀態防護（防止權限／資料庫錯誤被誤判降級）：[lib/supabase/server.ts](../lib/supabase/server.ts)、[lib/supabase/schema-status.ts](../lib/supabase/schema-status.ts) 及 [lib/supabase/schema-status.test.ts](../lib/supabase/schema-status.test.ts)。<br>- 下一迭代承接 US-04～US-08 垂直交付。 |
| **5. 系統整合與體驗防禦者**<br>*(Integration & UX Guardian)* | `[組員 5 / GitHub ID]` | PR 四關審查、設計系統一致、E2E 與 CI 自動化把關 | - 建立 GitHub Actions CI 流水線（`lint`、`typecheck`、`test`、`build`、`test:e2e`）：[.github/workflows/ci.yml](../.github/workflows/ci.yml)。<br>- 建立四關審查 PR 範本：[.github/pull_request_template.md](../.github/pull_request_template.md)。<br>- 建立 Playwright E2E 測試與獨立測試路由：[e2e/profile.spec.ts](../e2e/profile.spec.ts)、[playwright.config.ts](../playwright.config.ts)、[app/e2e-test/profile/](../app/e2e-test/profile/)。<br>- 執行「去假斷言」審查，將 [lib/domain/energy.test.ts](../lib/domain/energy.test.ts) 的 `.not.toBeNull()` 強化為精確四捨五入數值斷言。 |

---

## 二、US-01 驗收條件（AC）與自動化測試 1:1 映射表

本表證明第二關「每個測試案例均對應明確 AC，且無虛無斷言或反向編造」：

| AC 編號 | 驗收情境摘要 | 單元／整合測試對應 | E2E 測試對應 |
| :--- | :--- | :--- | :--- |
| **AC-01-1** | 欄位單位（cm/kg/%/歲）與選項顯示 | —（UI 顯示由 E2E 驗證） | `e2e/profile.spec.ts`: `顯示健康資料單位與未設定的每日目標` |
| **AC-01-2** | 有效端點（50–250、20–300、1–75、13–120）與小數 | `profile-validation.test.ts`: `接受數值端點與小數身高、體重及體脂率` | `e2e/profile.spec.ts`: `接受數值範圍端點並拒絕 0、負數、非數字及超上限` |
| **AC-01-3** | 身高 0 / 負數 / 非數字 / 超出範圍 | `profile-validation.test.ts`: `it.each` 身高 4 組案例 | `e2e/profile.spec.ts`: 身高 `0, -1, 251, abc` |
| **AC-01-4** | 體重 0 / 負數 / 非數字 / 超出範圍 | `profile-validation.test.ts`: `it.each` 體重 4 組案例 | `e2e/profile.spec.ts`: 體重 `0, -1, 301, abc` |
| **AC-01-5** | 體脂率 0 / 負數 / 非數字 / 超出範圍 | `profile-validation.test.ts`: `it.each` 體脂率 4 組案例 | `e2e/profile.spec.ts`: 體脂率 `0, -1, 76, abc` |
| **AC-01-6** | 年齡 0 / 負數 / 非數字 / 超出範圍 / 非整數 | `profile-validation.test.ts`: `it.each` 年齡 5 組案例 | `e2e/profile.spec.ts`: 年齡 `0, -1, 121, abc, 30.5` |
| **AC-01-7** | 7 個必填欄位缺漏阻止儲存，選填可留空 | `profile-validation.test.ts`: `每個必填欄位缺漏時均回報必填錯誤`、`接受有效必填資料，並保留可留空的偏好與目標` | `e2e/profile.spec.ts`: `未填寫必填欄位時阻止儲存並列出待填資料` |
| **AC-01-8** | 飲食限制複選與「其他」補充說明 | `profile-validation.test.ts`: `可複選飲食限制及填寫其他說明` | `e2e/profile.spec.ts`: `可複選飲食限制並補充其他說明` |
| **AC-01-9** | 男女 Mifflin-St Jeor BMR 計算與端點精確值 | `energy.test.ts`: `calculateBmr`（含端點精確值 `453` / `3968`） | `e2e/profile.spec.ts`: `有效輸入會即時顯示四捨五入的 BMR 與 TDEE` |
| **AC-01-10** | 5 種活動係數 TDEE 計算與端點精確值 | `energy.test.ts`: `calculateTdee`（5 係數 + 端點精確值 `543` / `7538`） | `e2e/profile.spec.ts`: `有效輸入會即時顯示四捨五入的 BMR 與 TDEE` |
| **AC-01-11** | 必要資料缺漏或無效時不顯示推測值並列出欄位 | `energy.test.ts`: 缺漏與多欄位無效案例 | `e2e/profile.spec.ts`: `未填寫必填欄位時阻止儲存並列出待填資料` |
| **AC-01-12** | 未設定每日目標顯示「未設定」，不以 TDEE 代替 | `profile-validation.test.ts`: `未設定每日目標維持未設定，不以 TDEE 回填` | `e2e/profile.spec.ts`: `顯示健康資料單位與未設定的每日目標` |
| **AC-01-13** | 未登入、非學員權限不足與資料庫寫入防禦 | `actions/profile/profileActions.test.ts`: 驗證失敗、未登入、非學員權限不足、DB 失敗、成功寫入 + `revalidatePath` | `e2e/profile.spec.ts`: `展示模式可暫存健康檔案並於同一分頁重新載入`、`未設定 Supabase 時正式健康檔案頁自動進入展示模式` |

---

## 三、四關審查檢核表（自檢結果）

#### 1. 需求與驗收條件 (AC) 審查
- [x] User Story 具備清晰的驗收條件 (Given-When-Then 格式)。
- [x] 驗收條件完整涵蓋了「正常路徑」與至少 2 個「異常/邊界路徑」。

#### 2. 測試腳本對齊度審查
- [x] 每個測試案例均明確對應一條驗收條件 (無多餘或遺漏)。
- [x] 單元測試已覆蓋邊界值與例外拋出（含 Server Action 權限與錯誤處理）。
- [x] E2E / 整合測試已驗證端到端操作流程與資料狀態變化（註：CI 無外部 Supabase 憑證時，E2E 透過獨立 `/e2e-test/profile` 驗證前端互動與暫存狀態，資料庫寫入與權限鏈路則由 `actions/profile/profileActions.test.ts` 與 Supabase Migration RLS 驗證）。
- [x] 經人工檢查，無「虛無斷言 (`assert is not None` / `.not.toBeNull()`)」或「循環論證測試」。

#### 3. 測試執行真實性
- [x] GitHub Actions CI 流水線全數通過 (`.github/workflows/ci.yml`，無手動 Skip 測試)。

#### 4. 合併裁決 (Decision)
- [ ] `[Request Changes]` 需求/測試不符，退回修正。
- [x] `[Approve]` 通過 4 關驗收，准許整合至 `main`。

---

## 四、同儕檢核紀錄表（供兩輪檢核員填寫）

### 第一輪同儕檢核

- **檢核員姓名／組別**：`[待填]`
- **檢核日期**：`[待填]`
- **四關審查結果**：
  - 第一關（AC 完整性）：`[ ] 通過  [ ] 需修正` — 備註：
  - 第二關（測試對齊度）：`[ ] 通過  [ ] 需修正` — 備註：
  - 第三關（CI 真實性）：`[ ] 通過  [ ] 需修正` — 備註：
  - 第四關（綜合裁決）：`[ ] Approve  [ ] Request Changes`
- **具體改善建議（Actionable Feedback）**：
  1. 

### 第二輪同儕檢核

- **檢核員姓名／組別**：`[待填]`
- **檢核日期**：`[待填]`
- **第一輪建議改善確認**：`[ ] 已完成修正  [ ] 部分未完成`
- **四關審查結果**：
  - 第一關（AC 完整性）：`[ ] 通過  [ ] 需修正` — 備註：
  - 第二關（測試對齊度）：`[ ] 通過  [ ] 需修正` — 備註：
  - 第三關（CI 真實性）：`[ ] 通過  [ ] 需修正` — 備註：
  - 第四關（綜合裁決）：`[ ] Approve  [ ] Request Changes`
- **總評**：
  1. 
