import { pick, randomInt, secureRandom, type RandomSource } from "./random";
import { WORDS } from "./words";

export const LOWER = "abcdefghijklmnopqrstuvwxyz";
export const UPPER = LOWER.toUpperCase();
export const DIGITS = "0123456789";
export const DEFAULT_SYMBOLS = "!@#$%^&*-_=+?";
export const LOOKALIKES = "Il1|O0o";

export interface PasswordOptions {
  length: number;
  lower: boolean;
  upper: boolean;
  digits: boolean;
  symbols: boolean;
  /** Which symbols may appear. */
  symbolSet: string;
  excludeLookalikes: boolean;
}

export interface PassphraseOptions {
  words: number;
  separator: "-" | " " | "." | "_" | "";
  capitalize: boolean;
  addNumber: boolean;
}

export interface PinOptions {
  length: number;
  skipObvious: boolean;
}

/** Unique printable ASCII symbols from what the visitor typed. */
export function cleanSymbols(input: string): string {
  return [...new Set(input)].filter((c) => /[!-/:-@[-`{-~]/.test(c)).join("");
}

/** The character groups in use. Every password contains at least one of each. */
export function characterSets(options: PasswordOptions): string[] {
  const sets = [
    options.lower && LOWER,
    options.upper && UPPER,
    options.digits && DIGITS,
    options.symbols && cleanSymbols(options.symbolSet),
  ].filter((set): set is string => Boolean(set));
  if (!options.excludeLookalikes) return sets;
  return sets
    .map((set) => [...set].filter((c) => !LOOKALIKES.includes(c)).join(""))
    .filter(Boolean);
}

/**
 * Draw evenly from all characters and redraw when a group is missing. Unlike
 * forcing one of each into place, this keeps every valid password equally likely.
 */
export function generatePassword(
  options: PasswordOptions,
  random: RandomSource = secureRandom,
): string {
  const sets = characterSets(options);
  if (sets.length === 0) return "";
  const pool = sets.join("");
  const length = Math.max(options.length, sets.length);
  for (;;) {
    let password = "";
    for (let i = 0; i < length; i++) password += pick(pool, random);
    if (sets.every((set) => [...password].some((c) => set.includes(c)))) return password;
  }
}

function log2BigInt(value: bigint): number {
  if (value <= BigInt(0)) return 0;
  const bits = value.toString(2);
  const head = bits.slice(0, 50);
  return Math.log2(parseInt(head, 2)) + (bits.length - head.length);
}

/** Exact: log2 of how many passwords have the length and contain every group. */
export function passwordEntropy(options: PasswordOptions): number {
  const sizes = characterSets(options).map((set) => set.length);
  if (sizes.length === 0) return 0;
  const total = sizes.reduce((a, b) => a + b, 0);
  const length = BigInt(Math.max(options.length, sizes.length));
  let count = BigInt(0);
  for (let mask = 0; mask < 1 << sizes.length; mask++) {
    let missing = 0;
    let sign = 1;
    sizes.forEach((size, i) => {
      if (mask & (1 << i)) {
        missing += size;
        sign = -sign;
      }
    });
    count += BigInt(sign) * BigInt(total - missing) ** length;
  }
  return log2BigInt(count);
}

export function generatePassphrase(
  options: PassphraseOptions,
  random: RandomSource = secureRandom,
): string {
  // Without a separator the capitals show where each word starts.
  const capitalize = options.capitalize || options.separator === "";
  const words = Array.from({ length: options.words }, () => {
    const word = pick(WORDS, random);
    return capitalize ? word[0].toUpperCase() + word.slice(1) : word;
  });
  if (options.addNumber) words[randomInt(words.length, random)] += pick(DIGITS, random);
  return words.join(options.separator);
}

export function passphraseEntropy(options: PassphraseOptions): number {
  const number = options.addNumber ? Math.log2(10 * options.words) : 0;
  return options.words * Math.log2(WORDS.length) + number;
}

/** One repeated digit, or a straight run such as 1234 or 9876. */
export function isObviousPin(pin: string): boolean {
  const steps = new Set([...pin].slice(1).map((digit, i) => Number(digit) - Number(pin[i])));
  return steps.size === 1 && [0, 1, -1].some((step) => steps.has(step));
}

export function generatePin(options: PinOptions, random: RandomSource = secureRandom): string {
  for (;;) {
    let pin = "";
    for (let i = 0; i < options.length; i++) pin += pick(DIGITS, random);
    if (!options.skipObvious || !isObviousPin(pin)) return pin;
  }
}

export function pinEntropy({ length, skipObvious }: PinOptions): number {
  const obvious = skipObvious ? 10 + 2 * Math.max(0, 11 - length) : 0;
  return Math.log2(10 ** length - obvious);
}

function formatUuid(bytes: Uint8Array): string {
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

export function generateUuidV4(random: RandomSource = secureRandom): string {
  const bytes = random(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  return formatUuid(bytes);
}

/**
 * Time-ordered UUIDs (RFC 9562). A batch shares one timestamp, so the 12 bits
 * after it count up from a random start to keep the batch in order.
 */
export function generateUuidsV7(
  count: number,
  now: number = Date.now(),
  random: RandomSource = secureRandom,
): string[] {
  const start = randomInt(Math.max(1, 4096 - count), random);
  return Array.from({ length: count }, (_, i) => {
    const bytes = random(new Uint8Array(16));
    for (let b = 0; b < 6; b++) bytes[b] = Math.floor(now / 2 ** (8 * (5 - b))) % 256;
    const counter = start + i;
    bytes[6] = 0x70 | (counter >> 8);
    bytes[7] = counter & 0xff;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    return formatUuid(bytes);
  });
}
