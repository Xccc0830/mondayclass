export const PLATFORM_TIMEZONE = "Asia/Taipei" as const;
export const PLATFORM_CURRENCY = "TWD" as const;

export const ALLOWED_MEAL_PHOTO_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type MealPhotoMimeType = (typeof ALLOWED_MEAL_PHOTO_MIME_TYPES)[number];

export const MAX_MEAL_PHOTO_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export interface NutritionTarget {
  calories: number | null;
  carbohydrateG: number | null;
  proteinG: number | null;
  fatG: number | null;
}

export interface MealCheckinRecord {
  id: string;
  studentId: string;
  recordDate: string;
  mealName: string;
  calories: number;
  carbohydrateG: number;
  proteinG: number;
  fatG: number;
  photoName?: string | null;
  photoPath?: string | null;
}

export interface WorkoutCheckinRecord {
  id: string;
  studentId: string;
  recordDate: string;
  exerciseName: string;
  startedAt: string;
  durationMinutes: number;
  notes?: string | null;
}

export interface ExerciseItem {
  name: string;
  sets: number;
  reps: number;
  suggestedWeightKg: number | null;
}

export interface WorkoutPlanRecord {
  id: string;
  trainerId: string;
  studentId: string;
  title: string;
  scheduledDate: string;
  exercises: ExerciseItem[];
  status: "draft" | "published";
}

export interface NutritionPlanRecord {
  id: string;
  trainerId: string;
  studentId: string;
  effectiveDate: string;
  dailyCalorieTarget: number;
  carbRatioPercent: number;
  proteinRatioPercent: number;
  fatRatioPercent: number;
  carbTargetG: number;
  proteinTargetG: number;
  fatTargetG: number;
  status: "draft" | "published";
}

export type BookingStatus =
  | "pending"
  | "confirmed"
  | "completed"
  | "cancelled"
  | "rejected";

export type ChangeRequestType = "cancel" | "reschedule";
export type ChangeRequestStatus = "pending" | "approved" | "rejected";

export interface TrainerProfileSummary {
  userId: string;
  displayName: string;
  specialty: string;
  bio: string | null;
  hourlyRate: number;
  currency: string;
  sessionDurationMinutes: number;
  isPublic: boolean;
  reviewStatus: ReviewStatus;
  availableSlots: string[];
}

export interface BookingRecord {
  id: string;
  trainerId: string;
  trainerName: string;
  studentId: string;
  courseTitle: string;
  startAt: string;
  endAt: string;
  timezone: string;
  priceAmount: number;
  currency: string;
  status: BookingStatus;
  changeRequestType: ChangeRequestType | null;
  requestedStartAt: string | null;
  requestedEndAt: string | null;
  requestStatus: ChangeRequestStatus | null;
  requestReason: string | null;
}

export interface AvailabilitySlot {
  id: string;
  trainerId: string;
  weekday: number;
  startTime: string;
  endTime: string;
  validFrom: string;
  validTo: string;
  timezone: string;
  isException: boolean;
}

export interface CheckinFeedbackRecord {
  id: string;
  trainerId: string;
  studentId: string;
  checkinType: "meal" | "workout";
  checkinId: string;
  comment: string;
  liked: boolean;
  createdAt: string;
}

export const reviewStatuses = [
  "pending",
  "needs_revision",
  "approved",
  "rejected",
] as const;

export type ReviewStatus = (typeof reviewStatuses)[number];

export interface VerificationApplicationRecord {
  id: string;
  trainerId: string;
  trainerName: string;
  licenseName: string;
  documentPath: string;
  status: ReviewStatus;
  reviewComment: string | null;
  reviewedAt: string | null;
  updatedAt: string;
}

export interface PaymentTransactionRecord {
  id: string;
  bookingId: string;
  amount: number;
  currency: string;
  commissionRateSnapshot: number;
  paidAt: string;
  refundedAt: string | null;
}

export interface CoachedStudentSummary {
  studentId: string;
  displayName: string;
  email: string | null;
  latestCheckinDate: string | null;
  latestCheckinType: "meal" | "workout" | null;
  unreadCount: number;
}

export interface TrainerCheckinItem {
  id: string;
  studentId: string;
  studentName: string;
  checkinType: "meal" | "workout";
  recordDate: string;
  title: string;
  detail: string;
}

export interface ActionResult<T = void> {
  success: boolean;
  message: string;
  errors?: Record<string, string>;
  data?: T;
}
