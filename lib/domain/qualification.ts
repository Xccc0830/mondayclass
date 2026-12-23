import type { QualificationStatus, TrainerProfile } from "@/types/platform";

export const QUALIFICATION_STATUS_LABEL: Record<QualificationStatus, string> = {
  pending: "待審核",
  needs_resubmission: "需補件",
  approved: "已通過",
  rejected: "未通過",
};

/** 依 US-07：僅已通過審核且公開的教練可出現在學員搜尋結果與接受新預約。 */
export function filterPublicApprovedTrainers(
  trainers: readonly TrainerProfile[],
  specialtyQuery?: string,
): TrainerProfile[] {
  const normalized = specialtyQuery?.trim().toLowerCase() ?? "";
  return trainers.filter((trainer) => {
    if (trainer.qualificationStatus !== "approved" || !trainer.isPublic) {
      return false;
    }
    if (!normalized) {
      return true;
    }
    return (
      trainer.specialties.some((sp) => sp.toLowerCase().includes(normalized)) ||
      trainer.name.toLowerCase().includes(normalized)
    );
  });
}
