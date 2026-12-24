import { describe, expect, it } from "vitest";
import {
  calculateDailyNutritionSummary,
  validateMealCheckin,
  validateMealPhoto,
  validateWorkoutCheckin,
} from "@/lib/domain/checkins";

describe("US-02 checkins domain", () => {
  it("AC-02-3: 接受 JPG/PNG/WebP 且 ≤10MB 的照片，拒絕不支援格式或超過 10MB", () => {
    expect(
      validateMealPhoto({ mimeType: "image/jpeg", sizeBytes: 1024 }),
    ).toBeNull();
    expect(
      validateMealPhoto({ mimeType: "image/png", sizeBytes: 10 * 1024 * 1024 }),
    ).toBeNull();
    expect(
      validateMealPhoto({ mimeType: "image/webp", sizeBytes: 500 }),
    ).toBeNull();

    expect(
      validateMealPhoto({ mimeType: "image/gif", sizeBytes: 1024 }),
    ).toBe("照片僅接受 JPG、PNG 或 WebP 格式。");
    expect(
      validateMealPhoto({
        mimeType: "image/jpeg",
        sizeBytes: 10 * 1024 * 1024 + 1,
      }),
    ).toBe("單張照片大小不得超過 10 MB。");
    expect(validateMealPhoto({ mimeType: "image/jpeg", sizeBytes: 0 })).toBe(
      "照片檔案不可為空。",
    );
  });

  it("AC-02-1 / AC-02-4: 驗證飲食與運動打卡數值邊界", () => {
    expect(
      validateMealCheckin({
        mealName: "雞胸肉便當",
        recordDate: "2026-12-24",
        calories: "550",
        carbohydrateG: "60",
        proteinG: "45",
        fatG: "12",
      }),
    ).toEqual({
      success: true,
      value: {
        mealName: "雞胸肉便當",
        recordDate: "2026-12-24",
        calories: 550,
        carbohydrateG: 60,
        proteinG: 45,
        fatG: 12,
      },
    });

    const invalidMeal = validateMealCheckin({
      mealName: " ",
      recordDate: "2026-13-40",
      calories: "-10",
      carbohydrateG: "abc",
      proteinG: "-1",
      fatG: "",
      photo: { mimeType: "application/pdf", sizeBytes: 100 },
    });
    expect(invalidMeal.success).toBe(false);
    if (!invalidMeal.success) {
      expect(Object.keys(invalidMeal.errors).sort()).toEqual([
        "calories",
        "carbohydrateG",
        "fatG",
        "mealName",
        "photo",
        "proteinG",
        "recordDate",
      ]);
    }

    expect(
      validateWorkoutCheckin({
        exerciseName: "慢跑",
        recordDate: "2026-12-24",
        startedAt: "07:30",
        durationMinutes: "0",
      }),
    ).toEqual({
      success: false,
      errors: { durationMinutes: "運動時長須為大於 0 的整數（分鐘）。" },
    });
  });

  it("AC-02-2: 目標優先序為教練計畫 > 學員個人目標 > 未設定，且可高於 100%", () => {
    const meals = [
      { calories: 1100, carbohydrateG: 120, proteinG: 80, fatG: 30 },
      { calories: 1100, carbohydrateG: 100, proteinG: 90, fatG: 20 },
    ];

    const withTrainer = calculateDailyNutritionSummary(
      meals,
      { calories: 2000, carbohydrateG: 200, proteinG: 170, fatG: 50 },
      { calories: 2500, carbohydrateG: 300, proteinG: 200, fatG: 70 },
    );
    expect(withTrainer.calories).toEqual({
      actual: 2200,
      target: 2000,
      percentage: 110,
      label: "110%",
    });
    expect(withTrainer.proteinG.label).toBe("100%");

    const withPersonalOnly = calculateDailyNutritionSummary(meals, null, {
      calories: 2000,
      carbohydrateG: 0,
      proteinG: null,
      fatG: 50,
    });
    expect(withPersonalOnly.calories.label).toBe("110%");
    expect(withPersonalOnly.carbohydrateG.label).toBe("未設定");
    expect(withPersonalOnly.proteinG.label).toBe("未設定");
  });
});
