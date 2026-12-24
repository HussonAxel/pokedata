import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vite-plus/test";

import { EntryHero } from "./entry-hero";

afterEach(cleanup);

it("pose l'identité et les réglages devant le paysage du type", () => {
  const { container } = render(
    <EntryHero
      type="dragon"
      artwork={<span>illustration</span>}
      settings={<button type="button">réglages</button>}
    >
      <h1>Carchacrok</h1>
    </EntryHero>,
  );

  expect(container.querySelector("[data-type='dragon'] svg")?.getAttribute("aria-hidden")).toBe(
    "true",
  );
  expect(screen.getByRole("heading", { name: "Carchacrok" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "réglages" })).toBeTruthy();
});

it("garde un paysage quand le type ou l'illustration manque", () => {
  const { container } = render(
    <EntryHero>
      <h1>MissingNo</h1>
    </EntryHero>,
  );

  expect(container.querySelector("svg path")).toBeTruthy();
});
