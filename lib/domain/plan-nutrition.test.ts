import { describe, expect, it } from "vitest";
import {
  validateAndComputeNutritionPlan,
  validateWorkoutExercises,
} from "./plan-nutrition";

describe("validateAndComputeNutritionPlan", () => {
  it("computes grams accurately when macro percentages sum to 100%", () => {
    const result = validateAndComputeNutritionPlan({
      calories: 2000,
      carbsPercent: 40,
      proteinPercent: 30,
      fatPercent: 30,
    });
    expect(result.success).toBe(true);
    expect(result.grams).toEqual({
      carbsG: 200, // 800 / 4
      proteinG: 150, // 600 / 4
      fatG: 67, // 600 / 9 = 66.67 -> 67
    });
  });

  it("blocks when macro percentages do not equal 100%", () => {
    const under = validateAndComputeNutritionPlan({
      calories: 2000,
      carbsPercent: 40,
      proteinPercent: 30,
      fatPercent: 20,
    });
    expect(under.success).toBe(false);
    expect(under.error).toContain("100%");

    const over = validateAndComputeNutritionPlan({
      calories: 2000,
      carbsPercent: 50,
      proteinPercent: 30,
      fatPercent: 30,
    });
    expect(over.success).toBe(false);
  });
});

describe("validateWorkoutExercises", () => {
  it("validates non-empty exercises with positive sets/reps", () => {
    expect(
      validateWorkoutExercises([
        {
          id: "1",
          exerciseName: "槓鈴深蹲",
          sets: 4,
          reps: 8,
          suggestedWeightKg: 60,
        },
      ]).valid,
    ).toBe(true);

    expect(validateWorkoutExercises([]).valid).toBe(false);
  });
});
