import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { OgsError, fetchPuzzle } from '../../src/ogs/api';

const reply =
  (body: string, status = 200) =>
  async () =>
    new Response(body, { status });

describe('OGS errors a player can meet', () => {
  it('no internet is "Could not reach OGS", with the network error kept for the report', async () => {
    const offline = async () => {
      throw new TypeError('Network request failed');
    };
    await assert.rejects(fetchPuzzle(offline, 1), (e: unknown) => {
      assert.ok(e instanceof OgsError);
      assert.match(e.message, /Could not reach OGS/);
      assert.match(String((e.cause as Error).message), /Network request failed/);
      return true;
    });
  });

  it('an answer that is not JSON is an OgsError, not a raw SyntaxError', async () => {
    await assert.rejects(fetchPuzzle(reply('<html>Bad gateway</html>'), 1), (e: unknown) => {
      assert.ok(e instanceof OgsError);
      assert.match(e.message, /could not read/);
      return true;
    });
  });
});
