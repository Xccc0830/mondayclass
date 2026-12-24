import { expect, test } from "@playwright/test";

test("US-02: 每日打卡頁可新增飲食與運動紀錄並即時更新達成率", async ({ page }) => {
  await page.goto("/checkins");

  await expect(
    page.getByRole("heading", { name: "每日飲食與運動紀錄打卡" }),
  ).toBeVisible();
  await expect(page.getByText("雞胸肉地瓜便當")).toBeVisible();

  await page.getByLabel("餐點名稱").fill("希臘優格堅果碗");
  await page.getByLabel("熱量（kcal）").fill("440");
  await page.getByLabel("碳水（公克）").fill("42");
  await page.getByLabel("蛋白質（公克）").fill("22");
  await page.getByLabel("脂肪（公克）").fill("16");
  await page.getByRole("button", { name: "儲存飲食紀錄" }).click();

  await expect(page.getByText("已新增飲食打卡紀錄。")).toBeVisible();
  await expect(page.getByText("希臘優格堅果碗")).toBeVisible();
  await expect(page.getByText("已記錄 1000 / 2000")).toBeVisible();
  await expect(page.getByText("50%").first()).toBeVisible(); // (560+440)/2000 = 50%
});

test("US-03: 教練預約頁僅顯示已通過審核且公開的教練並可建立預約", async ({
  page,
}) => {
  await page.goto("/trainers");

  await expect(
    page.getByRole("heading", { name: "陳宇軒 教練" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "林思穎 營養師／教練" }),
  ).toBeVisible();
  await expect(page.getByText("未審核測試教練")).toBeHidden();

  await page.getByRole("button", { name: /預約.*2026\/12\/28/ }).first().click();
  await expect(page.getByText(/已送出預約：陳宇軒 教練/)).toBeVisible();
});

test("US-04/05/06: 教練工作台驗證營養比例總和 100% 並自動換算克數", async ({
  page,
}) => {
  await page.goto("/trainer");

  await expect(page.getByRole("heading", { name: "教練工作台" })).toBeVisible();

  await page.getByLabel("碳水（%）").fill("50");
  await page.getByLabel("蛋白質（%）").fill("30");
  await page.getByLabel("脂肪（%）").fill("30");
  await page.getByRole("button", { name: "發布營養計畫並換算克數" }).click();
  await expect(
    page.getByText("三大營養素比例總和須為 100%（目前為 110%）。"),
  ).toBeVisible();

  await page.getByLabel("碳水（%）").fill("40");
  await page.getByRole("button", { name: "發布營養計畫並換算克數" }).click();
  await expect(page.getByText(/碳水 200 g/)).toBeVisible();
  await expect(page.getByText(/蛋白質 150 g/)).toBeVisible();
  await expect(page.getByText(/脂肪 67 g/)).toBeVisible();
});

test("US-07: 管理者可審核教練資格並更新狀態", async ({ page }) => {
  await page.goto("/admin/reviews");

  await expect(page.getByText("張家豪 教練")).toBeVisible();
  await page.getByRole("button", { name: "已通過" }).first().click();
  await expect(
    page.getByText("已將 張家豪 教練 的資格申請更新為「已通過」。"),
  ).toBeVisible();
});

test("US-08: 營運統計儀表板拒絕倒置日期並正確顯示指標", async ({ page }) => {
  await page.goto("/admin/analytics");

  await expect(page.getByText("TWD 4,000")).toBeVisible();
  await expect(page.getByText("TWD 490")).toBeVisible(); // 1800*0.15 + 2200*0.10 = 270 + 220 = 490

  await page.getByLabel("開始日期").fill("2026-12-31");
  await page.getByLabel("結束日期").fill("2026-12-01");
  await page.getByRole("button", { name: "查詢統計" }).click();
  await expect(page.getByText("結束日期不得早於開始日期。")).toBeVisible();
});
