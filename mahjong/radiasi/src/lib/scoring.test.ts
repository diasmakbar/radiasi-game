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
  lastTile: false,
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
check("81 fan names", FAN_NAMES.length === 81, FAN_NAMES.length)
check("81 fan values", FAN_VALUES.length === 81, FAN_VALUES.length)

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

// --- All Pungs still gets Four Concealed Pungs ---
{
  const { ids: got } = ids([1, 1, 1, 11, 11, 11, 21, 21, 21, 30, 30, 30, 5, 5])
  check("all pungs has 47", got.includes(47), got)
  check("all pungs has 36", got.includes(36), got)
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
}

// --- Seven Honors and Knitted (七星不靠) ---
{
  const { ids: got } = ids([1, 4, 7, 12, 15, 18, 23, 30, 31, 32, 33, 34, 35, 36])
  check("seven honors and knitted has 5", got.includes(5), got)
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
