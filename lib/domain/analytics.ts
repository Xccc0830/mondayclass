import {
  PLATFORM_CURRENCY,
  PLATFORM_TIMEZONE,
  type BookingRecord,
  type PaymentTransactionRecord,
  type TrainerProfileSummary,
} from "@/types/platform";

export interface AnalyticsDateRange {
  startDate: string;
  endDate: string;
}

export interface PlatformAnalyticsResult {
  startDate: string;
  endDate: string;
  timezone: string;
  currency: string;
  totalBookings: number;
  completedLessons: number;
  activeStudents: number;
  approvedPublicTrainers: number;
  grossTransactionAmount: number;
  platformCommissionAmount: number;
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export function validateAnalyticsDateRange(
  startDate: string,
  endDate: string,
): { success: true; value: AnalyticsDateRange } | { success: false; message: string } {
  const start = startDate.trim();
  const end = endDate.trim();

  if (!isValidIsoDate(start) || !isValidIsoDate(end)) {
    return { success: false, message: "請輸入有效的起訖日期（YYYY-MM-DD）。" };
  }
  if (end < start) {
    return { success: false, message: "結束日期不得早於開始日期。" };
  }
  return { success: true, value: { startDate: start, endDate: end } };
}

function toTaipeiBounds(startDate: string, endDate: string): {
  startMs: number;
  endMs: number;
} {
  // Asia/Taipei 固定為 UTC+08:00，無夏令時間
  const startMs = Date.parse(`${startDate}T00:00:00+08:00`);
  const endMs = Date.parse(`${endDate}T23:59:59.999+08:00`);
  return { startMs, endMs };
}

export function calculatePlatformAnalytics(params: {
  startDate: string;
  endDate: string;
  bookings: Pick<BookingRecord, "studentId" | "startAt" | "status">[];
  checkinActivityStudentIds: Array<{ studentId: string; recordDate: string }>;
  trainers: Pick<
    TrainerProfileSummary,
    "userId" | "isPublic" | "reviewStatus"
  >[];
  payments: Pick<
    PaymentTransactionRecord,
    "amount" | "commissionRateSnapshot" | "paidAt" | "refundedAt"
  >[];
}): PlatformAnalyticsResult {
  const { startMs, endMs } = toTaipeiBounds(params.startDate, params.endDate);

  let totalBookings = 0;
  let completedLessons = 0;
  const activeStudentSet = new Set<string>();

  for (const booking of params.bookings) {
    const startAtMs = Date.parse(booking.startAt);
    if (Number.isNaN(startAtMs) || startAtMs < startMs || startAtMs > endMs) {
      continue;
    }

    if (booking.status === "pending" || booking.status === "confirmed") {
      totalBookings += 1;
      activeStudentSet.add(booking.studentId);
    } else if (booking.status === "completed") {
      completedLessons += 1;
      activeStudentSet.add(booking.studentId);
    }
  }

  for (const activity of params.checkinActivityStudentIds) {
    if (
      activity.recordDate >= params.startDate &&
      activity.recordDate <= params.endDate
    ) {
      activeStudentSet.add(activity.studentId);
    }
  }

  const approvedTrainerSet = new Set<string>();
  for (const trainer of params.trainers) {
    if (trainer.isPublic && trainer.reviewStatus === "approved") {
      approvedTrainerSet.add(trainer.userId);
    }
  }

  let grossTransactionAmount = 0;
  let platformCommissionAmount = 0;

  for (const payment of params.payments) {
    if (payment.refundedAt) {
      continue;
    }
    const paidAtMs = Date.parse(payment.paidAt);
    if (Number.isNaN(paidAtMs) || paidAtMs < startMs || paidAtMs > endMs) {
      continue;
    }
    grossTransactionAmount += payment.amount;
    platformCommissionAmount += Math.round(
      payment.amount * payment.commissionRateSnapshot,
    );
  }

  return {
    startDate: params.startDate,
    endDate: params.endDate,
    timezone: PLATFORM_TIMEZONE,
    currency: PLATFORM_CURRENCY,
    totalBookings,
    completedLessons,
    activeStudents: activeStudentSet.size,
    approvedPublicTrainers: approvedTrainerSet.size,
    grossTransactionAmount,
    platformCommissionAmount,
  };
}
