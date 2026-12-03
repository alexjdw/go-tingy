import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { pickWebFiles } from '../../scripts/lib/webFiles';

const ALL = ['collections.web.ts', 'layout.web.ts', 'appearance.web.ts', 'notes.md'];

describe('which browser tests run', () => {
  it('runs every file, the slow layout check first', () => {
    assert.deepEqual(pickWebFiles(ALL), ['layout.web.ts', 'appearance.web.ts', 'collections.web.ts']);
  });

  it('runs only the files named, however they are written', () => {
    assert.deepEqual(pickWebFiles(ALL, ['collections']), ['collections.web.ts']);
    assert.deepEqual(pickWebFiles(ALL, ['tests/web/collections.web.ts', 'layout.web']), [
      'layout.web.ts',
      'collections.web.ts',
    ]);
  });

  it('refuses a name that matches no file', () => {
    assert.throws(() => pickWebFiles(ALL, ['colections']), /No browser test/);
  });
});
