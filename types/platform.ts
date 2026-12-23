export type UserRole = "student" | "trainer" | "admin";

export type QualificationStatus =
  | "pending" // 待審核
  | "needs_resubmission" // 需補件
  | "approved" // 已通過
  | "rejected"; // 未通過

export interface QualificationReviewEntry {
  id: string;
  status: QualificationStatus;
  comment: string;
  reviewedBy: string;
  reviewedAt: string;
}

export interface QualificationDocument {
  id: string;
  title: string;
  fileName: string;
  fileSizeBytes: number;
  uploadedAt: string;
  storagePath: string;
  previewUrl?: string;
}

export interface TrainerProfile {
  id: string;
  userId: string;
  name: string;
  bio: string;
  specialties: string[];
  sessionFeeTwd: number;
  sessionDurationMinutes: number;
  isPublic: boolean;
  qualificationStatus: QualificationStatus;
  documents: QualificationDocument[];
  reviewHistory: QualificationReviewEntry[];
}

export interface StudentSummaryProfile {
  id: string;
  userId: string;
  name: string;
  goalSummary: string;
}

export interface CoachingRelationship {
  id: string;
  trainerId: string;
  studentId: string;
  status: "active" | "ended";
  createdAt: string;
}

export interface FoodLog {
  id: string;
  studentId: string;
  logDate: string; // YYYY-MM-DD in Asia/Taipei
  mealName: string;
  calories: number;
  carbsG: number;
  proteinG: number;
  fatG: number;
  photoUrl: string | null;
  photoMimeType: string | null;
  photoSizeBytes: number | null;
  createdAt: string;
}

export interface ExerciseLog {
  id: string;
  studentId: string;
  logDate: string; // YYYY-MM-DD in Asia/Taipei
  exerciseName: string;
  performedAt: string; // HH:mm
  durationMinutes: number;
  createdAt: string;
}

export type CheckinLogType = "food" | "exercise";

export interface TrainerFeedback {
  id: string;
  trainerId: string;
  trainerName: string;
  studentId: string;
  logType: CheckinLogType;
  logId: string;
  comment: string;
  createdAt: string;
  updatedAt: string;
}

export interface TrainerLike {
  id: string;
  trainerId: string;
  logType: CheckinLogType;
  logId: string;
  createdAt: string;
}

export interface TrainerViewedLog {
  trainerId: string;
  logType: CheckinLogType;
  logId: string;
  viewedAt: string;
}

export interface ExerciseLibraryItem {
  id: string;
  name: string;
  category: string;
}

export interface WorkoutExerciseItem {
  id: string;
  exerciseName: string;
  sets: number;
  reps: number;
  suggestedWeightKg: number | null;
}

export type PlanStatus = "draft" | "published";

export interface WorkoutPlan {
  id: string;
  trainerId: string;
  trainerName: string;
  studentId: string;
  title: string;
  applicableDate: string; // YYYY-MM-DD
  weeklyDayLabel: string;
  status: PlanStatus;
  exercises: WorkoutExerciseItem[];
  updatedAt: string;
}

export interface DailyNutritionTarget {
  id: string;
  trainerId: string;
  trainerName: string;
  studentId: string;
  targetDate: string; // YYYY-MM-DD
  calories: number;
  carbsPercent: number;
  proteinPercent: number;
  fatPercent: number;
  carbsG: number;
  proteinG: number;
  fatG: number;
  status: PlanStatus;
  updatedAt: string;
}

export interface WeeklyAvailabilityRule {
  id: string;
  trainerId: string;
  dayOfWeek: number; // 0 (Sun) - 6 (Sat)
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  effectiveFrom: string; // YYYY-MM-DD
  effectiveTo: string; // YYYY-MM-DD
  timezone: string;
}

export interface ScheduleException {
  id: string;
  trainerId: string;
  startsAtIso: string;
  endsAtIso: string;
  reason: string;
}

export type BookingStatus =
  | "pending"
  | "confirmed"
  | "completed"
  | "cancelled"
  | "rejected";

export type ChangeRequestType = "cancel" | "reschedule";
export type ChangeRequestStatus = "pending" | "approved" | "rejected";

export interface BookingChangeRequest {
  id: string;
  type: ChangeRequestType;
  status: ChangeRequestStatus;
  requestedAt: string;
  requestedStartsAtIso: string | null;
  requestedEndsAtIso: string | null;
  studentReason: string;
  decisionReason: string | null;
  decidedAt: string | null;
}

export interface BookingRecord {
  id: string;
  trainerId: string;
  trainerName: string;
  studentId: string;
  studentName: string;
  courseTitle: string;
  startsAtIso: string;
  endsAtIso: string;
  durationMinutes: number;
  feeTwd: number;
  timezone: string;
  status: BookingStatus;
  changeRequest: BookingChangeRequest | null;
  createdAt: string;
}

export interface PaymentTransaction {
  id: string;
  bookingId: string;
  studentId: string;
  trainerId: string;
  amountTwd: number;
  currency: "TWD";
  commissionRate: number; // e.g., 0.15 for 15%
  paidAtIso: string;
  status: "succeeded" | "refunded";
  refundedAtIso: string | null;
}
