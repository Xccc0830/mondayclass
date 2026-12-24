import { describe, expect, it } from "vitest";
import {
  canApproveReschedule,
  formatBookingDateTime,
  isSlotAvailableForBooking,
  validateAvailabilityWindow,
} from "@/lib/domain/booking";

describe("US-03 / US-06 booking domain", () => {
  const existing = [
    {
      id: "b1",
      startAt: "2026-12-30T10:00:00+08:00",
      endAt: "2026-12-30T11:00:00+08:00",
      status: "confirmed" as const,
    },
    {
      id: "b2",
      startAt: "2026-12-30T12:00:00+08:00",
      endAt: "2026-12-30T13:00:00+08:00",
      status: "cancelled" as const,
    },
  ];

  it("AC-03-4: 阻擋重疊時段預約，允許已取消時段重新預約", () => {
    expect(
      isSlotAvailableForBooking(
        {
          startAt: "2026-12-30T10:30:00+08:00",
          endAt: "2026-12-30T11:30:00+08:00",
        },
        existing,
      ),
    ).toBe(false);

    expect(
      isSlotAvailableForBooking(
        {
          startAt: "2026-12-30T12:00:00+08:00",
          endAt: "2026-12-30T13:00:00+08:00",
        },
        existing,
      ),
    ).toBe(true);
  });

  it("AC-06-4: 改期新時段已被占用或早於目前時間時拒絕核准", () => {
    expect(
      canApproveReschedule(
        {
          id: "b3",
          requestedStartAt: "2026-12-30T10:00:00+08:00",
          requestedEndAt: "2026-12-30T11:00:00+08:00",
        },
        existing,
        "2026-12-24T00:00:00+08:00",
      ),
    ).toEqual({ allowed: false, message: "改期的新時段已被其他預約占用。" });

    expect(
      canApproveReschedule(
        {
          id: "b3",
          requestedStartAt: "2026-12-20T10:00:00+08:00",
          requestedEndAt: "2026-12-20T11:00:00+08:00",
        },
        existing,
        "2026-12-24T00:00:00+08:00",
      ),
    ).toEqual({ allowed: false, message: "改期的新時段已早於目前時間。" });

    expect(
      canApproveReschedule(
        {
          id: "b1",
          requestedStartAt: "2026-12-30T15:00:00+08:00",
          requestedEndAt: "2026-12-30T16:00:00+08:00",
        },
        existing,
        "2026-12-24T00:00:00+08:00",
      ),
    ).toEqual({ allowed: true });
  });

  it("AC-06-5: 驗證排程起訖時間與適用日期區間不得顛倒", () => {
    expect(
      validateAvailabilityWindow("10:00", "12:00", "2026-12-01", "2026-12-31"),
    ).toBeNull();
    expect(
      validateAvailabilityWindow("12:00", "10:00", "2026-12-01", "2026-12-31"),
    ).toBe("結束時間須晚於開始時間。");
    expect(
      validateAvailabilityWindow("10:00", "12:00", "2026-12-31", "2026-12-01"),
    ).toBe("結束日期不得早於開始日期。");
  });

  it("AC-03-2: 以平台時區 Asia/Taipei 顯示預約日期時間", () => {
    const label = formatBookingDateTime("2026-12-30T02:00:00Z");
    expect(label).toContain("10:00");
    expect(label).toContain("Asia/Taipei");
  });
});
