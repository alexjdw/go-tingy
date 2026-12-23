/**
 * A puzzle's content hash: SHA-256 of its SGF in a canonical form, so the same puzzle written with other spacing,
 * another order of properties or another game name (GN) has the same hash. It tells identical puzzles apart from
 * different ones (duplicates on import, one stored copy of the text); it is not the puzzle's id, which stays when a
 * puzzle is edited. Pure.
 */
import { type SgfNode, parseSgf, toSgf } from './parser';

const K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98,
  0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8,
  0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819,
  0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
  0xc67178f2,
];

/** The UTF-8 bytes of a string (no TextEncoder needed). */
function utf8(text: string): number[] {
  const out: number[] = [];
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return out;
}

/** SHA-256 of a string's UTF-8 bytes, as 64 lowercase hex digits. */
export function sha256(text: string): string {
  const bytes = utf8(text);
  const bits = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  const hi = Math.floor(bits / 0x100000000);
  for (const w of [hi, bits >>> 0]) bytes.push(w >>> 24, (w >>> 16) & 255, (w >>> 8) & 255, w & 255);

  const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const w = new Array<number>(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let i = 0; i < bytes.length; i += 64) {
    for (let t = 0; t < 16; t++)
      w[t] =
        (bytes[i + 4 * t] << 24) | (bytes[i + 4 * t + 1] << 16) | (bytes[i + 4 * t + 2] << 8) | bytes[i + 4 * t + 3];
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3);
      const s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let t = 0; t < 64; t++) {
      const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + w[t]) | 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      hh = g;
      g = f;
      f = e;
      e = (d + t1) | 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, hh].forEach((v, k) => (h[k] = (h[k] + v) | 0));
  }
  return h.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}

/** Properties that say where or how an SGF was written, not what the puzzle is: left out of the hash. */
const NOT_CONTENT = new Set(['GN', 'FF', 'SO', 'GFMODE']);

/**
 * The SGF with its properties in a fixed order and without the game name, file format (FF), source (SO) and study mode (GFMODE); what two equal
 * puzzles share. So a puzzle imported from OGS, which adds FF[4] and its own address as SO, matches the same puzzle already in
 * the library.
 */
export function canonicalSgf(sgf: string): string {
  let root: SgfNode;
  try {
    root = parseSgf(sgf);
  } catch {
    return sgf.replace(/\s+/g, ''); // not readable: only the spacing is ignored
  }
  const canon = (n: SgfNode): SgfNode => {
    const props: Record<string, string[]> = {};
    for (const k of Object.keys(n.props).sort()) if (!NOT_CONTENT.has(k)) props[k] = n.props[k];
    const out: SgfNode = { props, children: [], parent: null };
    out.children = n.children.map((c) => ({ ...canon(c), parent: out }));
    return out;
  };
  return toSgf(canon(root));
}

const memo = new Map<string, string>();

/** The content hash of an SGF (remembered, so hashing a library again costs nothing). */
export function sgfHash(sgf: string): string {
  let h = memo.get(sgf);
  if (!h) {
    h = sha256(canonicalSgf(sgf));
    memo.set(sgf, h);
  }
  return h;
}

/** A problem with its `sgfHash` set to match its SGF (an edited puzzle's old hash is replaced). */
export const withHash = <T extends { sgf: string; sgfHash?: string }>(p: T): T => {
  const sgfHash_ = sgfHash(p.sgf);
  return p.sgfHash === sgfHash_ ? p : { ...p, sgfHash: sgfHash_ };
};
