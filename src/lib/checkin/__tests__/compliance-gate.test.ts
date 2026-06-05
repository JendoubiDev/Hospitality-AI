import { describe, it, expect } from "vitest";
import { requiredProviders, hasCompleteAlloggiatiCreds } from "../compliance-gate";

describe("requiredProviders", () => {
  it("returns [] when no credentials configured", () => {
    expect(requiredProviders({})).toEqual([]);
  });
  it("requires alloggiati user, password AND ws_key", () => {
    expect(requiredProviders({ alloggiati_ws_user: "u", alloggiati_ws_password: "p" })).toEqual([]);
    expect(requiredProviders({ alloggiati_ws_user: "u", alloggiati_ws_password: "p", alloggiati_ws_key: "k" }))
      .toEqual(["alloggiati_web"]);
  });
  it("never returns ros1000 — it is SPID-gated and handled by assisted export", () => {
    // ros1000 creds present but Alloggiati absent → still no gating provider
    expect(requiredProviders({
      alloggiati_ws_user: "u", alloggiati_ws_password: "p", alloggiati_ws_key: "k",
    } as never)).toEqual(["alloggiati_web"]);
  });
});

describe("requiredProviders — compliance_mode", () => {
  const fullCreds = { alloggiati_ws_user: "u", alloggiati_ws_password: "p", alloggiati_ws_key: "k" };

  it("returns [] in manual mode even with complete credentials", () => {
    expect(requiredProviders({ ...fullCreds, compliance_mode: "manual" })).toEqual([]);
  });
  it("gates in auto mode with complete credentials", () => {
    expect(requiredProviders({ ...fullCreds, compliance_mode: "auto" })).toEqual(["alloggiati_web"]);
  });
  it("back-compat: undefined mode behaves as before (credentials-driven)", () => {
    expect(requiredProviders(fullCreds)).toEqual(["alloggiati_web"]);
    expect(requiredProviders({ compliance_mode: undefined })).toEqual([]);
  });
});

describe("hasCompleteAlloggiatiCreds", () => {
  it("requires user, password AND ws_key", () => {
    expect(hasCompleteAlloggiatiCreds({})).toBe(false);
    expect(hasCompleteAlloggiatiCreds({ alloggiati_ws_user: "u", alloggiati_ws_password: "p" })).toBe(false);
    expect(hasCompleteAlloggiatiCreds({ alloggiati_ws_user: "u", alloggiati_ws_password: "p", alloggiati_ws_key: "k" })).toBe(true);
  });
});
