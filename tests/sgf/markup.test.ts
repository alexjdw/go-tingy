import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  EYE_KINDS,
  cleanLabel,
  markAt,
  nextLetter,
  nextNumber,
  splitLabel,
  toggleLabel,
  toggleMark,
} from '../../src/core/sgf/markup';

const DIMS = { cols: 19, rows: 19 };
const at = (x: number, y: number) => ({ x, y });

describe('marks and labels', () => {
  it('puts a mark on a point, replaces it with another, and takes it off with the same one again', () => {
    const props: Record<string, string[]> = {};
    toggleMark(props, 'TR', at(3, 3), DIMS);
    assert.deepEqual(props, { TR: ['dd'] });
    toggleMark(props, 'CR', at(3, 3), DIMS);
    assert.deepEqual(props, { CR: ['dd'] }, 'one mark per point');
    toggleMark(props, 'CR', at(4, 4), DIMS);
    toggleMark(props, 'CR', at(3, 3), DIMS);
    assert.deepEqual(props, { CR: ['ee'] });
    toggleMark(props, 'CR', at(4, 4), DIMS);
    assert.deepEqual(props, {}, 'the property goes when its last point does');
  });

  it('writes out a compressed point list when one point is taken from it', () => {
    const props: Record<string, string[]> = { MA: ['aa:ac'] };
    toggleMark(props, 'MA', at(0, 1), DIMS);
    assert.deepEqual(props, { MA: ['aa', 'ac'] });
  });

  it('a label replaces a mark and the other way round', () => {
    const props: Record<string, string[]> = {};
    toggleMark(props, 'SQ', at(2, 2), DIMS);
    toggleLabel(props, '1', at(2, 2), DIMS);
    assert.deepEqual(props, { LB: ['cc:1'] });
    toggleMark(props, 'TR', at(2, 2), DIMS);
    assert.deepEqual(props, { TR: ['cc'] });
  });

  it('the same label again takes it off; a different text replaces it', () => {
    const props: Record<string, string[]> = {};
    toggleLabel(props, 'ko', at(1, 1), DIMS);
    toggleLabel(props, 'ko', at(1, 1), DIMS);
    assert.deepEqual(props, {});
    toggleLabel(props, 'ko', at(1, 1), DIMS);
    toggleLabel(props, '😀', at(1, 1), DIMS);
    assert.deepEqual(props, { LB: ['bb:😀'] });
    toggleLabel(props, '   ', at(2, 2), DIMS);
    assert.deepEqual(props, { LB: ['bb:😀'] }, 'an empty label does nothing');
  });

  it('numbers and letters count up, skipping those in use', () => {
    const props: Record<string, string[]> = { LB: ['aa:1', 'bb:3', 'cc:A', 'dd:C'] };
    assert.equal(nextNumber(props), 2);
    assert.equal(nextLetter(props), 'B');
    assert.equal(nextNumber({}), 1);
    assert.equal(nextLetter({ LB: [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((l) => `aa:${l}`) }), null);
  });

  it('cleans label text: one line, trimmed, an emoji counts as one character, at most 24', () => {
    assert.equal(cleanLabel('  a \n b  '), 'a b');
    assert.equal(cleanLabel('1234567890'.repeat(5)), '1234567890'.repeat(5).slice(0, 24));
    assert.equal(cleanLabel('😀'.repeat(30)), '😀'.repeat(24));
    assert.equal(cleanLabel('   '), '');
  });

  it('splits a label at the first colon only', () => {
    assert.deepEqual(splitLabel('pd:a:b'), { pt: 'pd', text: 'a:b' });
    assert.deepEqual(splitLabel('pd:'), { pt: 'pd', text: '' });
  });
});

describe('eye marks', () => {
  it('a full eye (EY) and a half eye (HE) are marks: one per point, replacing and toggling like the others', () => {
    const props: Record<string, string[]> = {};
    toggleMark(props, 'EY', at(3, 3), DIMS);
    assert.deepEqual(props, { EY: ['dd'] });
    toggleMark(props, 'HE', at(3, 3), DIMS);
    assert.deepEqual(props, { HE: ['dd'] }, 'replaces the full eye');
    toggleMark(props, 'HE', at(3, 3), DIMS);
    assert.deepEqual(props, {}, 'the same mark again takes it off');
  });
});

describe('ko eyes and out', () => {
  it('KA, KD and OT are marks too; only the eye marks can have an eye area', () => {
    const props: Record<string, string[]> = {};
    toggleMark(props, 'KA', at(1, 1), DIMS);
    toggleMark(props, 'KD', at(2, 1), DIMS);
    toggleMark(props, 'OT', at(3, 1), DIMS);
    assert.deepEqual(props, { KA: ['bb'], KD: ['cb'], OT: ['db'] });
    assert.deepEqual(
      [at(1, 1), at(2, 1), at(3, 1), at(4, 1)].map((p) => markAt(props, p, DIMS)),
      ['KA', 'KD', 'OT', null],
    );
    assert.deepEqual([...EYE_KINDS], ['EY', 'HE', 'KA', 'KD']);
  });
});
