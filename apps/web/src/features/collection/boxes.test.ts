import { expect, it } from "vite-plus/test";

import { filterBoxes, nationalSlots, toBoxes, type DexSlot } from "./boxes";

const dex = (count: number): DexSlot[] =>
  Array.from({ length: count }, (_, index) => ({
    number: index + 1,
    id: index + 1,
    identifier: `pokemon-${index + 1}`,
    name: `Pokémon ${index + 1}`,
  }));

it("range un Pokédex en boîtes de trente", () => {
  const boxes = toBoxes(dex(65));
  expect(boxes.map(({ first, last, slots }) => [first, last, slots.length])).toEqual([
    [1, 30, 30],
    [31, 60, 30],
    [61, 65, 5],
  ]);
  expect(toBoxes([])).toEqual([]);
});

it("ne garde que les cases filtrées, et les boîtes qui en ont", () => {
  const boxes = filterBoxes(toBoxes(dex(65)), (slot) => slot.number > 58);
  expect(boxes.map((box) => [box.index, box.slots.length])).toEqual([
    [1, 2],
    [2, 5],
  ]);
});

it("compte une case par espèce dans le Pokédex national", () => {
  const slots = nationalSlots([
    { dexNumber: 19, id: 19, identifier: "rattata", name: "Rattata" },
    { dexNumber: 19, id: 10091, identifier: "rattata-alola", name: "Rattata d’Alola" },
    { dexNumber: 20, id: 20, identifier: "raticate", name: "Rattatac" },
  ]);
  expect(slots.map((slot) => slot.id)).toEqual([19, 20]);
});
