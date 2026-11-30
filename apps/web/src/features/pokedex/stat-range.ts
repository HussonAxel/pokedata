/**
 * Statistique au niveau 100, du pire au meilleur cas.
 * Gen 3+ : IV 0 / 0 EV / nature défavorable → IV 31 / 252 EV / nature favorable.
 * Gen 1-2 : DV 0 sans expérience de stat → DV 15 et expérience maximale ; pas de nature.
 */
export function statRange(identifier: string, base: number, generation: number) {
  const hp = identifier === "hp";
  // Munja : 1 PV quoi qu'il arrive.
  if (hp && base === 1) return { min: 1, max: 1 };

  // Valeur brute au niveau 100 : 2 × base + IV + EV/4, puis +110 (PV) ou +5.
  const raw = (bonus: number) => 2 * base + bonus + (hp ? 110 : 5);
  // Gen 1-2 : DV 15 (×2 = 30) et expérience maximale, √ plafonnée à 255 : 255 / 4 = 63.
  if (generation <= 2) return { min: raw(0), max: raw(30 + 63) };
  // Gen 3+ : IV 31 et 252 EV / 4 = 63 ; la nature (±10 %) ne touche pas les PV.
  if (hp) return { min: raw(0), max: raw(31 + 63) };
  return { min: Math.floor(raw(0) * 0.9), max: Math.floor(raw(31 + 63) * 1.1) };
}
