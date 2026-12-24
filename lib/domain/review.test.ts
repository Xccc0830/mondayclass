import { describe, expect, it } from "vitest";
import {
  canAdminTransitionReviewStatus,
  canTrainerBePublished,
  canTrainerResubmit,
} from "@/lib/domain/review";

describe("US-07 review domain", () => {
  it("AC-07-1 / AC-07-2 / AC-07-4: 審核狀態轉換與公開上架權限控管", () => {
    expect(canAdminTransitionReviewStatus("pending", "approved")).toBe(true);
    expect(canAdminTransitionReviewStatus("pending", "needs_revision")).toBe(true);
    expect(canAdminTransitionReviewStatus("pending", "rejected")).toBe(true);
    expect(canAdminTransitionReviewStatus("pending", "pending")).toBe(false);

    expect(canTrainerResubmit("needs_revision")).toBe(true);
    expect(canTrainerResubmit("approved")).toBe(false);
    expect(canTrainerResubmit("rejected")).toBe(false);

    expect(canTrainerBePublished("approved")).toBe(true);
    expect(canTrainerBePublished("pending")).toBe(false);
    expect(canTrainerBePublished("needs_revision")).toBe(false);
    expect(canTrainerBePublished("rejected")).toBe(false);
  });
});
