import type {
  ActivityLevel,
  DietaryRestriction,
  FitnessGoal,
  Sex,
} from "@/types/profile";
import type {
  BookingStatus,
  ChangeRequestStatus,
  ChangeRequestType,
  ExerciseItem,
  MealPhotoMimeType,
  ReviewStatus,
} from "@/types/platform";

type HealthProfileRow = {
  user_id: string;
  height_cm: number;
  weight_kg: number;
  body_fat_percent: number;
  age: number;
  sex: Sex;
  activity_level: ActivityLevel;
  fitness_goal: FitnessGoal;
  preferred_exercise_type: string | null;
  dietary_restrictions: DietaryRestriction[];
  dietary_other: string | null;
  daily_calorie_target: number | null;
  daily_carbohydrate_target: number | null;
  daily_protein_target: number | null;
  daily_fat_target: number | null;
  created_at: string;
  updated_at: string;
};

type HealthProfileInsert = Omit<HealthProfileRow, "created_at" | "updated_at">;

type TrainerProfileRow = {
  user_id: string;
  display_name: string;
  specialty: string;
  bio: string | null;
  hourly_rate: number;
  currency: string;
  session_duration_minutes: number;
  is_public: boolean;
  review_status: ReviewStatus;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
};

type TrainerVerificationApplicationRow = {
  id: string;
  trainer_id: string;
  license_name: string;
  document_path: string;
  status: ReviewStatus;
  reviewer_id: string | null;
  review_comment: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
};

type CoachingRelationshipRow = {
  id: string;
  trainer_id: string;
  student_id: string;
  status: "active" | "ended";
  created_at: string;
};

type MealCheckinRow = {
  id: string;
  student_id: string;
  record_date: string;
  meal_name: string;
  calories: number;
  carbohydrate_g: number;
  protein_g: number;
  fat_g: number;
  photo_path: string | null;
  photo_mime_type: MealPhotoMimeType | null;
  photo_size_bytes: number | null;
  created_at: string;
  updated_at: string;
};

type WorkoutCheckinRow = {
  id: string;
  student_id: string;
  record_date: string;
  exercise_name: string;
  started_at: string;
  duration_minutes: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

type CheckinFeedbackRow = {
  id: string;
  trainer_id: string;
  student_id: string;
  checkin_type: "meal" | "workout";
  checkin_id: string;
  comment: string;
  liked: boolean;
  created_at: string;
  updated_at: string;
};

type WorkoutPlanRow = {
  id: string;
  trainer_id: string;
  student_id: string;
  title: string;
  scheduled_date: string;
  exercises: ExerciseItem[];
  status: "draft" | "published";
  created_at: string;
  updated_at: string;
};

type NutritionPlanRow = {
  id: string;
  trainer_id: string;
  student_id: string;
  effective_date: string;
  daily_calorie_target: number;
  carb_ratio_percent: number;
  protein_ratio_percent: number;
  fat_ratio_percent: number;
  carb_target_g: number;
  protein_target_g: number;
  fat_target_g: number;
  status: "draft" | "published";
  created_at: string;
  updated_at: string;
};

type TrainerAvailabilitySlotRow = {
  id: string;
  trainer_id: string;
  weekday: number;
  start_time: string;
  end_time: string;
  valid_from: string;
  valid_to: string;
  timezone: string;
  is_exception: boolean;
  created_at: string;
};

type BookingRow = {
  id: string;
  trainer_id: string;
  student_id: string;
  course_title: string;
  start_at: string;
  end_at: string;
  timezone: string;
  price_amount: number;
  currency: string;
  status: BookingStatus;
  change_request_type: ChangeRequestType | null;
  requested_start_at: string | null;
  requested_end_at: string | null;
  request_status: ChangeRequestStatus | null;
  request_reason: string | null;
  created_at: string;
  updated_at: string;
};

type PaymentTransactionRow = {
  id: string;
  booking_id: string;
  amount: number;
  currency: string;
  commission_rate_snapshot: number;
  paid_at: string;
  refunded_at: string | null;
  created_at: string;
};

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          user_id: string;
          role: "student" | "trainer" | "admin";
          email: string | null;
          display_name: string | null;
          avatar_url: string | null;
          auth_provider: string;
          google_linked: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          role?: "student" | "trainer" | "admin";
          email?: string | null;
          display_name?: string | null;
          avatar_url?: string | null;
          auth_provider?: string;
          google_linked?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: never;
        Relationships: [];
      };
      health_profiles: {
        Row: HealthProfileRow;
        Insert: HealthProfileInsert;
        Update: Partial<HealthProfileInsert>;
        Relationships: [];
      };
      trainer_profiles: {
        Row: TrainerProfileRow;
        Insert: Omit<TrainerProfileRow, "created_at" | "updated_at" | "approved_at"> & {
          approved_at?: string | null;
        };
        Update: Partial<Omit<TrainerProfileRow, "user_id" | "created_at" | "updated_at">>;
        Relationships: [];
      };
      trainer_verification_applications: {
        Row: TrainerVerificationApplicationRow;
        Insert: Omit<
          TrainerVerificationApplicationRow,
          "id" | "created_at" | "updated_at" | "reviewer_id" | "review_comment" | "reviewed_at"
        > & {
          id?: string;
          reviewer_id?: string | null;
          review_comment?: string | null;
          reviewed_at?: string | null;
        };
        Update: Partial<
          Omit<TrainerVerificationApplicationRow, "id" | "trainer_id" | "created_at" | "updated_at">
        >;
        Relationships: [];
      };
      coaching_relationships: {
        Row: CoachingRelationshipRow;
        Insert: Omit<CoachingRelationshipRow, "id" | "created_at"> & {
          id?: string;
        };
        Update: Partial<Pick<CoachingRelationshipRow, "status">>;
        Relationships: [];
      };
      meal_checkins: {
        Row: MealCheckinRow;
        Insert: Omit<MealCheckinRow, "id" | "created_at" | "updated_at"> & {
          id?: string;
        };
        Update: Partial<
          Omit<MealCheckinRow, "id" | "student_id" | "created_at" | "updated_at">
        >;
        Relationships: [];
      };
      workout_checkins: {
        Row: WorkoutCheckinRow;
        Insert: Omit<WorkoutCheckinRow, "id" | "created_at" | "updated_at"> & {
          id?: string;
        };
        Update: Partial<
          Omit<WorkoutCheckinRow, "id" | "student_id" | "created_at" | "updated_at">
        >;
        Relationships: [];
      };
      checkin_feedback: {
        Row: CheckinFeedbackRow;
        Insert: Omit<CheckinFeedbackRow, "id" | "created_at" | "updated_at"> & {
          id?: string;
        };
        Update: Partial<Pick<CheckinFeedbackRow, "comment" | "liked">>;
        Relationships: [];
      };
      workout_plans: {
        Row: WorkoutPlanRow;
        Insert: Omit<WorkoutPlanRow, "id" | "created_at" | "updated_at"> & {
          id?: string;
        };
        Update: Partial<
          Omit<WorkoutPlanRow, "id" | "trainer_id" | "student_id" | "created_at" | "updated_at">
        >;
        Relationships: [];
      };
      nutrition_plans: {
        Row: NutritionPlanRow;
        Insert: Omit<NutritionPlanRow, "id" | "created_at" | "updated_at"> & {
          id?: string;
        };
        Update: Partial<
          Omit<NutritionPlanRow, "id" | "trainer_id" | "student_id" | "created_at" | "updated_at">
        >;
        Relationships: [];
      };
      trainer_availability_slots: {
        Row: TrainerAvailabilitySlotRow;
        Insert: Omit<TrainerAvailabilitySlotRow, "id" | "created_at"> & {
          id?: string;
        };
        Update: Partial<
          Omit<TrainerAvailabilitySlotRow, "id" | "trainer_id" | "created_at">
        >;
        Relationships: [];
      };
      bookings: {
        Row: BookingRow;
        Insert: Omit<BookingRow, "id" | "created_at" | "updated_at"> & {
          id?: string;
        };
        Update: Partial<
          Omit<BookingRow, "id" | "trainer_id" | "student_id" | "created_at" | "updated_at">
        >;
        Relationships: [];
      };
      payment_transactions: {
        Row: PaymentTransactionRow;
        Insert: Omit<PaymentTransactionRow, "id" | "created_at"> & {
          id?: string;
        };
        Update: Partial<Pick<PaymentTransactionRow, "refunded_at">>;
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
}
