import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { PropertyBadge } from "../property-badge";

describe("<PropertyBadge>", () => {
  it("renders the property label uppercase", () => {
    render(<PropertyBadge propertyId="abc-uuid" propertyName="Casa Galati" />);
    expect(screen.getByText("GALATI")).toBeInTheDocument();
  });

  it("includes aria-label for screen readers", () => {
    render(<PropertyBadge propertyId="abc-uuid" propertyName="Casa Galati" />);
    expect(screen.getByLabelText("Property: Casa Galati")).toBeInTheDocument();
  });

  it("renders sm by default", () => {
    const { container } = render(
      <PropertyBadge propertyId="x" propertyName="Test" />
    );
    expect(container.firstChild).toHaveClass("text-xs");
  });

  it("renders md when size=md", () => {
    const { container } = render(
      <PropertyBadge propertyId="x" propertyName="Test" size="md" />
    );
    expect(container.firstChild).toHaveClass("text-sm");
  });

  it("uses fallback label when name is empty", () => {
    render(<PropertyBadge propertyId="abcdef-uuid" propertyName="" />);
    expect(screen.getByText("ABCDEF")).toBeInTheDocument();
  });
});
