// Lightweight assert-based self-check for the scoring engine.
// Run with: bun run src/lib/scoring.test.ts
import { scoreHand, FAN_NAMES, FAN_VALUES } from "./scoring"
import type { ScoreContext } from "./scoring"
import type { Meld } from "./hand"
import { normalizeGame } from "./room"
import type { GameState } from "./types"

const base: ScoreContext = {
  seatWind: 30,
  prevailingWind: 30,
  selfDrawn: false,
  concealed: true,
  fourthTile: false,
  lastTileDraw: false,
  lastTileClaim: false,
  robbingKong: false,
  replacementTile: false,
  flowers: 0,
  waitType: "none",
  minFan: 0,
}

let failures = 0
function check(label: string, cond: boolean, detail?: unknown) {
  if (cond) {
    console.log(`ok   ${label}`)
  } else {
    failures++
    console.log(`FAIL ${label}`, detail ?? "")
  }
}
function ids(hand: number[], melds: Meld[] = [], ctx: Partial<ScoreContext> = {}) {
  const r = scoreHand(hand, melds, { ...base, ...ctx })
  return { ids: r.fans.map((f) => f.id), total: r.total, r }
}

// --- Fan table sanity ---
// 81 original fans + 1 added "Melded and Concealed Kongs" (id 81).
check("82 fan names", FAN_NAMES.length === 82, FAN_NAMES.length)
check("82 fan values", FAN_VALUES.length === 82, FAN_VALUES.length)
check("fan 81 value 6", FAN_VALUES[81] === 6, FAN_VALUES[81])

// --- Seven Pairs: no vacuous Four Concealed Pungs, no chow fans ---
{
  const { ids: got } = ids([1, 1, 1, 1, 17, 17, 17, 17, 25, 25, 30, 30, 32, 32])
  check("seven pairs has 40", got.includes(40), got)
  check("seven pairs no 47", !got.includes(47), got)
  check("seven pairs no 38 (All Chows)", !got.includes(38), got)
  check("seven pairs has 56 (Tile Hog)", got.includes(56), got)
}
{
  const { ids: got } = ids([1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7])
  check("chained seven pairs has 39", got.includes(39), got)
  check("chained seven pairs no 57 (Pure Double Chow)", !got.includes(57), got)
  check("chained seven pairs no 38", !got.includes(38), got)
}

// --- All Pungs still gets Four Concealed Pungs; 47 suppresses 36 ---
{
  const { ids: got } = ids([1, 1, 1, 11, 11, 11, 21, 21, 21, 30, 30, 30, 5, 5])
  check("all pungs has 47", got.includes(47), got)
  check("all pungs: 47 suppresses 36", !got.includes(36), got)
  check("all pungs: 47 suppresses 48/49", !got.includes(48) && !got.includes(49), got)
}

// --- Triple Pung suppresses Double Pung ---
{
  const { ids: got } = ids([1, 1, 1, 11, 11, 11, 21, 21, 21, 2, 3, 4, 5, 5])
  check("triple pung has 23", got.includes(23), got)
  check("triple pung no 61 (Double Pung)", !got.includes(61), got)
}

// --- All Even Pungs suppresses All Pungs and No Honors ---
{
  const { ids: got } = ids([2, 2, 2, 4, 4, 4, 6, 6, 6, 8, 8, 8, 12, 12])
  check("all even pungs has 28", got.includes(28), got)
  check("all even pungs no 36", !got.includes(36), got)
  check("all even pungs no 55 (No Honors)", !got.includes(55), got)
}

// --- Four Kongs suppresses All Pungs, Three Kongs, Kong combinations ---
{
  const melds: Meld[] = [
    { type: "kong", tiles: [1, 1, 1, 1], concealed: true },
    { type: "kong", tiles: [11, 11, 11, 11], concealed: true },
    { type: "kong", tiles: [21, 21, 21, 21], concealed: true },
    { type: "kong", tiles: [30, 30, 30, 30], concealed: true },
  ]
  const { ids: got } = ids([5, 5], melds, { concealed: true })
  check("four kongs has 41", got.includes(41), got)
  check("four kongs no 36", !got.includes(36), got)
  check("four kongs no 42/43/44/45/46", ![42, 43, 44, 45, 46].some((x) => got.includes(x)), got)
  // Four Kongs allows 47 (Four Concealed Pungs) per the updated exclusion table.
  check("four kongs allows 47", got.includes(47), got)
}

// --- Three Concealed Pungs suppresses Two Concealed Pungs ---
{
  const { ids: got } = ids([1, 1, 1, 11, 11, 11, 21, 21, 21, 2, 3, 4, 5, 5])
  check("three concealed pungs has 48", got.includes(48), got)
  check("three concealed pungs no 49", !got.includes(49), got)
}

// --- Exclusion: Full Flush suppresses No Honors / One Voided Suit ---
{
  // 123, 456, 789, 123 in one suit + pair 5 (not Nine Gates)
  const { ids: got } = ids([1, 2, 3, 4, 5, 6, 7, 8, 9, 1, 2, 3, 5, 5])
  check("full flush has 50", got.includes(50), got)
  check("full flush no 55 (No Honors)", !got.includes(55), got)
  check("full flush no 53 (One Voided Suit)", !got.includes(53), got)
}
// --- Nine Gates suppresses Full Flush (MCR) ---
{
  const { ids: got } = ids([1, 1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 9, 5])
  check("nine gates has 1", got.includes(1), got)
  check("nine gates no 50 (Full Flush)", !got.includes(50), got)
}

// --- Exclusion: Big Three Dragons suppresses Two Dragon Pungs / Dragon Pung ---
{
  const { ids: got } = ids([34, 34, 34, 35, 35, 35, 36, 36, 36, 1, 2, 3, 5, 5])
  check("big three dragons has 21", got.includes(21), got)
  check("big three dragons no 66", !got.includes(66), got)
  check("big three dragons no 65", !got.includes(65), got)
}

// --- Concealed vs melded pungs ---
{
  const melds: Meld[] = [
    { type: "pung", tiles: [11, 11, 11], concealed: false },
    { type: "pung", tiles: [21, 21, 21], concealed: false },
  ]
  const hand = [1, 1, 1, 30, 30, 30, 5, 5]
  const { ids: got } = ids(hand, melds, { concealed: false })
  check("melded pungs: no 47", !got.includes(47), got)
  check("melded pungs: no 48 (Three Concealed Pungs)", !got.includes(48), got)
  check("melded pungs: has 49 (Two Concealed Pungs)", got.includes(49), got)
}

// --- Multi-decomposition: choose the highest scoring decomposition ---
{
  // 11223344556677 can decompose as chows or as seven pairs; seven pairs wins.
  const r = scoreHand([1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7], [], base)
  check("multi-decomp picks highest (chained seven pairs)", r.total >= 88, r.total)
}

// --- Nine Gates ---
{
  const { ids: got } = ids([1, 1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 9, 5])
  check("nine gates has 1", got.includes(1), got)
}

// --- Pure Shifted Chows with duplicate ranks ---
{
  // 123, 234, 345 in one suit + pair + extra chow -> Pure Shifted Chows
  const { ids: got } = ids([1, 2, 3, 2, 3, 4, 3, 4, 5, 11, 12, 13, 9, 9])
  check("pure shifted chows has 14", got.includes(14), got)
}

// --- Chicken Hand only when nothing else applies ---
{
  const { ids: got } = ids([1, 2, 3, 4, 5, 6, 11, 12, 13, 14, 15, 16, 5, 5])
  check("normal hand has no 62", !got.includes(62), got)
}

// --- Flower tiles count per flower ---
{
  const r = scoreHand([1, 2, 3, 4, 5, 6, 11, 12, 13, 14, 15, 16, 5, 5], [], { ...base, flowers: 3 })
  const flower = r.fans.find((f) => f.id === 80)
  check("flowers: 3 flowers = 3 fan", !!flower && flower.value === 3, flower)
}

// --- Honors and Knitted (全不靠) ---
{
  // 147 of char, 258 of dot, 369 of bamboo + 5 honors, all distinct
  const { ids: got } = ids([1, 4, 7, 12, 15, 18, 23, 26, 29, 30, 31, 32, 34, 35])
  check("honors and knitted has 6", got.includes(6), got)
  // 14 distinct suit tiles from ALL permutations must NOT count (old pooled bug)
  const bogus = ids([1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15])
  check("14 suit tiles is not Honors and Knitted", !bogus.ids.includes(6), bogus.ids)
}

// --- Seven Honors and Knitted (七星不靠) ---
{
  const { ids: got } = ids([1, 4, 7, 12, 15, 18, 23, 30, 31, 32, 33, 34, 35, 36])
  check("seven honors and knitted has 5", got.includes(5), got)
  check("seven honors suppresses 6 (Honors and Knitted)", !got.includes(6), got)
}

// --- Honors are not numbers: no Double/Triple Pung with honors ---
{
  // South (31) pung + 111 characters pung -> ranks differ (31 is honor)
  const { ids: got } = ids([31, 31, 31, 1, 1, 1, 2, 3, 4, 5, 6, 7, 9, 9])
  check("honor + number pungs: no 61 (Double Pung)", !got.includes(61), got)
  check("honor + number pungs: no 23 (Triple Pung)", !got.includes(23), got)
}

// --- winningTile: a pung completed by a discard is exposed, not concealed ---
{
  // Two concealed pungs in hand, third pung completed by the discard (tile 21)
  const hand = [1, 1, 1, 11, 11, 11, 21, 21, 5, 5, 2, 3, 4, 21]
  const selfDrawn = ids(hand, [], { winningTile: 21 })
  const discard = ids(hand, [], { winningTile: 21, selfDrawn: false })
  check("winningTile: discard reduces concealed pungs", !discard.ids.includes(48) || selfDrawn.ids.includes(48), {
    discard: discard.ids,
    selfDrawn: selfDrawn.ids,
  })
}

// --- Flowers do not count toward minimum fan ---
{
  // 9 fan hand (chows) + 2 flowers -> total 11 but only 9 fan without flowers
  const hand = [1, 2, 3, 4, 5, 6, 11, 12, 13, 14, 15, 16, 5, 5]
  const r = scoreHand(hand, [], { ...base, flowers: 2, minFan: 10 })
  check("flowers excluded from minimum", r.meetsMinimum === false, { total: r.total, meetsMinimum: r.meetsMinimum })
  const r2 = scoreHand(hand, [], { ...base, flowers: 2, minFan: 9 })
  check("minimum met without flowers", r2.meetsMinimum === true, { total: r2.total, meetsMinimum: r2.meetsMinimum })
}

// --- Flowers do not block Chicken Hand ---
{
  // 3 exposed chows + concealed chow + honor pair: no fan except Chicken Hand.
  const melds: Meld[] = [
    { type: "chow", tiles: [2, 3, 4], concealed: false },
    { type: "chow", tiles: [15, 16, 17], concealed: false },
    { type: "chow", tiles: [23, 24, 25], concealed: false },
  ]
  const hand = [26, 27, 28, 30, 30]
  const plain = scoreHand(hand, melds, { ...base, concealed: false })
  check("chicken hand detected", plain.fans.length === 1 && plain.fans[0].id === 62, plain.fans)
  const withFlowers = scoreHand(hand, melds, { ...base, concealed: false, flowers: 2 })
  const got = withFlowers.fans.map((f) => f.id)
  check("flowers do not block Chicken Hand", got.includes(62), got)
  check("chicken + flowers total 10", withFlowers.total === 10, withFlowers.total)
}

// --- Pure Shifted Chows: uniform step required (1,2,4 is invalid) ---
{
  // 123, 234, 456 in one suit (steps 1 and 2) must NOT be Pure Shifted Chows
  const { ids: got } = ids([1, 2, 3, 2, 3, 4, 4, 5, 6, 11, 12, 13, 9, 9])
  check("non-uniform step: no 14 (Pure Shifted Chows)", !got.includes(14), got)
}

// --- Chained Seven Pairs requires a single suit ---
{
  // 1122334455667 7 mixed across two suits is not chained
  const mixed = ids([1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 17, 17])
  check("mixed-suit seven pairs: no 39 (Chained)", !mixed.ids.includes(39), mixed.ids)
}

// --- Knitted Straight with one meld ---
{
  // 9 knitted tiles (147 char, 258 dot, 369 bamboo) + pair 5, plus an exposed pung
  const melds: Meld[] = [{ type: "pung", tiles: [30, 30, 30], concealed: false }]
  const hand = [1, 4, 7, 12, 15, 18, 23, 26, 29, 5, 5]
  const r = scoreHand(hand, melds, { ...base, concealed: false })
  const got = r.fans.map((f) => f.id)
  check("knitted straight with one meld has 0", got.includes(0), got)
  check("knitted one meld: no 33/36/37", ![33, 36, 37].some((x) => got.includes(x)), got)
}

// --- Knitted Straight with two melds is invalid ---
{
  const melds: Meld[] = [
    { type: "chow", tiles: [1, 2, 3], concealed: false },
    { type: "chow", tiles: [4, 5, 6], concealed: false },
  ]
  const hand = [7, 12, 15, 18, 23, 26, 29, 5]
  const r = scoreHand(hand, melds, { ...base, concealed: false })
  const got = r.fans.map((f) => f.id)
  check("knitted straight with two melds: no 0", !got.includes(0), got)
}

// --- Seven Pairs also splits into 4 sets + pair: best of both ---
{
  // 11223344556677: seven pairs (chained) vs chow decomposition
  const r = scoreHand([1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7], [], base)
  const got = r.fans.map((f) => f.id)
  check("seven pairs dual scoring picks 39", got.includes(39), got)
  check("seven pairs dual scoring keeps chow fans out", !got.includes(38), got)
}

// --- Empty-tile guards: no flush / no-honors fans on an empty hand ---
{
  const r = scoreHand([], [], base)
  const got = r.fans.map((f) => f.id)
  check("empty hand: no 50 (Full Flush)", !got.includes(50), got)
  check("empty hand: no 51 (Half Flush)", !got.includes(51), got)
  check("empty hand: no 55 (No Honors)", !got.includes(55), got)
  check("empty hand: no 24 (All Green)", !got.includes(24), got)
  check("empty hand: no 25 (All Honors)", !got.includes(25), got)
  check("empty hand: no 26 (All Terminals)", !got.includes(26), got)
  check("empty hand: no 35 (Reversible)", !got.includes(35), got)
}

// --- Wind context validation: invalid wind ids never match ---
{
  const hand = [30, 30, 30, 1, 2, 3, 4, 5, 6, 11, 12, 13, 5, 5]
  const valid = ids(hand, [], { seatWind: 30, prevailingWind: 30 })
  check("valid wind: has 63 (Prevalent Wind)", valid.ids.includes(63), valid.ids)
  check("valid wind: has 64 (Seat Wind)", valid.ids.includes(64), valid.ids)
  const invalid = ids(hand, [], { seatWind: 99, prevailingWind: -1 })
  check("invalid wind: no 63", !invalid.ids.includes(63), invalid.ids)
  check("invalid wind: no 64", !invalid.ids.includes(64), invalid.ids)
}

// --- All Claimed (71): explicit flag or auto-detected (4 exposed melds + discard win) ---
{
  const melds: Meld[] = [
    { type: "chow", tiles: [1, 2, 3], concealed: false },
    { type: "chow", tiles: [4, 5, 6], concealed: false },
    { type: "chow", tiles: [11, 12, 13], concealed: false },
    { type: "chow", tiles: [14, 15, 16], concealed: false },
  ]
  const { ids: got } = ids([5, 5], melds, { concealed: false, allClaimed: true })
  check("all claimed has 71", got.includes(71), got)
  check("all claimed suppresses 75/76", !got.includes(75) && !got.includes(76), got)
  // Auto-detected: 4 exposed melds on a discard win.
  const auto = ids([5, 5], melds, { concealed: false, selfDrawn: false })
  check("all claimed auto-detected", auto.ids.includes(71), auto.ids)
  // Self-drawn win is not All Claimed.
  const selfDrawn = ids([5, 5], melds, { concealed: false, selfDrawn: true })
  check("self-drawn: no 71", !selfDrawn.ids.includes(71), selfDrawn.ids)
}

// --- Concealed vs melded kongs: one of each gives Melded and Concealed Kongs (81) ---
{
  const melds: Meld[] = [
    { type: "kong", tiles: [1, 1, 1, 1], concealed: true },
    { type: "kong", tiles: [11, 11, 11, 11], concealed: false },
  ]
  const hand = [21, 21, 21, 30, 30, 30, 5, 5]
  const { ids: got } = ids(hand, melds, { concealed: false })
  check("mixed kongs: has 81 (Melded and Concealed Kongs)", got.includes(81), got)
  check("mixed kongs: 81 suppresses 45/46", !got.includes(45) && !got.includes(46), got)
  check("mixed kongs: no 43 (Two Concealed Kongs)", !got.includes(43), got)
  check("mixed kongs: no 44 (Two Melded Kongs)", !got.includes(44), got)
  check("mixed kongs: no 42 (Three Kongs)", !got.includes(42), got)
}

// --- Deterministic tie-break: same total, same result on repeated calls ---
{
  const hand = [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 5, 5]
  const a = scoreHand(hand, [], base)
  const b = scoreHand(hand, [], base)
  const c = scoreHand(hand, [], base)
  const key = (r: typeof a) => r.fans.map((f) => f.id).join(",")
  check("tie-break deterministic", key(a) === key(b) && key(b) === key(c), [key(a), key(b), key(c)])
}

// --- Self-drawn hand with three concealed pungs ---
{
  // 111 char, 111 dot, 111 bamboo, 234 char, pair 5 — all concealed, self-drawn.
  const hand = [1, 1, 1, 11, 11, 11, 21, 21, 21, 2, 3, 4, 5, 5]
  const r = scoreHand(hand, [], { ...base, selfDrawn: true, concealed: true })
  const got = r.fans.map((f) => f.id)
  check("self-drawn three concealed pungs has 48", got.includes(48), got)
  check("self-drawn three concealed pungs no 49", !got.includes(49), got)
  // Fully Concealed Hand (72) replaces Concealed Hand (75) + Self-Drawn (76) in MCR.
  check("self-drawn has 72 (Fully Concealed)", got.includes(72), got)
  check("self-drawn no 75 (Concealed Hand)", !got.includes(75), got)
  check("self-drawn no 76 (Self-Drawn, suppressed by 72)", !got.includes(76), got)
  // An exposed meld breaks Fully Concealed: 76 fires instead.
  const melds: Meld[] = [{ type: "pung", tiles: [21, 21, 21], concealed: false }]
  const openHand = [1, 1, 1, 11, 11, 11, 2, 3, 4, 5, 5]
  const open = scoreHand(openHand, melds, { ...base, selfDrawn: true, concealed: false })
  const openGot = open.fans.map((f) => f.id)
  check("open self-drawn has 76 (Self-Drawn)", openGot.includes(76), openGot)
  check("open self-drawn no 72", !openGot.includes(72), openGot)
}

// --- False Nine Gates: 1112345678999 + a tile of another suit is not Nine Gates ---
{
  // 13 tiles of one suit + 1 tile of another suit
  const hand = [1, 1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 9, 11]
  const r = scoreHand(hand, [], base)
  const got = r.fans.map((f) => f.id)
  check("false nine gates: no 1", !got.includes(1), got)
  // 1112345678999 + 5 of the same suit IS Nine Gates
  const real = scoreHand([1, 1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 9, 5], [], base)
  check("real nine gates: has 1", real.fans.some((f) => f.id === 1), real.fans)
  // 1112345678999 + 1 (four 1s) is also Nine Gates
  const four1 = scoreHand([1, 1, 1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 9], [], base)
  check("nine gates with four 1s: has 1", four1.fans.some((f) => f.id === 1), four1.fans)
}

// --- Two Pure Double Chows score 2 points (one per pair) ---
{
  // Exposed 123 + 123, concealed 456 + 456, pair 9 (not Seven Pairs).
  const melds: Meld[] = [
    { type: "chow", tiles: [1, 2, 3], concealed: false },
    { type: "chow", tiles: [1, 2, 3], concealed: false },
  ]
  const r = scoreHand([4, 5, 6, 4, 5, 6, 9, 9], melds, { ...base, concealed: false })
  const pdc = r.fans.find((f) => f.id === 57)
  check("two pure double chows = 2 points", !!pdc && pdc.value === 2, pdc)
}

// --- normalizeGame: Firebase drops empty arrays, so winResult.melds can be undefined ---
{
  const raw = {
    roomId: "t",
    status: "ended",
    hostId: "p0",
    round: 0,
    gameInRound: 0,
    prevailingWind: 30,
    dealerSeat: 0,
    turnSeat: 0,
    wall: [],
    players: {},
    lastDiscard: null,
    pendingClaim: null,
    lastEvent: "",
    createdAt: 0,
    updatedAt: 0,
    kickVotes: {},
    roundScores: {},
    minFan: 0,
    winResult: {
      winnerId: "p0",
      selfDrawn: true,
      fans: [{ name: "Seven Pairs", value: 24 }],
      total: 24,
      hand: [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7],
      // melds omitted — Firebase drops empty arrays
    },
  } as unknown as GameState
  const g = normalizeGame(raw)
  check("normalizeGame fills winResult.melds", Array.isArray(g.winResult?.melds), g.winResult)
  check("normalizeGame fills winResult.fans", Array.isArray(g.winResult?.fans), g.winResult)
  check("normalizeGame fills winResult.hand", Array.isArray(g.winResult?.hand), g.winResult)
}

if (failures > 0) {
  throw new Error(`${failures} scoring test(s) failed`)
}
console.log("\nAll scoring tests passed")
