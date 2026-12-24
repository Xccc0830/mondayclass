import type { SupabaseClient } from "@supabase/supabase-js";
import { isSlotAvailableForBooking } from "@/lib/domain/booking";
import {
  PLATFORM_TIMEZONE,
  type AvailabilitySlot,
  type BookingRecord,
  type CheckinFeedbackRecord,
  type CoachedStudentSummary,
  type MealCheckinRecord,
  type NutritionPlanRecord,
  type NutritionTarget,
  type PaymentTransactionRecord,
  type TrainerCheckinItem,
  type TrainerProfileSummary,
  type VerificationApplicationRecord,
  type WorkoutCheckinRecord,
  type WorkoutPlanRecord,
} from "@/types/platform";
import type { Database } from "@/types/database.types";

type DbClient = SupabaseClient<Database>;

export function getTaipeiTodayIsoDate(now = new Date()): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: PLATFORM_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(now);
}

export function getTaipeiMonthRange(now = new Date()): {
  startDate: string;
  endDate: string;
} {
  const today = getTaipeiTodayIsoDate(now);
  const [year, month] = today.split("-");
  const lastDay = new Date(Number(year), Number(month), 0).getDate();
  return {
    startDate: `${year}-${month}-01`,
    endDate: `${year}-${month}-${String(lastDay).padStart(2, "0")}`,
  };
}

function formatIsoTimeInTaipei(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat("zh-TW", {
    timeZone: PLATFORM_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(parsed);
}

export function generateAvailableIsoSlots(
  slots: AvailabilitySlot[],
  existingBookings: Array<{
    id: string;
    startAt: string;
    endAt: string;
    status: "pending" | "confirmed" | "completed" | "cancelled" | "rejected";
  }>,
  durationMinutes: number,
  fromDate: string,
  days = 14,
): string[] {
  const activeRanges = existingBookings
    .filter((b) => b.status !== "cancelled" && b.status !== "rejected")
    .map((b) => ({
      id: b.id,
      status: b.status,
      startAt: b.startAt,
      endAt: b.endAt,
    }));

  const openRules = slots.filter((s) => !s.isException);
  const exceptionRules = slots.filter((s) => s.isException);
  const results: string[] = [];

  const baseMs = Date.parse(`${fromDate}T00:00:00+08:00`);
  if (Number.isNaN(baseMs)) {
    return results;
  }

  for (let offset = 0; offset < days; offset += 1) {
    const dayDate = new Date(baseMs + offset * 86_400_000);
    const dateStr = new Intl.DateTimeFormat("en-CA", {
      timeZone: PLATFORM_TIMEZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(dayDate);

    // 0 = Sunday .. 6 = Saturday in Asia/Taipei
    const weekday = new Date(`${dateStr}T12:00:00+08:00`).getUTCDay();

    const dayOpenRules = openRules.filter(
      (r) =>
        r.weekday === weekday && dateStr >= r.validFrom && dateStr <= r.validTo,
    );
    const dayExceptions = exceptionRules.filter(
      (r) =>
        r.weekday === weekday && dateStr >= r.validFrom && dateStr <= r.validTo,
    );

    for (const rule of dayOpenRules) {
      const startHour = rule.startTime.slice(0, 5);
      const endHour = rule.endTime.slice(0, 5);
      let cursorMs = Date.parse(`${dateStr}T${startHour}:00+08:00`);
      const windowEndMs = Date.parse(`${dateStr}T${endHour}:00+08:00`);

      while (cursorMs + durationMinutes * 60_000 <= windowEndMs) {
        const slotStartIso = new Date(cursorMs).toISOString();
        const slotEndIso = new Date(
          cursorMs + durationMinutes * 60_000,
        ).toISOString();

        const blockedByException = dayExceptions.some((ex) => {
          const exStart = Date.parse(
            `${dateStr}T${ex.startTime.slice(0, 5)}:00+08:00`,
          );
          const exEnd = Date.parse(
            `${dateStr}T${ex.endTime.slice(0, 5)}:00+08:00`,
          );
          return cursorMs < exEnd && cursorMs + durationMinutes * 60_000 > exStart;
        });

        if (
          !blockedByException &&
          isSlotAvailableForBooking(
            { startAt: slotStartIso, endAt: slotEndIso },
            activeRanges,
          )
        ) {
          results.push(slotStartIso);
        }

        cursorMs += durationMinutes * 60_000;
      }
    }
  }

  return results.slice(0, 12);
}

export async function fetchStudentCheckinContext(
  supabase: DbClient,
  studentId: string,
): Promise<{
  meals: MealCheckinRecord[];
  workouts: WorkoutCheckinRecord[];
  feedbacks: CheckinFeedbackRecord[];
  nutritionPlans: NutritionPlanRecord[];
  workoutPlans: WorkoutPlanRecord[];
  personalTarget: NutritionTarget | null;
}> {
  const [mealsRes, workoutsRes, feedbackRes, nutritionRes, workoutPlansRes, healthRes] =
    await Promise.all([
      supabase
        .from("meal_checkins")
        .select("*")
        .eq("student_id", studentId)
        .order("created_at", { ascending: false }),
      supabase
        .from("workout_checkins")
        .select("*")
        .eq("student_id", studentId)
        .order("started_at", { ascending: false }),
      supabase
        .from("checkin_feedback")
        .select("*")
        .eq("student_id", studentId)
        .order("created_at", { ascending: false }),
      supabase
        .from("nutrition_plans")
        .select("*")
        .eq("student_id", studentId)
        .eq("status", "published")
        .order("effective_date", { ascending: false }),
      supabase
        .from("workout_plans")
        .select("*")
        .eq("student_id", studentId)
        .eq("status", "published")
        .order("scheduled_date", { ascending: false }),
      supabase
        .from("health_profiles")
        .select(
          "daily_calorie_target, daily_carbohydrate_target, daily_protein_target, daily_fat_target",
        )
        .eq("user_id", studentId)
        .maybeSingle(),
    ]);

  const meals: MealCheckinRecord[] = (mealsRes.data ?? []).map((row) => ({
    id: row.id,
    studentId: row.student_id,
    recordDate: row.record_date,
    mealName: row.meal_name,
    calories: Number(row.calories),
    carbohydrateG: Number(row.carbohydrate_g),
    proteinG: Number(row.protein_g),
    fatG: Number(row.fat_g),
    photoName: row.photo_path ? row.photo_path.split("/").pop() ?? null : null,
    photoPath: row.photo_path,
  }));

  const workouts: WorkoutCheckinRecord[] = (workoutsRes.data ?? []).map((row) => ({
    id: row.id,
    studentId: row.student_id,
    recordDate: row.record_date,
    exerciseName: row.exercise_name,
    startedAt: formatIsoTimeInTaipei(row.started_at),
    durationMinutes: Number(row.duration_minutes),
    notes: row.notes,
  }));

  const feedbacks: CheckinFeedbackRecord[] = (feedbackRes.data ?? []).map(
    (row) => ({
      id: row.id,
      trainerId: row.trainer_id,
      studentId: row.student_id,
      checkinType: row.checkin_type,
      checkinId: row.checkin_id,
      comment: row.comment,
      liked: row.liked,
      createdAt: row.created_at,
    }),
  );

  const nutritionPlans: NutritionPlanRecord[] = (nutritionRes.data ?? []).map(
    (row) => ({
      id: row.id,
      trainerId: row.trainer_id,
      studentId: row.student_id,
      effectiveDate: row.effective_date,
      dailyCalorieTarget: Number(row.daily_calorie_target),
      carbRatioPercent: Number(row.carb_ratio_percent),
      proteinRatioPercent: Number(row.protein_ratio_percent),
      fatRatioPercent: Number(row.fat_ratio_percent),
      carbTargetG: Number(row.carb_target_g),
      proteinTargetG: Number(row.protein_target_g),
      fatTargetG: Number(row.fat_target_g),
      status: row.status,
    }),
  );

  const workoutPlans: WorkoutPlanRecord[] = (workoutPlansRes.data ?? []).map(
    (row) => ({
      id: row.id,
      trainerId: row.trainer_id,
      studentId: row.student_id,
      title: row.title,
      scheduledDate: row.scheduled_date,
      exercises: Array.isArray(row.exercises) ? row.exercises : [],
      status: row.status,
    }),
  );

  const hp = healthRes.data;
  const personalTarget: NutritionTarget | null = hp
    ? {
        calories:
          hp.daily_calorie_target === null
            ? null
            : Number(hp.daily_calorie_target),
        carbohydrateG:
          hp.daily_carbohydrate_target === null
            ? null
            : Number(hp.daily_carbohydrate_target),
        proteinG:
          hp.daily_protein_target === null
            ? null
            : Number(hp.daily_protein_target),
        fatG: hp.daily_fat_target === null ? null : Number(hp.daily_fat_target),
      }
    : null;

  return {
    meals,
    workouts,
    feedbacks,
    nutritionPlans,
    workoutPlans,
    personalTarget,
  };
}

export async function fetchPublicTrainersWithSlots(
  supabase: DbClient,
): Promise<TrainerProfileSummary[]> {
  const [trainersRes, slotsRes, bookingsRes] = await Promise.all([
    supabase
      .from("trainer_profiles")
      .select("*")
      .eq("is_public", true)
      .eq("review_status", "approved")
      .order("display_name", { ascending: true }),
    supabase.from("trainer_availability_slots").select("*"),
    supabase
      .from("bookings")
      .select("id, trainer_id, start_at, end_at, status")
      .in("status", ["pending", "confirmed", "completed"]),
  ]);

  const today = getTaipeiTodayIsoDate();
  const allSlots: AvailabilitySlot[] = (slotsRes.data ?? []).map((row) => ({
    id: row.id,
    trainerId: row.trainer_id,
    weekday: row.weekday,
    startTime: row.start_time,
    endTime: row.end_time,
    validFrom: row.valid_from,
    validTo: row.valid_to,
    timezone: row.timezone,
    isException: row.is_exception,
  }));

  return (trainersRes.data ?? []).map((row) => {
    const trainerSlots = allSlots.filter((s) => s.trainerId === row.user_id);
    const trainerBookings = (bookingsRes.data ?? [])
      .filter((b) => b.trainer_id === row.user_id)
      .map((b) => ({
        id: b.id,
        startAt: b.start_at,
        endAt: b.end_at,
        status: b.status,
      }));

    const availableSlots = generateAvailableIsoSlots(
      trainerSlots,
      trainerBookings,
      Number(row.session_duration_minutes),
      today,
      14,
    );

    return {
      userId: row.user_id,
      displayName: row.display_name,
      specialty: row.specialty,
      bio: row.bio,
      hourlyRate: Number(row.hourly_rate),
      currency: row.currency,
      sessionDurationMinutes: Number(row.session_duration_minutes),
      isPublic: row.is_public,
      reviewStatus: row.review_status,
      availableSlots,
    };
  });
}

export async function fetchStudentBookings(
  supabase: DbClient,
  studentId: string,
): Promise<BookingRecord[]> {
  const [bookingsRes, trainersRes] = await Promise.all([
    supabase
      .from("bookings")
      .select("*")
      .eq("student_id", studentId)
      .order("start_at", { ascending: false }),
    supabase.from("trainer_profiles").select("user_id, display_name"),
  ]);

  const trainerNameMap = new Map<string, string>(
    (trainersRes.data ?? []).map((t) => [t.user_id, t.display_name]),
  );

  return (bookingsRes.data ?? []).map((row) => ({
    id: row.id,
    trainerId: row.trainer_id,
    trainerName: trainerNameMap.get(row.trainer_id) ?? "認證教練",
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
}

export async function fetchTrainerWorkspaceData(
  supabase: DbClient,
  trainerId: string,
): Promise<{
  students: CoachedStudentSummary[];
  checkins: TrainerCheckinItem[];
  feedbacks: CheckinFeedbackRecord[];
  workoutPlans: WorkoutPlanRecord[];
  nutritionPlans: NutritionPlanRecord[];
  availabilitySlots: AvailabilitySlot[];
  bookings: BookingRecord[];
  applications: VerificationApplicationRecord[];
}> {
  const [
    relRes,
    mealsRes,
    workoutsRes,
    feedbackRes,
    workoutPlansRes,
    nutritionPlansRes,
    slotsRes,
    bookingsRes,
    appsRes,
    trainerProfileRes,
  ] = await Promise.all([
    supabase
      .from("coaching_relationships")
      .select("student_id, status")
      .eq("trainer_id", trainerId)
      .eq("status", "active"),
    supabase
      .from("meal_checkins")
      .select("*")
      .order("record_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(30),
    supabase
      .from("workout_checkins")
      .select("*")
      .order("record_date", { ascending: false })
      .order("started_at", { ascending: false })
      .limit(30),
    supabase
      .from("checkin_feedback")
      .select("*")
      .eq("trainer_id", trainerId)
      .order("created_at", { ascending: false }),
    supabase
      .from("workout_plans")
      .select("*")
      .eq("trainer_id", trainerId)
      .order("scheduled_date", { ascending: false }),
    supabase
      .from("nutrition_plans")
      .select("*")
      .eq("trainer_id", trainerId)
      .order("effective_date", { ascending: false }),
    supabase
      .from("trainer_availability_slots")
      .select("*")
      .eq("trainer_id", trainerId)
      .order("weekday", { ascending: true }),
    supabase
      .from("bookings")
      .select("*")
      .eq("trainer_id", trainerId)
      .order("start_at", { ascending: true }),
    supabase
      .from("trainer_verification_applications")
      .select("*")
      .eq("trainer_id", trainerId)
      .order("updated_at", { ascending: false }),
    supabase
      .from("trainer_profiles")
      .select("display_name")
      .eq("user_id", trainerId)
      .maybeSingle(),
  ]);

  const studentIds = (relRes.data ?? []).map((r) => r.student_id);
  const profilesRes =
    studentIds.length > 0
      ? await supabase
          .from("profiles")
          .select("user_id, display_name, email")
          .in("user_id", studentIds)
      : { data: [] };

  const studentNameMap = new Map<string, { name: string; email: string | null }>(
    (profilesRes.data ?? []).map((p) => [
      p.user_id,
      {
        name: p.display_name || p.email || "學員",
        email: p.email,
      },
    ]),
  );

  const feedbacks: CheckinFeedbackRecord[] = (feedbackRes.data ?? []).map(
    (row) => ({
      id: row.id,
      trainerId: row.trainer_id,
      studentId: row.student_id,
      checkinType: row.checkin_type,
      checkinId: row.checkin_id,
      comment: row.comment,
      liked: row.liked,
      createdAt: row.created_at,
    }),
  );

  const feedbackCheckinIds = new Set(feedbacks.map((f) => f.checkinId));

  const checkins: TrainerCheckinItem[] = [
    ...(mealsRes.data ?? []).map((m) => ({
      id: m.id,
      studentId: m.student_id,
      studentName: studentNameMap.get(m.student_id)?.name ?? "學員",
      checkinType: "meal" as const,
      recordDate: m.record_date,
      title: m.meal_name,
      detail: `${Number(m.calories)} kcal · 碳 ${Number(m.carbohydrate_g)}g · 蛋 ${Number(m.protein_g)}g · 脂 ${Number(m.fat_g)}g`,
    })),
    ...(workoutsRes.data ?? []).map((w) => ({
      id: w.id,
      studentId: w.student_id,
      studentName: studentNameMap.get(w.student_id)?.name ?? "學員",
      checkinType: "workout" as const,
      recordDate: w.record_date,
      title: w.exercise_name,
      detail: `${formatIsoTimeInTaipei(w.started_at)} · ${Number(w.duration_minutes)} 分鐘${w.notes ? ` · ${w.notes}` : ""}`,
    })),
  ].sort((a, b) => b.recordDate.localeCompare(a.recordDate));

  const students: CoachedStudentSummary[] = studentIds.map((sid) => {
    const info = studentNameMap.get(sid);
    const studentCheckins = checkins.filter((c) => c.studentId === sid);
    const latest = studentCheckins[0] ?? null;
    const unreadCount = studentCheckins.filter(
      (c) => !feedbackCheckinIds.has(c.id),
    ).length;
    return {
      studentId: sid,
      displayName: info?.name ?? "學員",
      email: info?.email ?? null,
      latestCheckinDate: latest?.recordDate ?? null,
      latestCheckinType: latest?.checkinType ?? null,
      unreadCount,
    };
  });

  const workoutPlans: WorkoutPlanRecord[] = (workoutPlansRes.data ?? []).map(
    (row) => ({
      id: row.id,
      trainerId: row.trainer_id,
      studentId: row.student_id,
      title: row.title,
      scheduledDate: row.scheduled_date,
      exercises: Array.isArray(row.exercises) ? row.exercises : [],
      status: row.status,
    }),
  );

  const nutritionPlans: NutritionPlanRecord[] = (
    nutritionPlansRes.data ?? []
  ).map((row) => ({
    id: row.id,
    trainerId: row.trainer_id,
    studentId: row.student_id,
    effectiveDate: row.effective_date,
    dailyCalorieTarget: Number(row.daily_calorie_target),
    carbRatioPercent: Number(row.carb_ratio_percent),
    proteinRatioPercent: Number(row.protein_ratio_percent),
    fatRatioPercent: Number(row.fat_ratio_percent),
    carbTargetG: Number(row.carb_target_g),
    proteinTargetG: Number(row.protein_target_g),
    fatTargetG: Number(row.fat_target_g),
    status: row.status,
  }));

  const availabilitySlots: AvailabilitySlot[] = (slotsRes.data ?? []).map(
    (row) => ({
      id: row.id,
      trainerId: row.trainer_id,
      weekday: row.weekday,
      startTime: row.start_time,
      endTime: row.end_time,
      validFrom: row.valid_from,
      validTo: row.valid_to,
      timezone: row.timezone,
      isException: row.is_exception,
    }),
  );

  const trainerName = trainerProfileRes.data?.display_name ?? "教練";
  const bookings: BookingRecord[] = (bookingsRes.data ?? []).map((row) => ({
    id: row.id,
    trainerId: row.trainer_id,
    trainerName,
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

  const applications: VerificationApplicationRecord[] = (appsRes.data ?? []).map(
    (row) => ({
      id: row.id,
      trainerId: row.trainer_id,
      trainerName,
      licenseName: row.license_name,
      documentPath: row.document_path,
      status: row.status,
      reviewComment: row.review_comment,
      reviewedAt: row.reviewed_at,
      updatedAt: row.updated_at,
    }),
  );

  return {
    students,
    checkins,
    feedbacks,
    workoutPlans,
    nutritionPlans,
    availabilitySlots,
    bookings,
    applications,
  };
}

export async function fetchAllVerificationApplications(
  supabase: DbClient,
): Promise<VerificationApplicationRecord[]> {
  const [appsRes, trainersRes] = await Promise.all([
    supabase
      .from("trainer_verification_applications")
      .select("*")
      .order("updated_at", { ascending: false }),
    supabase.from("trainer_profiles").select("user_id, display_name"),
  ]);

  const trainerNameMap = new Map<string, string>(
    (trainersRes.data ?? []).map((t) => [t.user_id, t.display_name]),
  );

  return (appsRes.data ?? []).map((row) => ({
    id: row.id,
    trainerId: row.trainer_id,
    trainerName: trainerNameMap.get(row.trainer_id) ?? "申請教練",
    licenseName: row.license_name,
    documentPath: row.document_path,
    status: row.status,
    reviewComment: row.review_comment,
    reviewedAt: row.reviewed_at,
    updatedAt: row.updated_at,
  }));
}

export async function fetchAdminAnalyticsDataset(supabase: DbClient): Promise<{
  bookings: BookingRecord[];
  checkinActivityStudentIds: Array<{ studentId: string; recordDate: string }>;
  trainers: TrainerProfileSummary[];
  payments: PaymentTransactionRecord[];
}> {
  const [bookingsRes, mealsRes, workoutsRes, trainersRes, paymentsRes] =
    await Promise.all([
      supabase.from("bookings").select("*"),
      supabase.from("meal_checkins").select("student_id, record_date"),
      supabase.from("workout_checkins").select("student_id, record_date"),
      supabase.from("trainer_profiles").select("*"),
      supabase.from("payment_transactions").select("*"),
    ]);

  const trainerNameMap = new Map<string, string>(
    (trainersRes.data ?? []).map((t) => [t.user_id, t.display_name]),
  );

  const bookings: BookingRecord[] = (bookingsRes.data ?? []).map((row) => ({
    id: row.id,
    trainerId: row.trainer_id,
    trainerName: trainerNameMap.get(row.trainer_id) ?? "教練",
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

  const checkinActivityStudentIds = [
    ...(mealsRes.data ?? []).map((m) => ({
      studentId: m.student_id,
      recordDate: m.record_date,
    })),
    ...(workoutsRes.data ?? []).map((w) => ({
      studentId: w.student_id,
      recordDate: w.record_date,
    })),
  ];

  const trainers: TrainerProfileSummary[] = (trainersRes.data ?? []).map(
    (t) => ({
      userId: t.user_id,
      displayName: t.display_name,
      specialty: t.specialty,
      bio: t.bio,
      hourlyRate: Number(t.hourly_rate),
      currency: t.currency,
      sessionDurationMinutes: Number(t.session_duration_minutes),
      isPublic: t.is_public,
      reviewStatus: t.review_status,
      availableSlots: [],
    }),
  );

  const payments: PaymentTransactionRecord[] = (paymentsRes.data ?? []).map(
    (p) => ({
      id: p.id,
      bookingId: p.booking_id,
      amount: Number(p.amount),
      currency: p.currency,
      commissionRateSnapshot: Number(p.commission_rate_snapshot),
      paidAt: p.paid_at,
      refundedAt: p.refunded_at,
    }),
  );

  return { bookings, checkinActivityStudentIds, trainers, payments };
}
