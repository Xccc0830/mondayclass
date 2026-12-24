import { describe, expect, it } from "vitest";
import {
  generateAvailableIsoSlots,
  getTaipeiMonthRange,
  getTaipeiTodayIsoDate,
} from "@/lib/repositories/platform";
import type { AvailabilitySlot } from "@/types/platform";

describe("platform repository helpers", () => {
  it("以 Asia/Taipei 時區計算今日日期與當月起訖日期", () => {
    const sample = new Date("2026-12-24T17:00:00Z"); // 2026-12-25 01:00 +08:00
    expect(getTaipeiTodayIsoDate(sample)).toBe("2026-12-25");
    expect(getTaipeiMonthRange(sample)).toEqual({
      startDate: "2026-12-01",
      endDate: "2026-12-31",
    });
  });

  it("依教練開放時段產生可預約 ISO 時段並排除例外封鎖與既有預約", () => {
    // 2026-12-25 is Friday (weekday = 5)
    const slots: AvailabilitySlot[] = [
      {
        id: "slot-open",
        trainerId: "trainer-1",
        weekday: 5,
        startTime: "10:00",
        endTime: "13:00",
        validFrom: "2026-12-24",
        validTo: "2026-12-26",
        timezone: "Asia/Taipei",
        isException: false,
      },
      {
        id: "slot-exception",
        trainerId: "trainer-1",
        weekday: 5,
        startTime: "11:00",
        endTime: "12:00",
        validFrom: "2026-12-24",
        validTo: "2026-12-26",
        timezone: "Asia/Taipei",
        isException: true,
      },
    ];

    const existingBookings = [
      {
        id: "bk-1",
        startAt: "2026-12-25T10:00:00+08:00",
        endAt: "2026-12-25T11:00:00+08:00",
        status: "confirmed" as const,
      },
    ];

    const result = generateAvailableIsoSlots(
      slots,
      existingBookings,
      60,
      "2026-12-25",
      2,
    );

    // 10:00-11:00 is booked, 11:00-12:00 is exception, only 12:00-13:00 remains
    expect(result).toEqual([new Date("2026-12-25T12:00:00+08:00").toISOString()]);
  });
});
