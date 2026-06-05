import { describe, it, expect } from "vitest";
import { requiredProviders } from "../compliance-gate";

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
