import { describe, expect, it } from "vitest";
import {
  calculateDailyCheckinSummary,
  MAX_PHOTO_SIZE_BYTES,
  resolveDailyTarget,
  validateExerciseLogInput,
  validateFoodLogInput,
  validateMealPhoto,
} from "./checkin";

describe("validateMealPhoto", () => {
  it("accepts null, JPG, PNG, and WebP within 10 MB", () => {
    expect(validateMealPhoto(null).valid).toBe(true);
    expect(
      validateMealPhoto({ mimeType: "image/jpeg", sizeBytes: 1024 }).valid,
    ).toBe(true);
    expect(
      validateMealPhoto({ mimeType: "image/png", sizeBytes: MAX_PHOTO_SIZE_BYTES })
        .valid,
    ).toBe(true);
    expect(
      validateMealPhoto({ mimeType: "image/webp", sizeBytes: 500_000 }).valid,
    ).toBe(true);
  });

  it("rejects invalid MIME types or files over 10 MB", () => {
    const badMime = validateMealPhoto({ mimeType: "image/gif", sizeBytes: 1000 });
    expect(badMime.valid).toBe(false);

    const tooLarge = validateMealPhoto({
      mimeType: "image/jpeg",
      sizeBytes: MAX_PHOTO_SIZE_BYTES + 1,
    });
    expect(tooLarge.valid).toBe(false);
  });
});

describe("validateFoodLogInput & validateExerciseLogInput", () => {
  it("blocks incomplete food log when photo is invalid", () => {
    const result = validateFoodLogInput({
      mealName: "雞胸肉沙拉",
      calories: 450,
      carbsG: 30,
      proteinG: 42,
      fatG: 15,
      logDate: "2026-12-23",
      photo: { mimeType: "application/pdf", sizeBytes: 1000 },
    });
    expect(result.success).toBe(false);
    expect(result.errors.photo).toBeDefined();
  });

  it("validates valid exercise log", () => {
    const result = validateExerciseLogInput({
      exerciseName: "深蹲訓練",
      performedAt: "18:30",
      durationMinutes: 45,
      logDate: "2026-12-23",
    });
    expect(result.success).toBe(true);
    expect(result.value?.durationMinutes).toBe(45);
  });
});

describe("resolveDailyTarget & calculateDailyCheckinSummary", () => {
  it("prefers published trainer nutrition plan over personal target", () => {
    const resolved = resolveDailyTarget(
      {
        id: "np-1",
        trainerId: "t-1",
        trainerName: "林教練",
        studentId: "s-1",
        targetDate: "2026-12-23",
        calories: 2000,
        carbsPercent: 40,
        proteinPercent: 30,
        fatPercent: 30,
        carbsG: 200,
        proteinG: 150,
        fatG: 67,
        status: "published",
        updatedAt: "2026-12-23T08:00:00+08:00",
      },
      {
        dailyCalorieTarget: 1800,
        dailyCarbohydrateTarget: 180,
        dailyProteinTarget: 120,
        dailyFatTarget: 60,
      },
    );
    expect(resolved.source).toBe("trainer_plan");
    expect(resolved.calories).toBe(2000);
  });

  it("returns unset when neither published trainer plan nor personal target exists", () => {
    const resolved = resolveDailyTarget(null, null);
    expect(resolved.source).toBe("unset");
    expect(resolved.calories).toBeNull();
  });

  it("allows completion percentage above 100% and returns null when target is 0 or unset", () => {
    const summary = calculateDailyCheckinSummary(
      [
        {
          id: "f1",
          studentId: "s1",
          logDate: "2026-12-23",
          mealName: "午餐",
          calories: 1200,
          carbsG: 100,
          proteinG: 60,
          fatG: 40,
          photoUrl: null,
          photoMimeType: null,
          photoSizeBytes: null,
          createdAt: "2026-12-23T12:00:00+08:00",
        },
      ],
      [],
      {
        source: "personal_target",
        calories: 1000,
        carbsG: 0,
        proteinG: null,
        fatG: 50,
      },
    );

    expect(summary.calories.percentage).toBe(120);
    expect(summary.carbs.percentage).toBeNull();
    expect(summary.protein.percentage).toBeNull();
    expect(summary.fat.percentage).toBe(80);
  });
});
