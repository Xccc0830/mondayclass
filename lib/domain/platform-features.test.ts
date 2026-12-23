import { describe, expect, it } from "vitest";
import { buildTrainerStudentOverviews } from "./trainer-review";
import { filterPublicApprovedTrainers } from "./qualification";
import { computePlatformAnalytics } from "./analytics";
import type { TrainerProfile } from "@/types/platform";

describe("buildTrainerStudentOverviews", () => {
  it("only returns students with active coaching relationship and marks unreviewed logs", () => {
    const result = buildTrainerStudentOverviews({
      trainerId: "t1",
      relationships: [
        {
          id: "rel1",
          trainerId: "t1",
          studentId: "s1",
          status: "active",
          createdAt: "2026-12-01",
        },
        {
          id: "rel2",
          trainerId: "t2",
          studentId: "s2",
          status: "active",
          createdAt: "2026-12-01",
        },
      ],
      students: [
        { id: "s1", userId: "u1", name: "王小明", goalSummary: "減脂" },
        { id: "s2", userId: "u2", name: "李小華", goalSummary: "增肌" },
      ],
      foodLogs: [
        {
          id: "f1",
          studentId: "s1",
          logDate: "2026-12-23",
          mealName: "早餐",
          calories: 400,
          carbsG: 40,
          proteinG: 25,
          fatG: 12,
          photoUrl: null,
          photoMimeType: null,
          photoSizeBytes: null,
          createdAt: "2026-12-23T08:00:00+08:00",
        },
      ],
      exerciseLogs: [],
      viewedLogs: [],
    });

    expect(result).toHaveLength(1);
    expect(result[0]?.student.id).toBe("s1");
    expect(result[0]?.latestLogTypeLabel).toBe("飲食紀錄");
    expect(result[0]?.hasUnreviewedLogs).toBe(true);
  });
});

describe("filterPublicApprovedTrainers", () => {
  it("excludes pending, needs_resubmission, rejected, and non-public trainers", () => {
    const trainers: TrainerProfile[] = [
      {
        id: "t1",
        userId: "u1",
        name: "林教練",
        bio: "專長重訓",
        specialties: ["肌力訓練"],
        sessionFeeTwd: 1500,
        sessionDurationMinutes: 60,
        isPublic: true,
        qualificationStatus: "approved",
        documents: [],
        reviewHistory: [],
      },
      {
        id: "t2",
        userId: "u2",
        name: "陳教練",
        bio: "待審核",
        specialties: ["肌力訓練"],
        sessionFeeTwd: 1200,
        sessionDurationMinutes: 60,
        isPublic: true,
        qualificationStatus: "pending",
        documents: [],
        reviewHistory: [],
      },
    ];

    const visible = filterPublicApprovedTrainers(trainers, "肌力");
    expect(visible.map((t) => t.id)).toEqual(["t1"]);
  });
});

describe("computePlatformAnalytics", () => {
  it("returns zeros on empty datasets and excludes refunded payments and cancelled bookings", () => {
    const empty = computePlatformAnalytics({
      range: { startDate: "2026-12-01", endDate: "2026-12-31" },
      bookings: [],
      foodLogs: [],
      exerciseLogs: [],
      trainers: [],
      payments: [],
    });

    expect(empty.totalBookings).toBe(0);
    expect(empty.grossTransactionTwd).toBe(0);
    expect(empty.platformCommissionTwd).toBe(0);

    const populated = computePlatformAnalytics({
      range: { startDate: "2026-12-01", endDate: "2026-12-31" },
      bookings: [
        {
          id: "b1",
          trainerId: "t1",
          trainerName: "林教練",
          studentId: "s1",
          studentName: "王小明",
          courseTitle: "重訓",
          startsAtIso: "2026-12-10T10:00:00+08:00",
          endsAtIso: "2026-12-10T11:00:00+08:00",
          durationMinutes: 60,
          feeTwd: 1500,
          timezone: "Asia/Taipei",
          status: "completed",
          changeRequest: null,
          createdAt: "2026-12-05T10:00:00+08:00",
        },
        {
          id: "b2",
          trainerId: "t1",
          trainerName: "林教練",
          studentId: "s2",
          studentName: "陳小美",
          courseTitle: "重訓",
          startsAtIso: "2026-12-11T10:00:00+08:00",
          endsAtIso: "2026-12-11T11:00:00+08:00",
          durationMinutes: 60,
          feeTwd: 1500,
          timezone: "Asia/Taipei",
          status: "cancelled",
          changeRequest: null,
          createdAt: "2026-12-05T10:00:00+08:00",
        },
      ],
      foodLogs: [],
      exerciseLogs: [],
      trainers: [],
      payments: [
        {
          id: "p1",
          bookingId: "b1",
          studentId: "s1",
          trainerId: "t1",
          amountTwd: 1500,
          currency: "TWD",
          commissionRate: 0.15,
          paidAtIso: "2026-12-05T10:00:00+08:00",
          status: "succeeded",
          refundedAtIso: null,
        },
        {
          id: "p2",
          bookingId: "b2",
          studentId: "s2",
          trainerId: "t1",
          amountTwd: 1500,
          currency: "TWD",
          commissionRate: 0.15,
          paidAtIso: "2026-12-05T10:00:00+08:00",
          status: "refunded",
          refundedAtIso: "2026-12-06T10:00:00+08:00",
        },
      ],
    });

    expect(populated.totalBookings).toBe(1);
    expect(populated.completedSessions).toBe(1);
    expect(populated.activeStudents).toBe(1);
    expect(populated.grossTransactionTwd).toBe(1500);
    expect(populated.platformCommissionTwd).toBe(225);
  });
});
