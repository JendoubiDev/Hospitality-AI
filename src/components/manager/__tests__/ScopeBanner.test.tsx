import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ScopeBanner } from "../ScopeBanner";
import { PropertyScopeProvider } from "@/lib/scope/context";

const pathnameMock = vi.fn();
const refreshMock = vi.fn();
const fetchMock = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => pathnameMock(),
  useRouter: () => ({ refresh: refreshMock }),
}));

vi.mock("@/lib/i18n/context", () => ({
  useI18n: () => ({
    t: (k: string) => {
      const m: Record<string, string> = {
        "scope.banner.filtered": "Stai vedendo solo {name}.",
        "scope.banner.showAll": "Mostra tutte",
      };
      return m[k] || k;
    },
    locale: "it",
    setLocale: () => {},
  }),
}));

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  pathnameMock.mockReset();
  refreshMock.mockReset();
  fetchMock.mockReset().mockResolvedValue({ ok: true, json: async () => ({}) });
});

function wrap(initialScope: "all" | string) {
  return (
    <PropertyScopeProvider
      initialScope={initialScope}
      initialProperties={[
        { id: "a", name: "Casa Galati" },
        { id: "b", name: "Casa Toscana" },
      ]}
    >
      <ScopeBanner />
    </PropertyScopeProvider>
  );
}

describe("<ScopeBanner>", () => {
  it("renders nothing when scope='all'", () => {
    pathnameMock.mockReturnValue("/manager/rooms");
    const { container } = render(wrap("all"));
    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing on per-property pathnames", () => {
    pathnameMock.mockReturnValue("/manager/settings/property");
    const { container } = render(wrap("a"));
    expect(container).toBeEmptyDOMElement();
  });

  it("renders banner with property name on aggregate pages when filtered", () => {
    pathnameMock.mockReturnValue("/manager/rooms");
    render(wrap("a"));
    expect(screen.getByText(/Casa Galati/)).toBeInTheDocument();
  });

  it("click 'Mostra tutte' triggers setScope('all')", async () => {
    pathnameMock.mockReturnValue("/manager/rooms");
    render(wrap("a"));
    const button = screen.getByRole("button", { name: /Mostra tutte/i });
    fireEvent.click(button);
    await new Promise((r) => setTimeout(r, 0));
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/properties/switch",
      expect.objectContaining({ body: JSON.stringify({ property_id: null }) })
    );
  });
});
