import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vite-plus/test";

import { StatRadar } from "./stat-radar";

const stats = (values: number[]) =>
  Object.fromEntries(
    ["hp", "attack", "defense", "special-attack", "special-defense", "speed"].map((stat, index) => [
      stat,
      values[index] ?? 0,
    ]),
  );
const members = [
  { id: 445, name: "Carchacrok", stats: stats([108, 130, 95, 80, 85, 102]) },
  { id: 887, name: "Lanssorien", stats: stats([88, 120, 75, 100, 75, 142]) },
];

afterEach(cleanup);

it("donne le total, puis la statistique parcourue", () => {
  render(<StatRadar members={members} />);
  expect(screen.getByText("Total")).toBeTruthy();
  expect(screen.getByRole("button", { name: /Lanssorien/ }).textContent).toContain("600");

  const speed = screen.getByRole("img", { name: "Vitesse : Carchacrok 102, Lanssorien 142" });
  fireEvent.focus(speed);
  expect(screen.getByText("Vitesse")).toBeTruthy();
  expect(screen.getByRole("button", { name: /Lanssorien/ }).textContent).toContain("142");

  fireEvent.blur(speed);
  expect(screen.getByText("Total")).toBeTruthy();
});

it("isole un Pokémon et oublie ce choix quand il est retiré", () => {
  const { container, rerender } = render(<StatRadar members={members} />);
  const faded = () => container.querySelectorAll("g.opacity-15").length;

  fireEvent.click(screen.getByRole("button", { name: /Lanssorien/ }));
  expect(screen.getByRole("button", { name: /Lanssorien/ }).getAttribute("aria-pressed")).toBe(
    "true",
  );
  expect(faded()).toBe(1);

  rerender(<StatRadar members={members.slice(0, 1)} />);
  expect(faded()).toBe(0);
});
