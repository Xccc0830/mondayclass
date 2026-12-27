"use server";

import { revalidatePath } from "next/cache";
import {
  canApproveReschedule,
  isSlotAvailableForBooking,
  validateAvailabilityWindow,
} from "@/lib/domain/booking";
import {
  validateMealCheckin,
  validateMealPhoto,
  validateWorkoutCheckin,
} from "@/lib/domain/checkins";
import {
  validateAndCalculateNutritionPlan,
  validateExerciseItem,
} from "@/lib/domain/plans";
import {
  canAdminTransitionReviewStatus,
  reviewStatusLabels,
} from "@/lib/domain/review";
import {
  resolveRoleContext,
  type AccountRole,
} from "@/lib/supabase/role-auth";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";
import {
  PLATFORM_TIMEZONE,
  reviewStatuses,
  type ActionResult,
  type BookingRecord,
  type CheckinFeedbackRecord,
  type ExerciseItem,
  type MealCheckinRecord,
  type MealPhotoMimeType,
  type NutritionPlanRecord,
  type ReviewStatus,
  type VerificationApplicationRecord,
  type WorkoutCheckinRecord,
  type WorkoutPlanRecord,
} from "@/types/platform";

async function requireRole(allowedRoles: AccountRole[]) {
  if (!isSupabaseConfigured()) {
    return {
      ok: false as const,
      result: {
        success: false,
        message: "尚未設定 Supabase 連線，無法寫入雲端資料庫。",
      },
    };
  }

  const supabase = await createSupabaseServerClient();
  const auth = await resolveRoleContext(supabase, allowedRoles);
  if (auth.status === "unauthenticated") {
    return {
      ok: false as const,
      result: {
        success: false,
        message: "登入狀態已失效，請重新登入後再試。",
      },
    };
  }
  if (auth.status === "forbidden") {
    return {
      ok: false as const,
      result: {
        success: false,
        message: "目前帳號沒有執行此操作的權限。",
      },
    };
  }
  if (auth.status !== "authorized") {
    return {
      ok: false as const,
      result: {
        success: false,
        message: "無法驗證帳號權限，請稍後再試。",
      },
    };
  }

  return { ok: true as const, supabase, userId: auth.userId, role: auth.role };
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80) || "upload";
}

// ============================================================================
// US-02: 每日飲食與運動紀錄打卡
// ============================================================================

export async function createMealCheckinAction(
  formData: FormData,
): Promise<ActionResult<MealCheckinRecord>> {
  const ctx = await requireRole(["student"]);
  if (!ctx.ok) return ctx.result;

  const photoEntry = formData.get("photo");
  const photoFile =
    photoEntry instanceof File && photoEntry.size > 0 ? photoEntry : null;

  const validation = validateMealCheckin({
    mealName: String(formData.get("mealName") ?? ""),
    recordDate: String(formData.get("recordDate") ?? ""),
    calories: String(formData.get("calories") ?? ""),
    carbohydrateG: String(formData.get("carbohydrateG") ?? ""),
    proteinG: String(formData.get("proteinG") ?? ""),
    fatG: String(formData.get("fatG") ?? ""),
    photo: photoFile
      ? { mimeType: photoFile.type, sizeBytes: photoFile.size }
      : null,
  });

  if (!validation.success) {
    return {
      success: false,
      message: "請確認飲食紀錄欄位與照片格式。",
      errors: validation.errors,
    };
  }

  let photoPath: string | null = null;
  let photoMimeType: MealPhotoMimeType | null = null;
  let photoSizeBytes: number | null = null;

  if (photoFile) {
    const photoError = validateMealPhoto({
      mimeType: photoFile.type,
      sizeBytes: photoFile.size,
    });
    if (photoError) {
      return {
        success: false,
        message: photoError,
        errors: { photo: photoError },
      };
    }

    const storagePath = `${ctx.userId}/${Date.now()}-${sanitizeFilename(photoFile.name)}`;
    const { error: uploadError } = await ctx.supabase.storage
      .from("meal-photos")
      .upload(storagePath, photoFile, {
        contentType: photoFile.type,
        upsert: false,
      });

    if (uploadError) {
      return {
        success: false,
        message: `餐點照片上傳失敗：${uploadError.message}`,
        errors: { photo: "照片上傳失敗，請重試。" },
      };
    }

    photoPath = storagePath;
    photoMimeType = photoFile.type as MealPhotoMimeType;
    photoSizeBytes = photoFile.size;
  }

  const { data, error } = await ctx.supabase
    .from("meal_checkins")
    .insert({
      student_id: ctx.userId,
      record_date: validation.value.recordDate,
      meal_name: validation.value.mealName,
      calories: validation.value.calories,
      carbohydrate_g: validation.value.carbohydrateG,
      protein_g: validation.value.proteinG,
      fat_g: validation.value.fatG,
      photo_path: photoPath,
      photo_mime_type: photoMimeType,
      photo_size_bytes: photoSizeBytes,
    })
    .select("*")
    .single();

  if (error || !data) {
    return {
      success: false,
      message: error?.message ?? "新增飲食打卡失敗。",
    };
  }

  revalidatePath("/checkins");
  revalidatePath("/trainer");

  return {
    success: true,
    message: "已新增飲食打卡紀錄。",
    data: {
      id: data.id,
      studentId: data.student_id,
      recordDate: data.record_date,
      mealName: data.meal_name,
      calories: Number(data.calories),
      carbohydrateG: Number(data.carbohydrate_g),
      proteinG: Number(data.protein_g),
      fatG: Number(data.fat_g),
      photoName: photoFile?.name ?? null,
      photoPath: data.photo_path,
    },
  };
}

export async function deleteMealCheckinAction(
  checkinId: string,
): Promise<ActionResult> {
  const ctx = await requireRole(["student"]);
  if (!ctx.ok) return ctx.result;

  const { data: existing, error: findError } = await ctx.supabase
    .from("meal_checkins")
    .select("id, student_id, photo_path")
    .eq("id", checkinId)
    .maybeSingle();

  if (findError || !existing) {
    return { success: false, message: "找不到指定的飲食打卡紀錄或無權限刪除。" };
  }
  if (existing.student_id !== ctx.userId) {
    return { success: false, message: "沒有權限刪除此紀錄。" };
  }

  const { error } = await ctx.supabase
    .from("meal_checkins")
    .delete()
    .eq("id", checkinId)
    .eq("student_id", ctx.userId);

  if (error) {
    return { success: false, message: "刪除飲食打卡紀錄失敗。" };
  }

  if (existing.photo_path) {
    await ctx.supabase.storage.from("meal-photos").remove([existing.photo_path]);
  }

  revalidatePath("/checkins");
  revalidatePath("/trainer");
  return { success: true, message: "已刪除飲食打卡紀錄。" };
}

export async function createWorkoutCheckinAction(input: {
  exerciseName: string;
  recordDate: string;
  startedAt: string;
  durationMinutes: string;
  notes?: string;
}): Promise<ActionResult<WorkoutCheckinRecord>> {
  const ctx = await requireRole(["student"]);
  if (!ctx.ok) return ctx.result;

  const validation = validateWorkoutCheckin(input);
  if (!validation.success) {
    return {
      success: false,
      message: "請確認運動紀錄欄位。",
      errors: validation.errors,
    };
  }

  const startedAtIso = `${validation.value.recordDate}T${validation.value.startedAt}:00+08:00`;
  const { data, error } = await ctx.supabase
    .from("workout_checkins")
    .insert({
      student_id: ctx.userId,
      record_date: validation.value.recordDate,
      exercise_name: validation.value.exerciseName,
      started_at: startedAtIso,
      duration_minutes: validation.value.durationMinutes,
      notes: validation.value.notes,
    })
    .select("*")
    .single();

  if (error || !data) {
    return {
      success: false,
      message: error?.message ?? "新增運動打卡失敗。",
    };
  }

  revalidatePath("/checkins");
  revalidatePath("/trainer");

  return {
    success: true,
    message: "已新增運動打卡紀錄。",
    data: {
      id: data.id,
      studentId: data.student_id,
      recordDate: data.record_date,
      exerciseName: data.exercise_name,
      startedAt: validation.value.startedAt,
      durationMinutes: Number(data.duration_minutes),
      notes: data.notes,
    },
  };
}

export async function deleteWorkoutCheckinAction(
  checkinId: string,
): Promise<ActionResult> {
  const ctx = await requireRole(["student"]);
  if (!ctx.ok) return ctx.result;

  const { data: existing, error: findError } = await ctx.supabase
    .from("workout_checkins")
    .select("id, student_id")
    .eq("id", checkinId)
    .maybeSingle();

  if (findError || !existing) {
    return { success: false, message: "找不到指定的運動打卡紀錄或無權限刪除。" };
  }
  if (existing.student_id !== ctx.userId) {
    return { success: false, message: "沒有權限刪除此紀錄。" };
  }

  const { error } = await ctx.supabase
    .from("workout_checkins")
    .delete()
    .eq("id", checkinId)
    .eq("student_id", ctx.userId);

  if (error) {
    return { success: false, message: "刪除運動打卡紀錄失敗。" };
  }

  revalidatePath("/checkins");
  revalidatePath("/trainer");
  return { success: true, message: "已刪除運動打卡紀錄。" };
}

// ============================================================================
// US-03: 線上瀏覽與預約教練課程
// ============================================================================

export async function createBookingAction(input: {
  trainerId: string;
  startAtIso: string;
}): Promise<ActionResult<BookingRecord>> {
  const ctx = await requireRole(["student"]);
  if (!ctx.ok) return ctx.result;

  const { data: trainer, error: trainerError } = await ctx.supabase
    .from("trainer_profiles")
    .select("*")
    .eq("user_id", input.trainerId)
    .eq("is_public", true)
    .eq("review_status", "approved")
    .maybeSingle();

  if (trainerError || !trainer) {
    return {
      success: false,
      message: "找不到指定的公開且已通過審核教練，無法預約。",
    };
  }

  const startMs = Date.parse(input.startAtIso);
  if (Number.isNaN(startMs)) {
    return { success: false, message: "預約時段格式無效。" };
  }
  const endAtIso = new Date(
    startMs + Number(trainer.session_duration_minutes) * 60_000,
  ).toISOString();

  // 二次確認時段可用性（AC-03-4）
  const { data: existingBookings } = await ctx.supabase
    .from("bookings")
    .select("id, start_at, end_at, status")
    .eq("trainer_id", input.trainerId)
    .in("status", ["pending", "confirmed", "completed"]);

  const activeRanges = (existingBookings ?? []).map((b) => ({
    id: b.id,
    status: b.status,
    startAt: b.start_at,
    endAt: b.end_at,
  }));

  if (
    !isSlotAvailableForBooking(
      { startAt: input.startAtIso, endAt: endAtIso },
      activeRanges,
    )
  ) {
    return {
      success: false,
      message: "此時段已被其他預約占用或不可用，請選擇其他空檔。",
    };
  }

  const courseTitle = `${trainer.specialty} 一對一指導`;
  const { data, error } = await ctx.supabase
    .from("bookings")
    .insert({
      trainer_id: trainer.user_id,
      student_id: ctx.userId,
      course_title: courseTitle,
      start_at: input.startAtIso,
      end_at: endAtIso,
      timezone: PLATFORM_TIMEZONE,
      price_amount: Number(trainer.hourly_rate),
      currency: trainer.currency,
      status: "pending",
      change_request_type: null,
      requested_start_at: null,
      requested_end_at: null,
      request_status: null,
      request_reason: null,
    })
    .select("*")
    .single();

  if (error || !data) {
    return {
      success: false,
      message: error?.message ?? "建立預約失敗，請稍後再試。",
    };
  }

  revalidatePath("/trainers");
  revalidatePath("/trainer");

  return {
    success: true,
    message: "已送出課程預約，待教練確認。",
    data: {
      id: data.id,
      trainerId: data.trainer_id,
      trainerName: trainer.display_name,
      studentId: data.student_id,
      courseTitle: data.course_title,
      startAt: data.start_at,
      endAt: data.end_at,
      timezone: data.timezone,
      priceAmount: Number(data.price_amount),
      currency: data.currency,
      status: data.status,
      changeRequestType: data.change_request_type,
      requestedStartAt: data.requested_start_at,
      requestedEndAt: data.requested_end_at,
      requestStatus: data.request_status,
      requestReason: data.request_reason,
    },
  };
}

export async function requestBookingChangeAction(input: {
  bookingId: string;
  type: "cancel" | "reschedule";
  requestedStartAt?: string;
  reason?: string;
}): Promise<ActionResult<BookingRecord>> {
  const ctx = await requireRole(["student"]);
  if (!ctx.ok) return ctx.result;

  const { data: booking, error: findError } = await ctx.supabase
    .from("bookings")
    .select("*")
    .eq("id", input.bookingId)
    .eq("student_id", ctx.userId)
    .maybeSingle();

  if (findError || !booking) {
    return { success: false, message: "找不到指定的預約紀錄或無權限操作。" };
  }

  if (booking.status === "cancelled" || booking.status === "rejected") {
    return { success: false, message: "此預約已取消或已拒絕，無法提出申請。" };
  }

  let requestedEndAt: string | null = null;
  if (input.type === "reschedule") {
    if (!input.requestedStartAt) {
      return { success: false, message: "改期申請必須指定新的預約時間。" };
    }
    const newStartMs = Date.parse(input.requestedStartAt);
    if (Number.isNaN(newStartMs)) {
      return { success: false, message: "改期時間格式無效。" };
    }
    const durationMs = Date.parse(booking.end_at) - Date.parse(booking.start_at);
    requestedEndAt = new Date(newStartMs + Math.max(durationMs, 60_000)).toISOString();
  }

  const { data, error } = await ctx.supabase
    .from("bookings")
    .update({
      change_request_type: input.type,
      requested_start_at:
        input.type === "reschedule" ? (input.requestedStartAt ?? null) : null,
      requested_end_at: input.type === "reschedule" ? requestedEndAt : null,
      request_status: "pending",
      request_reason: input.reason?.trim() || null,
    })
    .eq("id", input.bookingId)
    .eq("student_id", ctx.userId)
    .select("*")
    .single();

  if (error || !data) {
    return { success: false, message: "送出申請失敗，請稍後再試。" };
  }

  revalidatePath("/trainers");
  revalidatePath("/trainer");

  return {
    success: true,
    message:
      input.type === "cancel"
        ? "已送出取消申請，待教練審核處理。"
        : "已送出改期申請，待教練審核處理。",
    data: {
      id: data.id,
      trainerId: data.trainer_id,
      trainerName: "認證教練",
      studentId: data.student_id,
      courseTitle: data.course_title,
      startAt: data.start_at,
      endAt: data.end_at,
      timezone: data.timezone,
      priceAmount: Number(data.price_amount),
      currency: data.currency,
      status: data.status,
      changeRequestType: data.change_request_type,
      requestedStartAt: data.requested_start_at,
      requestedEndAt: data.requested_end_at,
      requestStatus: data.request_status,
      requestReason: data.request_reason,
    },
  };
}

// ============================================================================
// US-04 / US-05 / US-06 / AC-07-2: 教練工作台
// ============================================================================

export async function publishWorkoutPlanAction(input: {
  studentId: string;
  title: string;
  scheduledDate: string;
  exercises: Array<{
    name: string;
    sets: number;
    reps: number;
    suggestedWeightKg: number | null;
  }>;
}): Promise<ActionResult<WorkoutPlanRecord>> {
  const ctx = await requireRole(["trainer"]);
  if (!ctx.ok) return ctx.result;

  if (!input.studentId || !input.title.trim() || !input.scheduledDate) {
    return { success: false, message: "請填寫學員、課表名稱與預定日期。" };
  }
  if (input.exercises.length === 0) {
    return { success: false, message: "請至少加入一個訓練動作。" };
  }

  const validatedExercises: ExerciseItem[] = [];
  for (const ex of input.exercises) {
    const check = validateExerciseItem({
      name: ex.name,
      sets: String(ex.sets),
      reps: String(ex.reps),
      suggestedWeightKg:
        ex.suggestedWeightKg === null ? "" : String(ex.suggestedWeightKg),
    });
    if (!check.success) {
      return {
        success: false,
        message: Object.values(check.errors)[0] ?? "課表動作參數無效。",
      };
    }
    validatedExercises.push(check.value);
  }

  const { data: rel } = await ctx.supabase
    .from("coaching_relationships")
    .select("id")
    .eq("trainer_id", ctx.userId)
    .eq("student_id", input.studentId)
    .eq("status", "active")
    .maybeSingle();

  if (!rel) {
    return {
      success: false,
      message: "權限不足：僅可為已建立有效指導關係的學員發布課表。",
    };
  }

  const { data, error } = await ctx.supabase
    .from("workout_plans")
    .insert({
      trainer_id: ctx.userId,
      student_id: input.studentId,
      title: input.title.trim(),
      scheduled_date: input.scheduledDate,
      exercises: validatedExercises,
      status: "published",
    })
    .select("*")
    .single();

  if (error || !data) {
    return { success: false, message: error?.message ?? "發布訓練課表失敗。" };
  }

  revalidatePath("/trainer");
  revalidatePath("/checkins");

  return {
    success: true,
    message: "已發布訓練課表，學員現在可檢視最新版本。",
    data: {
      id: data.id,
      trainerId: data.trainer_id,
      studentId: data.student_id,
      title: data.title,
      scheduledDate: data.scheduled_date,
      exercises: validatedExercises,
      status: data.status,
    },
  };
}

export async function publishNutritionPlanAction(input: {
  studentId: string;
  effectiveDate: string;
  dailyCalorieTarget: string;
  carbRatioPercent: string;
  proteinRatioPercent: string;
  fatRatioPercent: string;
}): Promise<ActionResult<NutritionPlanRecord>> {
  const ctx = await requireRole(["trainer"]);
  if (!ctx.ok) return ctx.result;

  const check = validateAndCalculateNutritionPlan(input);
  if (!check.success) {
    return {
      success: false,
      message: Object.values(check.errors)[0] ?? "營養計畫參數無效。",
      errors: check.errors,
    };
  }

  const { data: rel } = await ctx.supabase
    .from("coaching_relationships")
    .select("id")
    .eq("trainer_id", ctx.userId)
    .eq("student_id", input.studentId)
    .eq("status", "active")
    .maybeSingle();

  if (!rel) {
    return {
      success: false,
      message: "權限不足：僅可為已建立有效指導關係的學員發布營養計畫。",
    };
  }

  const { data, error } = await ctx.supabase
    .from("nutrition_plans")
    .insert({
      trainer_id: ctx.userId,
      student_id: input.studentId,
      effective_date: check.value.effectiveDate,
      daily_calorie_target: check.value.dailyCalorieTarget,
      carb_ratio_percent: check.value.carbRatioPercent,
      protein_ratio_percent: check.value.proteinRatioPercent,
      fat_ratio_percent: check.value.fatRatioPercent,
      carb_target_g: check.value.carbTargetG,
      protein_target_g: check.value.proteinTargetG,
      fat_target_g: check.value.fatTargetG,
      status: "published",
    })
    .select("*")
    .single();

  if (error || !data) {
    return { success: false, message: error?.message ?? "發布營養計畫失敗。" };
  }

  revalidatePath("/trainer");
  revalidatePath("/checkins");

  return {
    success: true,
    message: "已發布每日營養計畫並換算目標克數。",
    data: {
      id: data.id,
      trainerId: data.trainer_id,
      studentId: data.student_id,
      effectiveDate: data.effective_date,
      dailyCalorieTarget: Number(data.daily_calorie_target),
      carbRatioPercent: Number(data.carb_ratio_percent),
      proteinRatioPercent: Number(data.protein_ratio_percent),
      fatRatioPercent: Number(data.fat_ratio_percent),
      carbTargetG: Number(data.carb_target_g),
      proteinTargetG: Number(data.protein_target_g),
      fatTargetG: Number(data.fat_target_g),
      status: data.status,
    },
  };
}

export async function createCheckinFeedbackAction(input: {
  studentId: string;
  checkinType: "meal" | "workout";
  checkinId: string;
  comment: string;
}): Promise<ActionResult<CheckinFeedbackRecord>> {
  const ctx = await requireRole(["trainer"]);
  if (!ctx.ok) return ctx.result;

  const trimmed = input.comment.trim();
  if (!trimmed) {
    return { success: false, message: "請輸入回饋內容，不可送出空白評語。" };
  }

  const { data: rel } = await ctx.supabase
    .from("coaching_relationships")
    .select("id")
    .eq("trainer_id", ctx.userId)
    .eq("student_id", input.studentId)
    .eq("status", "active")
    .maybeSingle();

  if (!rel) {
    return { success: false, message: "權限不足：非所屬指導學員紀錄。" };
  }

  const { data, error } = await ctx.supabase
    .from("checkin_feedback")
    .insert({
      trainer_id: ctx.userId,
      student_id: input.studentId,
      checkin_type: input.checkinType,
      checkin_id: input.checkinId,
      comment: trimmed,
      liked: false,
    })
    .select("*")
    .single();

  if (error || !data) {
    return { success: false, message: error?.message ?? "送出回饋失敗。" };
  }

  revalidatePath("/trainer");
  revalidatePath("/checkins");

  return {
    success: true,
    message: "已送出教練評語回饋。",
    data: {
      id: data.id,
      trainerId: data.trainer_id,
      studentId: data.student_id,
      checkinType: data.checkin_type,
      checkinId: data.checkin_id,
      comment: data.comment,
      liked: data.liked,
      createdAt: data.created_at,
    },
  };
}

export async function toggleFeedbackLikeAction(
  feedbackId: string,
  liked: boolean,
): Promise<ActionResult> {
  const ctx = await requireRole(["trainer"]);
  if (!ctx.ok) return ctx.result;

  const { error } = await ctx.supabase
    .from("checkin_feedback")
    .update({ liked })
    .eq("id", feedbackId)
    .eq("trainer_id", ctx.userId);

  if (error) {
    return { success: false, message: "更新點讚狀態失敗。" };
  }

  revalidatePath("/trainer");
  revalidatePath("/checkins");
  return { success: true, message: liked ? "已點讚。" : "已取消點讚。" };
}

export async function deleteFeedbackAction(
  feedbackId: string,
): Promise<ActionResult> {
  const ctx = await requireRole(["trainer"]);
  if (!ctx.ok) return ctx.result;

  const { error } = await ctx.supabase
    .from("checkin_feedback")
    .delete()
    .eq("id", feedbackId)
    .eq("trainer_id", ctx.userId);

  if (error) {
    return { success: false, message: "刪除回饋失敗或無權限。" };
  }

  revalidatePath("/trainer");
  revalidatePath("/checkins");
  return { success: true, message: "已刪除回饋。" };
}

export async function createAvailabilitySlotAction(input: {
  weekday: number;
  startTime: string;
  endTime: string;
  validFrom: string;
  validTo: string;
  isException?: boolean;
}): Promise<ActionResult> {
  const ctx = await requireRole(["trainer"]);
  if (!ctx.ok) return ctx.result;

  const err = validateAvailabilityWindow(
    input.startTime,
    input.endTime,
    input.validFrom,
    input.validTo,
  );
  if (err) {
    return { success: false, message: err };
  }

  const { error } = await ctx.supabase
    .from("trainer_availability_slots")
    .insert({
      trainer_id: ctx.userId,
      weekday: input.weekday,
      start_time: input.startTime,
      end_time: input.endTime,
      valid_from: input.validFrom,
      valid_to: input.validTo,
      timezone: PLATFORM_TIMEZONE,
      is_exception: Boolean(input.isException),
    });

  if (error) {
    return { success: false, message: error.message };
  }

  revalidatePath("/trainer");
  revalidatePath("/trainers");
  return {
    success: true,
    message: `已儲存可預約時段：${input.validFrom}～${input.validTo} ${input.startTime}–${input.endTime}（${PLATFORM_TIMEZONE}）。`,
  };
}

export async function decideBookingChangeRequestAction(input: {
  bookingId: string;
  approve: boolean;
  rejectReason?: string;
}): Promise<ActionResult> {
  const ctx = await requireRole(["trainer"]);
  if (!ctx.ok) return ctx.result;

  const { data: allBookings } = await ctx.supabase
    .from("bookings")
    .select("*")
    .eq("trainer_id", ctx.userId);

  const mapped: BookingRecord[] = (allBookings ?? []).map((row) => ({
    id: row.id,
    trainerId: row.trainer_id,
    trainerName: "教練",
    studentId: row.student_id,
    courseTitle: row.course_title,
    startAt: row.start_at,
    endAt: row.end_at,
    timezone: row.timezone,
    priceAmount: Number(row.price_amount),
    currency: row.currency,
    status: row.status,
    changeRequestType: row.change_request_type,
    requestedStartAt: row.requested_start_at,
    requestedEndAt: row.requested_end_at,
    requestStatus: row.request_status,
    requestReason: row.request_reason,
  }));

  const target = mapped.find((b) => b.id === input.bookingId);
  if (!target) {
    return { success: false, message: "找不到指定的預約申請。" };
  }

  if (input.approve && target.changeRequestType === "reschedule") {
    const check = canApproveReschedule(target, mapped);
    if (!check.allowed) {
      return { success: false, message: check.message };
    }
  }

  const updatePayload = input.approve
    ? target.changeRequestType === "cancel"
      ? { status: "cancelled" as const, request_status: "approved" as const }
      : {
          start_at: target.requestedStartAt ?? target.startAt,
          end_at: target.requestedEndAt ?? target.endAt,
          request_status: "approved" as const,
        }
    : {
        request_status: "rejected" as const,
        request_reason:
          input.rejectReason?.trim() || "教練目前無法配合此申請",
      };

  const { error } = await ctx.supabase
    .from("bookings")
    .update(updatePayload)
    .eq("id", input.bookingId)
    .eq("trainer_id", ctx.userId);

  if (error) {
    return { success: false, message: error.message };
  }

  revalidatePath("/trainer");
  revalidatePath("/trainers");
  return {
    success: true,
    message: input.approve ? "已同意該申請並更新行程。" : "已拒絕申請並保留原行程。",
  };
}

export async function resubmitVerificationApplicationAction(
  formData: FormData,
): Promise<ActionResult<VerificationApplicationRecord>> {
  const ctx = await requireRole(["trainer"]);
  if (!ctx.ok) return ctx.result;

  const applicationId = String(formData.get("applicationId") ?? "").trim();
  const licenseName = String(formData.get("licenseName") ?? "").trim();
  const fileEntry = formData.get("documentFile");
  const file =
    fileEntry instanceof File && fileEntry.size > 0 ? fileEntry : null;

  if (!applicationId || !licenseName) {
    return { success: false, message: "請填寫證照名稱並選擇補件申請。" };
  }

  const { data: existing, error: findError } = await ctx.supabase
    .from("trainer_verification_applications")
    .select("*")
    .eq("id", applicationId)
    .eq("trainer_id", ctx.userId)
    .maybeSingle();

  if (findError || !existing) {
    return { success: false, message: "找不到指定的資格審核申請。" };
  }
  if (existing.status !== "needs_revision") {
    return { success: false, message: "僅「需補件」狀態的申請可重新提交。" };
  }

  let documentPath = existing.document_path;
  if (file) {
    const storagePath = `${ctx.userId}/${Date.now()}-${sanitizeFilename(file.name)}`;
    const { error: uploadError } = await ctx.supabase.storage
      .from("trainer-documents")
      .upload(storagePath, file, {
        contentType: file.type || "application/pdf",
        upsert: false,
      });

    if (uploadError) {
      return {
        success: false,
        message: `證照文件上傳失敗：${uploadError.message}`,
      };
    }
    documentPath = storagePath;
  }

  const { data, error } = await ctx.supabase
    .from("trainer_verification_applications")
    .update({
      license_name: licenseName,
      document_path: documentPath,
      status: "pending",
    })
    .eq("id", applicationId)
    .eq("trainer_id", ctx.userId)
    .select("*")
    .single();

  if (error || !data) {
    return { success: false, message: error?.message ?? "重新提交申請失敗。" };
  }

  revalidatePath("/trainer");
  revalidatePath("/admin/reviews");

  return {
    success: true,
    message: "已重新提交資格文件，狀態已回到「待審核」。",
    data: {
      id: data.id,
      trainerId: data.trainer_id,
      trainerName: "教練",
      licenseName: data.license_name,
      documentPath: data.document_path,
      status: data.status,
      reviewComment: data.review_comment,
      reviewedAt: data.reviewed_at,
      updatedAt: data.updated_at,
    },
  };
}

// ============================================================================
// US-07: 系統管理者資格審核
// ============================================================================

export async function transitionVerificationApplicationAction(input: {
  applicationId: string;
  nextStatus: ReviewStatus;
  comment?: string;
}): Promise<ActionResult> {
  const ctx = await requireRole(["admin"]);
  if (!ctx.ok) return ctx.result;

  if (!reviewStatuses.includes(input.nextStatus)) {
    return { success: false, message: "無效的審核狀態。" };
  }

  const { data: app, error: findError } = await ctx.supabase
    .from("trainer_verification_applications")
    .select("*")
    .eq("id", input.applicationId)
    .maybeSingle();

  if (findError || !app) {
    return { success: false, message: "找不到指定的資格審核申請。" };
  }

  if (!canAdminTransitionReviewStatus(app.status, input.nextStatus)) {
    return {
      success: false,
      message: `無法從「${reviewStatusLabels[app.status]}」切換至「${reviewStatusLabels[input.nextStatus]}」。`,
    };
  }

  const nowIso = new Date().toISOString();
  const comment = input.comment?.trim() || null;

  const { error: updateAppError } = await ctx.supabase
    .from("trainer_verification_applications")
    .update({
      status: input.nextStatus,
      reviewer_id: ctx.userId,
      review_comment: comment,
      reviewed_at: nowIso,
    })
    .eq("id", input.applicationId);

  if (updateAppError) {
    return { success: false, message: updateAppError.message };
  }

  const { error: updateTrainerError } = await ctx.supabase
    .from("trainer_profiles")
    .update({
      review_status: input.nextStatus,
      is_public: input.nextStatus === "approved",
      approved_at: input.nextStatus === "approved" ? nowIso : null,
    })
    .eq("user_id", app.trainer_id);

  if (updateTrainerError) {
    return { success: false, message: updateTrainerError.message };
  }

  revalidatePath("/admin/reviews");
  revalidatePath("/trainers");
  revalidatePath("/trainer");

  return {
    success: true,
    message: `已將資格申請更新為「${reviewStatusLabels[input.nextStatus]}」。`,
  };
}
