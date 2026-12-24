import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";

import { StickyTabsBar } from "./sticky-tabs-bar";

let moveMarker: (position: { visible: boolean; top: number }) => void;
const scrollIntoView = vi.fn();

/** jsdom ne met rien en page : la position du repère est simulée. */
beforeEach(() => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: IntersectionObserverCallback) {
        moveMarker = ({ visible, top }) =>
          callback(
            [
              { isIntersecting: visible, boundingClientRect: { top } },
            ] as unknown as IntersectionObserverEntry[],
            this as unknown as IntersectionObserver,
          );
      }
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

const bar = (tab: string) => (
  <StickyTabsBar tab={tab} reminder="Carchacrok">
    onglets
  </StickyTabsBar>
);

it("rappelle la fiche ouverte une fois l'en-tête passé au-dessus de l'écran", () => {
  render(bar("apercu"));
  expect(screen.queryByText("Carchacrok")).toBeNull();

  act(() => moveMarker({ visible: false, top: -200 }));
  expect(screen.queryByText("Carchacrok")).not.toBeNull();

  act(() => moveMarker({ visible: true, top: 300 }));
  expect(screen.queryByText("Carchacrok")).toBeNull();
});

it("ne rappelle rien tant que la barre est plus bas que l'écran", () => {
  render(bar("apercu"));
  act(() => moveMarker({ visible: false, top: window.innerHeight + 50 }));
  expect(screen.queryByText("Carchacrok")).toBeNull();
});

it("ouvre un nouvel onglet à son début, seulement si la page a défilé", () => {
  const { rerender } = render(bar("apercu"));
  rerender(bar("famille"));
  expect(scrollIntoView).not.toHaveBeenCalled();

  act(() => moveMarker({ visible: false, top: -200 }));
  rerender(bar("attaques"));
  expect(scrollIntoView).toHaveBeenCalledOnce();
});
