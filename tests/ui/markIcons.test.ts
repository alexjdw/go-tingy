import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MARK_PATHS, type MarkKind, markColors, markSvg } from '../../src/ui/markIcons';
import { THEME_IDS, THEMES } from '../../src/ui/palettes';

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe('mark icons', () => {
  for (const id of THEME_IDS) {
    for (const kind of ['check', 'cross'] as MarkKind[]) {
      it(`${kind} reads on ${id}`, () => {
        const c = markColors(id, kind);
        assert.ok(ratio(c.ink, THEMES[id].colors.card) >= 3, 'ink on the card');
        assert.ok(ratio(c.onFill, c.fill) >= 4.5, 'mark on its disc');
      });
    }
  }
  it('makes a standalone svg for every theme', () => {
    for (const id of THEME_IDS)
      for (const kind of ['check', 'cross'] as MarkKind[]) {
        assert.ok(markSvg(id, kind, true).includes(MARK_PATHS[kind]));
        assert.ok(markSvg(id, kind, false).startsWith('<svg'));
      }
  });
});
