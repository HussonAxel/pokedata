/** Ordre des jeux, dans le sens des aiguilles d'une montre : le physique à droite, le spécial à gauche. */
const AXIS_ORDER = [
  "hp",
  "attack",
  "defense",
  "speed",
  "special-defense",
  "special-attack",
  "special",
];

/** Graduation du radar : un anneau tous les 50 points. */
export const RADAR_STEP = 50;

/** Statistiques présentes, dans l'ordre du radar (cinq en génération 1, six ensuite). */
export function radarAxes(stats: Record<string, number>) {
  return AXIS_ORDER.filter((stat) => stats[stat] !== undefined);
}

/** Valeur au bout des axes : la dizaine qui contient tout, pour que les tracés remplissent le radar. */
export function radarMax(values: number[]) {
  return Math.max(100, Math.ceil(Math.max(0, ...values) / 10) * 10);
}

/** Point de l'axe `index` à la distance `radius` du centre ; le premier axe pointe vers le haut. */
export function radarPoint(index: number, count: number, radius: number) {
  const angle = (index / count) * 2 * Math.PI - Math.PI / 2;
  const round = (value: number) => Math.round(value * 100) / 100 || 0;
  return { x: round(Math.cos(angle) * radius), y: round(Math.sin(angle) * radius) };
}

/** Attribut `points` d'un polygone dont les sommets sont à ces distances du centre. */
export function radarPolygon(radii: number[]) {
  return radii
    .map((radius, index) => {
      const { x, y } = radarPoint(index, radii.length, radius);
      return `${x},${y}`;
    })
    .join(" ");
}
