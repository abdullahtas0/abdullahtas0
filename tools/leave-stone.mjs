// Puts a stone on the pile for everyone who opened a "Leave a stone" issue.
//   node tools/leave-stone.mjs add <issues.json> <replies.json>   add new visitors, redraw, write replies
//   node tools/leave-stone.mjs draw                               redraw from stones.json
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.env.STONES_DIR ?? 'assets/stones';
const VISITORS = join(ROOT, 'visitors');
const LIST = join(VISITORS, 'stones.json');
const TITLE = 'leave a stone';
const SPRITES = 36;
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const loadStones = () => (existsSync(LIST) ? json(LIST) : []);

// The same username always gives the same stone.
export function shape(login) {
  const h = createHash('sha256').update(login.toLowerCase()).digest();
  return {
    sprite: `s${String((h.readUInt16BE(0) % SPRITES) + 1).padStart(2, '0')}`,
    scale: 0.88 + (h[2] / 255) * 0.24,
    tilt: -6 + (h[3] / 255) * 12,
  };
}

export function add(stones, issues) {
  const next = [...stones];
  const replies = [];
  const asked = issues
    .filter((i) => !i.pull_request && i.user?.type === 'User' && i.title.trim().toLowerCase() === TITLE)
    .sort((a, b) => a.number - b.number);
  for (const { number, user } of asked) {
    const before = next.findIndex((s) => s.id === user.id);
    if (before >= 0) {
      // An issue seen again after a failed reply still gets its first answer.
      const fresh = next[before].issue === number;
      replies.push({ number, body: fresh ? welcome(before + 1) : `You already have a stone here: number ${before + 1}. One per person.` });
      continue;
    }
    next.push({ id: user.id, login: user.login, issue: number });
    replies.push({ number, body: welcome(next.length) });
  }
  return { stones: next, replies };
}

const welcome = (n) =>
  `Your stone is on the pile. It is visitor stone number ${n}.\n\nIt can take a few minutes to show up: https://github.com/abdullahtas0`;

const r = (n) => Number(n.toFixed(2));

export function draw(svg, stones, slots, readSprite) {
  const placed = stones.map((s, i) => ({ ...shape(s.login), ...slots[i % slots.length], i }));
  const used = [...new Set(placed.map((p) => p.sprite))].sort();
  const defs = used
    .map((id) => `<symbol id="v-${id}" viewBox="0 0 100 100"><image width="100" height="100" href="data:image/webp;base64,${readSprite(id)}"/></symbol>`)
    .join('');
  const uses = placed
    .sort((a, b) => (a.z ?? 0) - (b.z ?? 0) || a.i - b.i)
    .map(({ sprite, x, y, w, scale, tilt }) => {
      const size = r(w * scale);
      return `<use href="#v-${sprite}" x="${r(x - size / 2)}" y="${r(y - size / 2)}" width="${size}" height="${size}" transform="rotate(${r(tilt)} ${r(x)} ${r(y)})"/>`;
    })
    .join('');
  const empty = slots[stones.length % slots.length];
  const swap = (text, pattern, value) => {
    if (!pattern.test(text)) throw new Error(`marker not found: ${pattern}`);
    return text.replace(pattern, value);
  };
  const out = swap(svg, /<!--visitors-->[\s\S]*?<!--\/visitors-->/, () => `<!--visitors-->${defs && `<defs>${defs}</defs>`}${uses}<!--/visitors-->`);
  return swap(out, /(<g id="next"[^>]*\btransform=")[^"]*"/, (_, head) => `${head}translate(${r(empty.x)} ${r(empty.y)})"`);
}

// Browsers do not pass "reduce motion" on to an SVG inside <img>, so the README picks a still copy.
export function still(svg) {
  const rule = /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{(\*\{animation:none!important\})\}/;
  if (!rule.test(svg)) throw new Error('reduced motion rule not found');
  return svg.replace(rule, '$1');
}

function redraw(stones) {
  const slots = json(join(VISITORS, 'slots.json'));
  const readSprite = (id) => readFileSync(join(VISITORS, `${id}.webp`)).toString('base64');
  for (const [file, set] of [['hero.svg', slots.desktop], ['hero-phone.svg', slots.phone]]) {
    const path = join(ROOT, file);
    const svg = draw(readFileSync(path, 'utf8'), stones, set, readSprite);
    writeFileSync(path, svg);
    writeFileSync(path.replace('.svg', '-still.svg'), still(svg));
  }
}

const [mode, issuesPath, repliesPath] = process.argv.slice(2);
if (mode === 'add') {
  const { stones, replies } = add(loadStones(), json(issuesPath));
  writeFileSync(LIST, `${JSON.stringify(stones, null, 1)}\n`);
  redraw(stones);
  writeFileSync(repliesPath, JSON.stringify(replies));
  console.log(`${replies.length} issue(s), ${stones.length} stone(s) on the pile`);
} else if (mode === 'draw') {
  redraw(loadStones());
}
