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
  it("requires all three fields for ros1000", () => {
    expect(requiredProviders({ ros1000_ws_user: "u", ros1000_ws_password: "p" })).toEqual([]);
    expect(requiredProviders({ ros1000_ws_user: "u", ros1000_ws_password: "p", ros1000_structure_code: "c" }))
      .toEqual(["ros1000"]);
  });
  it("includes both when a Tuscany property has both configured", () => {
    expect(requiredProviders({
      alloggiati_ws_user: "u", alloggiati_ws_password: "p", alloggiati_ws_key: "k",
      ros1000_ws_user: "u", ros1000_ws_password: "p", ros1000_structure_code: "c",
    })).toEqual(["alloggiati_web", "ros1000"]);
  });
});
