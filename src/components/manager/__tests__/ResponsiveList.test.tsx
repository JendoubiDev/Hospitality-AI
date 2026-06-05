import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { ResponsiveList } from "../ResponsiveList";

const items = [{ id: "1", name: "A" }, { id: "2", name: "B" }];
describe("ResponsiveList", () => {
  it("renders a table (desktop) and cards (mobile) from the same data", () => {
    render(
      <ResponsiveList
        items={items}
        rowKey={(i) => i.id}
        columns={[{ key: "name", header: "Name", cell: (i) => <span>{i.name}</span> }]}
        renderCard={(i) => <div>card-{i.name}</div>}
      />
    );
    expect(screen.getByText("A")).toBeInTheDocument();
    expect(screen.getByText("card-A")).toBeInTheDocument();
  });
  it("renders the empty node when items is empty", () => {
    render(<ResponsiveList items={[]} rowKey={() => "x"} columns={[]} renderCard={() => null} empty={<div>nothing</div>} />);
    expect(screen.getByText("nothing")).toBeInTheDocument();
  });
});
