import {
  PLATFORM_CURRENCY,
  PLATFORM_TIMEZONE,
  type BookingRecord,
  type CheckinFeedbackRecord,
  type MealCheckinRecord,
  type PaymentTransactionRecord,
  type TrainerProfileSummary,
  type VerificationApplicationRecord,
  type WorkoutCheckinRecord,
} from "@/types/platform";

export const demoTrainers: TrainerProfileSummary[] = [
  {
    userId: "trainer-01",
    displayName: "陳宇軒 教練",
    specialty: "減脂體態雕塑",
    bio: "NSCA-CPT 認證，專精初學者安全重訓與飲食熱量赤字規劃。",
    hourlyRate: 1800,
    currency: PLATFORM_CURRENCY,
    sessionDurationMinutes: 60,
    isPublic: true,
    reviewStatus: "approved",
    availableSlots: [
      "2026-12-28T02:00:00Z", // 10:00 Asia/Taipei
      "2026-12-28T06:00:00Z", // 14:00 Asia/Taipei
    ],
  },
  {
    userId: "trainer-02",
    displayName: "林思穎 營養師／教練",
    specialty: "增肌與運動營養",
    bio: "國家高考營養師兼肌力體能教練，提供一對一增肌課表與巨量營養素規劃。",
    hourlyRate: 2200,
    currency: PLATFORM_CURRENCY,
    sessionDurationMinutes: 60,
    isPublic: true,
    reviewStatus: "approved",
    availableSlots: [
      "2026-12-29T03:00:00Z", // 11:00 Asia/Taipei
      "2026-12-30T11:00:00Z", // 19:00 Asia/Taipei
    ],
  },
  {
    userId: "trainer-pending",
    displayName: "未審核測試教練",
    specialty: "基礎體能",
    bio: "尚在審核中，不應出現於學員搜尋結果。",
    hourlyRate: 1500,
    currency: PLATFORM_CURRENCY,
    sessionDurationMinutes: 60,
    isPublic: false,
    reviewStatus: "pending",
    availableSlots: [],
  },
];

export const demoMeals: MealCheckinRecord[] = [
  {
    id: "meal-1",
    studentId: "demo-student",
    recordDate: "2026-12-24",
    mealName: "雞胸肉地瓜便當",
    calories: 560,
    carbohydrateG: 58,
    proteinG: 48,
    fatG: 14,
  },
];

export const demoWorkouts: WorkoutCheckinRecord[] = [
  {
    id: "workout-1",
    studentId: "demo-student",
    recordDate: "2026-12-24",
    exerciseName: "下肢肌力訓練",
    startedAt: "19:00",
    durationMinutes: 60,
    notes: "深蹲 4 組 × 8 下",
  },
];

export const demoBookings: BookingRecord[] = [
  {
    id: "bk-101",
    trainerId: "trainer-01",
    trainerName: "陳宇軒 教練",
    studentId: "demo-student",
    courseTitle: "減脂體態雕塑 一對一指導",
    startAt: "2026-12-26T02:00:00Z",
    endAt: "2026-12-26T03:00:00Z",
    timezone: PLATFORM_TIMEZONE,
    priceAmount: 1800,
    currency: PLATFORM_CURRENCY,
    status: "confirmed",
    changeRequestType: "reschedule",
    requestedStartAt: "2026-12-29T06:00:00Z",
    requestedEndAt: "2026-12-29T07:00:00Z",
    requestStatus: "pending",
    requestReason: null,
  },
  {
    id: "bk-102",
    trainerId: "trainer-02",
    trainerName: "林思穎 營養師／教練",
    studentId: "demo-student",
    courseTitle: "增肌與運動營養 諮詢",
    startAt: "2026-12-10T04:00:00Z",
    endAt: "2026-12-10T05:00:00Z",
    timezone: PLATFORM_TIMEZONE,
    priceAmount: 2200,
    currency: PLATFORM_CURRENCY,
    status: "completed",
    changeRequestType: null,
    requestedStartAt: null,
    requestedEndAt: null,
    requestStatus: null,
    requestReason: null,
  },
];

export const demoFeedbacks: CheckinFeedbackRecord[] = [
  {
    id: "fb-1",
    trainerId: "trainer-01",
    studentId: "demo-student",
    checkinType: "meal",
    checkinId: "meal-1",
    comment: "蛋白質攝取很到位，建議晚餐補充深綠色蔬菜與水分。",
    liked: true,
    createdAt: "2026-12-24T05:00:00Z",
  },
];

export const demoApplications: VerificationApplicationRecord[] = [
  {
    id: "app-001",
    trainerId: "trainer-pending",
    trainerName: "張家豪 教練",
    licenseName: "ACE-CPT 私人教練證照",
    documentPath: "trainer-licenses/trainer-pending/ace-cpt.pdf",
    status: "pending",
    reviewComment: null,
    reviewedAt: null,
    updatedAt: "2026-12-23T08:00:00Z",
  },
  {
    id: "app-002",
    trainerId: "trainer-01",
    trainerName: "陳宇軒 教練",
    licenseName: "NSCA-CPT 肌力與體能證照",
    documentPath: "trainer-licenses/trainer-01/nsca-cpt.pdf",
    status: "approved",
    reviewComment: "證照與有效期限核驗無誤。",
    reviewedAt: "2026-12-10T03:00:00Z",
    updatedAt: "2026-12-10T03:00:00Z",
  },
];

export const demoPayments: PaymentTransactionRecord[] = [
  {
    id: "pay-1",
    bookingId: "bk-101",
    amount: 1800,
    currency: PLATFORM_CURRENCY,
    commissionRateSnapshot: 0.15,
    paidAt: "2026-12-20T04:00:00Z",
    refundedAt: null,
  },
  {
    id: "pay-2",
    bookingId: "bk-102",
    amount: 2200,
    currency: PLATFORM_CURRENCY,
    commissionRateSnapshot: 0.1,
    paidAt: "2026-12-08T04:00:00Z",
    refundedAt: null,
  },
];
