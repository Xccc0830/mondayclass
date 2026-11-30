import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { isProfileSchemaUnavailable } from "@/lib/supabase/schema-status";
import type { Database } from "@/types/database.types";
import type { HealthProfile } from "@/types/profile";

export type HealthProfileRow =
  Database["public"]["Tables"]["health_profiles"]["Row"];
export type HealthProfileInsert =
  Database["public"]["Tables"]["health_profiles"]["Insert"];

export type FindHealthProfileResult =
  | { status: "ok"; profile: HealthProfile | null }
  | { status: "schema_unavailable"; error: PostgrestError }
  | { status: "error"; error: PostgrestError };

export type UpsertHealthProfileResult =
  | { status: "ok" }
  | { status: "error"; error: PostgrestError };

export function mapRowToHealthProfile(row: HealthProfileRow): HealthProfile {
  return {
    heightCm: Number(row.height_cm),
    weightKg: Number(row.weight_kg),
    bodyFatPercent: Number(row.body_fat_percent),
    age: Number(row.age),
    sex: row.sex,
    activityLevel: row.activity_level,
    fitnessGoal: row.fitness_goal,
    preferredExerciseType: row.preferred_exercise_type,
    dietaryRestrictions: row.dietary_restrictions,
    dietaryOther: row.dietary_other,
    dailyCalorieTarget:
      row.daily_calorie_target === null ? null : Number(row.daily_calorie_target),
    dailyCarbohydrateTarget:
      row.daily_carbohydrate_target === null
        ? null
        : Number(row.daily_carbohydrate_target),
    dailyProteinTarget:
      row.daily_protein_target === null ? null : Number(row.daily_protein_target),
    dailyFatTarget:
      row.daily_fat_target === null ? null : Number(row.daily_fat_target),
  };
}

export function mapHealthProfileToInsert(
  userId: string,
  profile: HealthProfile,
): HealthProfileInsert {
  return {
    user_id: userId,
    height_cm: profile.heightCm,
    weight_kg: profile.weightKg,
    body_fat_percent: profile.bodyFatPercent,
    age: profile.age,
    sex: profile.sex,
    activity_level: profile.activityLevel,
    fitness_goal: profile.fitnessGoal,
    preferred_exercise_type: profile.preferredExerciseType,
    dietary_restrictions: profile.dietaryRestrictions,
    dietary_other: profile.dietaryOther,
    daily_calorie_target: profile.dailyCalorieTarget,
    daily_carbohydrate_target: profile.dailyCarbohydrateTarget,
    daily_protein_target: profile.dailyProteinTarget,
    daily_fat_target: profile.dailyFatTarget,
  };
}

export async function findHealthProfileByUserId(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<FindHealthProfileResult> {
  const { data, error } = await supabase
    .from("health_profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    if (isProfileSchemaUnavailable(error)) {
      return { status: "schema_unavailable", error };
    }
    return { status: "error", error };
  }

  return {
    status: "ok",
    profile: data ? mapRowToHealthProfile(data) : null,
  };
}

export async function upsertHealthProfile(
  supabase: SupabaseClient<Database>,
  userId: string,
  profile: HealthProfile,
): Promise<UpsertHealthProfileResult> {
  const { error } = await supabase
    .from("health_profiles")
    .upsert(mapHealthProfileToInsert(userId, profile), {
      onConflict: "user_id",
    });

  if (error) {
    return { status: "error", error };
  }

  return { status: "ok" };
}
