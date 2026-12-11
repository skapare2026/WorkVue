import { describe, expect, it } from "vitest";
import { activePushRecipients, canSendPush, classifyFcmResponse, PUSH_PATH, PUSH_CATEGORIES } from "@/lib/push-rules";
import { nativeNotificationPath } from "@/lib/native-mobile";

describe("push sending rules", () => {
  it("HR admins can send every category", () => {
    for (const c of PUSH_CATEGORIES) expect(canSendPush(["hr_admin"], c)).toBe(true);
  });
  it("finance managers send only claims and payslips", () => {
    expect(canSendPush(["finance_manager"], "claim_update")).toBe(true);
    expect(canSendPush(["finance_manager"], "payslip")).toBe(true);
    expect(canSendPush(["finance_manager"], "announcement")).toBe(false);
  });
  it("employees and managers cannot send", () => {
    for (const c of PUSH_CATEGORIES) expect(canSendPush(["employee", "manager"], c)).toBe(false);
  });
  it("stale tokens are detected, others are not deleted", () => {
    expect(classifyFcmResponse(200, "")).toBe("sent");
    expect(classifyFcmResponse(404, '{"status":"NOT_FOUND"}')).toBe("stale");
    expect(classifyFcmResponse(400, '"INVALID_ARGUMENT" registration token')).toBe("stale");
    expect(classifyFcmResponse(429, "")).toBe("retryable");
    expect(classifyFcmResponse(403, "PERMISSION_DENIED")).toBe("failed");
  });
  it("deactivated employees are excluded without dropping active recipients", () => {
    expect(activePushRecipients(["employee-1", "employee-2", "hr-1"], ["employee-2"])).toEqual(["employee-1", "hr-1"]);
    expect(activePushRecipients(["employee-2"], ["employee-2"])).toEqual([]);
  });
  it("every tap target is an allowed app screen", () => {
    for (const p of Object.values(PUSH_PATH)) expect(nativeNotificationPath(p)).toBe(p);
  });
});
