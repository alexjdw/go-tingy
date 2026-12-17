import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_NUDGE,
  MAX_RESIZE,
  SLATES,
  SURFACES,
  type SurfaceId,
  circlePath,
  grainPaths,
  shellPath,
  stoneLook,
  surfaceFor,
} from '../../src/core/go/look';
import { THEMES, THEME_IDS, themeFor } from '../../src/ui/palettes';

const everyPoint = Array.from({ length: 19 * 19 }, (_, i) => [i % 19, Math.floor(i / 19)] as const);

describe('how each stone differs', () => {
  it('is the same every time for a puzzle and point', () => {
    assert.deepEqual(stoneLook('puzzle', 3, 4), stoneLook('puzzle', 3, 4));
  });

  it('varies from point to point and from puzzle to puzzle', () => {
    assert.notDeepEqual(stoneLook('puzzle', 3, 4), stoneLook('puzzle', 4, 3));
    assert.notDeepEqual(stoneLook('puzzle', 3, 4), stoneLook('another', 3, 4));
    const turns = new Set(everyPoint.map(([x, y]) => stoneLook('p', x, y).turn));
    assert.ok(turns.size > 150, `grain turned many ways (${turns.size})`);
    assert.equal(
      new Set(everyPoint.map(([x, y]) => stoneLook('p', x, y).shell)).size,
      3,
      'every shell pattern is used',
    );
  });

  it('stays so close to its point that neighbours never overlap', () => {
    for (const [x, y] of everyPoint) {
      const s = stoneLook('p', x, y);
      assert.ok(Math.abs(s.dx) <= MAX_NUDGE && Math.abs(s.dy) <= MAX_NUDGE);
      assert.ok(Math.abs(s.scale - 1) <= MAX_RESIZE);
    }
    // the drawn radius is 0.47 of a cell: two of the biggest, nudged toward each other, still fit
    assert.ok(2 * 0.47 * (1 + MAX_RESIZE) + 2 * MAX_NUDGE <= 1);
  });

  /** Points along the curves of a shell path. */
  const along = (d: string) =>
    d
      .split('M')
      .slice(1)
      .flatMap((part) => {
        const [x0, y0, cx, cy, x1, y1] = part.split(/[Q ]/).map(Number);
        return Array.from({ length: 21 }, (_, i) => {
          const t = i / 20;
          return [
            (1 - t) ** 2 * x0 + 2 * t * (1 - t) * cx + t * t * x1,
            (1 - t) ** 2 * y0 + 2 * t * (1 - t) * cy + t * t * y1,
          ];
        });
      });

  it('keeps the shell lines inside the stone, wherever it is and however it is turned', () => {
    for (let v = 0; v < 3; v++) {
      for (const turn of [0, 37, 90, 211]) {
        for (const [x, y] of along(shellPath(v, 100, 500, 300, turn))) {
          assert.ok(Math.hypot(x - 500, y - 300) < 100, `shell ${v} turned ${turn} leaves the stone at ${x},${y}`);
        }
      }
    }
  });

  it('turns the shell lines about the middle of the stone', () => {
    const still = along(shellPath(0, 100));
    const quarter = along(shellPath(0, 100, 0, 0, 90));
    quarter.forEach(([x, y], i) => assert.ok(Math.hypot(x + still[i][1], y - still[i][0]) < 0.05));
  });

  it('uses every shared slate shading, all lit from the upper left', () => {
    assert.equal(new Set(everyPoint.map(([x, y]) => stoneLook('p', x, y).slate)).size, SLATES.length);
    for (const s of SLATES) assert.ok(s.x < 0.5 && s.y < 0.5);
  });

  it('draws a whole circle as a path', () => {
    assert.equal(circlePath(10, 20, 5), 'M5 20a5 5 0 1 0 10 0a5 5 0 1 0 -10 0');
  });
});

describe('boards and themes', () => {
  it('draws the same grain every time, and none on the flat board', () => {
    assert.deepEqual(grainPaths('kaya', 360, 300), grainPaths('kaya', 360, 300));
    assert.deepEqual(grainPaths('flat', 360, 300), []);
    for (const id of ['kaya', 'straight', 'walnut'] as SurfaceId[]) {
      for (const layer of grainPaths(id, 360, 300)) assert.match(layer.d, /^M[\d.]+ 0[CV]/);
    }
  });

  it('takes the theme’s board unless another is chosen', () => {
    assert.equal(surfaceFor('theme', 'walnut'), 'walnut');
    assert.equal(surfaceFor('flat', 'walnut'), 'flat');
    assert.equal(surfaceFor(undefined, 'kaya'), 'kaya');
    assert.equal(surfaceFor('marble', 'kaya'), 'kaya', 'a setting from a newer app');
  });

  it('falls back to the first theme for an unknown one', () => {
    assert.equal(themeFor(undefined), THEMES.dojo);
    assert.equal(themeFor('neon'), THEMES.dojo);
  });

  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };

  for (const id of THEME_IDS) {
    it(`${THEMES[id].name}: text is readable`, () => {
      const c = THEMES[id].colors;
      for (const on of [c.bg, c.card]) {
        for (const k of ['text', 'muted', 'highlight', 'warn'] as const) {
          assert.ok(contrast(c[k], on) >= 4.5, `${k} on ${on}: ${contrast(c[k], on).toFixed(2)}`);
        }
      }
      // button labels are large and bold
      assert.ok(contrast(c.onAccent, c.accent) >= 3, `button: ${contrast(c.onAccent, c.accent).toFixed(2)}`);
    });
  }

  it('has a real board for every theme', () => {
    for (const id of THEME_IDS) assert.ok(SURFACES[THEMES[id].surface]);
  });
});
