import {
  ALLOWED_MEAL_PHOTO_MIME_TYPES,
  MAX_MEAL_PHOTO_SIZE_BYTES,
  type MealCheckinRecord,
  type NutritionTarget,
} from "@/types/platform";

export interface MealPhotoInput {
  mimeType: string;
  sizeBytes: number;
}

export interface MealCheckinInput {
  mealName: string;
  recordDate: string;
  calories: string;
  carbohydrateG: string;
  proteinG: string;
  fatG: string;
  photo?: MealPhotoInput | null;
}

export interface ValidatedMealCheckin {
  mealName: string;
  recordDate: string;
  calories: number;
  carbohydrateG: number;
  proteinG: number;
  fatG: number;
}

export interface WorkoutCheckinInput {
  exerciseName: string;
  recordDate: string;
  startedAt: string;
  durationMinutes: string;
  notes?: string;
}

export interface ValidatedWorkoutCheckin {
  exerciseName: string;
  recordDate: string;
  startedAt: string;
  durationMinutes: number;
  notes: string | null;
}

export type ValidationResult<T> =
  | { success: true; value: T }
  | { success: false; errors: Record<string, string> };

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function parseNonNegativeNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0) {
    return null;
  }
  return value;
}

export function validateMealPhoto(photo: MealPhotoInput): string | null {
  const allowed = ALLOWED_MEAL_PHOTO_MIME_TYPES as readonly string[];
  if (!allowed.includes(photo.mimeType)) {
    return "照片僅接受 JPG、PNG 或 WebP 格式。";
  }
  if (!Number.isFinite(photo.sizeBytes) || photo.sizeBytes <= 0) {
    return "照片檔案不可為空。";
  }
  if (photo.sizeBytes > MAX_MEAL_PHOTO_SIZE_BYTES) {
    return "單張照片大小不得超過 10 MB。";
  }
  return null;
}

export function validateMealCheckin(
  input: MealCheckinInput,
): ValidationResult<ValidatedMealCheckin> {
  const errors: Record<string, string> = {};
  const mealName = input.mealName.trim();
  const recordDate = input.recordDate.trim();

  if (!mealName) {
    errors.mealName = "請輸入餐點名稱。";
  }
  if (!isIsoDate(recordDate)) {
    errors.recordDate = "請選擇有效的紀錄日期。";
  }

  const calories = parseNonNegativeNumber(input.calories);
  if (calories === null) {
    errors.calories = "熱量須為大於或等於 0 的數字。";
  }
  const carbohydrateG = parseNonNegativeNumber(input.carbohydrateG);
  if (carbohydrateG === null) {
    errors.carbohydrateG = "碳水化合物須為大於或等於 0 的數字。";
  }
  const proteinG = parseNonNegativeNumber(input.proteinG);
  if (proteinG === null) {
    errors.proteinG = "蛋白質須為大於或等於 0 的數字。";
  }
  const fatG = parseNonNegativeNumber(input.fatG);
  if (fatG === null) {
    errors.fatG = "脂肪須為大於或等於 0 的數字。";
  }

  if (input.photo) {
    const photoError = validateMealPhoto(input.photo);
    if (photoError) {
      errors.photo = photoError;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    value: {
      mealName,
      recordDate,
      calories: calories as number,
      carbohydrateG: carbohydrateG as number,
      proteinG: proteinG as number,
      fatG: fatG as number,
    },
  };
}

export function validateWorkoutCheckin(
  input: WorkoutCheckinInput,
): ValidationResult<ValidatedWorkoutCheckin> {
  const errors: Record<string, string> = {};
  const exerciseName = input.exerciseName.trim();
  const recordDate = input.recordDate.trim();
  const startedAt = input.startedAt.trim();
  const durationRaw = input.durationMinutes.trim();

  if (!exerciseName) {
    errors.exerciseName = "請輸入運動項目。";
  }
  if (!isIsoDate(recordDate)) {
    errors.recordDate = "請選擇有效的紀錄日期。";
  }
  if (!startedAt) {
    errors.startedAt = "請輸入運動開始時間。";
  }

  const duration = Number(durationRaw);
  if (
    !durationRaw ||
    !Number.isFinite(duration) ||
    !Number.isInteger(duration) ||
    duration <= 0
  ) {
    errors.durationMinutes = "運動時長須為大於 0 的整數（分鐘）。";
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  const trimmedNotes = input.notes?.trim() ?? "";
  return {
    success: true,
    value: {
      exerciseName,
      recordDate,
      startedAt,
      durationMinutes: duration,
      notes: trimmedNotes ? trimmedNotes : null,
    },
  };
}

export function resolveEffectiveNutritionTarget(
  trainerPlan: NutritionTarget | null,
  personalTarget: NutritionTarget | null,
): NutritionTarget {
  return {
    calories: trainerPlan?.calories ?? personalTarget?.calories ?? null,
    carbohydrateG:
      trainerPlan?.carbohydrateG ?? personalTarget?.carbohydrateG ?? null,
    proteinG: trainerPlan?.proteinG ?? personalTarget?.proteinG ?? null,
    fatG: trainerPlan?.fatG ?? personalTarget?.fatG ?? null,
  };
}

export interface AchievementMetric {
  actual: number;
  target: number | null;
  percentage: number | null;
  label: string;
}

export interface DailyNutritionSummary {
  calories: AchievementMetric;
  carbohydrateG: AchievementMetric;
  proteinG: AchievementMetric;
  fatG: AchievementMetric;
}

function buildMetric(actual: number, target: number | null): AchievementMetric {
  if (target === null || !Number.isFinite(target) || target <= 0) {
    return { actual, target: null, percentage: null, label: "未設定" };
  }
  const percentage = Math.round((actual / target) * 100);
  return { actual, target, percentage, label: `${percentage}%` };
}

export function calculateDailyNutritionSummary(
  meals: Pick<
    MealCheckinRecord,
    "calories" | "carbohydrateG" | "proteinG" | "fatG"
  >[],
  trainerPlan: NutritionTarget | null,
  personalTarget: NutritionTarget | null,
): DailyNutritionSummary {
  const effective = resolveEffectiveNutritionTarget(trainerPlan, personalTarget);
  const totals = meals.reduce(
    (acc, meal) => ({
      calories: acc.calories + meal.calories,
      carbohydrateG: acc.carbohydrateG + meal.carbohydrateG,
      proteinG: acc.proteinG + meal.proteinG,
      fatG: acc.fatG + meal.fatG,
    }),
    { calories: 0, carbohydrateG: 0, proteinG: 0, fatG: 0 },
  );

  return {
    calories: buildMetric(totals.calories, effective.calories),
    carbohydrateG: buildMetric(totals.carbohydrateG, effective.carbohydrateG),
    proteinG: buildMetric(totals.proteinG, effective.proteinG),
    fatG: buildMetric(totals.fatG, effective.fatG),
  };
}
