import { describe, expect, it } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PriceEstimator, type EstimatorLabels } from "../PriceEstimator";

const labels: EstimatorLabels = {
  heading: "Calculate your price",
  subtitle: "How many properties and rooms?",
  properties: "Properties",
  units: "Rooms / units",
  monthly: "Monthly",
  annual: "Annual",
  annualSave: "~17% off",
  perMonth: "/mo",
  perYear: "/yr",
  baseLabel: "Base",
  extraPropertiesLabel: "Additional properties",
  unitsLabel: "Rooms / units",
  enterpriseTitle: "You need Enterprise",
  enterpriseBody: "Above the ceiling.",
  enterpriseCta: "Contact us",
  chfNote: "CHF for Switzerland.",
  decrease: "Decrease",
  increase: "Increase",
};

// Two steppers render in order: Properties (0), Units (1).
const inc = (i: number) => fireEvent.click(screen.getAllByLabelText("Increase")[i]);

describe("<PriceEstimator>", () => {
  it("shows the Pro floor (1 property, 1 unit → €27)", () => {
    const { container } = render(<PriceEstimator labels={labels} />);
    expect(container.textContent).toContain("€27");
  });

  it("matches the spec worked example (1 property, 3 units → €43)", () => {
    const { container } = render(<PriceEstimator labels={labels} />);
    inc(1); // units 1 → 2
    inc(1); // units 2 → 3
    expect(container.textContent).toContain("€43");
  });

  it("bills annual as 10× the monthly, breakdown reconciles to the total", () => {
    const { container } = render(<PriceEstimator labels={labels} />);
    fireEvent.click(screen.getByText("Annual"));
    // 1 property, 1 unit annual: base 190 + units 80 = €270 total.
    expect(container.textContent).toContain("€270"); // 27 × 10
    expect(container.textContent).toContain("€190"); // base × 10
    expect(container.textContent).toContain("€80"); // units × 10
  });

  it("shows the Enterprise CTA above the self-service ceiling", () => {
    render(<PriceEstimator labels={labels} />);
    for (let i = 0; i < 6; i++) inc(0); // properties → 6 (> max 5)
    expect(screen.getByText("You need Enterprise")).toBeInTheDocument();
  });
});
