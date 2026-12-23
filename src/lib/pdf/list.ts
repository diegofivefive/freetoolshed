/** Move one item so that it lands before the item now at `before` (length = end). */
export function moveBefore<T>(items: T[], from: number, before: number): T[] {
  return moveGroupBefore(items, (_, i) => i === from, before);
}

/** Move every picked item, keeping their order, before the item now at `before`. */
export function moveGroupBefore<T>(
  items: T[],
  picked: (item: T, index: number) => boolean,
  before: number,
): T[] {
  const moving = items.filter(picked);
  const head = items.filter((item, i) => i < before && !picked(item, i));
  const tail = items.filter((item, i) => i >= before && !picked(item, i));
  return [...head, ...moving, ...tail];
}

/** Move picked items one place earlier (-1) or later (1) as a block. */
export function nudgeGroup<T>(
  items: T[],
  picked: (item: T, index: number) => boolean,
  direction: -1 | 1,
): T[] {
  const indexes = items.flatMap((item, i) => (picked(item, i) ? [i] : []));
  if (indexes.length === 0) return items;
  const before =
    direction === -1
      ? Math.max(0, indexes[0] - 1)
      : Math.min(items.length, indexes[indexes.length - 1] + 2);
  return moveGroupBefore(items, picked, before);
}

/** Selection after clicking item `index`: plain click toggles, shift extends. */
export function clickSelect(
  ids: string[],
  selected: ReadonlySet<string>,
  index: number,
  anchor: number | null,
  shift: boolean,
): Set<string> {
  const next = new Set(selected);
  if (shift && anchor !== null) {
    const [low, high] = anchor < index ? [anchor, index] : [index, anchor];
    for (let i = low; i <= high; i++) next.add(ids[i]);
    return next;
  }
  if (next.has(ids[index])) next.delete(ids[index]);
  else next.add(ids[index]);
  return next;
}
