const ALWAYS_MALE = 0;
const ALWAYS_FEMALE = 8;

/**
 * Part de femelles d'une variété, en huitièmes (-1 : asexué). La source la donne par espèce :
 * Mistigrix Mâle, forme réservée aux mâles, y serait femelle une fois sur deux.
 */
export function varietyGenderRate(variety: { identifier: string; genderRate: number }) {
  if (/-male(-|$)/.test(variety.identifier)) return ALWAYS_MALE;
  if (/-female(-|$)/.test(variety.identifier)) return ALWAYS_FEMALE;
  return variety.genderRate;
}
