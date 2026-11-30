import { expect, it } from "vite-plus/test";

import { statRange } from "./stat-range";

// Valeurs de Pokémon Database pour Doublade au niveau 100.
it("calcule les bornes au niveau 100 en génération 3+", () => {
  expect(statRange("hp", 59, 9)).toEqual({ min: 228, max: 322 });
  expect(statRange("attack", 110, 9)).toEqual({ min: 202, max: 350 });
  expect(statRange("defense", 150, 9)).toEqual({ min: 274, max: 438 });
  expect(statRange("speed", 35, 9)).toEqual({ min: 67, max: 185 });
});

it("garde 1 PV pour Munja", () => {
  expect(statRange("hp", 1, 9)).toEqual({ min: 1, max: 1 });
});

it("utilise DV et expérience de stat en génération 1-2", () => {
  // Mewtwo, Spécial 154 en génération 1 : 313 à 406 (Bulbapedia).
  expect(statRange("special", 154, 1)).toEqual({ min: 313, max: 406 });
  expect(statRange("hp", 106, 1)).toEqual({ min: 322, max: 415 });
});
