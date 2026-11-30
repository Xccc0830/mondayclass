"use server";

import { revalidatePath } from "next/cache";
import { upsertHealthProfile } from "@/lib/repositories/health-profile";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { resolveStudentContext } from "@/lib/supabase/student-auth";
import { validateProfileForm } from "@/lib/domain/profile-validation";
import type { ProfileActionState } from "@/types/profile-action";
import type { ProfileFormValues } from "@/types/profile";

function readFormString(data: FormData, key: string): string {
  const value = data.get(key);
  return typeof value === "string" ? value : "";
}

function readRestrictions(data: FormData): string[] {
  return data
    .getAll("dietaryRestrictions")
    .map((value) => (typeof value === "string" ? value : "__invalid__"));
}

function readProfileForm(data: FormData): ProfileFormValues {
  return {
    heightCm: readFormString(data, "heightCm"),
    weightKg: readFormString(data, "weightKg"),
    bodyFatPercent: readFormString(data, "bodyFatPercent"),
    age: readFormString(data, "age"),
    sex: readFormString(data, "sex"),
    activityLevel: readFormString(data, "activityLevel"),
    fitnessGoal: readFormString(data, "fitnessGoal"),
    preferredExerciseType: readFormString(data, "preferredExerciseType"),
    dietaryRestrictions: readRestrictions(data),
    dietaryOther: readFormString(data, "dietaryOther"),
    dailyCalorieTarget: readFormString(data, "dailyCalorieTarget"),
    dailyCarbohydrateTarget: readFormString(data, "dailyCarbohydrateTarget"),
    dailyProteinTarget: readFormString(data, "dailyProteinTarget"),
    dailyFatTarget: readFormString(data, "dailyFatTarget"),
  };
}

export async function saveHealthProfile(
  _previousState: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const validation = validateProfileForm(readProfileForm(formData));
  if (!validation.success) {
    return {
      success: false,
      message: "請修正表單中的欄位後再儲存。",
      errors: validation.errors,
    };
  }

  const supabase = await createSupabaseServerClient();
  const authResult = await resolveStudentContext(supabase);

  if (authResult.status === "unauthenticated") {
    return {
      success: false,
      message: "登入狀態已失效，請重新登入後再儲存。",
      errors: {},
    };
  }

  if (
    authResult.status === "error" ||
    authResult.status === "schema_unavailable"
  ) {
    console.error("無法讀取帳號權限：", authResult.error);
    return {
      success: false,
      message: "無法驗證帳號權限，請稍後再試。",
      errors: {},
    };
  }

  if (authResult.status === "forbidden") {
    return {
      success: false,
      message: "目前帳號沒有學員權限，無法儲存健康檔案。",
      errors: {},
    };
  }

  const upsertResult = await upsertHealthProfile(
    supabase,
    authResult.userId,
    validation.value,
  );

  if (upsertResult.status === "error") {
    console.error("健康檔案儲存失敗：", upsertResult.error);
    return {
      success: false,
      message: "健康檔案儲存失敗，請稍後再試。",
      errors: {},
    };
  }

  revalidatePath("/profile");
  return {
    success: true,
    message: "健康檔案已儲存。",
    errors: {},
  };
}
