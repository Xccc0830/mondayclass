import { beforeEach, describe, expect, it, vi } from "vitest";
import { initialProfileActionState } from "@/types/profile-action";

const revalidatePathMock = vi.fn();
const createSupabaseServerClientMock = vi.fn();

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: () => createSupabaseServerClientMock(),
}));

import { saveHealthProfile } from "@/actions/profile/profileActions";

function buildValidFormData(): FormData {
  const formData = new FormData();
  formData.set("heightCm", "175");
  formData.set("weightKg", "70");
  formData.set("bodyFatPercent", "20");
  formData.set("age", "30");
  formData.set("sex", "male");
  formData.set("activityLevel", "moderate");
  formData.set("fitnessGoal", "fat_loss");
  formData.set("preferredExerciseType", "重訓");
  formData.append("dietaryRestrictions", "vegetarian");
  formData.append("dietaryRestrictions", "other");
  formData.set("dietaryOther", "避免堅果");
  formData.set("dailyCalorieTarget", "2100");
  formData.set("dailyCarbohydrateTarget", "220");
  formData.set("dailyProteinTarget", "160");
  formData.set("dailyFatTarget", "60");
  return formData;
}

describe("saveHealthProfile Server Action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("表單驗證失敗時直接回傳欄位錯誤且不呼叫資料庫", async () => {
    const formData = buildValidFormData();
    formData.set("heightCm", "0");

    const result = await saveHealthProfile(initialProfileActionState, formData);

    expect(result).toEqual({
      success: false,
      message: "請修正表單中的欄位後再儲存。",
      errors: {
        heightCm: "身高須介於 50 至 250 公分。",
      },
    });
    expect(createSupabaseServerClientMock).not.toHaveBeenCalled();
  });

  it("未登入或登入狀態失效時拒絕儲存並提示重新登入", async () => {
    createSupabaseServerClientMock.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: null },
          error: null,
        }),
      },
    });

    const result = await saveHealthProfile(
      initialProfileActionState,
      buildValidFormData(),
    );

    expect(result).toEqual({
      success: false,
      message: "登入狀態已失效，請重新登入後再儲存。",
      errors: {},
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("非學員身分（權限不足）時拒絕儲存並回傳權限錯誤訊息", async () => {
    const upsertMock = vi.fn();
    createSupabaseServerClientMock.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: "trainer-001" } },
          error: null,
        }),
      },
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { role: "trainer" },
                  error: null,
                }),
              }),
            }),
          };
        }
        return { upsert: upsertMock };
      }),
    });

    const result = await saveHealthProfile(
      initialProfileActionState,
      buildValidFormData(),
    );

    expect(result).toEqual({
      success: false,
      message: "目前帳號沒有學員權限，無法儲存健康檔案。",
      errors: {},
    });
    expect(upsertMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("資料庫寫入失敗時回傳明確錯誤訊息且不重整快取", async () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    createSupabaseServerClientMock.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: "student-001" } },
          error: null,
        }),
      },
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { role: "student" },
                  error: null,
                }),
              }),
            }),
          };
        }
        return {
          upsert: vi.fn().mockResolvedValue({
            error: { code: "42501", message: "permission denied" },
          }),
        };
      }),
    });

    const result = await saveHealthProfile(
      initialProfileActionState,
      buildValidFormData(),
    );

    expect(result).toEqual({
      success: false,
      message: "健康檔案儲存失敗，請稍後再試。",
      errors: {},
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
    consoleErrorSpy.mockRestore();
  });

  it("學員資料有效時寫入 Supabase health_profiles 並觸發 /profile 路徑重整", async () => {
    const upsertMock = vi.fn().mockResolvedValue({ error: null });

    createSupabaseServerClientMock.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: "student-001" } },
          error: null,
        }),
      },
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { role: "student" },
                  error: null,
                }),
              }),
            }),
          };
        }
        return { upsert: upsertMock };
      }),
    });

    const result = await saveHealthProfile(
      initialProfileActionState,
      buildValidFormData(),
    );

    expect(result).toEqual({
      success: true,
      message: "健康檔案已儲存。",
      errors: {},
    });
    expect(upsertMock).toHaveBeenCalledWith(
      {
        user_id: "student-001",
        height_cm: 175,
        weight_kg: 70,
        body_fat_percent: 20,
        age: 30,
        sex: "male",
        activity_level: "moderate",
        fitness_goal: "fat_loss",
        preferred_exercise_type: "重訓",
        dietary_restrictions: ["vegetarian", "other"],
        dietary_other: "避免堅果",
        daily_calorie_target: 2100,
        daily_carbohydrate_target: 220,
        daily_protein_target: 160,
        daily_fat_target: 60,
      },
      { onConflict: "user_id" },
    );
    expect(revalidatePathMock).toHaveBeenCalledWith("/profile");
  });
});
