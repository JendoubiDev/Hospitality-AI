import { describe, it, expect } from "vitest";
import {
  DEFAULT_PREFERENCES,
  CATEGORY_LABELS,
  CATEGORY_DESCRIPTIONS,
  shouldNotify,
} from "../preferences";

// Lock the surface so a future PR can't accidentally drop a category
// (or a locale within one) without the test failing first.
const LOCALES = ["en", "it", "de", "fr"] as const;

describe("notification preferences surface", () => {
  it("every category in DEFAULT_PREFERENCES has labels in all 4 locales", () => {
    for (const cat of Object.keys(DEFAULT_PREFERENCES) as (keyof typeof DEFAULT_PREFERENCES)[]) {
      for (const locale of LOCALES) {
        expect(CATEGORY_LABELS[cat][locale], `label ${cat}.${locale}`).toBeTruthy();
        expect(CATEGORY_DESCRIPTIONS[cat][locale], `desc ${cat}.${locale}`).toBeTruthy();
      }
    }
  });

  it("includes the gap categories added in this PR", () => {
    expect(DEFAULT_PREFERENCES.task_completed).toEqual({ push: true, email: false });
    expect(DEFAULT_PREFERENCES.guest_precheckin_complete).toEqual({ push: true, email: false });
    expect(DEFAULT_PREFERENCES.check_in.push).toBe(true);
    expect(DEFAULT_PREFERENCES.check_out.push).toBe(true);
  });
});

describe("shouldNotify", () => {
  it("returns the default when preferences are undefined", () => {
    expect(shouldNotify(undefined, "task_completed", "push")).toBe(true);
    expect(shouldNotify(null, "task_completed", "email")).toBe(false);
  });

  it("respects an explicit user override", () => {
    const overridden = {
      ...DEFAULT_PREFERENCES,
      task_completed: { push: false, email: false },
    };
    expect(shouldNotify(overridden, "task_completed", "push")).toBe(false);
  });

  it("falls back to default when the user prefs object is missing a key", () => {
    // Partial preferences: missing the new category entirely (older users
    // whose metadata predates the migration). shouldNotify must fall back
    // to DEFAULT_PREFERENCES so opt-in defaults still reach them.
    const partial = { new_booking: { push: false, email: false } } as unknown as
      Parameters<typeof shouldNotify>[0];
    expect(shouldNotify(partial, "task_completed", "push")).toBe(true);
    expect(shouldNotify(partial, "guest_precheckin_complete", "push")).toBe(true);
  });
});
