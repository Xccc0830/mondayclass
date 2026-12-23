import { describe, expect, it } from "vitest";
import { computeAvailableSlots, isSlotBookable } from "./booking-schedule";
import type {
  BookingRecord,
  ScheduleException,
  WeeklyAvailabilityRule,
} from "@/types/platform";

const rules: WeeklyAvailabilityRule[] = [
  {
    id: "r1",
    trainerId: "t1",
    dayOfWeek: 3, // Wednesday 2026-12-23
    startTime: "09:00",
    endTime: "12:00",
    effectiveFrom: "2026-12-01",
    effectiveTo: "2026-12-31",
    timezone: "Asia/Taipei",
  },
];

const exceptions: ScheduleException[] = [
  {
    id: "ex1",
    trainerId: "t1",
    startsAtIso: "2026-12-23T10:00:00+08:00",
    endsAtIso: "2026-12-23T11:00:00+08:00",
    reason: "個人進修",
  },
];

const bookings: BookingRecord[] = [
  {
    id: "b1",
    trainerId: "t1",
    trainerName: "林教練",
    studentId: "s1",
    studentName: "王小明",
    courseTitle: "肌力訓練",
    startsAtIso: "2026-12-23T09:00:00+08:00",
    endsAtIso: "2026-12-23T10:00:00+08:00",
    durationMinutes: 60,
    feeTwd: 1500,
    timezone: "Asia/Taipei",
    status: "confirmed",
    changeRequest: null,
    createdAt: "2026-12-20T10:00:00+08:00",
  },
];

describe("computeAvailableSlots & isSlotBookable", () => {
  it("excludes booked slots and exception-blocked slots", () => {
    const slots = computeAvailableSlots({
      trainerId: "t1",
      dates: ["2026-12-23"],
      sessionDurationMinutes: 60,
      rules,
      exceptions,
      bookings,
    });

    expect(slots).toHaveLength(1);
    expect(slots[0]?.startTime).toBe("11:00");
  });

  it("prevents double booking on already occupied slot", () => {
    const check = isSlotBookable({
      trainerId: "t1",
      startsAtIso: "2026-12-23T09:00:00+08:00",
      endsAtIso: "2026-12-23T10:00:00+08:00",
      rules,
      exceptions,
      bookings,
    });
    expect(check.available).toBe(false);
  });

  it("allows booking when existing booking at that time was cancelled", () => {
    const cancelledBooking: BookingRecord = {
      ...bookings[0]!,
      status: "cancelled",
    };
    const check = isSlotBookable({
      trainerId: "t1",
      startsAtIso: "2026-12-23T09:00:00+08:00",
      endsAtIso: "2026-12-23T10:00:00+08:00",
      rules,
      exceptions,
      bookings: [cancelledBooking],
    });
    expect(check.available).toBe(true);
  });
});
