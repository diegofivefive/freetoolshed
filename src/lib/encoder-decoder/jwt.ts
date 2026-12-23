import { parseJson, type JsonNode } from "@/lib/json-formatter/parse";
import { writeJson } from "@/lib/json-formatter/write";
import { base64ToText } from "./codecs";

export interface JwtTime {
  claim: "iat" | "nbf" | "exp";
  label: string;
  /** Milliseconds since 1970. */
  time: number;
}

export interface Jwt {
  header: string;
  payload: string;
  signature: string;
  algorithm: string | null;
  times: JwtTime[];
}

const LABELS: Record<JwtTime["claim"], string> = {
  iat: "Issued",
  nbf: "Not valid before",
  exp: "Expires",
};

function readPart(part: string, name: string): JsonNode & { type: "object" } {
  let node: JsonNode;
  try {
    node = parseJson(base64ToText(part)).node;
  } catch {
    throw new Error(`The ${name} isn't readable. Check that the whole token was copied.`);
  }
  if (node.type !== "object") throw new Error(`The ${name} isn't a JSON object, so this isn't a JWT.`);
  return node;
}

/** Read a token without checking its signature. */
export function decodeJwt(input: string): Jwt {
  const token = input.trim().replace(/^(?:authorization:\s*)?bearer\s+/i, "").replace(/\s+/g, "");
  const parts = token.split(".");
  if (parts.length === 5) {
    throw new Error("This token is encrypted (JWE). Its contents can't be read without the key.");
  }
  if (parts.length !== 3) {
    throw new Error(`A JWT has three parts separated by dots. This has ${parts.length}.`);
  }
  const header = readPart(parts[0], "header");
  const payload = readPart(parts[1], "payload");
  const times: JwtTime[] = [];
  for (const claim of ["iat", "nbf", "exp"] as const) {
    const value = payload.entries.findLast((entry) => entry.key === claim)?.value;
    if (value?.type === "number") times.push({ claim, label: LABELS[claim], time: Number(value.raw) * 1000 });
  }
  const algorithm = header.entries.findLast((entry) => entry.key === "alg")?.value;
  return {
    header: writeJson(header, "2"),
    payload: writeJson(payload, "2"),
    signature: parts[2],
    algorithm: algorithm?.type === "string" ? algorithm.value : null,
    times,
  };
}
