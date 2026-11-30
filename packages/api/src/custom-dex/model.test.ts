import { describe, expect, it } from "vite-plus/test";

import { evolutionMethod } from "./labels";
import { buildDexModel, type Catalog } from "./model";
import type { CustomDexSource, SourcePokemon } from "./source";

const stats = (value: number) => ({
  hp: value,
  attack: value,
  defense: value,
  specialAttack: value,
  specialDefense: value,
  speed: value,
});

const pokemon = (overrides: Partial<SourcePokemon>): SourcePokemon => ({
  id: 0,
  species: 0,
  form: 0,
  name: "",
  kind: "base",
  types: [0],
  stats: stats(50),
  abilities: [0, 0, 0],
  evYield: stats(0),
  catchRate: 45,
  baseExp: 64,
  gender: 50,
  hatchCycles: 20,
  baseFriendship: 70,
  growthRate: 0,
  eggGroups: [1],
  heldItems: { common: 0, rare: 0, veryRare: 0 },
  height: 10,
  weight: 100,
  levelMoves: [],
  machines: [],
  evolutions: [],
  ...overrides,
});

const source: CustomDexSource = {
  meta: { slug: "test", title: "Test", generatedAt: "2026-11-30", romSha256: "0", format: 1 },
  types: [],
  abilities: [],
  items: [],
  moves: [
    {
      id: 1,
      name: "ViceGrip",
      type: 0,
      category: "physical",
      power: 55,
      accuracy: 100,
      pp: 30,
      priority: 0,
      description: "",
    },
  ],
  machines: [{ index: 0, label: "TM01", move: 1 }],
  pokemon: [
    pokemon({
      id: 4,
      species: 4,
      name: "Charmander",
      types: [9],
      machines: [0],
      evolutions: [{ methodId: 4, param: 16, target: 5, targetForm: 0 }],
    }),
    pokemon({ id: 5, species: 5, name: "Charmeleon", types: [9] }),
    pokemon({ id: 1600, species: 4, form: 1, name: "Charmander", kind: "power", powerOf: 5 }),
    pokemon({ id: 263, species: 263, name: "Zigzagoon", types: [0] }),
    pokemon({ id: 1300, species: 263, form: 1, name: "Zigzagoon", kind: "form", types: [16, 0] }),
  ],
  locations: [
    {
      id: 124,
      name: "Route 19",
      tables: [
        {
          id: 128,
          zones: [437],
          seasons: [
            {
              season: null,
              groups: [
                {
                  method: "grass",
                  encounterRate: 10,
                  slots: [
                    { species: 263, form: 1, minLevel: 2, maxLevel: 3, rate: 20 },
                    { species: 263, form: 1, minLevel: 4, maxLevel: 4, rate: 10 },
                    { species: 4, form: 0, minLevel: 5, maxLevel: 5, rate: 1 },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};

const names = (rows: [number, string, string, string | null][]) =>
  rows.map(([id, identifier, en, fr]) => ({ id, identifier, en, fr }));

const catalog: Catalog = {
  species: names([
    [4, "charmander", "Charmander", "Salamèche"],
    [5, "charmeleon", "Charmeleon", "Reptincel"],
    [263, "zigzagoon", "Zigzagoon", "Zigzaton"],
  ]),
  moves: names([[11, "vise-grip", "Vise Grip", "Force Poigne"]]),
  abilities: [],
  items: [],
  locations: names([
    [1, "kanto-route-19", "Route 19", "Route 19"],
    [2, "unova-route-19", "Route 19", "Route 19 (Unys)"],
  ]),
  eggGroups: names([[1, "monster", "monster", "Monstrueux"]]),
  varieties: [
    {
      id: 10174,
      identifier: "zigzagoon-galar",
      speciesId: 263,
      types: ["dark", "normal"],
      stats: [38, 30, 41, 30, 41, 60],
    },
  ],
};

const model = buildDexModel(source, catalog);

describe("buildDexModel", () => {
  it("donne les noms français et les identifiants du catalogue", () => {
    const charmander = model.detail("charmander");
    expect(charmander?.fullName).toBe("Salamèche");
    expect(charmander?.machines).toEqual([
      { label: "CT01", move: expect.objectContaining({ name: "Force Poigne" }) },
    ]);
    expect(charmander?.evolvesTo[0]).toMatchObject({
      pokemon: { identifier: "charmeleon" },
      method: "Niveau 16",
    });
    expect(model.detail("charmeleon")?.evolvesFrom[0]?.pokemon.identifier).toBe("charmander");
  });

  it("rattache une forme de puissance à son espèce et à son modèle", () => {
    const power = model.detail("charmander-puissance-charmeleon");
    expect(power).toMatchObject({
      fullName: "Salamèche (puissance de Reptincel)",
      spriteId: 4,
      powerOf: { identifier: "charmeleon" },
    });
    expect(model.detail("charmander")?.powerForms.map((entry) => entry.identifier)).toEqual([
      "charmander-puissance-charmeleon",
    ]);
    // Les formes de puissance restent hors de la liste : elles sont sur la fiche de l'espèce.
    expect(model.index.map((entry) => entry.identifier)).not.toContain(
      "charmander-puissance-charmeleon",
    );
  });

  it("reconnaît une forme régionale par ses types quand elle est seule à convenir", () => {
    expect(model.detail("zigzagoon-galar")).toMatchObject({
      fullName: "Zigzaton de Galar",
      spriteId: 10174,
    });
  });

  it("additionne les emplacements d'un même Pokémon dans un lieu", () => {
    const route = model.location("route-19");
    expect(route?.name).toBe("Route 19 (Unys)");
    expect(route?.areas[0]?.seasons[0]?.groups[0]?.rows).toEqual([
      expect.objectContaining({
        pokemon: expect.objectContaining({ identifier: "zigzagoon-galar" }),
        minLevel: 2,
        maxLevel: 4,
        rate: 30,
      }),
      expect.objectContaining({ minLevel: 5, maxLevel: 5, rate: 1 }),
    ]);
    expect(model.detail("zigzagoon-galar")?.encounters).toEqual([
      expect.objectContaining({ location: { identifier: "route-19", name: "Route 19 (Unys)" } }),
    ]);
  });
});

describe("evolutionMethod", () => {
  const labels = {
    item: (id: number) => `objet ${id}`,
    move: (id: number) => `attaque ${id}`,
    species: (id: number) => `espèce ${id}`,
  };

  it("décode les méthodes ajoutées par Boundless", () => {
    expect(evolutionMethod(32, 25, labels)).toBe("Niveau 25, de jour");
    // Pandespiègle : niveau 32 (0x20) avec un Pokémon Ténèbres (16) dans l'équipe.
    expect(evolutionMethod(34, 0x1020, labels)).toBe(
      "Niveau 32 avec un Pokémon Ténèbres dans l’équipe",
    );
    expect(evolutionMethod(41, 741, labels)).toBe("objet 741");
  });
});
