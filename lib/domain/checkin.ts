import type { DailyNutritionTarget, ExerciseLog, FoodLog } from "@/types/platform";

export const ALLOWED_PHOTO_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const MAX_PHOTO_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export interface PhotoValidationInput {
  mimeType: string;
  sizeBytes: number;
}

export interface ValidationResult<T> {
  success: boolean;
  value?: T;
  errors: Record<string, string>;
}

/** 驗證餐點照片格式（JPG、PNG、WebP）與大小（不超過 10 MB）。 */
export function validateMealPhoto(
  input: PhotoValidationInput | null,
): { valid: true } | { valid: false; error: string } {
  if (!input) {
    return { valid: true };
  }

  const isAllowedType = (ALLOWED_PHOTO_MIME_TYPES as readonly string[]).includes(
    input.mimeType.toLowerCase(),
  );
  if (!isAllowedType) {
    return {
      valid: false,
      error: "餐點照片僅接受 JPG、PNG 或 WebP 格式。",
    };
  }

  if (input.sizeBytes <= 0 || input.sizeBytes > MAX_PHOTO_SIZE_BYTES) {
    return {
      valid: false,
      error: "單張餐點照片大小不得超過 10 MB。",
    };
  }

  return { valid: true };
}

export interface FoodLogInput {
  mealName: string;
  calories: number;
  carbsG: number;
  proteinG: number;
  fatG: number;
  logDate: string;
  photo: PhotoValidationInput | null;
}

/** 驗證每日飲食紀錄輸入，確保照片不符時不建立不完整紀錄。 */
export function validateFoodLogInput(
  input: FoodLogInput,
): ValidationResult<Omit<FoodLogInput, "photo">> {
  const errors: Record<string, string> = {};

  if (!input.mealName.trim()) {
    errors.mealName = "請輸入餐點名稱。";
  }
  if (!Number.isFinite(input.calories) || input.calories < 0) {
    errors.calories = "熱量須為大於或等於 0 的數字。";
  }
  if (!Number.isFinite(input.carbsG) || input.carbsG < 0) {
    errors.carbsG = "碳水化合物須為大於或等於 0 的數字。";
  }
  if (!Number.isFinite(input.proteinG) || input.proteinG < 0) {
    errors.proteinG = "蛋白質須為大於或等於 0 的數字。";
  }
  if (!Number.isFinite(input.fatG) || input.fatG < 0) {
    errors.fatG = "脂肪須為大於或等於 0 的數字。";
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.logDate)) {
    errors.logDate = "請選擇有效的紀錄日期。";
  }

  const photoCheck = validateMealPhoto(input.photo);
  if (!photoCheck.valid) {
    errors.photo = photoCheck.error;
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    value: {
      mealName: input.mealName.trim(),
      calories: Math.round(input.calories),
      carbsG: Number(input.carbsG.toFixed(1)),
      proteinG: Number(input.proteinG.toFixed(1)),
      fatG: Number(input.fatG.toFixed(1)),
      logDate: input.logDate,
    },
    errors: {},
  };
}

export interface ExerciseLogInput {
  exerciseName: string;
  performedAt: string;
  durationMinutes: number;
  logDate: string;
}

/** 驗證每日運動紀錄輸入。 */
export function validateExerciseLogInput(
  input: ExerciseLogInput,
): ValidationResult<ExerciseLogInput> {
  const errors: Record<string, string> = {};

  if (!input.exerciseName.trim()) {
    errors.exerciseName = "請輸入運動項目。";
  }
  if (!input.performedAt.trim()) {
    errors.performedAt = "請輸入運動時間。";
  }
  if (!Number.isFinite(input.durationMinutes) || input.durationMinutes <= 0) {
    errors.durationMinutes = "運動時長須大於 0 分鐘。";
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.logDate)) {
    errors.logDate = "請選擇有效的紀錄日期。";
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    value: {
      exerciseName: input.exerciseName.trim(),
      performedAt: input.performedAt.trim(),
      durationMinutes: Math.round(input.durationMinutes),
      logDate: input.logDate,
    },
    errors: {},
  };
}

export interface ResolvedDailyTarget {
  source: "trainer_plan" | "personal_target" | "unset";
  calories: number | null;
  carbsG: number | null;
  proteinG: number | null;
  fatG: number | null;
}

/**
 * 依 US-02 優先序決定當日目標：
 * 1. 當日有效的教練已發布營養計畫
 * 2. 學員個人每日目標
 * 3. 兩者皆無時為 null（介面顯示「未設定」，不得以 TDEE 代替）
 */
export function resolveDailyTarget(
  trainerPlan: DailyNutritionTarget | null,
  personalTarget: {
    dailyCalorieTarget: number | null;
    dailyCarbohydrateTarget: number | null;
    dailyProteinTarget: number | null;
    dailyFatTarget: number | null;
  } | null,
): ResolvedDailyTarget {
  if (trainerPlan && trainerPlan.status === "published") {
    return {
      source: "trainer_plan",
      calories: trainerPlan.calories,
      carbsG: trainerPlan.carbsG,
      proteinG: trainerPlan.proteinG,
      fatG: trainerPlan.fatG,
    };
  }

  if (
    personalTarget &&
    (personalTarget.dailyCalorieTarget !== null ||
      personalTarget.dailyCarbohydrateTarget !== null ||
      personalTarget.dailyProteinTarget !== null ||
      personalTarget.dailyFatTarget !== null)
  ) {
    return {
      source: "personal_target",
      calories: personalTarget.dailyCalorieTarget,
      carbsG: personalTarget.dailyCarbohydrateTarget,
      proteinG: personalTarget.dailyProteinTarget,
      fatG: personalTarget.dailyFatTarget,
    };
  }

  return {
    source: "unset",
    calories: null,
    carbsG: null,
    proteinG: null,
    fatG: null,
  };
}

export interface MacroCompletion {
  recorded: number;
  target: number | null;
  /** 若目標未設定或為 0，則為 null（介面顯示「未設定」）；可高於 100。 */
  percentage: number | null;
}

export interface DailyCheckinSummary {
  totalCalories: number;
  totalCarbsG: number;
  totalProteinG: number;
  totalFatG: number;
  totalExerciseMinutes: number;
  calories: MacroCompletion;
  carbs: MacroCompletion;
  protein: MacroCompletion;
  fat: MacroCompletion;
}

function computeCompletion(recorded: number, target: number | null): MacroCompletion {
  if (target === null || target <= 0) {
    return { recorded, target, percentage: null };
  }
  return {
    recorded,
    target,
    percentage: Math.round((recorded / target) * 100),
  };
}

/** 計算指定日期的飲食總量、運動時長與各營養素達成率。 */
export function calculateDailyCheckinSummary(
  foodLogs: readonly FoodLog[],
  exerciseLogs: readonly ExerciseLog[],
  target: ResolvedDailyTarget,
): DailyCheckinSummary {
  const totalCalories = foodLogs.reduce((sum, item) => sum + item.calories, 0);
  const totalCarbsG = Number(
    foodLogs.reduce((sum, item) => sum + item.carbsG, 0).toFixed(1),
  );
  const totalProteinG = Number(
    foodLogs.reduce((sum, item) => sum + item.proteinG, 0).toFixed(1),
  );
  const totalFatG = Number(
    foodLogs.reduce((sum, item) => sum + item.fatG, 0).toFixed(1),
  );
  const totalExerciseMinutes = exerciseLogs.reduce(
    (sum, item) => sum + item.durationMinutes,
    0,
  );

  return {
    totalCalories,
    totalCarbsG,
    totalProteinG,
    totalFatG,
    totalExerciseMinutes,
    calories: computeCompletion(totalCalories, target.calories),
    carbs: computeCompletion(totalCarbsG, target.carbsG),
    protein: computeCompletion(totalProteinG, target.proteinG),
    fat: computeCompletion(totalFatG, target.fatG),
  };
}
