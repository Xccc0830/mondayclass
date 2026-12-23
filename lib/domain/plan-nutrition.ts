import type { WorkoutExerciseItem } from "@/types/platform";

export interface NutritionMacroGrams {
  carbsG: number;
  proteinG: number;
  fatG: number;
}

export interface NutritionPlanInput {
  calories: number;
  carbsPercent: number;
  proteinPercent: number;
  fatPercent: number;
}

export interface NutritionPlanValidationResult {
  success: boolean;
  grams?: NutritionMacroGrams;
  error?: string;
}

/**
 * 依 US-04 規則驗證每日營養計畫比例並換算克數：
 * - 三大營養素比例總和須為 100%
 * - 碳水化合物與蛋白質每公克 4 kcal，脂肪每公克 9 kcal
 */
export function validateAndComputeNutritionPlan(
  input: NutritionPlanInput,
): NutritionPlanValidationResult {
  if (!Number.isFinite(input.calories) || input.calories <= 0) {
    return {
      success: false,
      error: "每日目標熱量須大於 0 kcal。",
    };
  }

  const { carbsPercent, proteinPercent, fatPercent } = input;
  if (
    [carbsPercent, proteinPercent, fatPercent].some(
      (value) => !Number.isFinite(value) || value < 0 || value > 100,
    )
  ) {
    return {
      success: false,
      error: "三大營養素比例須介於 0% 至 100% 之間。",
    };
  }

  const totalPercent = Math.round((carbsPercent + proteinPercent + fatPercent) * 100) / 100;
  if (totalPercent !== 100) {
    return {
      success: false,
      error: `三大營養素比例總和須為 100%（目前為 ${totalPercent}%）。`,
    };
  }

  return {
    success: true,
    grams: {
      carbsG: Math.round((input.calories * (carbsPercent / 100)) / 4),
      proteinG: Math.round((input.calories * (proteinPercent / 100)) / 4),
      fatG: Math.round((input.calories * (fatPercent / 100)) / 9),
    },
  };
}

/** 驗證訓練課表動作項目（組數、次數、選填建議重量）。 */
export function validateWorkoutExercises(
  items: readonly WorkoutExerciseItem[],
): { valid: boolean; error?: string } {
  if (items.length === 0) {
    return { valid: false, error: "課表至少須包含一個訓練動作。" };
  }

  for (const item of items) {
    if (!item.exerciseName.trim()) {
      return { valid: false, error: "所有訓練動作皆須填寫動作名稱。" };
    }
    if (!Number.isInteger(item.sets) || item.sets <= 0) {
      return { valid: false, error: `「${item.exerciseName}」的組數須為正整數。` };
    }
    if (!Number.isInteger(item.reps) || item.reps <= 0) {
      return { valid: false, error: `「${item.exerciseName}」的每組次數須為正整數。` };
    }
    if (
      item.suggestedWeightKg !== null &&
      (!Number.isFinite(item.suggestedWeightKg) || item.suggestedWeightKg < 0)
    ) {
      return {
        valid: false,
        error: `「${item.exerciseName}」的建議重量須為大於或等於 0 的數字。`,
      };
    }
  }

  return { valid: true };
}
