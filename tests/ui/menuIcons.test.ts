import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { JOSEKI_STONES, MENU_ICON_PATHS } from '../../src/ui/menuIcons';

describe('menu icons', () => {
  it('every icon has something to draw', () => {
    for (const [name, paths] of Object.entries(MENU_ICON_PATHS))
      assert.ok(name === 'joseki' ? JOSEKI_STONES.length === 2 : paths.length > 0, name);
  });
  it('paths stay inside the 24 x 24 box', () => {
    for (const d of Object.values(MENU_ICON_PATHS).flat())
      for (const n of d.match(/-?\d+(\.\d+)?/g) ?? []) assert.ok(Math.abs(Number(n)) <= 24, d);
  });
});
