import { describe, expect, it } from "vitest";
import { validateAuthCredentials } from "@/lib/domain/auth-validation";

describe("validateAuthCredentials", () => {
  it("電子郵件或密碼缺漏時回傳 missing", () => {
    expect(validateAuthCredentials("", "123")).toBe("missing");
    expect(validateAuthCredentials("student@gmail.com", "")).toBe("missing");
  });

  it("拒絕無效電子郵件格式", () => {
    expect(validateAuthCredentials("not-an-email", "123")).toBe(
      "invalid-sign-up",
    );
  });

  it("接受有效電子郵件（如 @gmail.com）及任意非空密碼", () => {
    expect(
      validateAuthCredentials("  student@gmail.com  ", "1"),
    ).toBeNull();
    expect(
      validateAuthCredentials("user@gmail.com", "password123"),
    ).toBeNull();
  });
});
