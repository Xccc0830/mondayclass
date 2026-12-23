import { expect, test } from "@playwright/test";

test("未設定 Supabase 時登入頁會顯示設定提示並停用帳號操作", async ({
  page,
}) => {
  await page.goto("/login");

  await expect(
    page.getByText("尚未設定 Supabase，請依 .env.example 設定專案環境變數。"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "使用 Google 帳號登入" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "登入", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "註冊", exact: true }),
  ).toBeDisabled();
});

test("未設定 Supabase 時受保護頁可進入本機展示模式", async ({ page }) => {
  await page.goto("/profile");

  await expect(page.getByText("本機展示模式")).toBeVisible();
  await expect(page.getByLabel("身高（公分）")).toBeVisible();
});

test("登入、註冊與 Google 驗證狀態訊息會在登入頁正確顯示", async ({ page }) => {
  await page.goto("/login?message=missing");
  await expect(page.getByText("請輸入電子郵件及密碼。")).toBeVisible();

  await page.goto("/login?message=sign-in-failed");
  await expect(
    page.getByText("登入失敗，請確認帳號與密碼後重試。"),
  ).toBeVisible();

  await page.goto("/login?message=google-sign-in-failed");
  await expect(
    page.getByText("Google 登入失敗，請確認 Supabase 的 Google Auth 設定後重試。"),
  ).toBeVisible();

  await page.goto("/login?message=google-auth-cancelled");
  await expect(
    page.getByText("已取消 Google 登入，若需登入請再試一次。"),
  ).toBeVisible();

  await page.goto("/login?message=auth-failed");
  await expect(page.getByText("登入驗證失敗，請再試一次。")).toBeVisible();

  await page.goto("/login?message=signed-out");
  await expect(page.getByText("已成功登出。")).toBeVisible();

  await page.goto("/login?message=invalid-sign-up");
  await expect(
    page.getByText("請輸入有效電子郵件及至少 8 個字元的密碼。"),
  ).toBeVisible();

  await page.goto("/login?message=check-email");
  await expect(
    page.getByText("註冊申請已送出，請依電子郵件指示完成驗證。"),
  ).toBeVisible();
});

test("未設定 Supabase 時呼叫 /auth/callback 會導回登入頁並顯示提示", async ({
  page,
}) => {
  await page.goto("/auth/callback?code=demo-code");

  await expect(page).toHaveURL(/\/login\?message=supabase-not-configured$/);
  await expect(
    page.getByText("尚未設定 Supabase，無法完成登入或註冊。"),
  ).toBeVisible();
});
