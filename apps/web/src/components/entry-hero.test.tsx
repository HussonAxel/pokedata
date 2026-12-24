import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vite-plus/test";

import { EntryHero } from "./entry-hero";

afterEach(cleanup);

it("pose le type et le filigrane du numéro sur l'en-tête", () => {
  const { container } = render(
    <EntryHero
      type="dragon"
      watermark="0445"
      artwork={<span>illustration</span>}
      facts={<dl>mesures</dl>}
      actions={<button type="button">réglages</button>}
    >
      <h1>Carchacrok</h1>
    </EntryHero>,
  );

  const hero = container.firstElementChild as HTMLElement;
  expect(hero.dataset.type).toBe("dragon");

  const watermark = screen.getByText("0445");
  expect(watermark.getAttribute("aria-hidden")).toBe("true");
  expect(screen.getByRole("heading", { name: "Carchacrok" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "réglages" })).toBeTruthy();
});

it("n'affiche aucun filigrane quand il est omis", () => {
  const { container } = render(
    <EntryHero facts={<dl>mesures</dl>}>
      <h1>MissingNo</h1>
    </EntryHero>,
  );

  expect(container.querySelector("[aria-hidden='true']")).toBeNull();
});
