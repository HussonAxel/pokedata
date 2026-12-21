import { useVirtualizer } from "@tanstack/react-virtual";
import { act, cleanup, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";

import { GRID_GAP, useCenteredSelection, useGridLanes } from "./column-grid";

const VIEWPORT_HEIGHT = 600;
const ROW_HEIGHT = 100;
const COUNT = 900;

let resizeTo: (width: number) => void;

/** jsdom ne met rien en page : largeur, hauteurs et défilement sont simulés. */
beforeEach(() => {
  const observers = new Set<() => void>();
  let width = 0;
  resizeTo = (next) => {
    width = next;
    observers.forEach((notify) => notify());
  };
  vi.stubGlobal(
    "ResizeObserver",
    class {
      private notify?: () => void;
      constructor(private callback: ResizeObserverCallback) {}
      observe() {
        this.notify = () =>
          this.callback(
            [{ contentRect: { width, height: VIEWPORT_HEIGHT } } as ResizeObserverEntry],
            this as unknown as ResizeObserver,
          );
        observers.add(this.notify);
      }
      unobserve() {}
      disconnect() {
        if (this.notify) observers.delete(this.notify);
      }
    },
  );
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(VIEWPORT_HEIGHT);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(VIEWPORT_HEIGHT);
  vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(1_000_000);
  HTMLElement.prototype.scrollTo = function (this: HTMLElement, options?: unknown) {
    this.scrollTop = (options as ScrollToOptions).top ?? 0;
    this.dispatchEvent(new Event("scroll"));
  } as typeof HTMLElement.prototype.scrollTo;
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLElement.prototype, "scrollTo");
});

function List({ selectedIndex }: { selectedIndex: number }) {
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null);
  const lanes = useGridLanes(viewport, 88);
  const virtualizer = useVirtualizer({
    count: COUNT,
    getScrollElement: () => viewport,
    estimateSize: () => ROW_HEIGHT,
    lanes,
  });
  useCenteredSelection({ virtualizer, viewport, selectedIndex, layout: `${lanes}` });

  return <div ref={setViewport} data-testid="viewport" />;
}

/** Position de défilement qui centre la ligne d'un élément, pour un nombre de cartes par ligne. */
const centered = (index: number, lanes: number) =>
  Math.floor(index / lanes) * ROW_HEIGHT + ROW_HEIGHT / 2 - VIEWPORT_HEIGHT / 2;
const widthOf = (lanes: number) => lanes * (88 + GRID_GAP) - GRID_GAP + 16;
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 100)));

it("recentre la ligne ouverte quand le nombre de cartes par ligne change", async () => {
  render(<List selectedIndex={445} />);
  const viewport = screen.getByTestId("viewport");
  await settle();
  expect(viewport.scrollTop).toBe(centered(445, 1));

  act(() => resizeTo(widthOf(3)));
  await settle();
  expect(viewport.scrollTop).toBe(centered(445, 3));

  act(() => resizeTo(widthOf(2)));
  await settle();
  expect(viewport.scrollTop).toBe(centered(445, 2));
});

it("ne déplace pas la liste quand on y ouvre une autre ligne", async () => {
  const { rerender } = render(<List selectedIndex={445} />);
  const viewport = screen.getByTestId("viewport");
  act(() => resizeTo(widthOf(3)));
  await settle();

  rerender(<List selectedIndex={460} />);
  await settle();
  expect(viewport.scrollTop).toBe(centered(445, 3));
});
