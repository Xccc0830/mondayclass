import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import {
  findHealthProfileByUserId,
  mapHealthProfileToInsert,
  mapRowToHealthProfile,
  upsertHealthProfile,
  type HealthProfileRow,
} from "@/lib/repositories/health-profile";
import type { Database } from "@/types/database.types";
import type { HealthProfile } from "@/types/profile";

const sampleProfile: HealthProfile = {
  heightCm: 172.5,
  weightKg: 68,
  bodyFatPercent: 18.5,
  age: 28,
  sex: "male",
  activityLevel: "moderate",
  fitnessGoal: "fat_loss",
  preferredExerciseType: "重量訓練",
  dietaryRestrictions: ["dairy_free", "other"],
  dietaryOther: "不吃香菜",
  dailyCalorieTarget: 2100,
  dailyCarbohydrateTarget: 220,
  dailyProteinTarget: 150,
  dailyFatTarget: null,
};

const sampleRow: HealthProfileRow = {
  user_id: "student-1",
  height_cm: 172.5,
  weight_kg: 68,
  body_fat_percent: 18.5,
  age: 28,
  sex: "male",
  activity_level: "moderate",
  fitness_goal: "fat_loss",
  preferred_exercise_type: "重量訓練",
  dietary_restrictions: ["dairy_free", "other"],
  dietary_other: "不吃香菜",
  daily_calorie_target: 2100,
  daily_carbohydrate_target: 220,
  daily_protein_target: 150,
  daily_fat_target: null,
  created_at: "2026-11-30T00:00:00Z",
  updated_at: "2026-11-30T00:00:00Z",
};

function createPostgrestError(code: string): PostgrestError {
  return {
    code,
    message: "db error",
    details: "",
    hint: "",
    name: "PostgrestError",
    toJSON() {
      return {
        name: "PostgrestError",
        code,
        message: "db error",
        details: "",
        hint: "",
      };
    },
  };
}

describe("health-profile repository", () => {
  it("正確在資料庫列與領域物件之間雙向轉換", () => {
    const domain = mapRowToHealthProfile(sampleRow);
    expect(domain).toEqual(sampleProfile);

    const insertPayload = mapHealthProfileToInsert("student-1", domain);
    expect(insertPayload).toEqual({
      user_id: "student-1",
      height_cm: 172.5,
      weight_kg: 68,
      body_fat_percent: 18.5,
      age: 28,
      sex: "male",
      activity_level: "moderate",
      fitness_goal: "fat_loss",
      preferred_exercise_type: "重量訓練",
      dietary_restrictions: ["dairy_free", "other"],
      dietary_other: "不吃香菜",
      daily_calorie_target: 2100,
      daily_carbohydrate_target: 220,
      daily_protein_target: 150,
      daily_fat_target: null,
    });
  });

  it("findHealthProfileByUserId 正確處理查詢結果與錯誤分類", async () => {
    const okClient = {
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: sampleRow, error: null }),
          }),
        }),
      }),
    } as unknown as SupabaseClient<Database>;

    expect(await findHealthProfileByUserId(okClient, "student-1")).toEqual({
      status: "ok",
      profile: sampleProfile,
    });

    const schemaErr = createPostgrestError("PGRST205");
    const unavailableClient = {
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null, error: schemaErr }),
          }),
        }),
      }),
    } as unknown as SupabaseClient<Database>;

    expect(
      await findHealthProfileByUserId(unavailableClient, "student-1"),
    ).toEqual({
      status: "schema_unavailable",
      error: schemaErr,
    });
  });

  it("upsertHealthProfile 以 user_id 衝突鍵寫入並回報結果", async () => {
    const upsertSpy = vi.fn().mockResolvedValue({ error: null });
    const client = {
      from: () => ({
        upsert: upsertSpy,
      }),
    } as unknown as SupabaseClient<Database>;

    const result = await upsertHealthProfile(client, "student-1", sampleProfile);
    expect(result).toEqual({ status: "ok" });
    expect(upsertSpy).toHaveBeenCalledWith(
      mapHealthProfileToInsert("student-1", sampleProfile),
      { onConflict: "user_id" },
    );
  });
});
