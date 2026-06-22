"use client";

import { useMemo } from "react";
import { useI18n } from "./context";
import { useScope } from "@/lib/scope/context";
import type { TranslationKey } from "./translations";
import type { PropertyType } from "@/lib/supabase/types";
import {
  deriveUnitTerm,
  getUnitForms,
  unitParams,
  type UnitForms,
  type UnitTerm,
} from "./unit-lexicon";

/** Manager-side lexicon: term derived from the current scope's inventory.
 *  `tu()` is `t()` with {unit}/{units}/{unitCap}/{unitsCap}/{indefUnit}/
 *  {indefUnitCap} pre-filled. Only usable inside PropertyScopeProvider —
 *  the widget uses the pure functions from unit-lexicon.ts directly. */
export function useUnitLexicon(): {
  term: UnitTerm;
  forms: UnitForms;
  tu: (key: TranslationKey, extra?: Record<string, string | number>) => string;
} {
  const { t, locale } = useI18n();
  const { scope, properties } = useScope();

  const term = useMemo(() => {
    const inScope = scope === "all" ? properties : properties.filter((p) => p.id === scope);
    return deriveUnitTerm(
      inScope.map((p) => ({
        propertyType: (p.propertyType as PropertyType | null) ?? null,
        unitKinds: p.unitKinds ?? { room: 0, unit: 0 },
      })),
    );
  }, [scope, properties]);

  const forms = useMemo(() => getUnitForms(term, locale), [term, locale]);

  const tu = (key: TranslationKey, extra?: Record<string, string | number>) =>
    t(key, { ...unitParams(forms), ...extra });

  return { term, forms, tu };
}
