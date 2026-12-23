import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import { AREAS, NOT_AREAS, pickAreas } from '../../scripts/lib/testAreas';

const inAreas = (key: 'unit' | 'web') => new Set(Object.values(AREAS).flatMap((a) => a[key]));

describe('test areas', () => {
  it('cover every unit test folder', () => {
    const dirs = fs.readdirSync('tests', { withFileTypes: true }).filter((d) => d.isDirectory());
    const missing = dirs.map((d) => d.name).filter((d) => !inAreas('unit').has(d) && !NOT_AREAS.includes(d));
    assert.deepEqual(missing, [], 'add these test folders to an area in scripts/lib/testAreas.ts');
  });

  it('cover every browser test, and name only browser tests that exist', () => {
    const stems = fs
      .readdirSync('tests/web')
      .filter((f) => f.endsWith('.web.ts'))
      .map((f) => f.replace('.web.ts', ''));
    assert.deepEqual(
      stems.filter((s) => !inAreas('web').has(s)),
      [],
      'add these browser tests to an area in scripts/lib/testAreas.ts',
    );
    assert.deepEqual(
      [...inAreas('web')].filter((s) => !stems.includes(s)),
      [],
    );
  });

  it('name only unit test folders that exist', () => {
    for (const d of inAreas('unit')) assert.ok(fs.existsSync(`tests/${d}`), d);
  });

  it('reject an unknown area', () => {
    assert.throws(() => pickAreas(['nope']), /No test area/);
  });
});
