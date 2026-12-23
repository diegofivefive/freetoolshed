import type { Digests } from "@/lib/hash-generator/format";
import { createHasher, createHmac, type HashName } from "@/lib/hash-generator/hashes";

export interface HashRequest {
  source: Blob;
  names: HashName[];
  /** null for a plain hash. */
  key: Uint8Array | null;
}

export type HashReply = { progress: number } | { digests: Digests } | { error: string };

const CHUNK = 4 * 1024 * 1024;

self.onmessage = async (event: MessageEvent<HashRequest>) => {
  const { source, names, key } = event.data;
  const reply = (message: HashReply) => self.postMessage(message);
  try {
    const hashers = names.map((name) => (key ? createHmac(name, key) : createHasher(name)));
    for (let at = 0; at < source.size; at += CHUNK) {
      const bytes = new Uint8Array(await source.slice(at, at + CHUNK).arrayBuffer());
      for (const hasher of hashers) hasher.update(bytes);
      reply({ progress: Math.min(1, (at + CHUNK) / source.size) });
    }
    reply({ digests: Object.fromEntries(names.map((name, i) => [name, hashers[i].digest()])) });
  } catch {
    reply({ error: "The file couldn't be read. Check that it still exists and hasn't changed, then try again." });
  }
};
