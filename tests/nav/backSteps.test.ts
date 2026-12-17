import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { addBackStep, takeBackStep } from '../../src/domain/nav/backSteps';

describe('back steps inside a screen', () => {
  it('are closed last first, and only while they are open', () => {
    assert.equal(takeBackStep(), false);
    const closed: string[] = [];
    const removeA = addBackStep(() => closed.push('a'));
    const removeB = addBackStep(() => closed.push('b'));
    assert.equal(takeBackStep(), true);
    removeB();
    assert.equal(takeBackStep(), true);
    removeA();
    removeA();
    assert.equal(takeBackStep(), false);
    assert.deepEqual(closed, ['b', 'a']);
  });
});
