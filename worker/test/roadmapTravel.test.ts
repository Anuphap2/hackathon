import assert from 'node:assert/strict';
import test from 'node:test';
import {
  loadShownCount,
  locateStops,
  planTravel,
  saveShownCount,
  travelDurationMs
} from '../../web/src/lib/roadmap-travel.js';

function memoryStore(initial?: string) {
  let value = initial ?? null;
  return {
    getItem: () => value,
    setItem: (_key: string, next: string) => {
      value = next;
    }
  };
}

test('Roadmap travel: only when the plan advanced since it was last shown', () => {
  assert.equal(planTravel(undefined, 2, 4), null, 'first visit');
  assert.equal(planTravel(2, 2, 4), null, 'unchanged');
  assert.equal(planTravel(3, 1, 4), null, 'went backwards');
  assert.equal(planTravel(0, 0, 0), null, 'empty plan');
  assert.deepEqual(planTravel(0, 1, 4), { from: 0, to: 1 });
  assert.deepEqual(planTravel(3, 4, 4), { from: 3, to: 4 }, 'last level goes to the flag');
});

test('Roadmap travel: longer trips take longer, up to a limit', () => {
  assert.equal(travelDurationMs({ from: 0, to: 1 }), 700);
  assert.equal(travelDurationMs({ from: 0, to: 2 }), 1400);
  assert.equal(travelDurationMs({ from: 0, to: 4 }), 1800);
});

test('Roadmap travel: remembers the count per topic and survives bad storage', () => {
  const store = memoryStore();
  assert.equal(loadShownCount(store, 'finance'), undefined);
  saveShownCount(store, 'finance', 1);
  saveShownCount(store, 'sleep', 3);
  assert.equal(loadShownCount(store, 'finance'), 1);
  assert.equal(loadShownCount(store, 'sleep'), 3);
  assert.equal(loadShownCount(store, 'toString'), undefined);

  for (const bad of ['{oops', 'null', '[1]', '{"finance":"2"}', '{"finance":-1}']) {
    assert.equal(loadShownCount(memoryStore(bad), 'finance'), undefined, bad);
  }
  const blocked = {
    getItem: () => null,
    setItem: () => {
      throw new Error('blocked');
    }
  };
  assert.doesNotThrow(() => saveShownCount(blocked, 'finance', 1));
});

test('Roadmap travel: stops keep road order when the road bends back', () => {
  const samples = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 5 },
    { x: 0, y: 5 },
    { x: 0, y: 10 }
  ];
  assert.deepEqual(
    locateStops(samples, [{ x: 0, y: 0 }, { x: 11, y: 4 }, { x: 0, y: 1 }]),
    [0, 2, 3]
  );
});
