import type {
  BookingRecord,
  ExerciseLog,
  FoodLog,
  PaymentTransaction,
  TrainerProfile,
} from "@/types/platform";

export interface AnalyticsQueryRange {
  startDate: string; // YYYY-MM-DD in Asia/Taipei
  endDate: string; // YYYY-MM-DD in Asia/Taipei
}

export interface PlatformAnalyticsResult {
  startDate: string;
  endDate: string;
  currency: "TWD";
  totalBookings: number;
  completedSessions: number;
  activeStudents: number;
  approvedPublicTrainers: number;
  grossTransactionTwd: number;
  platformCommissionTwd: number;
  dailySeries: Array<{
    date: string;
    bookings: number;
    completed: number;
    gmvTwd: number;
    commissionTwd: number;
  }>;
}

function taipeiRangeToMs(startDate: string, endDate: string): {
  startMs: number;
  endMs: number;
} {
  const startMs = new Date(`${startDate}T00:00:00+08:00`).getTime();
  const endMs = new Date(`${endDate}T23:59:59.999+08:00`).getTime();
  return { startMs, endMs };
}

function toTaipeiDateString(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(iso));
  const y = parts.find((p) => p.type === "year")?.value ?? "1970";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

/**
 * 依 US-08 計算平台營運與財務指標：
 * - 日期區間以 Asia/Taipei 解讀
 * - 預約總數與完成課程數依課程開始時間計算（總數排除已取消與遭拒絕）
 * - 活躍學員：期間內至少一筆未取消/未拒絕預約或飲食/運動打卡
 * - 教練人數：期間結束日仍公開且審核通過的教練去重數
 * - 總交易額與抽成：付款成功時間落在期間內且未退款，依交易成立時抽成比例加總
 */
export function computePlatformAnalytics(params: {
  range: AnalyticsQueryRange;
  bookings: readonly BookingRecord[];
  foodLogs: readonly FoodLog[];
  exerciseLogs: readonly ExerciseLog[];
  trainers: readonly TrainerProfile[];
  payments: readonly PaymentTransaction[];
}): PlatformAnalyticsResult {
  const { range, bookings, foodLogs, exerciseLogs, trainers, payments } = params;
  const { startMs, endMs } = taipeiRangeToMs(range.startDate, range.endDate);

  const bookingsInRange = bookings.filter((b) => {
    const t = new Date(b.startsAtIso).getTime();
    return t >= startMs && t <= endMs;
  });

  const validBookings = bookingsInRange.filter(
    (b) => b.status !== "cancelled" && b.status !== "rejected",
  );
  const completedBookings = bookingsInRange.filter(
    (b) => b.status === "completed",
  );

  const activeStudentIds = new Set<string>();
  for (const b of validBookings) {
    activeStudentIds.add(b.studentId);
  }
  for (const f of foodLogs) {
    if (f.logDate >= range.startDate && f.logDate <= range.endDate) {
      activeStudentIds.add(f.studentId);
    }
  }
  for (const e of exerciseLogs) {
    if (e.logDate >= range.startDate && e.logDate <= range.endDate) {
      activeStudentIds.add(e.studentId);
    }
  }

  const approvedTrainerIds = new Set(
    trainers
      .filter((t) => t.isPublic && t.qualificationStatus === "approved")
      .map((t) => t.id),
  );

  const validPayments = payments.filter((p) => {
    if (p.status === "refunded") {
      return false;
    }
    const paidMs = new Date(p.paidAtIso).getTime();
    return paidMs >= startMs && paidMs <= endMs;
  });

  const grossTransactionTwd = validPayments.reduce(
    (sum, p) => sum + p.amountTwd,
    0,
  );
  const platformCommissionTwd = Math.round(
    validPayments.reduce((sum, p) => sum + p.amountTwd * p.commissionRate, 0),
  );

  const dailyMap = new Map<
    string,
    { bookings: number; completed: number; gmvTwd: number; commissionTwd: number }
  >();

  for (const b of validBookings) {
    const date = toTaipeiDateString(b.startsAtIso);
    const cur = dailyMap.get(date) ?? {
      bookings: 0,
      completed: 0,
      gmvTwd: 0,
      commissionTwd: 0,
    };
    cur.bookings += 1;
    if (b.status === "completed") {
      cur.completed += 1;
    }
    dailyMap.set(date, cur);
  }

  for (const p of validPayments) {
    const date = toTaipeiDateString(p.paidAtIso);
    const cur = dailyMap.get(date) ?? {
      bookings: 0,
      completed: 0,
      gmvTwd: 0,
      commissionTwd: 0,
    };
    cur.gmvTwd += p.amountTwd;
    cur.commissionTwd += Math.round(p.amountTwd * p.commissionRate);
    dailyMap.set(date, cur);
  }

  const dailySeries = Array.from(dailyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, stats]) => ({ date, ...stats }));

  return {
    startDate: range.startDate,
    endDate: range.endDate,
    currency: "TWD",
    totalBookings: validBookings.length,
    completedSessions: completedBookings.length,
    activeStudents: activeStudentIds.size,
    approvedPublicTrainers: approvedTrainerIds.size,
    grossTransactionTwd,
    platformCommissionTwd,
    dailySeries,
  };
}
