import { describe, expect, it } from "vitest";
import { t } from "../translations";

describe("t() params interpolation", () => {
  it("replaces every occurrence of a placeholder", () => {
    // home.andMore already contains {count} in all locales
    expect(t("home.andMore", "it", { count: 3 })).toBe("e altre 3");
  });
  it("leaves unknown placeholders intact when params omitted", () => {
    expect(t("home.andMore", "it")).toBe("e altre {count}");
  });
});
