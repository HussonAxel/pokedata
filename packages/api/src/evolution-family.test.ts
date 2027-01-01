import { describe, expect, it } from "vite-plus/test";

import {
  conditionsForGeneration,
  describeLinks,
  resolveEvolutionFamily,
  type FamilyCandidate,
} from "./evolution-family";

/** Lignée décrite par ses variétés (`*` : par défaut) et ses liens « départ > arrivée ». */
function family(species: Record<string, string[]>, evolutions: string[]) {
  const candidates: FamilyCandidate[] = [];
  Object.values(species).forEach((varieties, index) => {
    for (const name of varieties) {
      candidates.push({
        speciesId: index + 1,
        pokemonId: candidates.length + 1,
        identifier: name.replaceAll("*", ""),
        isDefault: name.endsWith("*"),
      });
    }
  });
  const byName = (name: string) => candidates.find((entry) => entry.identifier === name)!;
  const links = evolutions.map((evolution) => {
    const [from, to] = evolution.split(" > ");
    return { fromPokemonId: byName(from!).pokemonId, toPokemonId: byName(to!).pokemonId };
  });

  return (current: string) => {
    const { base, stages } = resolveEvolutionFamily(candidates, links, byName(current));
    return { base: base?.identifier, stages: stages.map((stage) => stage.identifier) };
  };
}

const meowth = family(
  {
    meowth: ["meowth*", "meowth-alola", "meowth-galar", "meowth-gmax"],
    persian: ["persian*", "persian-alola"],
    perrserker: ["perrserker*"],
  },
  ["meowth > persian", "meowth-alola > persian-alola", "meowth-galar > perrserker"],
);

const cubone = family(
  {
    cubone: ["cubone*"],
    marowak: ["marowak*", "marowak-alola", "marowak-totem"],
  },
  ["cubone > marowak", "cubone > marowak-alola"],
);

const mime = family(
  { "mr-mime": ["mr-mime*", "mr-mime-galar"], "mime-jr": ["mime-jr*"], "mr-rime": ["mr-rime*"] },
  ["mime-jr > mr-mime", "mime-jr > mr-mime-galar", "mr-mime-galar > mr-rime"],
);

describe("resolveEvolutionFamily", () => {
  it("suit la branche de chaque forme régionale", () => {
    expect(meowth("meowth").stages).toEqual(["meowth", "persian"]);
    expect(meowth("meowth-alola").stages).toEqual(["meowth-alola", "persian-alola"]);
    expect(meowth("meowth-galar").stages).toEqual(["meowth-galar", "perrserker"]);
    expect(meowth("perrserker").stages).toEqual(["meowth-galar", "perrserker"]);
  });

  it("garde les deux issues d'une évolution qui dépend de la région", () => {
    const stages = ["cubone", "marowak", "marowak-alola"];

    expect(cubone("cubone").stages).toEqual(stages);
    expect(cubone("marowak").stages).toEqual(stages);
    expect(cubone("marowak-alola").stages).toEqual(stages);
  });

  it("n'attribue l'évolution propre à une région qu'à sa forme", () => {
    const stages = ["mime-jr", "mr-mime", "mr-mime-galar", "mr-rime"];

    expect(mime("mr-rime").stages).toEqual(stages);
    expect(mime("mr-mime").stages).toEqual(stages);
  });

  it("donne aux formes qui n'évoluent pas la lignée de la variété la plus proche", () => {
    expect(meowth("meowth-gmax")).toEqual({ base: "meowth", stages: ["meowth", "persian"] });
    expect(cubone("marowak-totem").base).toBe("marowak-alola");
  });

  it("renvoie à la forme qui évolue quand la forme ordinaire n'évolue pas", () => {
    const farfetchd = family(
      { farfetchd: ["farfetchd*", "farfetchd-galar"], sirfetchd: ["sirfetchd*"] },
      ["farfetchd-galar > sirfetchd"],
    );

    expect(farfetchd("farfetchd")).toEqual({
      base: "farfetchd-galar",
      stages: ["farfetchd-galar", "sirfetchd"],
    });
  });

  it("laisse seule une espèce sans évolution", () => {
    const tauros = family({ tauros: ["tauros*", "tauros-paldea-combat-breed"] }, []);

    expect(tauros("tauros-paldea-combat-breed")).toEqual({
      base: "tauros-paldea-combat-breed",
      stages: ["tauros-paldea-combat-breed"],
    });
  });
});

describe("describeLinks", () => {
  const link = {
    evolvedSpeciesId: 105,
    fromPokemonId: 104,
    region: null as string | null,
    requiredFormId: null as number | null,
    requiredForm: null as string | null,
    triggerItem: null as string | null,
  };

  it("dit quelle région éviter pour obtenir la forme ordinaire", () => {
    const [ordinary, alola] = describeLinks([
      { ...link, toPokemonId: 105 },
      { ...link, toPokemonId: 10115, region: "Alola" },
    ]);

    expect(ordinary!.outsideRegion).toBe("Alola");
    expect(alola!.outsideRegion).toBeNull();
  });

  it("ne nomme la forme de départ que si elle change le résultat", () => {
    const sandy = { ...link, requiredFormId: 2, requiredForm: "Cape Sable" };
    const plant = { ...link, requiredFormId: 1, requiredForm: "Cape Plante" };

    const burmy = describeLinks([
      { ...plant, toPokemonId: 413 },
      { ...sandy, toPokemonId: 10004 },
    ]);
    expect(burmy.map((entry) => entry.requiredForm)).toEqual(["Cape Plante", "Cape Sable"]);

    const shellos = describeLinks([
      { ...plant, toPokemonId: 423 },
      { ...sandy, toPokemonId: 423 },
    ]);
    expect(shellos.map((entry) => entry.requiredForm)).toEqual([null, null]);
  });
});

describe("conditionsForGeneration", () => {
  const LEVEL_UP = 1;
  const USE_ITEM = 3;
  const LEGENDS_ARCEUS = 24;
  const condition = {
    triggerId: LEVEL_UP,
    versionGroupId: 1,
    regionId: null as number | null,
    location: null as string | null,
    minimumBeauty: null as number | null,
  };
  const leafeon = [
    { ...condition, generationId: 4, location: "Forêt Vestigion" },
    { ...condition, generationId: 7, location: "Jungle Sombrefeuille" },
    { ...condition, generationId: 8, triggerId: USE_ITEM },
    { ...condition, generationId: 8, location: "Forêt Vestigion" },
  ];

  it("ne garde un lieu que dans sa génération", () => {
    expect(conditionsForGeneration(leafeon, 4)).toMatchObject([leafeon[0]]);
    expect(conditionsForGeneration(leafeon, 8)).toMatchObject([leafeon[2], leafeon[3]]);
    expect(conditionsForGeneration(leafeon, 9)).toMatchObject([leafeon[2]]);
  });

  it("remplace une condition par sa version plus récente au même déclencheur", () => {
    const sylveon = [
      { ...condition, generationId: 6 },
      { ...condition, generationId: 8 },
    ];
    expect(conditionsForGeneration(sylveon, 7)).toMatchObject([sylveon[0]]);
    expect(conditionsForGeneration(sylveon, 9)).toMatchObject([sylveon[1]]);
  });

  it("garde le niveau ordinaire à côté de celui d'une région (Héricendre à Hisui)", () => {
    const quilava = [
      { ...condition, generationId: 2 },
      { ...condition, generationId: 8, regionId: 9 },
    ];
    expect(conditionsForGeneration(quilava, 9)).toMatchObject(quilava);
  });

  it("réserve la Beauté aux générations qui ont des Concours (Barpau)", () => {
    const milotic = [
      { ...condition, generationId: 3, minimumBeauty: 170 },
      { ...condition, generationId: 5, triggerId: 2 },
    ];
    expect(conditionsForGeneration(milotic, 4)).toMatchObject([milotic[0]]);
    expect(conditionsForGeneration(milotic, 9)).toMatchObject([milotic[1]]);
  });

  it("garde pour sa génération ce que seul Légendes : Arceus permet (Spectrum)", () => {
    const TRADE = 2;
    const gengar = [
      { ...condition, generationId: 1, triggerId: TRADE },
      { ...condition, generationId: 8, triggerId: USE_ITEM, versionGroupId: LEGENDS_ARCEUS },
    ];
    expect(conditionsForGeneration(gengar, 8)).toEqual([
      { ...gengar[0], onlyInArceus: false },
      { ...gengar[1], onlyInArceus: true },
    ]);
    expect(conditionsForGeneration(gengar, 9)).toEqual([{ ...gengar[0], onlyInArceus: false }]);
    // Hachécateur n'évolue que dans ce jeu : la méthode reste, faute d'une autre.
    expect(conditionsForGeneration([gengar[1]!], 9)).toEqual([
      { ...gengar[1], onlyInArceus: false },
    ]);
  });

  it("reprend la dernière condition connue plutôt que rien", () => {
    expect(conditionsForGeneration([leafeon[0]!], 6)).toMatchObject([leafeon[0]]);
  });
});
