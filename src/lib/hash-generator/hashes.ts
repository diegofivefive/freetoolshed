/**
 * MD5, SHA-1 and SHA-2 that take data piece by piece, so a file of any size
 * can be hashed without loading it whole. (The browser's own crypto.subtle
 * needs all of the data at once and has no MD5.)
 */
export type HashName = "MD5" | "SHA-1" | "SHA-256" | "SHA-384" | "SHA-512";

export const HASH_NAMES: HashName[] = ["MD5", "SHA-1", "SHA-256", "SHA-384", "SHA-512"];

export interface Hasher {
  update(data: Uint8Array): Hasher;
  /** Finish and return the result. The hasher can't be used after this. */
  digest(): Uint8Array;
}

/** Collects bytes into blocks and adds the padding all these algorithms share. */
abstract class BlockHasher implements Hasher {
  private readonly block: Uint8Array;
  private readonly view: DataView;
  private used = 0;
  private total = 0;

  constructor(
    private readonly blockSize: 64 | 128,
    private readonly littleEndian: boolean,
  ) {
    this.block = new Uint8Array(blockSize);
    this.view = new DataView(this.block.buffer);
  }

  protected abstract compress(view: DataView, offset: number): void;
  protected abstract output(): Uint8Array;

  update(data: Uint8Array): this {
    this.total += data.length;
    let at = 0;
    if (this.used > 0) {
      at = Math.min(this.blockSize - this.used, data.length);
      this.block.set(data.subarray(0, at), this.used);
      this.used += at;
      if (this.used < this.blockSize) return this;
      this.compress(this.view, 0);
      this.used = 0;
    }
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    for (; at + this.blockSize <= data.length; at += this.blockSize) this.compress(view, at);
    this.block.set(data.subarray(at));
    this.used = data.length - at;
    return this;
  }

  digest(): Uint8Array {
    const { block, view, blockSize, total } = this;
    const lengthAt = blockSize - 8;
    block[this.used++] = 0x80;
    if (this.used > blockSize - blockSize / 8) {
      block.fill(0, this.used);
      this.compress(view, 0);
      this.used = 0;
    }
    block.fill(0, this.used);
    // The length is counted in bits, which passes 32 bits at 512 MB.
    const low = (total << 3) >>> 0;
    const high = Math.floor(total / 0x2000_0000);
    view.setUint32(lengthAt, this.littleEndian ? low : high, this.littleEndian);
    view.setUint32(lengthAt + 4, this.littleEndian ? high : low, this.littleEndian);
    this.compress(view, 0);
    return this.output();
  }
}

function wordsToBytes(words: ArrayLike<number>, length: number, littleEndian: boolean): Uint8Array {
  const bytes = new Uint8Array(length);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < length / 4; i++) view.setUint32(i * 4, words[i], littleEndian);
  return bytes;
}

const MD5_K = Int32Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 0x1_0000_0000) | 0);
const MD5_SHIFT = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];

class Md5 extends BlockHasher {
  private readonly state = new Int32Array([0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476]);
  private readonly words = new Int32Array(16);

  constructor() {
    super(64, true);
  }

  protected compress(view: DataView, offset: number) {
    const { state, words } = this;
    for (let i = 0; i < 16; i++) words[i] = view.getInt32(offset + i * 4, true);
    let [a, b, c, d] = state;
    for (let i = 0; i < 64; i++) {
      let f: number;
      let g: number;
      if (i < 16) {
        f = (b & c) | (~b & d);
        g = i;
      } else if (i < 32) {
        f = (d & b) | (~d & c);
        g = (5 * i + 1) & 15;
      } else if (i < 48) {
        f = b ^ c ^ d;
        g = (3 * i + 5) & 15;
      } else {
        f = c ^ (b | ~d);
        g = (7 * i) & 15;
      }
      const sum = (a + f + MD5_K[i] + words[g]) | 0;
      const shift = MD5_SHIFT[((i >> 4) << 2) | (i & 3)];
      a = d;
      d = c;
      c = b;
      b = (b + ((sum << shift) | (sum >>> (32 - shift)))) | 0;
    }
    state[0] += a;
    state[1] += b;
    state[2] += c;
    state[3] += d;
  }

  protected output() {
    return wordsToBytes(this.state, 16, true);
  }
}

class Sha1 extends BlockHasher {
  private readonly state = new Int32Array([0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0]);
  private readonly words = new Int32Array(80);

  constructor() {
    super(64, false);
  }

  protected compress(view: DataView, offset: number) {
    const { state, words: w } = this;
    for (let i = 0; i < 16; i++) w[i] = view.getInt32(offset + i * 4);
    for (let i = 16; i < 80; i++) {
      const x = w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16];
      w[i] = (x << 1) | (x >>> 31);
    }
    let [a, b, c, d, e] = state;
    for (let i = 0; i < 80; i++) {
      const f =
        i < 20
          ? ((b & c) | (~b & d)) + 0x5a827999
          : i < 40
            ? (b ^ c ^ d) + 0x6ed9eba1
            : i < 60
              ? ((b & c) | (b & d) | (c & d)) + 0x8f1bbcdc
              : (b ^ c ^ d) + 0xca62c1d6;
      const next = (((a << 5) | (a >>> 27)) + f + e + w[i]) | 0;
      e = d;
      d = c;
      c = (b << 30) | (b >>> 2);
      b = a;
      a = next;
    }
    state[0] += a;
    state[1] += b;
    state[2] += c;
    state[3] += d;
    state[4] += e;
  }

  protected output() {
    return wordsToBytes(this.state, 20, false);
  }
}

/** The SHA-2 constants are the fractions of square and cube roots of primes. */
const PRIMES = (() => {
  const primes: number[] = [];
  for (let n = 2; primes.length < 80; n++) if (primes.every((p) => n % p)) primes.push(n);
  return primes;
})();

/** First 64 bits after the point of the nth root (2 or 3) of a whole number. */
function rootFraction(value: number, root: 2 | 3): bigint {
  const target = BigInt(value) << BigInt(64 * root);
  let low = BigInt(0);
  let high = BigInt(1) << BigInt(70);
  while (high - low > BigInt(1)) {
    const middle = (low + high) >> BigInt(1);
    if (middle ** BigInt(root) <= target) low = middle;
    else high = middle;
  }
  return low & ((BigInt(1) << BigInt(64)) - BigInt(1));
}

/** Split 64-bit numbers into pairs of 32-bit words, high word first. */
function split(values: bigint[]): Int32Array {
  return Int32Array.from(
    values.flatMap((value) => [Number(value >> BigInt(32)) | 0, Number(value & BigInt(0xffffffff)) | 0]),
  );
}

const K64 = split(PRIMES.map((p) => rootFraction(p, 3)));
const K32 = Int32Array.from({ length: 64 }, (_, i) => K64[i * 2]);
const START_512 = split(PRIMES.slice(0, 8).map((p) => rootFraction(p, 2)));
const START_384 = split(PRIMES.slice(8, 16).map((p) => rootFraction(p, 2)));
const START_256 = Int32Array.from({ length: 8 }, (_, i) => START_512[i * 2]);

class Sha256 extends BlockHasher {
  private readonly state = START_256.slice();
  private readonly words = new Int32Array(64);

  constructor() {
    super(64, false);
  }

  protected compress(view: DataView, offset: number) {
    const { state, words: w } = this;
    for (let i = 0; i < 16; i++) w[i] = view.getInt32(offset + i * 4);
    for (let i = 16; i < 64; i++) {
      const x = w[i - 15];
      const y = w[i - 2];
      const s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
      const s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
      w[i] = w[i - 16] + s0 + w[i - 7] + s1;
    }
    let [a, b, c, d, e, f, g, h] = state;
    for (let i = 0; i < 64; i++) {
      const s1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const t1 = (h + s1 + ((e & f) ^ (~e & g)) + K32[i] + w[i]) | 0;
      const s0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const t2 = (s0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g;
      g = f;
      f = e;
      e = (d + t1) | 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) | 0;
    }
    state[0] += a;
    state[1] += b;
    state[2] += c;
    state[3] += d;
    state[4] += e;
    state[5] += f;
    state[6] += g;
    state[7] += h;
  }

  protected output() {
    return wordsToBytes(this.state, 32, false);
  }
}

/** SHA-512 and SHA-384. Each 64-bit number is kept as a high and a low 32-bit word. */
class Sha512 extends BlockHasher {
  private readonly state: Int32Array;
  private readonly words = new Int32Array(160);

  constructor(private readonly length: 48 | 64) {
    super(128, false);
    this.state = (length === 64 ? START_512 : START_384).slice();
  }

  protected compress(view: DataView, offset: number) {
    const { state, words: w } = this;
    for (let i = 0; i < 32; i++) w[i] = view.getInt32(offset + i * 4);
    for (let i = 32; i < 160; i += 2) {
      const xh = w[i - 30];
      const xl = w[i - 29];
      const yh = w[i - 4];
      const yl = w[i - 3];
      // Rotate right by 1 and 8, shift by 7.
      const s0h = ((xh >>> 1) | (xl << 31)) ^ ((xh >>> 8) | (xl << 24)) ^ (xh >>> 7);
      const s0l = ((xl >>> 1) | (xh << 31)) ^ ((xl >>> 8) | (xh << 24)) ^ ((xl >>> 7) | (xh << 25));
      // Rotate right by 19 and 61, shift by 6.
      const s1h = ((yh >>> 19) | (yl << 13)) ^ ((yl >>> 29) | (yh << 3)) ^ (yh >>> 6);
      const s1l = ((yl >>> 19) | (yh << 13)) ^ ((yh >>> 29) | (yl << 3)) ^ ((yl >>> 6) | (yh << 26));
      const low = (w[i - 31] >>> 0) + (s0l >>> 0) + (w[i - 13] >>> 0) + (s1l >>> 0);
      w[i + 1] = low;
      w[i] = w[i - 32] + s0h + w[i - 14] + s1h + Math.floor(low / 0x1_0000_0000);
    }
    let ah = state[0], al = state[1], bh = state[2], bl = state[3];
    let ch = state[4], cl = state[5], dh = state[6], dl = state[7];
    let eh = state[8], el = state[9], fh = state[10], fl = state[11];
    let gh = state[12], gl = state[13], hh = state[14], hl = state[15];
    for (let i = 0; i < 160; i += 2) {
      // Rotate e right by 14, 18 and 41.
      const s1h = ((eh >>> 14) | (el << 18)) ^ ((eh >>> 18) | (el << 14)) ^ ((el >>> 9) | (eh << 23));
      const s1l = ((el >>> 14) | (eh << 18)) ^ ((el >>> 18) | (eh << 14)) ^ ((eh >>> 9) | (el << 23));
      const chh = (eh & fh) ^ (~eh & gh);
      const chl = (el & fl) ^ (~el & gl);
      const t1Low = (hl >>> 0) + (s1l >>> 0) + (chl >>> 0) + (K64[i + 1] >>> 0) + (w[i + 1] >>> 0);
      const t1l = t1Low | 0;
      const t1h = (hh + s1h + chh + K64[i] + w[i] + Math.floor(t1Low / 0x1_0000_0000)) | 0;
      // Rotate a right by 28, 34 and 39.
      const s0h = ((ah >>> 28) | (al << 4)) ^ ((al >>> 2) | (ah << 30)) ^ ((al >>> 7) | (ah << 25));
      const s0l = ((al >>> 28) | (ah << 4)) ^ ((ah >>> 2) | (al << 30)) ^ ((ah >>> 7) | (al << 25));
      const majh = (ah & bh) ^ (ah & ch) ^ (bh & ch);
      const majl = (al & bl) ^ (al & cl) ^ (bl & cl);
      const t2Low = (s0l >>> 0) + (majl >>> 0);
      const t2h = s0h + majh + (t2Low > 0xffffffff ? 1 : 0);
      hh = gh; hl = gl; gh = fh; gl = fl; fh = eh; fl = el;
      const eLow = (dl >>> 0) + (t1l >>> 0);
      eh = (dh + t1h + (eLow > 0xffffffff ? 1 : 0)) | 0;
      el = eLow | 0;
      dh = ch; dl = cl; ch = bh; cl = bl; bh = ah; bl = al;
      const aLow = (t1l >>> 0) + (t2Low >>> 0);
      ah = (t1h + t2h + (aLow > 0xffffffff ? 1 : 0)) | 0;
      al = aLow | 0;
    }
    const add = (at: number, high: number, low: number) => {
      const sum = (state[at + 1] >>> 0) + (low >>> 0);
      state[at + 1] = sum;
      state[at] += high + (sum > 0xffffffff ? 1 : 0);
    };
    add(0, ah, al);
    add(2, bh, bl);
    add(4, ch, cl);
    add(6, dh, dl);
    add(8, eh, el);
    add(10, fh, fl);
    add(12, gh, gl);
    add(14, hh, hl);
  }

  protected output() {
    return wordsToBytes(this.state, this.length, false);
  }
}

export function createHasher(name: HashName): Hasher {
  switch (name) {
    case "MD5":
      return new Md5();
    case "SHA-1":
      return new Sha1();
    case "SHA-256":
      return new Sha256();
    case "SHA-384":
      return new Sha512(48);
    case "SHA-512":
      return new Sha512(64);
  }
}

/** HMAC (RFC 2104): a hash that also depends on a secret key. */
export function createHmac(name: HashName, key: Uint8Array): Hasher {
  const blockSize = name === "SHA-384" || name === "SHA-512" ? 128 : 64;
  const padded = new Uint8Array(blockSize);
  padded.set(key.length > blockSize ? createHasher(name).update(key).digest() : key);
  const inner = createHasher(name).update(padded.map((byte) => byte ^ 0x36));
  return {
    update(data) {
      inner.update(data);
      return this;
    },
    digest: () =>
      createHasher(name)
        .update(padded.map((byte) => byte ^ 0x5c))
        .update(inner.digest())
        .digest(),
  };
}
