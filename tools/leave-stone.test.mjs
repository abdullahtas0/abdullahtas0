import assert from 'node:assert/strict';
import test from 'node:test';
import { add, draw, shape, still } from './leave-stone.mjs';

const issue = (number, id, login, title = 'Leave a stone', type = 'User') => ({ number, title, user: { id, login, type } });
const slots = [{ x: 10, y: 20, w: 30, z: 1 }, { x: 50, y: 60, w: 30, z: 0 }, { x: 90, y: 90, w: 30, z: 2 }];
const svg = '<svg><g id="visitors"><!--visitors--><!--/visitors--></g><g id="next" transform="translate(10 20)"/></svg>';

test('a username always gives the same stone', () => {
  assert.deepEqual(shape('Octocat'), shape('octocat'));
  assert.notDeepEqual(shape('octocat'), shape('hubot'));
});

test('one stone per person, oldest issue first, everything else ignored', () => {
  const { stones, replies } = add([], [
    issue(4, 1, 'a'), issue(3, 2, 'b'), issue(5, 1, 'a'),
    issue(6, 3, 'c', 'A bug'), issue(7, 4, 'x[bot]', 'Leave a stone', 'Bot'),
    { ...issue(8, 5, 'd'), pull_request: {} },
  ]);
  assert.deepEqual(stones.map((s) => s.login), ['b', 'a']);
  assert.deepEqual(replies.map((x) => x.number), [3, 4, 5]);
  assert.match(replies[2].body, /already have a stone here: number 2/);
});

test('a rerun after a failed reply adds nothing and answers the same', () => {
  const first = add([], [issue(3, 2, 'b')]);
  const again = add(first.stones, [issue(3, 2, 'b')]);
  assert.deepEqual(again, first);
});

test('drawing is repeatable and moves the empty place on', () => {
  const stones = [{ id: 1, login: 'a' }, { id: 2, login: 'b' }];
  const once = draw(svg, stones, slots, () => 'AAAA');
  assert.equal(draw(once, stones, slots, () => 'AAAA'), once);
  assert.equal(once.match(/<use /g).length, 2);
  assert.match(once, /id="next" transform="translate\(90 90\)"/);
  assert.equal(draw(once, [], slots, () => ''), svg);
});

test('a full pile keeps accepting stones', () => {
  const many = Array.from({ length: 7 }, (_, i) => ({ id: i, login: `u${i}` }));
  assert.equal(draw(svg, many, slots, () => 'AAAA').match(/<use /g).length, 7);
});

test('the still copy never animates', () => {
  const rule = '*{animation:none!important}';
  assert.equal(still(`<style>a{}@media(prefers-reduced-motion:reduce){${rule}}</style>`), `<style>a{}${rule}</style>`);
  assert.throws(() => still('<style></style>'));
});
