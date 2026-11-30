import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { familyFor } from '../../src/ui/fontFamily';

const walk = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : p.endsWith('.tsx') ? [p] : [];
  });

describe('the app font', () => {
  it('picks a family for each weight, normal text being Medium', () => {
    assert.equal(familyFor(undefined), 'Nunito_500Medium');
    assert.equal(familyFor('normal'), 'Nunito_500Medium');
    assert.equal(familyFor('400'), 'Nunito_500Medium');
    assert.equal(familyFor('600'), 'Nunito_600SemiBold');
    assert.equal(familyFor('bold'), 'Nunito_700Bold');
    assert.equal(familyFor('700'), 'Nunito_700Bold');
    assert.equal(familyFor('800'), 'Nunito_800ExtraBold');
    assert.equal(familyFor('900'), 'Nunito_800ExtraBold');
    assert.equal(familyFor(700), 'Nunito_700Bold');
  });

  it('every screen takes Text and TextInput from AppText, so none is left in the system font', () => {
    const bad = walk('src')
      .filter((f) => !f.endsWith('AppText.tsx'))
      .filter((f) => /import \{[^}]*\b(Text|TextInput)\b[^}]*\} from 'react-native'/.test(fs.readFileSync(f, 'utf8')));
    assert.deepEqual(bad, []);
  });
});
