import { describe, expect, it } from "vite-plus/test";

import { varietyGenderRate } from "./variety-gender";

describe("varietyGenderRate", () => {
  it("suit la forme quand elle est réservée à un sexe", () => {
    expect(varietyGenderRate({ identifier: "meowstic-male", genderRate: 4 })).toBe(0);
    expect(varietyGenderRate({ identifier: "meowstic-female-mega", genderRate: 4 })).toBe(8);
  });

  it("garde la part de l'espèce sinon", () => {
    expect(varietyGenderRate({ identifier: "eevee", genderRate: 1 })).toBe(1);
    expect(varietyGenderRate({ identifier: "magnemite", genderRate: -1 })).toBe(-1);
  });
});
