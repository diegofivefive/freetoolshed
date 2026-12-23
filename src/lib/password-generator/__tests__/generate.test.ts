import { describe, expect, it } from "vitest";
import {
  characterSets,
  cleanSymbols,
  DEFAULT_SYMBOLS,
  generatePassphrase,
  generatePassword,
  generatePin,
  generateUuidsV7,
  generateUuidV4,
  isObviousPin,
  passphraseEntropy,
  passwordEntropy,
  pinEntropy,
  type PasswordOptions,
} from "../generate";
import { randomInt, type RandomSource } from "../random";
import { guessTime, rateStrength } from "../strength";
import { WORDS } from "../words";

const base: PasswordOptions = {
  length: 16,
  lower: true,
  upper: true,
  digits: true,
  symbols: true,
  symbolSet: DEFAULT_SYMBOLS,
  excludeLookalikes: false,
};

describe("word list", () => {
  it("has at least 1,024 different simple words", () => {
    expect(new Set(WORDS).size).toBe(WORDS.length);
    expect(WORDS.length).toBeGreaterThanOrEqual(1024);
    expect(WORDS.every((word) => /^[a-z]{3,10}$/.test(word))).toBe(true);
  });
});

describe("randomInt", () => {
  it("rejects the uneven tail", () => {
    const values = [0xffffffff, 0xfffffffe, 7];
    const source: RandomSource = (array) => {
      array[0] = values.shift() ?? 0;
      return array;
    };
    // 2^32 % 10 = 6, so the top 6 values must be redrawn.
    expect(randomInt(10, source)).toBe(7);
    expect(values).toHaveLength(0);
  });
  it("is roughly even", () => {
    const counts = new Array<number>(10).fill(0);
    for (let i = 0; i < 50_000; i++) counts[randomInt(10)]++;
    for (const count of counts) expect(Math.abs(count - 5000)).toBeLessThan(500);
  });
});

describe("passwords", () => {
  it("contain every chosen group and nothing else", () => {
    for (let i = 0; i < 300; i++) {
      const password = generatePassword({ ...base, length: 6, excludeLookalikes: true });
      expect(password).toHaveLength(6);
      expect(password).toMatch(/[a-z]/);
      expect(password).toMatch(/[A-Z]/);
      expect(password).toMatch(/\d/);
      expect(password).toMatch(/[^a-zA-Z\d]/);
      expect(password).not.toMatch(/[Il1|O0o]/);
    }
  });
  it("handles no groups", () => {
    const none = { ...base, lower: false, upper: false, digits: false, symbols: false };
    expect(generatePassword(none)).toBe("");
    expect(passwordEntropy(none)).toBe(0);
    expect(characterSets({ ...none, symbols: true, symbolSet: "abc " })).toEqual([]);
  });
  it("cleans the symbol list", () => {
    expect(cleanSymbols("!!a1 é#~")).toBe("!#~");
  });
  it("counts possibilities exactly", () => {
    const digitsAndLower = { ...base, upper: false, symbols: false, length: 2 };
    // One digit and one letter in either order.
    expect(passwordEntropy(digitsAndLower)).toBeCloseTo(Math.log2(2 * 26 * 10), 9);
    expect(passwordEntropy({ ...digitsAndLower, digits: false, length: 100 })).toBeCloseTo(100 * Math.log2(26), 6);
  });
});

describe("passphrases", () => {
  it("follow the options", () => {
    const phrase = generatePassphrase({ words: 5, separator: "-", capitalize: true, addNumber: true });
    expect(phrase).toMatch(/^([A-Z][a-z]+\d?-){4}[A-Z][a-z]+\d?$/);
    expect(phrase.match(/\d/g)).toHaveLength(1);
    expect(generatePassphrase({ words: 3, separator: "", capitalize: false, addNumber: false })).toMatch(/^([A-Z][a-z]+){3}$/);
  });
  it("use the real list size for entropy", () => {
    expect(passphraseEntropy({ words: 4, separator: "-", capitalize: false, addNumber: false })).toBeCloseTo(
      4 * Math.log2(new Set(WORDS).size),
    );
  });
});

describe("PINs", () => {
  it("spot obvious ones", () => {
    expect(["0000", "1234", "9876"].every(isObviousPin)).toBe(true);
    expect(["1235", "1212", "9012"].some(isObviousPin)).toBe(false);
    expect(generatePin({ length: 6, skipObvious: true })).toMatch(/^\d{6}$/);
  });
  it("count what is left", () => {
    let kept = 0;
    for (let i = 0; i < 10_000; i++) if (!isObviousPin(String(i).padStart(4, "0"))) kept++;
    expect(pinEntropy({ length: 4, skipObvious: true })).toBeCloseTo(Math.log2(kept), 10);
  });
});

describe("UUIDs", () => {
  it("have the right version and variant", () => {
    expect(generateUuidV4()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
  it("v7 starts with the time and stays in order", () => {
    // Timestamp from the example in RFC 9562, appendix A.6.
    const list = generateUuidsV7(500, 0x017f22e279b0);
    expect(list[0]).toMatch(/^017f22e2-79b0-7[0-9a-f]{3}-[89ab]/);
    expect([...list].sort()).toEqual(list);
    expect(new Set(list).size).toBe(500);
  });
});

describe("strength", () => {
  it("uses plain words", () => {
    expect(rateStrength(13).label).toBe("Very weak");
    expect(rateStrength(100).label).toBe("Very strong");
    expect(guessTime(10)).toBe("less than a second");
    expect(guessTime(50)).toBe("about 2 hours");
    expect(guessTime(64)).toBe("about 3 years");
    expect(guessTime(80)).toBe("about 190,000 years");
    expect(guessTime(200)).toBe("more than a trillion years");
  });
});
