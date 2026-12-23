/** Fills the array with secure random values. Replaceable in tests. */
export type RandomSource = <T extends Uint8Array<ArrayBuffer> | Uint32Array<ArrayBuffer>>(array: T) => T;

export const secureRandom: RandomSource = (array) => crypto.getRandomValues(array);

/**
 * Even choice from 0 to max - 1. Values from the uneven tail of the 32-bit
 * range are thrown away, so no result is more likely than another.
 */
export function randomInt(max: number, random: RandomSource = secureRandom): number {
  if (!Number.isInteger(max) || max < 1 || max > 0x1_0000_0000) throw new RangeError("Bad range");
  const limit = 0x1_0000_0000 - (0x1_0000_0000 % max);
  const buffer = new Uint32Array(1);
  do random(buffer);
  while (buffer[0] >= limit);
  return buffer[0] % max;
}

export function pick<T>(list: ArrayLike<T>, random: RandomSource = secureRandom): T {
  return list[randomInt(list.length, random)];
}
