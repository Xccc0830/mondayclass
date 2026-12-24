"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { createBrowserClient } from "@supabase/ssr";
import { INITIAL_DEMO_STATE, type PlatformDemoState } from "@/lib/demo/seed";
import {
  PLATFORM_CURRENCY,
  PLATFORM_TIMEZONE,
  isSlotBookable,
} from "@/lib/domain/booking-schedule";
import {
  validateExerciseLogInput,
  validateFoodLogInput,
  type ExerciseLogInput,
  type FoodLogInput,
} from "@/lib/domain/checkin";
import {
  validateAndComputeNutritionPlan,
  validateWorkoutExercises,
} from "@/lib/domain/plan-nutrition";
import type {
  CheckinLogType,
  PlanStatus,
  QualificationStatus,
  UserRole,
  WorkoutExerciseItem,
} from "@/types/platform";

const STORAGE_KEY = "mondayclass:platform-demo:v1";
const ACCOUNT_NAMES_KEY = "mondayclass:account-names:v1";

function getAccountKey(email: string, role: UserRole): string {
  return `${email.trim().toLowerCase()}::${role}`;
}

function readAccountNames(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(ACCOUNT_NAMES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, string>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

interface ActionResult {
  ok: boolean;
  message: string;
}

interface PlatformStoreContextValue {
  state: PlatformDemoState;
  currentRole: UserRole;
  currentUserEmail: string | null;
  currentDisplayName: string;
  setSessionUser: (email: string | null, role: UserRole) => void;
  updateDisplayName: (name: string) => void;
  resetDemoState: () => void;
  addFoodLog: (input: FoodLogInput & { photoUrl: string | null }) => ActionResult;
  deleteFoodLog: (id: string) => void;
  addExerciseLog: (input: ExerciseLogInput) => ActionResult;
  deleteExerciseLog: (id: string) => void;
  createBooking: (params: {
    trainerId: string;
    startsAtIso: string;
    endsAtIso: string;
    courseTitle: string;
  }) => ActionResult;
  submitBookingChangeRequest: (params: {
    bookingId: string;
    type: "cancel" | "reschedule";
    requestedStartsAtIso: string | null;
    requestedEndsAtIso: string | null;
    reason: string;
  }) => ActionResult;
  decideBookingChangeRequest: (params: {
    bookingId: string;
    decision: "approved" | "rejected";
    decisionReason: string;
  }) => ActionResult;
  addAvailabilityRule: (params: {
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    effectiveFrom: string;
    effectiveTo: string;
  }) => ActionResult;
  addScheduleException: (params: {
    startsAtIso: string;
    endsAtIso: string;
    reason: string;
  }) => ActionResult;
  saveWorkoutPlan: (params: {
    studentId: string;
    title: string;
    applicableDate: string;
    weeklyDayLabel: string;
    status: PlanStatus;
    exercises: WorkoutExerciseItem[];
  }) => ActionResult;
  saveNutritionPlan: (params: {
    studentId: string;
    targetDate: string;
    calories: number;
    carbsPercent: number;
    proteinPercent: number;
    fatPercent: number;
    status: PlanStatus;
  }) => ActionResult;
  markLogViewed: (logType: CheckinLogType, logId: string) => void;
  upsertTrainerFeedback: (params: {
    studentId: string;
    logType: CheckinLogType;
    logId: string;
    comment: string;
    feedbackId?: string;
  }) => ActionResult;
  deleteTrainerFeedback: (feedbackId: string) => void;
  toggleTrainerLike: (logType: CheckinLogType, logId: string) => void;
  reviewTrainerQualification: (params: {
    trainerId: string;
    status: QualificationStatus;
    comment: string;
  }) => ActionResult;
  deleteTrainer: (trainerId: string) => ActionResult;
  resubmitQualificationDoc: (params: {
    trainerId: string;
    trainerName?: string;
    title: string;
    fileName: string;
    fileSizeBytes: number;
    previewUrl?: string;
  }) => ActionResult;
}

const PlatformStoreContext = createContext<PlatformStoreContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split("=").slice(1).join("=")) : null;
}

export function PlatformStoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PlatformDemoState>(INITIAL_DEMO_STATE);
  const [currentRole, setCurrentRole] = useState<UserRole>("student");
  const [currentUserEmail, setCurrentUserEmail] = useState<string | null>(null);
  const [currentDisplayName, setCurrentDisplayName] = useState<string>("");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as PlatformDemoState;
        if (parsed && Array.isArray(parsed.trainers)) {
          setState(parsed);
        }
      }

      const googleEmail = readCookie("mc_google_email");
      const googleRole = readCookie("mc_google_role") as UserRole | null;
      const googleName = readCookie("mc_google_name");
      if (googleEmail) {
        const resolvedRole: UserRole =
          googleRole === "trainer" || googleRole === "admin"
            ? googleRole
            : "student";
        setCurrentRole(resolvedRole);
        setCurrentUserEmail(googleEmail);
        window.localStorage.setItem("mondayclass:current-role:v1", resolvedRole);
        window.localStorage.setItem("mondayclass:current-user:v1", googleEmail);
        document.cookie = "mc_demo_session=1; path=/; max-age=86400; SameSite=Lax";
        document.cookie = "mc_google_email=; path=/; max-age=0; SameSite=Lax";
        document.cookie = "mc_google_role=; path=/; max-age=0; SameSite=Lax";
        document.cookie = "mc_google_name=; path=/; max-age=0; SameSite=Lax";
        const names = readAccountNames();
        const ownName =
          names[getAccountKey(googleEmail, resolvedRole)] || googleName;
        setCurrentDisplayName(ownName || googleEmail.split("@")[0] || "會員");
        setHydrated(true);
        return;
      }

      const savedRole = window.localStorage.getItem("mondayclass:current-role:v1") as UserRole | null;
      const activeRole: UserRole =
        savedRole === "student" || savedRole === "trainer" || savedRole === "admin"
          ? savedRole
          : "student";
      setCurrentRole(activeRole);

      const savedEmail = window.localStorage.getItem("mondayclass:current-user:v1");
      if (savedEmail) {
        setCurrentUserEmail(savedEmail);
        document.cookie = "mc_demo_session=1; path=/; max-age=86400; SameSite=Lax";
        const names = readAccountNames();
        const ownName = names[getAccountKey(savedEmail, activeRole)];
        setCurrentDisplayName(ownName || savedEmail.split("@")[0] || "會員");
      } else {
        // 若 localStorage 無紀錄，檢查 Supabase Auth 是否已登入
        const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
        if (url && key) {
          const supabase = createBrowserClient(url, key);
          void supabase.auth.getUser().then(({ data }) => {
            const supaEmail = data.user?.email;
            if (supaEmail) {
              setCurrentUserEmail(supaEmail);
              setCurrentRole(activeRole);
              window.localStorage.setItem("mondayclass:current-user:v1", supaEmail);
              document.cookie = "mc_demo_session=1; path=/; max-age=86400; SameSite=Lax";
              const names = readAccountNames();
              const metaName =
                typeof data.user?.user_metadata?.full_name === "string"
                  ? data.user.user_metadata.full_name
                  : "";
              const ownName =
                names[getAccountKey(supaEmail, activeRole)] || metaName;
              setCurrentDisplayName(ownName || supaEmail.split("@")[0] || "會員");
            }
          });
        }
      }
    } catch {
      // ignore corrupted storage
    }
    setHydrated(true);
  }, []);

  const updateDisplayName = useCallback(
    (name: string) => {
      const trimmed = name.trim();
      if (!trimmed || !currentUserEmail) return;
      setCurrentDisplayName(trimmed);
      try {
        const names = readAccountNames();
        names[getAccountKey(currentUserEmail, currentRole)] = trimmed;
        window.localStorage.setItem(ACCOUNT_NAMES_KEY, JSON.stringify(names));
      } catch {
        // ignore
      }
    },
    [currentUserEmail, currentRole],
  );

  const setSessionUser = useCallback((email: string | null, role: UserRole) => {
    setCurrentRole(role);
    setCurrentUserEmail(email);
    try {
      window.localStorage.setItem("mondayclass:current-role:v1", role);
      if (email) {
        window.localStorage.setItem("mondayclass:current-user:v1", email);
        document.cookie = "mc_demo_session=1; path=/; max-age=86400; SameSite=Lax";
        const names = readAccountNames();
        const ownName = names[getAccountKey(email, role)];
        setCurrentDisplayName(ownName || email.split("@")[0] || "會員");
      } else {
        window.localStorage.removeItem("mondayclass:current-user:v1");
        document.cookie = "mc_demo_session=; path=/; max-age=0; SameSite=Lax";
        setCurrentDisplayName("");
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state, hydrated]);

  const resetDemoState = useCallback(() => {
    setState(INITIAL_DEMO_STATE);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const addFoodLog = useCallback(
    (input: FoodLogInput & { photoUrl: string | null }): ActionResult => {
      const validation = validateFoodLogInput(input);
      if (!validation.success || !validation.value) {
        const firstErr = Object.values(validation.errors)[0] ?? "資料格式有誤。";
        return { ok: false, message: firstErr };
      }
      const val = validation.value;
      setState((prev) => ({
        ...prev,
        foodLogs: [
          {
            id: makeId("food"),
            studentId: prev.currentStudentId,
            logDate: val.logDate,
            mealName: val.mealName,
            calories: val.calories,
            carbsG: val.carbsG,
            proteinG: val.proteinG,
            fatG: val.fatG,
            photoUrl: input.photoUrl,
            photoMimeType: input.photo?.mimeType ?? null,
            photoSizeBytes: input.photo?.sizeBytes ?? null,
            createdAt: new Date().toISOString(),
          },
          ...prev.foodLogs,
        ],
      }));
      return { ok: true, message: "已新增飲食紀錄。" };
    },
    [],
  );

  const deleteFoodLog = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      foodLogs: prev.foodLogs.filter((f) => f.id !== id),
    }));
  }, []);

  const addExerciseLog = useCallback((input: ExerciseLogInput): ActionResult => {
    const validation = validateExerciseLogInput(input);
    if (!validation.success || !validation.value) {
      const firstErr = Object.values(validation.errors)[0] ?? "資料格式有誤。";
      return { ok: false, message: firstErr };
    }
    const val = validation.value;
    setState((prev) => ({
      ...prev,
      exerciseLogs: [
        {
          id: makeId("ex"),
          studentId: prev.currentStudentId,
          logDate: val.logDate,
          exerciseName: val.exerciseName,
          performedAt: val.performedAt,
          durationMinutes: val.durationMinutes,
          createdAt: new Date().toISOString(),
        },
        ...prev.exerciseLogs,
      ],
    }));
    return { ok: true, message: "已新增運動紀錄。" };
  }, []);

  const deleteExerciseLog = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      exerciseLogs: prev.exerciseLogs.filter((e) => e.id !== id),
    }));
  }, []);

  const createBooking = useCallback(
    (params: {
      trainerId: string;
      startsAtIso: string;
      endsAtIso: string;
      courseTitle: string;
    }): ActionResult => {
      const trainer = state.trainers.find((t) => t.id === params.trainerId);
      if (!trainer || trainer.qualificationStatus !== "approved" || !trainer.isPublic) {
        return { ok: false, message: "該教練目前未開放預約。" };
      }
      const check = isSlotBookable({
        trainerId: params.trainerId,
        startsAtIso: params.startsAtIso,
        endsAtIso: params.endsAtIso,
        rules: state.availabilityRules,
        exceptions: state.scheduleExceptions,
        bookings: state.bookings,
      });
      if (!check.available) {
        return { ok: false, message: check.reason };
      }

      const student = state.students.find((s) => s.id === state.currentStudentId);
      const newBookingId = makeId("bk");
      const nowIso = new Date().toISOString();

      setState((prev) => ({
        ...prev,
        bookings: [
          {
            id: newBookingId,
            trainerId: trainer.id,
            trainerName: trainer.name,
            studentId: prev.currentStudentId,
            studentName: student?.name ?? "學員",
            courseTitle: params.courseTitle,
            startsAtIso: params.startsAtIso,
            endsAtIso: params.endsAtIso,
            durationMinutes: trainer.sessionDurationMinutes,
            feeTwd: trainer.sessionFeeTwd,
            timezone: PLATFORM_TIMEZONE,
            status: "confirmed",
            changeRequest: null,
            createdAt: nowIso,
          },
          ...prev.bookings,
        ],
        payments: [
          {
            id: makeId("pay"),
            bookingId: newBookingId,
            studentId: prev.currentStudentId,
            trainerId: trainer.id,
            amountTwd: trainer.sessionFeeTwd,
            currency: PLATFORM_CURRENCY,
            commissionRate: 0.15,
            paidAtIso: nowIso,
            status: "succeeded",
            refundedAtIso: null,
          },
          ...prev.payments,
        ],
      }));

      return { ok: true, message: "預約成功！已加入個人行事曆。" };
    },
    [state.availabilityRules, state.bookings, state.currentStudentId, state.scheduleExceptions, state.students, state.trainers],
  );

  const submitBookingChangeRequest = useCallback(
    (params: {
      bookingId: string;
      type: "cancel" | "reschedule";
      requestedStartsAtIso: string | null;
      requestedEndsAtIso: string | null;
      reason: string;
    }): ActionResult => {
      if (!params.reason.trim()) {
        return { ok: false, message: "請填寫申請原因。" };
      }
      if (
        params.type === "reschedule" &&
        (!params.requestedStartsAtIso || !params.requestedEndsAtIso)
      ) {
        return { ok: false, message: "請選擇希望改期的新時段。" };
      }

      setState((prev) => ({
        ...prev,
        bookings: prev.bookings.map((b) =>
          b.id === params.bookingId
            ? {
                ...b,
                changeRequest: {
                  id: makeId("cr"),
                  type: params.type,
                  status: "pending",
                  requestedAt: new Date().toISOString(),
                  requestedStartsAtIso: params.requestedStartsAtIso,
                  requestedEndsAtIso: params.requestedEndsAtIso,
                  studentReason: params.reason.trim(),
                  decisionReason: null,
                  decidedAt: null,
                },
              }
            : b,
        ),
      }));
      return { ok: true, message: "已送出申請，待教練審核處理。" };
    },
    [],
  );

  const decideBookingChangeRequest = useCallback(
    (params: {
      bookingId: string;
      decision: "approved" | "rejected";
      decisionReason: string;
    }): ActionResult => {
      const booking = state.bookings.find((b) => b.id === params.bookingId);
      if (!booking || !booking.changeRequest) {
        return { ok: false, message: "找不到待處理的異動申請。" };
      }

      const cr = booking.changeRequest;
      if (params.decision === "approved" && cr.type === "reschedule") {
        if (!cr.requestedStartsAtIso || !cr.requestedEndsAtIso) {
          return { ok: false, message: "缺少新時段資訊，無法核准改期。" };
        }
        const check = isSlotBookable({
          trainerId: booking.trainerId,
          startsAtIso: cr.requestedStartsAtIso,
          endsAtIso: cr.requestedEndsAtIso,
          rules: state.availabilityRules,
          exceptions: state.scheduleExceptions,
          bookings: state.bookings,
          ignoreBookingId: booking.id,
        });
        if (!check.available) {
          return {
            ok: false,
            message: `無法核准改期：${check.reason}`,
          };
        }
      }

      const nowIso = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        bookings: prev.bookings.map((b) => {
          if (b.id !== params.bookingId || !b.changeRequest) return b;
          const nextReq = {
            ...b.changeRequest,
            status: params.decision,
            decisionReason: params.decisionReason.trim() || null,
            decidedAt: nowIso,
          };
          if (params.decision === "rejected") {
            return { ...b, changeRequest: nextReq };
          }
          if (b.changeRequest.type === "cancel") {
            return { ...b, status: "cancelled", changeRequest: nextReq };
          }
          return {
            ...b,
            startsAtIso: b.changeRequest.requestedStartsAtIso ?? b.startsAtIso,
            endsAtIso: b.changeRequest.requestedEndsAtIso ?? b.endsAtIso,
            changeRequest: nextReq,
          };
        }),
        payments:
          params.decision === "approved" && cr.type === "cancel"
            ? prev.payments.map((p) =>
                p.bookingId === params.bookingId
                  ? { ...p, status: "refunded", refundedAtIso: nowIso }
                  : p,
              )
            : prev.payments,
      }));

      return {
        ok: true,
        message:
          params.decision === "approved"
            ? "已同意申請並更新雙方行事曆。"
            : "已拒絕申請，原預約維持不變。",
      };
    },
    [state.availabilityRules, state.bookings, state.scheduleExceptions],
  );

  const addAvailabilityRule = useCallback(
    (params: {
      dayOfWeek: number;
      startTime: string;
      endTime: string;
      effectiveFrom: string;
      effectiveTo: string;
    }): ActionResult => {
      if (params.endTime <= params.startTime) {
        return { ok: false, message: "結束時間須晚於開始時間。" };
      }
      if (params.effectiveTo < params.effectiveFrom) {
        return { ok: false, message: "適用結束日期須晚於或等於開始日期。" };
      }
      setState((prev) => ({
        ...prev,
        availabilityRules: [
          ...prev.availabilityRules,
          {
            id: makeId("rule"),
            trainerId: prev.currentTrainerId,
            dayOfWeek: params.dayOfWeek,
            startTime: params.startTime,
            endTime: params.endTime,
            effectiveFrom: params.effectiveFrom,
            effectiveTo: params.effectiveTo,
            timezone: PLATFORM_TIMEZONE,
          },
        ],
      }));
      return { ok: true, message: "已新增每週固定可預約時段（既有預約不受影響）。" };
    },
    [],
  );

  const addScheduleException = useCallback(
    (params: {
      startsAtIso: string;
      endsAtIso: string;
      reason: string;
    }): ActionResult => {
      if (params.endsAtIso <= params.startsAtIso) {
        return { ok: false, message: "結束時間須晚於開始時間。" };
      }
      setState((prev) => ({
        ...prev,
        scheduleExceptions: [
          ...prev.scheduleExceptions,
          {
            id: makeId("exc"),
            trainerId: prev.currentTrainerId,
            startsAtIso: params.startsAtIso,
            endsAtIso: params.endsAtIso,
            reason: params.reason.trim() || "不可預約時段",
          },
        ],
      }));
      return { ok: true, message: "已新增例外不可預約時段。" };
    },
    [],
  );

  const saveWorkoutPlan = useCallback(
    (params: {
      studentId: string;
      title: string;
      applicableDate: string;
      weeklyDayLabel: string;
      status: PlanStatus;
      exercises: WorkoutExerciseItem[];
    }): ActionResult => {
      if (!params.title.trim()) {
        return { ok: false, message: "請輸入課表名稱。" };
      }
      const check = validateWorkoutExercises(params.exercises);
      if (!check.valid) {
        return { ok: false, message: check.error ?? "課表內容有誤。" };
      }
      const trainer = state.trainers.find((t) => t.id === state.currentTrainerId);
      setState((prev) => ({
        ...prev,
        workoutPlans: [
          {
            id: makeId("wp"),
            trainerId: prev.currentTrainerId,
            trainerName: trainer?.name ?? "教練",
            studentId: params.studentId,
            title: params.title.trim(),
            applicableDate: params.applicableDate,
            weeklyDayLabel: params.weeklyDayLabel.trim() || "指定日期",
            status: params.status,
            exercises: params.exercises,
            updatedAt: new Date().toISOString(),
          },
          ...prev.workoutPlans,
        ],
      }));
      return {
        ok: true,
        message: params.status === "published" ? "課表已發布給學員。" : "課表草稿已儲存。",
      };
    },
    [state.currentTrainerId, state.trainers],
  );

  const saveNutritionPlan = useCallback(
    (params: {
      studentId: string;
      targetDate: string;
      calories: number;
      carbsPercent: number;
      proteinPercent: number;
      fatPercent: number;
      status: PlanStatus;
    }): ActionResult => {
      const check = validateAndComputeNutritionPlan(params);
      if (!check.success || !check.grams) {
        return { ok: false, message: check.error ?? "營養計畫格式有誤。" };
      }
      const grams = check.grams;
      const trainer = state.trainers.find((t) => t.id === state.currentTrainerId);
      setState((prev) => ({
        ...prev,
        nutritionPlans: [
          {
            id: makeId("np"),
            trainerId: prev.currentTrainerId,
            trainerName: trainer?.name ?? "教練",
            studentId: params.studentId,
            targetDate: params.targetDate,
            calories: Math.round(params.calories),
            carbsPercent: params.carbsPercent,
            proteinPercent: params.proteinPercent,
            fatPercent: params.fatPercent,
            carbsG: grams.carbsG,
            proteinG: grams.proteinG,
            fatG: grams.fatG,
            status: params.status,
            updatedAt: new Date().toISOString(),
          },
          ...prev.nutritionPlans,
        ],
      }));
      return {
        ok: true,
        message:
          params.status === "published"
            ? "每日營養計畫已發布，學員打卡達成率將同步更新。"
            : "營養計畫草稿已儲存。",
      };
    },
    [state.currentTrainerId, state.trainers],
  );

  const markLogViewed = useCallback((logType: CheckinLogType, logId: string) => {
    setState((prev) => {
      const exists = prev.viewedLogs.some(
        (v) =>
          v.trainerId === prev.currentTrainerId &&
          v.logType === logType &&
          v.logId === logId,
      );
      if (exists) return prev;
      return {
        ...prev,
        viewedLogs: [
          ...prev.viewedLogs,
          {
            trainerId: prev.currentTrainerId,
            logType,
            logId,
            viewedAt: new Date().toISOString(),
          },
        ],
      };
    });
  }, []);

  const upsertTrainerFeedback = useCallback(
    (params: {
      studentId: string;
      logType: CheckinLogType;
      logId: string;
      comment: string;
      feedbackId?: string;
    }): ActionResult => {
      if (!params.comment.trim()) {
        return { ok: false, message: "請輸入回饋內容。" };
      }
      const trainer = state.trainers.find((t) => t.id === state.currentTrainerId);
      const nowIso = new Date().toISOString();
      setState((prev) => {
        if (params.feedbackId) {
          return {
            ...prev,
            feedbacks: prev.feedbacks.map((fb) =>
              fb.id === params.feedbackId
                ? { ...fb, comment: params.comment.trim(), updatedAt: nowIso }
                : fb,
            ),
          };
        }
        return {
          ...prev,
          feedbacks: [
            {
              id: makeId("fb"),
              trainerId: prev.currentTrainerId,
              trainerName: trainer?.name ?? "教練",
              studentId: params.studentId,
              logType: params.logType,
              logId: params.logId,
              comment: params.comment.trim(),
              createdAt: nowIso,
              updatedAt: nowIso,
            },
            ...prev.feedbacks,
          ],
        };
      });
      return { ok: true, message: params.feedbackId ? "已更新回饋。" : "已新增教練回饋。" };
    },
    [state.currentTrainerId, state.trainers],
  );

  const deleteTrainerFeedback = useCallback((feedbackId: string) => {
    setState((prev) => ({
      ...prev,
      feedbacks: prev.feedbacks.filter((fb) => fb.id !== feedbackId),
    }));
  }, []);

  const toggleTrainerLike = useCallback(
    (logType: CheckinLogType, logId: string) => {
      setState((prev) => {
        const existing = prev.likes.find(
          (l) =>
            l.trainerId === prev.currentTrainerId &&
            l.logType === logType &&
            l.logId === logId,
        );
        if (existing) {
          return {
            ...prev,
            likes: prev.likes.filter((l) => l.id !== existing.id),
          };
        }
        return {
          ...prev,
          likes: [
            ...prev.likes,
            {
              id: makeId("like"),
              trainerId: prev.currentTrainerId,
              logType,
              logId,
              createdAt: new Date().toISOString(),
            },
          ],
        };
      });
    },
    [],
  );

  const reviewTrainerQualification = useCallback(
    (params: {
      trainerId: string;
      status: QualificationStatus;
      comment: string;
    }): ActionResult => {
      if (
        (params.status === "needs_resubmission" || params.status === "rejected") &&
        !params.comment.trim()
      ) {
        return { ok: false, message: "要求補件或拒絕申請時，請填寫審核意見。" };
      }
      const nowIso = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        trainers: prev.trainers.map((t) =>
          t.id === params.trainerId
            ? {
                ...t,
                qualificationStatus: params.status,
                isPublic: params.status === "approved",
                reviewHistory: [
                  {
                    id: makeId("rev"),
                    status: params.status,
                    comment: params.comment.trim() || "審核通過",
                    reviewedBy: "平台管理者",
                    reviewedAt: nowIso,
                  },
                  ...t.reviewHistory,
                ],
              }
            : t,
        ),
      }));
      return { ok: true, message: "已完成教練資格審核並記錄審核意見。" };
    },
    [],
  );

  const deleteTrainer = useCallback((trainerId: string): ActionResult => {
    setState((prev) => ({
      ...prev,
      trainers: prev.trainers.filter((t) => t.id !== trainerId),
      availabilityRules: prev.availabilityRules.filter(
        (r) => r.trainerId !== trainerId,
      ),
      scheduleExceptions: prev.scheduleExceptions.filter(
        (e) => e.trainerId !== trainerId,
      ),
      relationships: prev.relationships.filter(
        (rel) => rel.trainerId !== trainerId,
      ),
    }));
    return { ok: true, message: "已刪除該教練資料。" };
  }, []);

  const resubmitQualificationDoc = useCallback(
    (params: {
      trainerId: string;
      trainerName?: string;
      title: string;
      fileName: string;
      fileSizeBytes: number;
      previewUrl?: string;
    }): ActionResult => {
      if (!params.title.trim() || !params.fileName.trim()) {
        return { ok: false, message: "請填寫證照名稱並上傳證明檔案。" };
      }
      const nowIso = new Date().toISOString();
      setState((prev) => {
        const exists = prev.trainers.some((t) => t.id === params.trainerId);
        const newDoc = {
          id: makeId("doc"),
          title: params.title.trim(),
          fileName: params.fileName.trim(),
          fileSizeBytes: params.fileSizeBytes,
          uploadedAt: nowIso,
          storagePath: `qualifications/${params.trainerId}/${params.fileName.trim()}`,
          previewUrl: params.previewUrl,
        };

        if (!exists) {
          return {
            ...prev,
            trainers: [
              {
                id: params.trainerId,
                userId: params.trainerId,
                name: params.trainerName?.trim() || "新註冊教練",
                bio: "個人教練簡介",
                specialties: ["肌力訓練"],
                sessionFeeTwd: 1500,
                sessionDurationMinutes: 60,
                isPublic: false,
                qualificationStatus: "pending",
                documents: [newDoc],
                reviewHistory: [],
              },
              ...prev.trainers,
            ],
          };
        }

        return {
          ...prev,
          trainers: prev.trainers.map((t) =>
            t.id === params.trainerId
              ? {
                  ...t,
                  qualificationStatus: "pending",
                  isPublic: false,
                  documents: [newDoc, ...t.documents],
                }
              : t,
          ),
        };
      });
      return {
        ok: true,
        message: "已上傳資格證明文件，狀態更新為「待審核」，管理者已可檢視並審核。",
      };
    },
    [],
  );

  return (
    <PlatformStoreContext.Provider
      value={{
        state,
        currentRole,
        currentUserEmail,
        currentDisplayName,
        setSessionUser,
        updateDisplayName,
        resetDemoState,
        addFoodLog,
        deleteFoodLog,
        addExerciseLog,
        deleteExerciseLog,
        createBooking,
        submitBookingChangeRequest,
        decideBookingChangeRequest,
        addAvailabilityRule,
        addScheduleException,
        saveWorkoutPlan,
        saveNutritionPlan,
        markLogViewed,
        upsertTrainerFeedback,
        deleteTrainerFeedback,
        toggleTrainerLike,
        reviewTrainerQualification,
        deleteTrainer,
        resubmitQualificationDoc,
      }}
    >
      {children}
    </PlatformStoreContext.Provider>
  );
}

export function usePlatformStore(): PlatformStoreContextValue {
  const ctx = useContext(PlatformStoreContext);
  if (!ctx) {
    throw new Error("usePlatformStore 必須在 PlatformStoreProvider 內使用。");
  }
  return ctx;
}
