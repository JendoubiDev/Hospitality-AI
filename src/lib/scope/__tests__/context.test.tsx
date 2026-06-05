import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { PropertyScopeProvider, useScope } from "../context";

const fetchMock = vi.fn();
const refreshMock = vi.fn();
const toastErrorMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));

vi.mock("sonner", () => ({
  toast: { error: (...args: unknown[]) => toastErrorMock(...args) },
}));

vi.mock("@/lib/i18n/context", () => ({
  useI18n: () => ({ t: (k: string) => k }),
}));

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  refreshMock.mockReset();
  toastErrorMock.mockReset();
});

function CurrencyProbe({ propertyId }: { propertyId: string | null | undefined }) {
  const { currencyFor } = useScope();
  return <span data-testid="currency">{currencyFor(propertyId)}</span>;
}

function Probe() {
  const { scope, properties, isLoading } = useScope();
  return (
    <div>
      <span data-testid="scope">{scope}</span>
      <span data-testid="loading">{String(isLoading)}</span>
      <span data-testid="count">{properties.length}</span>
    </div>
  );
}

describe("PropertyScopeProvider", () => {
  it("hydrates from initialScope + initialProperties (no fetch needed)", () => {
    render(
      <PropertyScopeProvider
        initialScope="all"
        initialProperties={[{ id: "a", name: "Casa A" }, { id: "b", name: "Casa B" }]}
      >
        <Probe />
      </PropertyScopeProvider>
    );
    expect(screen.getByTestId("scope")).toHaveTextContent("all");
    expect(screen.getByTestId("count")).toHaveTextContent("2");
    expect(screen.getByTestId("loading")).toHaveTextContent("false");
  });

  it("setScope POSTs to /api/properties/switch then refreshes router", async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ ok: true }) });

    const setScopeRef: { current: ((s: string) => Promise<void>) | null } = { current: null };
    function Capture() {
      const { setScope } = useScope();
      // eslint-disable-next-line react-hooks/immutability -- test-only capture of the hook value
      setScopeRef.current = setScope;
      return null;
    }

    render(
      <PropertyScopeProvider initialScope="all" initialProperties={[{ id: "a", name: "A" }]}>
        <Capture />
      </PropertyScopeProvider>
    );

    await act(async () => {
      await setScopeRef.current!("a");
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/properties/switch",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ property_id: "a" }),
      })
    );
    expect(refreshMock).toHaveBeenCalled();
  });

  it("setScope('all') POSTs null to /api/properties/switch", async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ ok: true }) });

    const setScopeRef: { current: ((s: string) => Promise<void>) | null } = { current: null };
    function Capture() {
      const { setScope } = useScope();
      // eslint-disable-next-line react-hooks/immutability -- test-only capture of the hook value
      setScopeRef.current = setScope;
      return null;
    }

    render(
      <PropertyScopeProvider initialScope="b" initialProperties={[{ id: "a", name: "A" }, { id: "b", name: "B" }]}>
        <Capture />
      </PropertyScopeProvider>
    );

    await act(async () => {
      await setScopeRef.current!("all");
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/properties/switch",
      expect.objectContaining({
        body: JSON.stringify({ property_id: null }),
      })
    );
  });

  // Regression for the 27 May 2026 prod bug: if the POST fails (CSRF block,
  // expired session, network error) the client used to update local state
  // anyway, leaving the banner saying "viewing only X" while every API call
  // still returned all properties. setScope must now surface the failure
  // and leave scope/router untouched.
  it("setScope keeps scope unchanged and toasts when POST returns non-ok", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 403, json: async () => ({ error: "Forbidden" }) });

    const setScopeRef: { current: ((s: string) => Promise<void>) | null } = { current: null };
    function Capture() {
      const { setScope, scope } = useScope();
      // eslint-disable-next-line react-hooks/immutability -- test-only capture of the hook value
      setScopeRef.current = setScope;
      return <span data-testid="scope">{scope}</span>;
    }

    render(
      <PropertyScopeProvider initialScope="all" initialProperties={[{ id: "a", name: "A" }]}>
        <Capture />
      </PropertyScopeProvider>
    );

    await act(async () => {
      await setScopeRef.current!("a");
    });

    expect(toastErrorMock).toHaveBeenCalledWith("scope.switchFailed");
    expect(refreshMock).not.toHaveBeenCalled();
    expect(screen.getByTestId("scope")).toHaveTextContent("all");
  });

  describe("currencyFor", () => {
    const chfProps = [
      { id: "eur-id", name: "Casa EUR", currency: "EUR" },
      { id: "chf-id", name: "Casa CHF", currency: "CHF" },
    ];

    it("returns CHF for a CHF property", () => {
      render(
        <PropertyScopeProvider initialScope="all" initialProperties={chfProps}>
          <CurrencyProbe propertyId="chf-id" />
        </PropertyScopeProvider>
      );
      expect(screen.getByTestId("currency")).toHaveTextContent("CHF");
    });

    it("returns EUR for an EUR property", () => {
      render(
        <PropertyScopeProvider initialScope="all" initialProperties={chfProps}>
          <CurrencyProbe propertyId="eur-id" />
        </PropertyScopeProvider>
      );
      expect(screen.getByTestId("currency")).toHaveTextContent("EUR");
    });

    it("returns EUR for an unknown id", () => {
      render(
        <PropertyScopeProvider initialScope="all" initialProperties={chfProps}>
          <CurrencyProbe propertyId="missing" />
        </PropertyScopeProvider>
      );
      expect(screen.getByTestId("currency")).toHaveTextContent("EUR");
    });

    it("returns EUR for null", () => {
      render(
        <PropertyScopeProvider initialScope="all" initialProperties={chfProps}>
          <CurrencyProbe propertyId={null} />
        </PropertyScopeProvider>
      );
      expect(screen.getByTestId("currency")).toHaveTextContent("EUR");
    });
  });

  it("setScope keeps scope unchanged and toasts when fetch throws", async () => {
    fetchMock.mockRejectedValue(new Error("network"));

    const setScopeRef: { current: ((s: string) => Promise<void>) | null } = { current: null };
    function Capture() {
      const { setScope, scope } = useScope();
      // eslint-disable-next-line react-hooks/immutability -- test-only capture of the hook value
      setScopeRef.current = setScope;
      return <span data-testid="scope">{scope}</span>;
    }

    render(
      <PropertyScopeProvider initialScope="all" initialProperties={[{ id: "a", name: "A" }]}>
        <Capture />
      </PropertyScopeProvider>
    );

    await act(async () => {
      await setScopeRef.current!("a");
    });

    expect(toastErrorMock).toHaveBeenCalledWith("scope.switchFailed");
    expect(refreshMock).not.toHaveBeenCalled();
    expect(screen.getByTestId("scope")).toHaveTextContent("all");
  });
});
