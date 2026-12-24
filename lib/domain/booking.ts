import {
  PLATFORM_TIMEZONE,
  type BookingRecord,
  type BookingStatus,
} from "@/types/platform";

export interface TimeRange {
  startAt: string;
  endAt: string;
}

const BLOCKING_BOOKING_STATUSES: ReadonlySet<BookingStatus> = new Set([
  "pending",
  "confirmed",
]);

export function hasTimeOverlap(a: TimeRange, b: TimeRange): boolean {
  const aStart = Date.parse(a.startAt);
  const aEnd = Date.parse(a.endAt);
  const bStart = Date.parse(b.startAt);
  const bEnd = Date.parse(b.endAt);

  if (
    Number.isNaN(aStart) ||
    Number.isNaN(aEnd) ||
    Number.isNaN(bStart) ||
    Number.isNaN(bEnd)
  ) {
    return false;
  }

  return aStart < bEnd && bStart < aEnd;
}

export function isTimeRangeValid(startAt: string, endAt: string): boolean {
  const start = Date.parse(startAt);
  const end = Date.parse(endAt);
  return !Number.isNaN(start) && !Number.isNaN(end) && end > start;
}

export function isSlotAvailableForBooking(
  candidate: TimeRange,
  existingBookings: Pick<BookingRecord, "id" | "startAt" | "endAt" | "status">[],
  excludeBookingId?: string,
): boolean {
  if (!isTimeRangeValid(candidate.startAt, candidate.endAt)) {
    return false;
  }

  return !existingBookings.some(
    (booking) =>
      booking.id !== excludeBookingId &&
      BLOCKING_BOOKING_STATUSES.has(booking.status) &&
      hasTimeOverlap(candidate, booking),
  );
}

export function validateAvailabilityWindow(
  startTime: string,
  endTime: string,
  validFrom: string,
  validTo: string,
): string | null {
  if (!/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime)) {
    return "請輸入有效的時段格式（HH:MM）。";
  }
  if (endTime <= startTime) {
    return "結束時間須晚於開始時間。";
  }
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(validFrom) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(validTo)
  ) {
    return "請輸入有效的適用日期區間。";
  }
  if (validTo < validFrom) {
    return "結束日期不得早於開始日期。";
  }
  return null;
}

export function canApproveReschedule(
  booking: Pick<BookingRecord, "id" | "requestedStartAt" | "requestedEndAt">,
  existingBookings: Pick<BookingRecord, "id" | "startAt" | "endAt" | "status">[],
  nowIso: string = new Date().toISOString(),
): { allowed: true } | { allowed: false; message: string } {
  if (!booking.requestedStartAt || !booking.requestedEndAt) {
    return { allowed: false, message: "缺少改期後的新時段資訊。" };
  }

  if (!isTimeRangeValid(booking.requestedStartAt, booking.requestedEndAt)) {
    return { allowed: false, message: "改期時間區間無效。" };
  }

  if (Date.parse(booking.requestedStartAt) <= Date.parse(nowIso)) {
    return { allowed: false, message: "改期的新時段已早於目前時間。" };
  }

  if (
    !isSlotAvailableForBooking(
      { startAt: booking.requestedStartAt, endAt: booking.requestedEndAt },
      existingBookings,
      booking.id,
    )
  ) {
    return { allowed: false, message: "改期的新時段已被其他預約占用。" };
  }

  return { allowed: true };
}

export function formatBookingDateTime(
  isoString: string,
  timeZone: string = PLATFORM_TIMEZONE,
): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "時間格式無效";
  }
  const formatted = new Intl.DateTimeFormat("zh-TW", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  return `${formatted}（${timeZone}）`;
}
