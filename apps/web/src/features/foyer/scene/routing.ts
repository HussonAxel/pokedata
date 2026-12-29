import { FOOTPRINTS, WORLD_H, WORLD_W, plotAt, tileIndex, type GameState } from "@pokedata/game";

/*
 * Le trajet des Pokémon sur la carte : ils contournent les bâtiments et préfèrent les
 * chemins, qui leur coûtent deux fois moins que l'herbe.
 */

const GRASS = 1;
const PATH = 0.5;
/** Jamais infranchissable : un Pokémon enfermé par une construction doit pouvoir sortir. */
const BLOCKED = 40;

/** Coût de chaque tuile ; à refaire quand on construit ou qu'on trace un chemin. */
export function costGrid(state: GameState): Float32Array {
  const grid = new Float32Array(WORLD_W * WORLD_H).fill(BLOCKED);
  const owned = new Set(state.domain.plots);
  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      if (owned.has(plotAt(x, y))) grid[tileIndex(x, y)] = GRASS;
    }
  }
  for (const tile of state.domain.paths) grid[tile] = PATH;
  for (const { kind, x, y } of state.domain.placed) {
    const { w, h } = FOOTPRINTS[kind];
    for (let ty = y; ty < y + h; ty++) {
      for (let tx = x; tx < x + w; tx++) grid[tileIndex(tx, ty)] = BLOCKED;
    }
  }
  return grid;
}

export const isFree = (grid: Float32Array, x: number, y: number) =>
  x >= 0 && y >= 0 && x < WORLD_W && y < WORLD_H && grid[tileIndex(x, y)]! < BLOCKED;

const STEPS = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
] as const;

/** Plus court chemin (A*) entre deux tuiles ; renvoie les tuiles traversées, départ exclu. */
export function findRoute(
  grid: Float32Array,
  from: { x: number; y: number },
  to: { x: number; y: number },
): { x: number; y: number }[] {
  const start = tileIndex(from.x, from.y);
  const goal = tileIndex(to.x, to.y);
  if (start === goal) return [];
  const best = new Float32Array(grid.length).fill(Number.POSITIVE_INFINITY);
  const previous = new Int32Array(grid.length).fill(-1);
  const guess = (tile: number) =>
    PATH * Math.hypot((tile % WORLD_W) - to.x, Math.floor(tile / WORLD_W) - to.y);
  // Tas binaire de paires (coût estimé, tuile).
  const heap: [number, number][] = [[guess(start), start]];
  best[start] = 0;
  const push = (entry: [number, number]) => {
    let index = heap.push(entry) - 1;
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (heap[parent]![0] <= heap[index]![0]) break;
      [heap[parent], heap[index]] = [heap[index]!, heap[parent]!];
      index = parent;
    }
  };
  const pop = () => {
    const top = heap[0]!;
    const last = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = last;
      let index = 0;
      for (;;) {
        const left = index * 2 + 1;
        const right = left + 1;
        let smallest = index;
        if (left < heap.length && heap[left]![0] < heap[smallest]![0]) smallest = left;
        if (right < heap.length && heap[right]![0] < heap[smallest]![0]) smallest = right;
        if (smallest === index) break;
        [heap[smallest], heap[index]] = [heap[index]!, heap[smallest]!];
        index = smallest;
      }
    }
    return top;
  };
  const closed = new Uint8Array(grid.length);
  while (heap.length > 0) {
    const [, tile] = pop();
    if (closed[tile]) continue;
    closed[tile] = 1;
    if (tile === goal) break;
    const x = tile % WORLD_W;
    const y = Math.floor(tile / WORLD_W);
    for (const [dx, dy, length] of STEPS) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= WORLD_W || ny >= WORLD_H) continue;
      // On ne coupe pas l'angle d'un bâtiment.
      if (dx && dy && !(isFree(grid, nx, y) && isFree(grid, x, ny))) continue;
      const next = tileIndex(nx, ny);
      const cost = best[tile]! + grid[next]! * length;
      if (cost >= best[next]!) continue;
      best[next] = cost;
      previous[next] = tile;
      push([cost + guess(next), next]);
    }
  }
  if (previous[goal] === -1) return [];
  const route: { x: number; y: number }[] = [];
  for (let tile = goal; tile !== start; tile = previous[tile]!) {
    route.push({ x: tile % WORLD_W, y: Math.floor(tile / WORLD_W) });
  }
  return route.reverse();
}
