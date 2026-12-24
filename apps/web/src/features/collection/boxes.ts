/** Taille d'une boîte du PC : on range et on coche comme dans les jeux. */
export const BOX_SIZE = 30;

export type DexSlot = { number: number; id: number; identifier: string; name: string };
export type Box = { index: number; first: number; last: number; slots: DexSlot[] };

/** Range un Pokédex en boîtes de trente, dans son ordre. */
export function toBoxes(slots: DexSlot[]): Box[] {
  return Array.from({ length: Math.ceil(slots.length / BOX_SIZE) }, (_, index) => {
    const box = slots.slice(index * BOX_SIZE, (index + 1) * BOX_SIZE);
    return { index, first: box[0]!.number, last: box.at(-1)!.number, slots: box };
  });
}

/** Une case par espèce : les formes régionales du Pokédex national partagent celle de leur espèce. */
export function nationalSlots(
  entries: { dexNumber: number; id: number; identifier: string; name: string }[],
): DexSlot[] {
  const species = new Map<number, DexSlot>();
  for (const { dexNumber, id, identifier, name } of entries) {
    if (!species.has(dexNumber)) {
      species.set(dexNumber, { number: dexNumber, id, identifier, name });
    }
  }
  return [...species.values()];
}

/** Boîtes réduites aux cases qui passent le filtre ; celles qui se vident disparaissent. */
export const filterBoxes = (boxes: Box[], keep: (slot: DexSlot) => boolean): Box[] =>
  boxes.flatMap((box) => {
    const slots = box.slots.filter(keep);
    return slots.length ? [{ ...box, slots }] : [];
  });
