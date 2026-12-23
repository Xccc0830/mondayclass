import type {
  CoachingRelationship,
  ExerciseLog,
  FoodLog,
  StudentSummaryProfile,
  TrainerViewedLog,
} from "@/types/platform";

export interface AssignedStudentOverview {
  student: StudentSummaryProfile;
  latestLogDate: string | null;
  latestLogTypeLabel: "飲食紀錄" | "運動紀錄" | null;
  hasUnreviewedLogs: boolean;
  totalLogsCount: number;
}

/**
 * 依 US-05 僅回傳與教練存在有效指導關係的學員，
 * 並計算每位學員的最新紀錄日期、紀錄類型與是否有尚未查看的紀錄。
 */
export function buildTrainerStudentOverviews(params: {
  trainerId: string;
  relationships: readonly CoachingRelationship[];
  students: readonly StudentSummaryProfile[];
  foodLogs: readonly FoodLog[];
  exerciseLogs: readonly ExerciseLog[];
  viewedLogs: readonly TrainerViewedLog[];
}): AssignedStudentOverview[] {
  const { trainerId, relationships, students, foodLogs, exerciseLogs, viewedLogs } =
    params;

  const authorizedStudentIds = new Set(
    relationships
      .filter((rel) => rel.trainerId === trainerId && rel.status === "active")
      .map((rel) => rel.studentId),
  );

  const viewedSet = new Set(
    viewedLogs
      .filter((v) => v.trainerId === trainerId)
      .map((v) => `${v.logType}:${v.logId}`),
  );

  return students
    .filter((s) => authorizedStudentIds.has(s.id))
    .map((student) => {
      const sFoods = foodLogs.filter((f) => f.studentId === student.id);
      const sExercises = exerciseLogs.filter((e) => e.studentId === student.id);

      const allEntries: Array<{
        logDate: string;
        createdAt: string;
        type: "food" | "exercise";
        id: string;
      }> = [
        ...sFoods.map((f) => ({
          logDate: f.logDate,
          createdAt: f.createdAt,
          type: "food" as const,
          id: f.id,
        })),
        ...sExercises.map((e) => ({
          logDate: e.logDate,
          createdAt: e.createdAt,
          type: "exercise" as const,
          id: e.id,
        })),
      ].sort((a, b) => {
        if (a.logDate !== b.logDate) {
          return b.logDate.localeCompare(a.logDate);
        }
        return b.createdAt.localeCompare(a.createdAt);
      });

      const latest = allEntries[0] ?? null;
      const hasUnreviewedLogs = allEntries.some(
        (entry) => !viewedSet.has(`${entry.type}:${entry.id}`),
      );

      return {
        student,
        latestLogDate: latest ? latest.logDate : null,
        latestLogTypeLabel: latest
          ? latest.type === "food"
            ? "飲食紀錄"
            : "運動紀錄"
          : null,
        hasUnreviewedLogs,
        totalLogsCount: allEntries.length,
      };
    });
}
