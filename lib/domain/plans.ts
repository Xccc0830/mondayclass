import type { ExerciseItem } from "@/types/platform";

export interface NutritionPlanInput {
  dailyCalorieTarget: string;
  carbRatioPercent: string;
  proteinRatioPercent: string;
  fatRatioPercent: string;
  effectiveDate: string;
}

export interface CalculatedNutritionPlan {
  effectiveDate: string;
  dailyCalorieTarget: number;
  carbRatioPercent: number;
  proteinRatioPercent: number;
  fatRatioPercent: number;
  carbTargetG: number;
  proteinTargetG: number;
  fatTargetG: number;
}

export interface ExerciseInput {
  name: string;
  sets: string;
  reps: string;
  suggestedWeightKg: string;
}

export type PlanValidationResult<T> =
  | { success: true; value: T }
  | { success: false; errors: Record<string, string> };

export function validateExerciseItem(
  input: ExerciseInput,
): PlanValidationResult<ExerciseItem> {
  const errors: Record<string, string> = {};
  const name = input.name.trim();
  if (!name) {
    errors.name = "請輸入動作名稱。";
  }

  const sets = Number(input.sets.trim());
  if (
    !input.sets.trim() ||
    !Number.isFinite(sets) ||
    !Number.isInteger(sets) ||
    sets <= 0
  ) {
    errors.sets = "組數須為大於 0 的整數。";
  }

  const reps = Number(input.reps.trim());
  if (
    !input.reps.trim() ||
    !Number.isFinite(reps) ||
    !Number.isInteger(reps) ||
    reps <= 0
  ) {
    errors.reps = "每組次數須為大於 0 的整數。";
  }

  let suggestedWeightKg: number | null = null;
  const weightRaw = input.suggestedWeightKg.trim();
  if (weightRaw) {
    const parsedWeight = Number(weightRaw);
    if (!Number.isFinite(parsedWeight) || parsedWeight <= 0) {
      errors.suggestedWeightKg = "建議重量須為大於 0 的數字（公斤）。";
    } else {
      suggestedWeightKg = parsedWeight;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    value: {
      name,
      sets,
      reps,
      suggestedWeightKg,
    },
  };
}

export function validateAndCalculateNutritionPlan(
  input: NutritionPlanInput,
): PlanValidationResult<CalculatedNutritionPlan> {
  const errors: Record<string, string> = {};

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.effectiveDate.trim())) {
    errors.effectiveDate = "請選擇有效的適用日期。";
  }

  const calories = Number(input.dailyCalorieTarget.trim());
  if (
    !input.dailyCalorieTarget.trim() ||
    !Number.isFinite(calories) ||
    calories <= 0
  ) {
    errors.dailyCalorieTarget = "每日目標熱量須為大於 0 的數字（kcal）。";
  }

  const carb = Number(input.carbRatioPercent.trim());
  const protein = Number(input.proteinRatioPercent.trim());
  const fat = Number(input.fatRatioPercent.trim());

  if (
    !input.carbRatioPercent.trim() ||
    !Number.isFinite(carb) ||
    carb < 0
  ) {
    errors.carbRatioPercent = "碳水比例須為大於或等於 0 的數字。";
  }
  if (
    !input.proteinRatioPercent.trim() ||
    !Number.isFinite(protein) ||
    protein < 0
  ) {
    errors.proteinRatioPercent = "蛋白質比例須為大於或等於 0 的數字。";
  }
  if (!input.fatRatioPercent.trim() || !Number.isFinite(fat) || fat < 0) {
    errors.fatRatioPercent = "脂肪比例須為大於或等於 0 的數字。";
  }

  if (
    !errors.carbRatioPercent &&
    !errors.proteinRatioPercent &&
    !errors.fatRatioPercent
  ) {
    const sum = carb + protein + fat;
    if (Math.abs(sum - 100) > 1e-6) {
      errors.macroRatio = `三大營養素比例總和須為 100%（目前為 ${sum}%）。`;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    value: {
      effectiveDate: input.effectiveDate.trim(),
      dailyCalorieTarget: calories,
      carbRatioPercent: carb,
      proteinRatioPercent: protein,
      fatRatioPercent: fat,
      carbTargetG: Math.round((calories * (carb / 100)) / 4),
      proteinTargetG: Math.round((calories * (protein / 100)) / 4),
      fatTargetG: Math.round((calories * (fat / 100)) / 9),
    },
  };
}
