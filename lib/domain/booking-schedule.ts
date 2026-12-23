import type {
  BookingRecord,
  ScheduleException,
  WeeklyAvailabilityRule,
} from "@/types/platform";

export const PLATFORM_TIMEZONE = "Asia/Taipei";
export const PLATFORM_CURRENCY = "TWD";

export interface GeneratedSlot {
  slotKey: string;
  trainerId: string;
  date: string; // YYYY-MM-DD in Asia/Taipei
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  startsAtIso: string; // ISO with +08:00
  endsAtIso: string; // ISO with +08:00
  timezone: string;
}

function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function minutesToTime(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function getDayOfWeekInTaipei(dateStr: string): number {
  // dateStr is YYYY-MM-DD; interpret at noon +08:00 to avoid any DST/midnight edge
  const d = new Date(`${dateStr}T12:00:00+08:00`);
  return d.getUTCDay();
}

export function isTimeOverlapping(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
): boolean {
  const a0 = new Date(startA).getTime();
  const a1 = new Date(endA).getTime();
  const b0 = new Date(startB).getTime();
  const b1 = new Date(endB).getTime();
  return a0 < b1 && b0 < a1;
}

/**
 * 依教練每週固定規則、例外不可預約時段及既有有效預約，計算指定日期區間內的可預約時段。
 * 既有預約（pending / confirmed / completed）占用的時段不會再次開放。
 */
export function computeAvailableSlots(params: {
  trainerId: string;
  dates: readonly string[];
  sessionDurationMinutes: number;
  rules: readonly WeeklyAvailabilityRule[];
  exceptions: readonly ScheduleException[];
  bookings: readonly BookingRecord[];
}): GeneratedSlot[] {
  const { trainerId, dates, sessionDurationMinutes, rules, exceptions, bookings } =
    params;

  const activeBookings = bookings.filter(
    (b) =>
      b.trainerId === trainerId &&
      b.status !== "cancelled" &&
      b.status !== "rejected",
  );

  const trainerRules = rules.filter((r) => r.trainerId === trainerId);
  const trainerExceptions = exceptions.filter((e) => e.trainerId === trainerId);
  const slots: GeneratedSlot[] = [];

  for (const date of dates) {
    const dow = getDayOfWeekInTaipei(date);
    const matchingRules = trainerRules.filter(
      (r) => r.dayOfWeek === dow && date >= r.effectiveFrom && date <= r.effectiveTo,
    );

    for (const rule of matchingRules) {
      const startMin = parseTimeToMinutes(rule.startTime);
      const endMin = parseTimeToMinutes(rule.endTime);

      for (
        let cur = startMin;
        cur + sessionDurationMinutes <= endMin;
        cur += sessionDurationMinutes
      ) {
        const startTime = minutesToTime(cur);
        const endTime = minutesToTime(cur + sessionDurationMinutes);
        const startsAtIso = `${date}T${startTime}:00+08:00`;
        const endsAtIso = `${date}T${endTime}:00+08:00`;

        const isBlockedByException = trainerExceptions.some((ex) =>
          isTimeOverlapping(startsAtIso, endsAtIso, ex.startsAtIso, ex.endsAtIso),
        );
        if (isBlockedByException) {
          continue;
        }

        const isOccupiedByBooking = activeBookings.some((b) =>
          isTimeOverlapping(startsAtIso, endsAtIso, b.startsAtIso, b.endsAtIso),
        );
        if (isOccupiedByBooking) {
          continue;
        }

        slots.push({
          slotKey: `${trainerId}_${date}_${startTime}`,
          trainerId,
          date,
          startTime,
          endTime,
          startsAtIso,
          endsAtIso,
          timezone: PLATFORM_TIMEZONE,
        });
      }
    }
  }

  return slots;
}

/** 檢查教練指定時段是否仍可用（無例外封鎖、無重疊有效預約、且有開放規則）。 */
export function isSlotBookable(params: {
  trainerId: string;
  startsAtIso: string;
  endsAtIso: string;
  rules: readonly WeeklyAvailabilityRule[];
  exceptions: readonly ScheduleException[];
  bookings: readonly BookingRecord[];
  ignoreBookingId?: string;
}): { available: true } | { available: false; reason: string } {
  const {
    trainerId,
    startsAtIso,
    endsAtIso,
    rules,
    exceptions,
    bookings,
    ignoreBookingId,
  } = params;

  const date = startsAtIso.slice(0, 10);
  const startTime = startsAtIso.slice(11, 16);
  const endTime = endsAtIso.slice(11, 16);
  const dow = getDayOfWeekInTaipei(date);

  const hasMatchingRule = rules.some(
    (r) =>
      r.trainerId === trainerId &&
      r.dayOfWeek === dow &&
      date >= r.effectiveFrom &&
      date <= r.effectiveTo &&
      parseTimeToMinutes(r.startTime) <= parseTimeToMinutes(startTime) &&
      parseTimeToMinutes(r.endTime) >= parseTimeToMinutes(endTime),
  );

  if (!hasMatchingRule) {
    return { available: false, reason: "該時段不在教練開放預約時間內。" };
  }

  const blocked = exceptions.some(
    (ex) =>
      ex.trainerId === trainerId &&
      isTimeOverlapping(startsAtIso, endsAtIso, ex.startsAtIso, ex.endsAtIso),
  );
  if (blocked) {
    return { available: false, reason: "該時段已被教練設為不可預約。" };
  }

  const conflict = bookings.some(
    (b) =>
      b.id !== ignoreBookingId &&
      b.trainerId === trainerId &&
      b.status !== "cancelled" &&
      b.status !== "rejected" &&
      isTimeOverlapping(startsAtIso, endsAtIso, b.startsAtIso, b.endsAtIso),
  );
  if (conflict) {
    return { available: false, reason: "該時段已被其他學員預約，請選擇其他時間。" };
  }

  return { available: true };
}

/** 格式化 ISO 時間為平台時區（Asia/Taipei）可讀字串。 */
export function formatTaipeiDateTime(iso: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat("zh-TW", {
    timeZone: PLATFORM_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}
