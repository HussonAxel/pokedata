import { expect, it } from "vite-plus/test";

import {
  changeGuestCollection,
  collectionKey,
  gameOfKey,
  parseGuestCollection,
  withCaught,
} from "./guest-collection";

it("ignore un stockage abîmé ou modifié à la main", () => {
  expect(parseGuestCollection(null)).toEqual({});
  expect(parseGuestCollection("pas du json")).toEqual({});
  expect(parseGuestCollection("[1,2]")).toEqual({});
  expect(parseGuestCollection('{"25":[1,"2",-3,4.5,6],"autre":[1],"national":7}')).toEqual({
    25: [1, 6],
  });
});

it("coche et décoche sans doublon", () => {
  expect(withCaught([1, 2], [2, 3], true)).toEqual([1, 2, 3]);
  expect(withCaught([1, 2, 3], [2], false)).toEqual([1, 3]);
});

it("compte une capture dans un jeu pour le Pokédex national, mais pas l'inverse", () => {
  const caught = changeGuestCollection({}, 25, [906, 907], true);
  expect(caught).toEqual({ 25: [906, 907], national: [906, 907] });

  // Décocher dans un jeu : une autre partie peut encore l'avoir.
  expect(changeGuestCollection(caught, 25, [906], false)).toEqual({
    25: [907],
    national: [906, 907],
  });
  expect(changeGuestCollection({}, null, [1], true)).toEqual({ national: [1] });
});

it("retrouve le jeu d'une clé", () => {
  expect(gameOfKey(collectionKey(30))).toBe(30);
  expect(gameOfKey(collectionKey(null))).toBeNull();
});
