import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";

import { PageSections } from "./page-sections";

const { animate, stop, reducedMotion } = vi.hoisted(() => {
  const stop = vi.fn();
  const animate = vi.fn(
    (_from: number, _to: number, _options: { onUpdate: (top: number) => void }) => ({ stop }),
  );
  return { animate, stop, reducedMotion: vi.fn(() => false) };
});

vi.mock("motion/react", async (load) => ({
  ...(await load<typeof import("motion/react")>()),
  animate,
  useReducedMotion: reducedMotion,
}));

const scroller = () => document.querySelector<HTMLElement>("[data-scroll-restoration-id]")!;
const link = (name: string, nav = "Parties de la fiche") =>
  within(screen.getByRole("navigation", { name: nav })).getByRole("button", { name });
const side = "Sommaire de la fiche";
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
  vi.spyOn(Element.prototype, "scrollHeight", "get").mockReturnValue(2000);
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(600);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    return new DOMRect(
      0,
      this.id.startsWith("partie-")
        ? (this.id === "partie-attaques" ? 800 : 0) - scroller().scrollTop
        : 0,
      300,
      100,
    );
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  reducedMotion.mockReturnValue(false);
  vi.unstubAllGlobals();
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
  expect(animate).not.toHaveBeenCalled();
  expect(scroller().scrollTop).toBe(0);
});

it("construit la partie avant le défilement et garde les deux repères sur la cible", async () => {
  render(page());
  fireEvent.click(link("Attaques"));
  expect(screen.getByText("table des attaques")).toBeTruthy();
  await waitFor(() => expect(animate).toHaveBeenCalledOnce());
  const [from, to, { onUpdate }] = animate.mock.calls[0]!;
  expect([from, to]).toEqual([0, 800]);
  onUpdate(320);
  expect(scroller().scrollTop).toBe(320);
  fireEvent.scroll(scroller());
  await act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
  expect(link("Attaques").getAttribute("aria-current")).toBe("location");
  expect(link("Attaques", side).getAttribute("aria-current")).toBe("location");
});

it("rend la main à la molette pendant un saut depuis le sommaire", async () => {
  render(page());
  fireEvent.click(link("Attaques", side));
  await waitFor(() => expect(animate).toHaveBeenCalledOnce());
  fireEvent.wheel(scroller());
  expect(stop).toHaveBeenCalled();
  expect(link("L’essentiel", side).getAttribute("aria-current")).toBe("location");
  expect(link("L’essentiel").getAttribute("aria-current")).toBe("location");
});

it("remplace la destination si un autre onglet est choisi pendant le défilement", async () => {
  render(page());
  fireEvent.click(link("Attaques"));
  await waitFor(() => expect(animate).toHaveBeenCalledOnce());
  animate.mock.calls[0]![2].onUpdate(240);
  fireEvent.click(link("L’essentiel", side));
  expect(stop).toHaveBeenCalled();
  await waitFor(() => expect(animate).toHaveBeenCalledTimes(2));
  expect(animate.mock.calls[1]!.slice(0, 2)).toEqual([240, 0]);
  expect(link("L’essentiel").getAttribute("aria-current")).toBe("location");
});

it("rejoint la partie sans animation en mouvement réduit", () => {
  reducedMotion.mockReturnValue(true);
  render(page());
  fireEvent.click(link("Attaques", side));
  expect(scroller().scrollTop).toBe(800);
  expect(animate).not.toHaveBeenCalled();
});

it("s'ouvre directement à la partie demandée par l'adresse", () => {
  render(page("attaques"));
  expect(screen.getByText("table des attaques")).toBeTruthy();
  expect(scroller().scrollTop).toBe(800);
  expect(animate).not.toHaveBeenCalled();
});

it("limite les grands sauts à un écran de défilement animé", async () => {
  render(page());
  Object.defineProperty(scroller(), "clientHeight", { value: 300 });
  fireEvent.click(link("Attaques"));
  await waitFor(() => expect(animate).toHaveBeenCalledOnce());
  expect(animate.mock.calls[0]!.slice(0, 2)).toEqual([500, 800]);
});

it("suit la lecture dans les deux menus sans déclencher de saut", async () => {
  render(page());
  scroller().scrollTop = 760;
  fireEvent.scroll(scroller());
  await waitFor(() => expect(link("Attaques").getAttribute("aria-current")).toBe("location"));
  expect(link("Attaques", side).getAttribute("aria-current")).toBe("location");
  expect(animate).not.toHaveBeenCalled();
});
