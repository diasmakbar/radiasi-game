// Lightweight assert-based self-check for the bot.
// Run with: bun run src/lib/newbot.test.ts
import { Bot, shanten, type View } from './newbot';

let failures = 0;
function check(label: string, cond: boolean, detail?: unknown) {
  if (cond) console.log(`ok   ${label}`);
  else {
    failures++;
    console.log(`FAIL ${label}`, detail ?? '');
  }
}

const complete = [0, 1, 2, 3, 4, 5, 9, 10, 11, 18, 19, 20, 27, 27];
check('complete hand', shanten(complete) === -1, shanten(complete));
check('waiting hand', shanten(complete.slice(0, 13)) === 0, shanten(complete.slice(0, 13)));
check('seven pairs', shanten([0, 0, 0, 0, 2, 2, 4, 4, 6, 6, 8, 8, 27, 27]) === -1);
check('thirteen orphans', shanten([0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33, 33]) === -1);

// Knitted Straight: 147 / 258 / 369 + one meld + pair.
const knitted = [0, 3, 6, 10, 13, 16, 20, 23, 26, 0, 1, 2, 27, 27];
check('knitted straight complete', shanten(knitted) === -1, shanten(knitted));
check('knitted straight waiting', shanten(knitted.slice(0, 13)) === 0, shanten(knitted.slice(0, 13)));
// Honors and Knitted: 14 distinct tiles from one knitted set + the 7 honors.
check('honors and knitted', shanten([0, 3, 6, 10, 13, 16, 20, 23, 26, 27, 28, 29, 30, 31]) === -1);
// Seven Honors and Knitted: all 7 honors + 7 knitted tiles.
check('seven honors and knitted', shanten([0, 3, 6, 10, 13, 16, 20, 27, 28, 29, 30, 31, 32, 33]) === -1);

const view: View = { hand: [0, 1, 2, 3, 4, 5, 9, 10, 11, 18, 19, 27, 27, 33], melds: [], seen: [] };
for (const level of ['medium', 'hard'] as const) {
  check(`${level} discards 33`, new Bot({ level }).chooseDiscard(view) === 33);
}

const win: View = { hand: complete, melds: [], seen: [] };
check('easy wins', new Bot({ level: 'easy' }).shouldWin(win, 27, true));
check('minFan rejects 7', !new Bot({ level: 'easy', minFan: 8, scorer: () => 7 }).shouldWin(win, 27, true));
check('minFan accepts 8', new Bot({ level: 'easy', minFan: 8, scorer: () => 8 }).shouldWin(win, 27, true));
let threw = false;
try {
  new Bot({ level: 'easy', minFan: 8 });
} catch {
  threw = true;
}
check('scorer required when minFan > 0', threw);

const pairs: View = { hand: [31, 31, 0, 1, 2, 9, 10, 11, 18, 19, 5, 14, 29], melds: [], seen: [31] };
check('medium claims pung', new Bot({ level: 'medium' }).chooseClaim(pairs, 31, [{ type: 'pung', use: [31, 31] }])?.type === 'pung');

// A claim into a waiting hand that cannot reach minFan is rejected at every level.
const deadWait: View = { hand: [31, 31, 0, 1, 2, 9, 10, 11, 18, 19, 20, 5], melds: [], seen: [] };
for (const level of ['easy', 'medium', 'hard'] as const) {
  check(
    `${level} rejects dead wait`,
    new Bot({ level, minFan: 8, scorer: () => 0 }).chooseClaim(deadWait, 31, [{ type: 'pung', use: [31, 31] }]) === null,
  );
}

// Kong is accepted when it does not worsen shanten.
const kongHand: View = { hand: [31, 31, 31, 0, 1, 2, 9, 10, 11, 18, 19, 20, 5], melds: [], seen: [] };
check('medium claims kong', new Bot({ level: 'medium' }).chooseClaim(kongHand, 31, [{ type: 'kong', use: [31, 31, 31] }])?.type === 'kong');

if (failures > 0) {
  throw new Error(`${failures} test(s) failed`);
}
console.log('all tests passed');
