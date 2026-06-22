import { describe, it, expect, vi, beforeEach } from "vitest";

const postSlack = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock("@/lib/slack", () => ({ sendSlackForProperty: postSlack }));

import { alertHostComplianceFailure } from "../compliance-alert";

function adminWithAlertStamp(stamp: string | null) {
  const updates: Record<string, unknown>[] = [];
  return {
    from() {
      return {
        select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: { compliance_alert_sent_at: stamp } }) }) }),
        update: (p: Record<string, unknown>) => { updates.push(p); return { eq: () => Promise.resolve({ error: null }) }; },
      };
    },
    __updates: updates,
  };
}

beforeEach(() => vi.clearAllMocks());

it("alerts and stamps on first failure", async () => {
  const admin = adminWithAlertStamp(null);
  await alertHostComplianceFailure({ id: "b", ref: "R", propertyId: "p", propertyName: "P" }, [{ provider: "alloggiati_web", error: "x" }], admin as never);
  expect(postSlack).toHaveBeenCalledTimes(1);
  expect(admin.__updates.some((u) => u.compliance_alert_sent_at)).toBe(true);
});

it("does not re-alert when already stamped", async () => {
  const admin = adminWithAlertStamp("2026-06-04T00:00:00Z");
  await alertHostComplianceFailure({ id: "b", ref: "R", propertyId: "p", propertyName: "P" }, [{ provider: "alloggiati_web", error: "x" }], admin as never);
  expect(postSlack).not.toHaveBeenCalled();
});
