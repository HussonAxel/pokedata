import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";

import { PageSections } from "./page-sections";

const scrollIntoView = vi.fn();
let approach: () => void;

/** jsdom ne met rien en page : l'approche d'un bloc et sa position sont simulées. */
beforeEach(() => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: IntersectionObserverCallback) {
        approach = () =>
          callback(
            [{ isIntersecting: true }] as unknown as IntersectionObserverEntry[],
            this as unknown as IntersectionObserver,
          );
      }
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  HTMLElement.prototype.scrollIntoView = scrollIntoView;
});

afterEach(() => {
  cleanup();
  scrollIntoView.mockClear();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
});

const page = (target?: "essentiel" | "attaques") => (
  <div data-scroll-restoration-id="content">
    <PageSections
      label="Parties de la fiche"
      target={target}
      link={(id) => <a href={`#${id}`} />}
      reminder="Carchacrok"
      sections={[
        { id: "essentiel", label: "L’essentiel", content: <p>statistiques</p> },
        { id: "attaques", label: "Attaques", content: <p>table des attaques</p>, deferred: true },
      ]}
    />
  </div>
);

it("construit une partie lourde à l'approche de l'écran", () => {
  render(page());
  expect(screen.getByText("statistiques")).toBeTruthy();
  expect(screen.queryByText("table des attaques")).toBeNull();

  act(() => approach());
  expect(screen.getByText("table des attaques")).toBeTruthy();
  expect(scrollIntoView).not.toHaveBeenCalled();
});

it("mène à une partie, construite avant de s'y rendre", () => {
  render(page());
  fireEvent.click(screen.getByRole("button", { name: "Attaques" }));

  expect(screen.getByText("table des attaques")).toBeTruthy();
  expect(scrollIntoView).toHaveBeenCalledOnce();
  expect(screen.getByRole("button", { name: "Attaques" }).getAttribute("aria-current")).toBe(
    "location",
  );
});

it("s'ouvre à la partie demandée par l'adresse", () => {
  render(page("attaques"));
  expect(screen.getByText("table des attaques")).toBeTruthy();
  expect(scrollIntoView).toHaveBeenCalledOnce();
});
