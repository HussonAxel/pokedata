import { describe, expect, it } from "vite-plus/test";

import { conditionLabel } from "./encounter-labels";

describe("conditionLabel", () => {
  it("traduit une condition restée en anglais", () => {
    expect(conditionLabel("weather-fog", "During foggy weather", "fr")).toBe("Brouillard");
  });

  it("reprend les nombres d'une condition chiffrée", () => {
    expect(conditionLabel("max-den-rating-5-star", "…", "fr")).toBe("Raid 5★");
    expect(conditionLabel("johto-safari-blocks-peak-min-21", "…", "fr")).toBe(
      "Blocs Montagne : 21 points",
    );
    expect(conditionLabel("great-marsh-daily-slot-15-of-32", "…", "fr")).toBe(
      "Tirage du jour : 15 sur 32",
    );
  });

  it("garde le nom de la source quand il convient", () => {
    expect(conditionLabel("time-night", "La nuit", "fr")).toBe("La nuit");
    expect(conditionLabel("weather-fog", "During foggy weather", "en")).toBe(
      "During foggy weather",
    );
  });
});
