import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { EntryPicker } from "./entry-picker";

afterEach(cleanup);

function makeEntries(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    name: `Talent ${String(index + 1).padStart(3, "0")}`,
    englishName: `Ability ${index + 1}`,
  }));
}

describe("EntryPicker", () => {
  it("charge la suite des résultats au défilement jusqu'à la fin de la liste", () => {
    const entries = makeEntries(95);
    const onPick = vi.fn();

    render(
      <EntryPicker
        entries={entries}
        label="Choisir un talent"
        hint="Recherchez un talent."
        onPick={onPick}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Choisir un talent" }));

    expect(screen.getByRole("button", { name: "Talent 001" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Talent 040" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Talent 041" })).toBeNull();

    const list = screen.getByRole("list");
    Object.defineProperty(list, "scrollHeight", { configurable: true, value: 1600 });
    Object.defineProperty(list, "clientHeight", { configurable: true, value: 400 });
    Object.defineProperty(list, "scrollTop", { configurable: true, value: 1100 });

    fireEvent.scroll(list);
    expect(screen.getByRole("button", { name: "Talent 080" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Talent 081" })).toBeNull();

    fireEvent.scroll(list);
    expect(screen.getByRole("button", { name: "Talent 095" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Talent 095" }));
    expect(onPick).toHaveBeenCalledWith(entries[94]);
  });

  it("filtre dans toute la liste, y compris au-delà du premier lot", () => {
    const entries = makeEntries(100);

    render(
      <EntryPicker
        entries={entries}
        label="Choisir un talent"
        hint="Recherchez un talent."
        onPick={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Choisir un talent" }));
    fireEvent.change(screen.getByRole("searchbox", { name: "Choisir un talent" }), {
      target: { value: "099" },
    });

    expect(screen.getByRole("button", { name: "Talent 099" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Talent 001" })).toBeNull();
  });
});
