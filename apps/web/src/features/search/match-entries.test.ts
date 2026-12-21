import { expect, it } from "vite-plus/test";

import { searchText } from "@/lib/text-search";

import { matchEntries } from "./match-entries";

const entry = (name: string, englishName: string, dexNumber: string) => ({
  identifier: englishName.toLowerCase(),
  name,
  englishName,
  detail: `N° ${dexNumber}`,
  text: searchText(name, englishName, dexNumber),
});

const entries = [
  entry("Dracaufeu", "Charizard", "0006"),
  entry("Pikachu", "Pikachu", "0025"),
  entry("Mewtwo", "Mewtwo", "0150"),
  entry("Mew", "Mew", "0151"),
];

it("puts the exact name before the names that start with it", () => {
  expect(matchEntries(entries, "mew").results.map(({ name }) => name)).toEqual(["Mew", "Mewtwo"]);
});

it("shows the English name when it is what matched", () => {
  expect(matchEntries(entries, "charizard").results).toMatchObject([
    { name: "Dracaufeu", detail: "Charizard · N° 0006" },
  ]);
  expect(matchEntries(entries, "pika").results[0]?.detail).toBe("N° 0025");
  expect(matchEntries(entries, "25").results[0]?.detail).toBe("N° 0025");
});

it("counts every match beyond the limit", () => {
  const { total, results } = matchEntries(entries, "mew", 1);
  expect([total, results.length]).toEqual([2, 1]);
});
