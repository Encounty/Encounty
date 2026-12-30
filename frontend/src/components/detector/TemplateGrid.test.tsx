import { describe, it, expect, vi } from "vitest";
import { render, screen, userEvent } from "../../test-utils";
import { TemplateGrid } from "./TemplateGrid";

const REGIONS = [{ type: "image" as const, expected_text: "", rect: { x: 0, y: 0, w: 10, h: 10 } }];

/** Render the grid with one template per given active flag. */
function renderGrid(...active: boolean[]) {
  const onToggleTemplate = vi.fn();
  render(
    <TemplateGrid
      templates={active.map((enabled, i) => ({
        template_db_id: i + 1,
        name: `T${i + 1}`,
        regions: REGIONS,
        enabled,
        count_per_match: i === 1 ? 2 : undefined,
      }))}
      pokemonId="p1"
      isRunning={false}
      onEditTemplate={vi.fn()}
      onToggleTemplate={onToggleTemplate}
      onRequestDelete={vi.fn()}
      t={(k) => k}
    />,
  );
  return onToggleTemplate;
}

describe("TemplateGrid", () => {
  it("activates a second template next to the first", async () => {
    const onToggle = renderGrid(true, false);
    expect(screen.queryByLabelText("detector.deactivateTemplate")).not.toBeInTheDocument();
    await userEvent.click(screen.getByLabelText("detector.alsoActivateTemplate"));
    expect(onToggle).toHaveBeenCalledWith(1, true, true);
    expect(screen.getByText("+2")).toBeInTheDocument();
  });

  it("deactivates one of several active templates", async () => {
    const onToggle = renderGrid(true, true);
    await userEvent.click(screen.getAllByLabelText("detector.deactivateTemplate")[0]);
    expect(onToggle).toHaveBeenCalledWith(0, false, true);
  });
});
