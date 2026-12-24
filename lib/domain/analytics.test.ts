import { describe, expect, it } from "vitest";
import {
  calculatePlatformAnalytics,
  validateAnalyticsDateRange,
} from "@/lib/domain/analytics";

describe("US-08 analytics domain", () => {
  it("AC-08-3: 拒絕倒置或格式錯誤的日期區間", () => {
    expect(validateAnalyticsDateRange("2026-12-01", "2026-12-31")).toEqual({
      success: true,
      value: { startDate: "2026-12-01", endDate: "2026-12-31" },
    });
    expect(validateAnalyticsDateRange("2026-12-31", "2026-12-01")).toEqual({
      success: false,
      message: "結束日期不得早於開始日期。",
    });
    expect(validateAnalyticsDateRange("bad-date", "2026-12-01")).toEqual({
      success: false,
      message: "請輸入有效的起訖日期（YYYY-MM-DD）。",
    });
  });

  it("AC-08-1: 精確計算預約數、完成課程數、活躍學員、公開教練與未退款抽成快照", () => {
    const result = calculatePlatformAnalytics({
      startDate: "2026-12-01",
      endDate: "2026-12-31",
      bookings: [
        {
          studentId: "s1",
          startAt: "2026-12-05T10:00:00+08:00",
          status: "pending",
        },
        {
          studentId: "s2",
          startAt: "2026-12-10T10:00:00+08:00",
          status: "confirmed",
        },
        {
          studentId: "s1",
          startAt: "2026-12-15T10:00:00+08:00",
          status: "completed",
        },
        {
          studentId: "s3",
          startAt: "2026-12-18T10:00:00+08:00",
          status: "cancelled",
        },
      ],
      checkinActivityStudentIds: [{ studentId: "s4", recordDate: "2026-12-20" }],
      trainers: [
        { userId: "t1", isPublic: true, reviewStatus: "approved" },
        { userId: "t1", isPublic: true, reviewStatus: "approved" },
        { userId: "t2", isPublic: true, reviewStatus: "pending" },
        { userId: "t3", isPublic: false, reviewStatus: "approved" },
      ],
      payments: [
        {
          amount: 2000,
          commissionRateSnapshot: 0.15,
          paidAt: "2026-12-05T12:00:00+08:00",
          refundedAt: null,
        },
        {
          amount: 3000,
          commissionRateSnapshot: 0.1,
          paidAt: "2026-12-10T12:00:00+08:00",
          refundedAt: null,
        },
        {
          amount: 5000,
          commissionRateSnapshot: 0.2,
          paidAt: "2026-12-12T12:00:00+08:00",
          refundedAt: "2026-12-13T12:00:00+08:00",
        },
      ],
    });

    expect(result).toEqual({
      startDate: "2026-12-01",
      endDate: "2026-12-31",
      timezone: "Asia/Taipei",
      currency: "TWD",
      totalBookings: 2,
      completedLessons: 1,
      activeStudents: 3, // s1, s2, s4 (s3 cancelled excluded)
      approvedPublicTrainers: 1, // deduplicated t1 only
      grossTransactionAmount: 5000,
      platformCommissionAmount: 600, // 300 + 300
    });
  });

  it("AC-08-2: 查無資料或全數退款時各項指標明確回傳 0", () => {
    const empty = calculatePlatformAnalytics({
      startDate: "2026-11-01",
      endDate: "2026-11-30",
      bookings: [],
      checkinActivityStudentIds: [],
      trainers: [],
      payments: [
        {
          amount: 1000,
          commissionRateSnapshot: 0.15,
          paidAt: "2026-11-05T10:00:00+08:00",
          refundedAt: "2026-11-06T10:00:00+08:00",
        },
      ],
    });
    expect(empty.totalBookings).toBe(0);
    expect(empty.completedLessons).toBe(0);
    expect(empty.activeStudents).toBe(0);
    expect(empty.approvedPublicTrainers).toBe(0);
    expect(empty.grossTransactionAmount).toBe(0);
    expect(empty.platformCommissionAmount).toBe(0);
  });
});
