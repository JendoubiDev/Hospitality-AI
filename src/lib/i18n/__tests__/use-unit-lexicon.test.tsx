import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { useUnitLexicon } from "../use-unit-lexicon";
import { PropertyScopeProvider } from "@/lib/scope/context";
import type { ReactNode } from "react";

const refreshMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));

vi.mock("sonner", () => ({
  toast: { error: vi.fn() },
}));

// Mock useI18n with a real-enough t() that does {key} interpolation
vi.mock("@/lib/i18n/context", () => ({
  useI18n: () => ({
    locale: "en" as const,
    t: (key: string, params?: Record<string, string | number>) => {
      // Minimal translation map for keys used in tests
      const map: Record<string, string> = {
        "home.andMore": "and {count} more",
      };
      let str = map[key] ?? key;
      if (params) {
        for (const [k, v] of Object.entries(params)) {
          str = str.replaceAll(`{${k}}`, String(v));
        }
      }
      return str;
    },
  }),
}));

function Wrapper({ children, scope = "all", properties = [] }: {
  children: ReactNode;
  scope?: string;
  properties?: Array<{ id: string; name: string; propertyType?: string | null; unitKinds?: { room: number; unit: number } }>;
}) {
  return (
    <PropertyScopeProvider initialScope={scope} initialProperties={properties}>
      {children}
    </PropertyScopeProvider>
  );
}

function LexiconProbe() {
  const { term, forms, tu } = useUnitLexicon();
  return (
    <div>
      <span data-testid="term">{term}</span>
      <span data-testid="pluralCap">{forms.pluralCap}</span>
      <span data-testid="singular">{forms.singular}</span>
      <span data-testid="tu-andMore">{tu("home.andMore", { count: 3 })}</span>
    </div>
  );
}

describe("useUnitLexicon", () => {
  it("apartment-only property scoped → term=apartment, EN pluralCap=Apartments", () => {
    render(
      <Wrapper
        scope="apt-1"
        properties={[{
          id: "apt-1",
          name: "My Apt",
          propertyType: "apartment",
          unitKinds: { room: 0, unit: 4 },
        }]}
      >
        <LexiconProbe />
      </Wrapper>
    );
    expect(screen.getByTestId("term")).toHaveTextContent("apartment");
    expect(screen.getByTestId("pluralCap")).toHaveTextContent("Apartments");
    expect(screen.getByTestId("singular")).toHaveTextContent("apartment");
  });

  it("scope=all with B&B + apartment property → term=accommodation", () => {
    render(
      <Wrapper
        scope="all"
        properties={[
          { id: "bnb-1", name: "BnB", propertyType: "bnb", unitKinds: { room: 3, unit: 0 } },
          { id: "apt-1", name: "Apt", propertyType: "apartment", unitKinds: { room: 0, unit: 2 } },
        ]}
      >
        <LexiconProbe />
      </Wrapper>
    );
    expect(screen.getByTestId("term")).toHaveTextContent("accommodation");
    expect(screen.getByTestId("pluralCap")).toHaveTextContent("Units");
  });

  it("B&B-only property scoped → term=room", () => {
    render(
      <Wrapper
        scope="bnb-1"
        properties={[{ id: "bnb-1", name: "BnB", propertyType: "bnb", unitKinds: { room: 5, unit: 0 } }]}
      >
        <LexiconProbe />
      </Wrapper>
    );
    expect(screen.getByTestId("term")).toHaveTextContent("room");
    expect(screen.getByTestId("singular")).toHaveTextContent("room");
  });

  it("tu() merges unit params with extra params — home.andMore interpolates {count}", () => {
    render(
      <Wrapper
        scope="bnb-1"
        properties={[{ id: "bnb-1", name: "BnB", propertyType: "bnb", unitKinds: { room: 2, unit: 0 } }]}
      >
        <LexiconProbe />
      </Wrapper>
    );
    // "and {count} more" → "and 3 more"
    expect(screen.getByTestId("tu-andMore")).toHaveTextContent("and 3 more");
  });

  it("empty properties list → term=accommodation (deriveUnitTerm fallback)", () => {
    render(
      <Wrapper scope="all" properties={[]}>
        <LexiconProbe />
      </Wrapper>
    );
    expect(screen.getByTestId("term")).toHaveTextContent("accommodation");
  });
});
