import type { ReviewStatus } from "@/types/platform";

export const reviewStatusLabels: Record<ReviewStatus, string> = {
  pending: "待審核",
  needs_revision: "需補件",
  approved: "已通過",
  rejected: "未通過",
};

const ALLOWED_ADMIN_TRANSITIONS: Record<ReviewStatus, ReadonlySet<ReviewStatus>> =
  {
    pending: new Set(["needs_revision", "approved", "rejected"]),
    needs_revision: new Set(["approved", "rejected"]),
    approved: new Set(["needs_revision", "rejected"]),
    rejected: new Set(["needs_revision", "approved"]),
  };

export function canAdminTransitionReviewStatus(
  currentStatus: ReviewStatus,
  nextStatus: ReviewStatus,
): boolean {
  return ALLOWED_ADMIN_TRANSITIONS[currentStatus].has(nextStatus);
}

export function canTrainerResubmit(currentStatus: ReviewStatus): boolean {
  return currentStatus === "needs_revision";
}

export function canTrainerBePublished(reviewStatus: ReviewStatus): boolean {
  return reviewStatus === "approved";
}
