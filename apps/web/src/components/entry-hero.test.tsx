import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vite-plus/test";

import { EntryHero } from "./entry-hero";

afterEach(cleanup);

it("pose l'identité, l'illustration et les réglages sur un même panneau", () => {
  render(
    <EntryHero
      artwork={<span>illustration</span>}
      settings={<button type="button">réglages</button>}
    >
      <h1>Carchacrok</h1>
    </EntryHero>,
  );

  expect(screen.getByRole("heading", { name: "Carchacrok" })).toBeTruthy();
  expect(screen.getByText("illustration")).toBeTruthy();
  expect(screen.getByRole("button", { name: "réglages" })).toBeTruthy();
});

it("se passe d'illustration et de réglages", () => {
  render(
    <EntryHero>
      <h1>MissingNo</h1>
    </EntryHero>,
  );

  expect(screen.getByRole("heading", { name: "MissingNo" })).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
});
