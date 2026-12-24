import { describe, expect, it } from "vitest";
import {
  validateAndCalculateNutritionPlan,
  validateExerciseItem,
} from "@/lib/domain/plans";

describe("US-04 plans domain", () => {
  it("AC-04-1 / AC-04-4: 驗證訓練動作組數、次數與建議重量", () => {
    expect(
      validateExerciseItem({
        name: "槓鈴深蹲",
        sets: "4",
        reps: "8",
        suggestedWeightKg: "60",
      }),
    ).toEqual({
      success: true,
      value: {
        name: "槓鈴深蹲",
        sets: 4,
        reps: 8,
        suggestedWeightKg: 60,
      },
    });

    const invalid = validateExerciseItem({
      name: "",
      sets: "0",
      reps: "-5",
      suggestedWeightKg: "0",
    });
    expect(invalid.success).toBe(false);
    if (!invalid.success) {
      expect(Object.keys(invalid.errors).sort()).toEqual([
        "name",
        "reps",
        "sets",
        "suggestedWeightKg",
      ]);
    }
  });

  it("AC-04-2 / AC-04-3: 三大營養素比例總和須為 100%，並以 4/4/9 換算克數", () => {
    const valid = validateAndCalculateNutritionPlan({
      effectiveDate: "2026-12-24",
      dailyCalorieTarget: "2000",
      carbRatioPercent: "40",
      proteinRatioPercent: "30",
      fatRatioPercent: "30",
    });
    expect(valid).toEqual({
      success: true,
      value: {
        effectiveDate: "2026-12-24",
        dailyCalorieTarget: 2000,
        carbRatioPercent: 40,
        proteinRatioPercent: 30,
        fatRatioPercent: 30,
        carbTargetG: 200,
        proteinTargetG: 150,
        fatTargetG: 67,
      },
    });

    const badSum = validateAndCalculateNutritionPlan({
      effectiveDate: "2026-12-24",
      dailyCalorieTarget: "2000",
      carbRatioPercent: "50",
      proteinRatioPercent: "30",
      fatRatioPercent: "30",
    });
    expect(badSum).toEqual({
      success: false,
      errors: {
        macroRatio: "三大營養素比例總和須為 100%（目前為 110%）。",
      },
    });
  });
});
