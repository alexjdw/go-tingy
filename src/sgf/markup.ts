/**
 * Editing the marks on a node: triangle (TR), square (SQ), circle (CR), cross (MA), full eye (EY), half eye (HE), ko eyes (KA, KD), out (OT) and labels (LB: a letter, a number or
 * any short text such as an emoji). A point has at most one mark or label. Pure.
 */
import { type Dims, type Point, pointList, pointToSgf } from './parser';

export type MarkKind = 'TR' | 'SQ' | 'CR' | 'MA' | 'EY' | 'HE' | 'KA' | 'KD' | 'OT';
/**
 * Our own properties, for diagrams of a situation: EY a full eye (a circle with a 1), HE a half eye (a half circle),
 * KA a ko eye where the ko is to the group's advantage, KD one where it is to its disadvantage (both for alive
 * groups), OT "out": the group can escape its confinement.
 */
export const MARK_KINDS: readonly MarkKind[] = ['TR', 'SQ', 'CR', 'MA', 'EY', 'HE', 'KA', 'KD', 'OT'];
/** The marks that stand for an eye, which an eye area (see graphics.ts) can be linked to. */
export const EYE_KINDS: readonly MarkKind[] = ['EY', 'HE', 'KA', 'KD'];

/** Most characters (what a person sees as characters: an emoji counts once) a label may have. */
export const MAX_LABEL = 24;

type Props = Record<string, string[]>;

/** A label value `pd:text` as its point and text. The text may itself contain colons. */
export function splitLabel(v: string): { pt: string; text: string } {
  const i = v.indexOf(':');
  return i < 0 ? { pt: v, text: '' } : { pt: v.slice(0, i), text: v.slice(i + 1) };
}

/** Label text made fit to save: no line breaks, trimmed, at most MAX_LABEL characters. Empty when nothing is left. */
export function cleanLabel(text: string): string {
  const chars = [...text.replace(/\s+/g, ' ').trim()]; // spreads by code point, so an emoji stays whole
  return chars.slice(0, MAX_LABEL).join('');
}

const setList = (props: Props, key: string, values: string[]) => {
  if (values.length) props[key] = values;
  else delete props[key];
};

/** Take a point out of every mark and label of the node. Returns what was on it ('LB' text excluded). */
function clearPoint(props: Props, p: Point, dims: Dims): { kind: MarkKind | 'LB' | null; text: string } {
  let found: { kind: MarkKind | 'LB' | null; text: string } = { kind: null, text: '' };
  for (const kind of MARK_KINDS) {
    const pts = pointList(props[kind], dims);
    if (!pts.some((q) => q.x === p.x && q.y === p.y)) continue;
    found = { kind, text: '' };
    // a list like `aa:cc` is written out point by point, without this one
    setList(props, kind, pts.filter((q) => !(q.x === p.x && q.y === p.y)).map(pointToSgf));
  }
  const pt = pointToSgf(p);
  const rest: string[] = [];
  for (const v of props.LB ?? []) {
    const l = splitLabel(v);
    if (l.pt === pt) found = { kind: 'LB', text: l.text };
    else rest.push(v);
  }
  setList(props, 'LB', rest);
  return found;
}

/** The mark on a point of the node, if it has one (not a label). */
export function markAt(props: Props, p: Point, dims: Dims): MarkKind | null {
  return MARK_KINDS.find((kind) => pointList(props[kind], dims).some((q) => q.x === p.x && q.y === p.y)) ?? null;
}

/** Tap with a mark tool: puts the mark on the point, replacing what was there; the same mark again takes it off. */
export function toggleMark(props: Props, kind: MarkKind, p: Point, dims: Dims): void {
  const had = clearPoint(props, p, dims);
  if (had.kind === kind) return;
  setList(props, kind, [...(props[kind] ?? []), pointToSgf(p)]);
}

/** Tap with a label tool: puts the text on the point, replacing what was there; the same text again takes it off. */
export function toggleLabel(props: Props, text: string, p: Point, dims: Dims): void {
  const clean = cleanLabel(text);
  if (!clean) return;
  const had = clearPoint(props, p, dims);
  if (had.kind === 'LB' && had.text === clean) return;
  setList(props, 'LB', [...(props.LB ?? []), `${pointToSgf(p)}:${clean}`]);
}

/** The labels of a node as text, in order. */
export const labelTexts = (props: Props): string[] => (props.LB ?? []).map((v) => splitLabel(v).text);

/** The smallest whole number from 1 that no label on the node uses yet. */
export function nextNumber(props: Props): number {
  const used = new Set(labelTexts(props));
  let n = 1;
  while (used.has(String(n))) n++;
  return n;
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** The first letter A..Z that no label on the node uses yet, or null when all 26 are used. */
export function nextLetter(props: Props): string | null {
  const used = new Set(labelTexts(props));
  return [...LETTERS].find((l) => !used.has(l)) ?? null;
}
