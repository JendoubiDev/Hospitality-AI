import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { PropertyScopeProvider, useScope } from "../context";

const fetchMock = vi.fn();
const refreshMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  refreshMock.mockReset();
});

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
});
