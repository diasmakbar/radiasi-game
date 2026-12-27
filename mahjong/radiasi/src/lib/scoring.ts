import type { Tile } from "./tiles"
import { tileSuit, tileRank, isHonor, isWind, isDragon, isTerminal, isSimple, countTiles } from "./tiles"
import type { Meld } from "./hand"
import { findDecompositions, isSevenPairs, isThirteenOrphans, isKnittedStraight, isHonorsAndKnitted, isSevenHonorsAndKnitted, isChow, isPung, KNITTED_PERMS, knittedNeed } from "./hand"

export interface FanDef {
  id: number
  name: string
  value: number
}

export const FAN_NAMES: string[] = [
  "Knitted Straight", "Nine Gates", "Thirteen Orphans", "Pure Terminal Chows", "Three-Suited Terminal Chows",
  "Seven Honors and Knitted", "Honors and Knitted", "Four Pure Shifted Pungs", "Pure Shifted Pungs", "Mixed Shifted Pungs",
  "Quadruple Chow", "Pure Triple Chow", "Mixed Triple Chow", "Four Pure Shifted Chows", "Pure Shifted Chows",
  "Mixed Shifted Chows", "Mixed Straight", "Pure Straight", "Big Four Winds", "Little Four Winds",
  "Three Winds", "Big Three Dragons", "Little Three Dragons", "Triple Pung", "All Green",
  "All Honors", "All Terminals", "All Terminals and Honors", "All Even Pungs", "Upper Tiles",
  "Middle Tiles", "Lower Tiles", "Upper Four", "All Fives", "Lower Four",
  "Reversible Tiles", "All Pungs", "Outside Hand", "All Chows", "Chained Seven Pairs",
  "Seven Pairs", "Four Kongs", "Three Kongs", "Two Concealed Kongs", "Two Melded Kongs",
  "Concealed Kong", "Melded Kong", "Four Concealed Pungs", "Three Concealed Pungs", "Two Concealed Pungs",
  "Full Flush", "Half Flush", "Five Types", "One Voided Suit", "All Simples",
  "No Honors", "Tile Hog", "Pure Double Chow", "Mixed Double Chow", "Short Straight",
  "Two Terminal Chows", "Double Pung", "Chicken Hand", "Prevalent Wind", "Seat Wind",
  "Dragon Pung", "Two Dragon Pungs", "Terminal or Honor Pung", "Last Tile Draw", "Out with Replacement Tile",
  "Last Tile Claim", "All Claimed", "Fully Concealed Hand", "Last Tile", "Robbing the Kong",
  "Concealed Hand", "Self-Drawn", "Edge Wait", "Closed Wait", "Single Wait",
  "Flower Tiles", "Melded and Concealed Kongs",
]

export const FAN_VALUES: number[] = [
  12, 88, 88, 64, 16, 24, 12, 48, 24, 8,
  48, 24, 8, 32, 16, 6, 8, 16, 88, 64,
  12, 88, 64, 16, 88, 64, 64, 32, 24, 24,
  24, 24, 12, 16, 12, 8, 6, 4, 2, 88,
  24, 88, 32, 8, 4, 2, 1, 64, 16, 2,
  24, 6, 6, 1, 2, 1, 2, 1, 1, 1,
  1, 2, 8, 2, 2, 2, 6, 1, 8, 8,
  8, 6, 4, 4, 8, 2, 1, 1, 1, 1,
  1, 6,
]

// MCR exclusion / suppression map. When the key fan is present, the listed
// lower-level fans are removed. Higher fans suppress overlapping implied fans.
//
// This is a FLAT map: each entry lists the direct targets plus any redundant
// lower-level fans explicitly, so suppression is not transitive. For example
// 47 (Four Concealed Pungs) suppresses 36 (All Pungs) and 48/49 directly; it
// does not cascade into 36's targets (67/61) — those are added explicitly where
// MCR excludes them. This keeps the table auditable and avoids surprise
// over-suppression from a chain.
export const EXCLUSIONS: Record<number, number[]> = {
  // Special hands
  0: [52, 79], // Knitted Straight (allows 75)
  1: [50, 75, 67, 48, 49, 56, 59, 60], // Nine Gates
  2: [27, 52, 75, 79], // Thirteen Orphans
  3: [38, 50, 57, 60], // Pure Terminal Chows (allows 75)
  4: [38, 52, 58, 60], // Three-Suited Terminal Chows (allows 75)
  5: [6, 52, 75, 79], // Seven Honors and Knitted (suppresses Honors and Knitted)
  6: [52, 75, 79], // Honors and Knitted
  7: [8, 9, 36], // Four Pure Shifted Pungs
  8: [],
  9: [],
  10: [11, 57, 56], // Quadruple Chow
  11: [57, 56], // Pure Triple Chow
  12: [58], // Mixed Triple Chow (allows 56)
  13: [14, 59, 60], // Four Pure Shifted Chows
  14: [],
  15: [],
  16: [],
  17: [59, 60], // Pure Straight
  18: [19, 20, 63, 64, 67, 36, 61], // Big Four Winds
  19: [20], // Little Four Winds (allows 63, 64)
  20: [], // Three Winds (allows 63, 64)
  21: [22, 66, 65], // Big Three Dragons (allows 67)
  22: [66, 65], // Little Three Dragons
  23: [61], // Triple Pung
  24: [], // All Green
  25: [27, 36, 67, 52, 51, 53], // All Honors
  26: [27, 36, 67, 52, 37, 55], // All Terminals
  27: [36, 67, 52, 37], // All Terminals and Honors
  28: [36, 54, 55], // All Even Pungs (allows 61)
  29: [32, 55], // Upper Tiles
  30: [33, 54, 55], // Middle Tiles
  31: [34, 55], // Lower Tiles
  32: [55], // Upper Four
  33: [54], // All Fives
  34: [55], // Lower Four
  35: [53], // Reversible Tiles
  36: [], // All Pungs (does NOT remove 61 or 67)
  37: [], // Outside Hand (allows 67)
  38: [55], // All Chows
  39: [40, 50, 75, 79], // Chained Seven Pairs
  40: [75, 79], // Seven Pairs
  41: [42, 43, 44, 45, 46, 36, 79], // Four Kongs (allows 47)
  42: [43, 44, 45, 46], // Three Kongs
  43: [45], // Two Concealed Kongs
  44: [46], // Two Melded Kongs
  45: [],
  46: [],
  47: [36, 48, 49, 75], // Four Concealed Pungs
  48: [49], // Three Concealed Pungs
  49: [],
  50: [51, 53, 55], // Full Flush
  51: [53], // Half Flush
  52: [],
  53: [],
  54: [55], // All Simples
  55: [],
  56: [],
  57: [],
  58: [],
  59: [],
  60: [],
  61: [],
  62: [],
  63: [],
  64: [],
  65: [], // Dragon Pung (allows 67)
  66: [65], // Two Dragon Pungs (allows 67)
  67: [],
  68: [73, 76], // Last Tile Draw
  69: [76], // Out with Replacement Tile
  70: [73], // Last Tile Claim
  71: [72, 75, 76, 79], // All Claimed
  72: [75, 76], // Fully Concealed Hand
  73: [],
  74: [73], // Robbing the Kong
  75: [],
  76: [],
  77: [],
  78: [],
  79: [],
  80: [],
  81: [45, 46], // Melded and Concealed Kongs
}

export interface ScoreContext {
  // Wind tile ids (30=East, 31=South, 32=West, 33=North). Invalid/undefined values
  // are ignored when matching wind pungs, so Prevalent/Seat Wind simply do not fire.
  seatWind: number
  prevailingWind: number
  selfDrawn: boolean
  // True when the hand has no exposed melds (closed kongs allowed). Drives
  // Concealed Hand / Fully Concealed Hand.
  concealed: boolean
  // Last Tile (和绝张, fan 73): the winning tile is the 4th copy of its kind and
  // the other three are already visible. Not the same as an empty wall.
  fourthTile: boolean
  // Wall-empty flags: Last Tile Draw (妙手回春) / Last Tile Claim (海底捞月).
  lastTileDraw: boolean
  lastTileClaim: boolean
  robbingKong: boolean
  replacementTile: boolean
  flowers: number
  waitType: "edge" | "closed" | "single" | "none"
  // All Claimed (全求人, fan 71): every meld is claimed and the pair is the only
  // concealed tiles. Optional because the room layer does not track it yet.
  allClaimed?: boolean
  // The tile that completed the hand. When winning on a discard, the meld that
  // contains it is exposed (not concealed), so concealed-pung fans are accurate.
  winningTile?: Tile
  minFan?: number
}

export interface FanHit {
  id: number
  name: string
  value: number
}

export interface ScoreResult {
  fans: FanHit[]
  total: number
  meetsMinimum: boolean
}

function fan(id: number): FanHit {
  return { id, name: FAN_NAMES[id] ?? "Unknown", value: FAN_VALUES[id] ?? 0 }
}

function allTiles(hand: Tile[], melds: Meld[]): Tile[] {
  const out = hand.filter((t) => t < 41)
  for (const m of melds) out.push(...m.tiles)
  return out
}

function isAllSameSuit(tiles: Tile[]): boolean {
  const suits = new Set<number>()
  for (const t of tiles) {
    if (isHonor(t)) continue
    suits.add(tileSuit(t))
  }
  return suits.size <= 1
}

function hasHonors(tiles: Tile[]): boolean {
  return tiles.some((t) => isHonor(t))
}

// All Green (绿一色): only green tiles — 2,3,4,6,8 bamboo and green dragon.
function isAllGreen(tiles: Tile[]): boolean {
  const green = new Set([22, 23, 24, 26, 28, 35])
  return tiles.length > 0 && tiles.every((t) => green.has(t))
}

function isAllTerminals(tiles: Tile[]): boolean {
  return tiles.length > 0 && tiles.every((t) => isTerminal(t))
}

function isAllTerminalsOrHonors(tiles: Tile[]): boolean {
  return tiles.length > 0 && tiles.every((t) => isTerminal(t) || isHonor(t))
}

function isAllHonors(tiles: Tile[]): boolean {
  return tiles.length > 0 && tiles.every((t) => isHonor(t))
}

function isAllEven(tiles: Tile[]): boolean {
  return tiles.length > 0 && tiles.every((t) => !isHonor(t) && tileRank(t) % 2 === 0)
}

function isAllSimples(tiles: Tile[]): boolean {
  return tiles.length > 0 && tiles.every((t) => isSimple(t))
}

function isUpperTiles(tiles: Tile[]): boolean {
  return tiles.length > 0 && tiles.every((t) => !isHonor(t) && tileRank(t) >= 7)
}

function isMiddleTiles(tiles: Tile[]): boolean {
  return tiles.length > 0 && tiles.every((t) => !isHonor(t) && tileRank(t) >= 4 && tileRank(t) <= 6)
}

function isLowerTiles(tiles: Tile[]): boolean {
  return tiles.length > 0 && tiles.every((t) => !isHonor(t) && tileRank(t) <= 3)
}

function isUpperFour(tiles: Tile[]): boolean {
  return tiles.length > 0 && tiles.every((t) => !isHonor(t) && tileRank(t) >= 6)
}

function isLowerFour(tiles: Tile[]): boolean {
  return tiles.length > 0 && tiles.every((t) => !isHonor(t) && tileRank(t) <= 4)
}

// Reversible Tiles (推不倒): point-symmetric tiles — 1,2,3,4,5,8,9 dots,
// 2,4,5,6,8,9 bamboo, and the white dragon.
function isReversible(tiles: Tile[]): boolean {
  const ok = new Set([11, 12, 13, 14, 15, 18, 19, 22, 24, 25, 26, 28, 29, 36])
  return tiles.length > 0 && tiles.every((t) => ok.has(t))
}

function isAllPungs(melds: Tile[][], pair: Tile): boolean {
  return melds.length > 0 && melds.every((m) => isPung(m) || m.length === 4) && pair >= 0
}

function isAllChows(melds: Tile[][], pair: Tile): boolean {
  return melds.length > 0 && melds.every((m) => isChow(m)) && pair >= 0 && !isHonor(pair)
}

function isOutsideHand(melds: Tile[][], pair: Tile): boolean {
  if (!(isTerminal(pair) || isHonor(pair))) return false
  return melds.length > 0 && melds.every((m) => m.some((t) => isTerminal(t) || isHonor(t)))
}

function isPureStraight(melds: Tile[][]): boolean {
  for (let s = 0; s < 3; s++) {
    const has = (r: number) => melds.some((m) => isChow(m) && tileSuit(m[0]) === s && tileRank(m[0]) === r)
    if (has(1) && has(4) && has(7)) return true
  }
  return false
}

function isMixedStraight(melds: Tile[][]): boolean {
  const has = (s: number, r: number) => melds.some((m) => isChow(m) && tileSuit(m[0]) === s && tileRank(m[0]) === r)
  const perms = [
    [0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0],
  ]
  for (const p of perms) {
    if (has(p[0], 1) && has(p[1], 4) && has(p[2], 7)) return true
  }
  return false
}

function isPureTripleChow(melds: Tile[][]): boolean {
  for (let s = 0; s < 3; s++) {
    for (let r = 1; r <= 7; r++) {
      const c = melds.filter((m) => isChow(m) && tileSuit(m[0]) === s && tileRank(m[0]) === r).length
      if (c >= 3) return true
    }
  }
  return false
}

function isMixedTripleChow(melds: Tile[][]): boolean {
  for (let r = 1; r <= 7; r++) {
    const suits = new Set<number>()
    for (const m of melds) {
      if (isChow(m) && tileRank(m[0]) === r) suits.add(tileSuit(m[0]))
    }
    if (suits.size >= 3) return true
  }
  return false
}

function isQuadrupleChow(melds: Tile[][]): boolean {
  for (let s = 0; s < 3; s++) {
    for (let r = 1; r <= 7; r++) {
      const c = melds.filter((m) => isChow(m) && tileSuit(m[0]) === s && tileRank(m[0]) === r).length
      if (c >= 4) return true
    }
  }
  return false
}

// True when `ranks` contains `count` distinct values where the step between
// every consecutive pair is the SAME (either all 1 or all 2, up to maxStep).
// MCR requires a uniform step: 1,2,4 is not a valid 三步高.
function hasStepRun(ranks: number[], count: number, maxStep: number): boolean {
  const uniq = Array.from(new Set(ranks)).sort((a, b) => a - b)
  for (let step = 1; step <= maxStep; step++) {
    for (let start = 0; start < uniq.length; start++) {
      let found = 1
      let prev = uniq[start]
      for (let j = start + 1; j < uniq.length && found < count; j++) {
        if (uniq[j] - prev === step) {
          found++
          prev = uniq[j]
        }
      }
      if (found >= count) return true
    }
  }
  return false
}

// Pure Shifted Chows (一色三步高): three chows in one suit with rank difference 1 or 2.
function isPureShiftedChows(melds: Tile[][]): boolean {
  for (let s = 0; s < 3; s++) {
    const ranks = melds.filter((m) => isChow(m) && tileSuit(m[0]) === s).map((m) => tileRank(m[0]))
    if (hasStepRun(ranks, 3, 2)) return true
  }
  return false
}

// Mixed Shifted Chows (三色三步高): three chows in three suits with successive ranks.
function isMixedShiftedChows(melds: Tile[][]): boolean {
  const chows = melds.filter((m) => isChow(m))
  for (let i = 0; i < chows.length; i++) {
    for (let j = 0; j < chows.length; j++) {
      for (let k = 0; k < chows.length; k++) {
        if (i === j || j === k || i === k) continue
        const a = chows[i], b = chows[j], c = chows[k]
        if (tileSuit(a[0]) === tileSuit(b[0]) || tileSuit(b[0]) === tileSuit(c[0]) || tileSuit(a[0]) === tileSuit(c[0])) continue
        const ra = tileRank(a[0]), rb = tileRank(b[0]), rc = tileRank(c[0])
        if (rb - ra === 1 && rc - rb === 1) return true
      }
    }
  }
  return false
}

// Pure Shifted Pungs (一色三节高): three pungs in one suit with successive ranks.
function isPureShiftedPungs(melds: Tile[][]): boolean {
  for (let s = 0; s < 3; s++) {
    const ranks = melds.filter((m) => (isPung(m) || m.length === 4) && tileSuit(m[0]) === s).map((m) => tileRank(m[0]))
    if (hasStepRun(ranks, 3, 1)) return true
  }
  return false
}

function isMixedShiftedPungs(melds: Tile[][]): boolean {
  const pungs = melds.filter((m) => isPung(m) || m.length === 4)
  for (let i = 0; i < pungs.length; i++) {
    for (let j = 0; j < pungs.length; j++) {
      for (let k = 0; k < pungs.length; k++) {
        if (i === j || j === k || i === k) continue
        const a = pungs[i], b = pungs[j], c = pungs[k]
        if (tileSuit(a[0]) === tileSuit(b[0]) || tileSuit(b[0]) === tileSuit(c[0]) || tileSuit(a[0]) === tileSuit(c[0])) continue
        const ra = tileRank(a[0]), rb = tileRank(b[0]), rc = tileRank(c[0])
        if (rb - ra === 1 && rc - rb === 1) return true
      }
    }
  }
  return false
}

// Four Pure Shifted Pungs (一色四节高): four pungs in one suit with successive ranks.
function isFourPureShiftedPungs(melds: Tile[][]): boolean {
  for (let s = 0; s < 3; s++) {
    const ranks = melds.filter((m) => (isPung(m) || m.length === 4) && tileSuit(m[0]) === s).map((m) => tileRank(m[0]))
    if (hasStepRun(ranks, 4, 1)) return true
  }
  return false
}

// Four Pure Shifted Chows (一色四步高): four chows in one suit with rank difference 1 or 2.
function isFourPureShiftedChows(melds: Tile[][]): boolean {
  for (let s = 0; s < 3; s++) {
    const ranks = melds.filter((m) => isChow(m) && tileSuit(m[0]) === s).map((m) => tileRank(m[0]))
    if (hasStepRun(ranks, 4, 2)) return true
  }
  return false
}

// Triple Pung (三同刻): three pungs of the same NUMBER in three suits.
// Honors are not numbers (tileRank gives South=2 etc.), so skip them.
function isTriplePung(melds: Tile[][]): boolean {
  for (let r = 1; r <= 9; r++) {
    const suits = new Set<number>()
    for (const m of melds) {
      if ((isPung(m) || m.length === 4) && !isHonor(m[0]) && tileRank(m[0]) === r) suits.add(tileSuit(m[0]))
    }
    if (suits.size >= 3) return true
  }
  return false
}

function isFiveTypes(tiles: Tile[]): boolean {
  const suits = new Set<number>()
  let hasWind = false
  let hasDragon = false
  for (const t of tiles) {
    if (isWind(t)) hasWind = true
    else if (isDragon(t)) hasDragon = true
    else suits.add(tileSuit(t))
  }
  return suits.size === 3 && hasWind && hasDragon
}

function isOneVoidedSuit(tiles: Tile[]): boolean {
  const suits = new Set<number>()
  for (const t of tiles) if (!isHonor(t)) suits.add(tileSuit(t))
  return suits.size === 2
}

function isFullFlush(tiles: Tile[]): boolean {
  return tiles.length > 0 && !hasHonors(tiles) && isAllSameSuit(tiles)
}

function isHalfFlush(tiles: Tile[]): boolean {
  return tiles.length > 0 && hasHonors(tiles) && isAllSameSuit(tiles)
}

function isNoHonors(tiles: Tile[]): boolean {
  return tiles.length > 0 && !hasHonors(tiles)
}

// Per-meld representation so concealed pungs/kongs can be counted accurately.
interface EMeld {
  tiles: Tile[]
  concealed: boolean
}

function isBigFourWinds(melds: Tile[][]): boolean {
  const winds = new Set<number>()
  for (const m of melds) {
    if ((isPung(m) || m.length === 4) && isWind(m[0])) winds.add(m[0])
  }
  return winds.size === 4
}

function isLittleFourWinds(melds: Tile[][], pair: Tile): boolean {
  const winds = new Set<number>()
  for (const m of melds) {
    if ((isPung(m) || m.length === 4) && isWind(m[0])) winds.add(m[0])
  }
  return winds.size === 3 && isWind(pair)
}

function isThreeWinds(melds: Tile[][]): boolean {
  const winds = new Set<number>()
  for (const m of melds) {
    if ((isPung(m) || m.length === 4) && isWind(m[0])) winds.add(m[0])
  }
  return winds.size === 3
}

function isBigThreeDragons(melds: Tile[][]): boolean {
  const dragons = new Set<number>()
  for (const m of melds) {
    if ((isPung(m) || m.length === 4) && isDragon(m[0])) dragons.add(m[0])
  }
  return dragons.size === 3
}

function isLittleThreeDragons(melds: Tile[][], pair: Tile): boolean {
  const dragons = new Set<number>()
  for (const m of melds) {
    if ((isPung(m) || m.length === 4) && isDragon(m[0])) dragons.add(m[0])
  }
  return dragons.size === 2 && isDragon(pair)
}

function isTwoDragonPungs(melds: Tile[][]): boolean {
  const dragons = new Set<number>()
  for (const m of melds) {
    if ((isPung(m) || m.length === 4) && isDragon(m[0])) dragons.add(m[0])
  }
  return dragons.size === 2
}

function isDragonPung(melds: Tile[][]): boolean {
  return melds.some((m) => (isPung(m) || m.length === 4) && isDragon(m[0]))
}

function isValidWind(t: unknown): t is number {
  return typeof t === "number" && t >= 30 && t <= 33
}

function isPrevalentWind(melds: Tile[][], ctx: ScoreContext): boolean {
  if (!isValidWind(ctx.prevailingWind)) return false
  return melds.some((m) => (isPung(m) || m.length === 4) && m[0] === ctx.prevailingWind)
}

function isSeatWind(melds: Tile[][], ctx: ScoreContext): boolean {
  if (!isValidWind(ctx.seatWind)) return false
  return melds.some((m) => (isPung(m) || m.length === 4) && m[0] === ctx.seatWind)
}

// Terminal or Honor Pung (幺九刻): one fan per qualifying pung. Excludes dragons
// (covered by Dragon Pung / Two Dragon Pungs), the seat / prevalent winds
// (covered by Seat Wind / Prevalent Wind), and wind pungs that are part of
// Big or Little Four Winds.
function countTerminalOrHonorPungs(melds: Tile[][], ctx: ScoreContext): number {
  const windPungs = melds.filter((m) => (isPung(m) || m.length === 4) && isWind(m[0])).length
  let n = 0
  for (const m of melds) {
    if (!(isPung(m) || m.length === 4)) continue
    const t = m[0]
    if (isDragon(t)) continue
    if (t === ctx.seatWind || t === ctx.prevailingWind) continue
    if (windPungs >= 3 && isWind(t)) continue
    if (isTerminal(t) || isHonor(t)) n++
  }
  return n
}

function isPungOrKong(m: EMeld): boolean {
  return isPung(m.tiles) || m.tiles.length === 4
}

function isFourKongs(melds: EMeld[]): boolean {
  return melds.filter((m) => m.tiles.length === 4).length >= 4
}

function isThreeKongs(melds: EMeld[]): boolean {
  return melds.filter((m) => m.tiles.length === 4).length >= 3
}

function isTwoConcealedKongs(melds: EMeld[]): boolean {
  return melds.filter((m) => m.tiles.length === 4 && m.concealed).length >= 2
}

function isTwoMeldedKongs(melds: EMeld[]): boolean {
  return melds.filter((m) => m.tiles.length === 4 && !m.concealed).length >= 2
}

function isConcealedKong(melds: EMeld[]): boolean {
  return melds.some((m) => m.tiles.length === 4 && m.concealed)
}

function isMeldedKong(melds: EMeld[]): boolean {
  return melds.some((m) => m.tiles.length === 4 && !m.concealed)
}

// Nine Gates (九莲宝灯): remove the winning tile, then the remaining 13 tiles
// must be exactly 1112345678999 of the winning tile's suit. When the winning
// tile is unknown, try every distinct tile as the removed one.
function isNineGates(hand: Tile[], winningTile?: Tile): boolean {
  if (hand.length !== 14) return false
  if (hand.some((t) => isHonor(t))) return false
  const suits = new Set(hand.map(tileSuit))
  if (suits.size !== 1) return false
  const s = Array.from(suits)[0]
  const base = s * 10
  const candidates = winningTile !== undefined ? [winningTile] : Array.from(new Set(hand))
  for (const w of candidates) {
    const rest = hand.slice()
    const i = rest.indexOf(w)
    if (i < 0) continue
    rest.splice(i, 1)
    if (rest.length !== 13) continue
    const counts = countTiles(rest)
    let ok = true
    for (let r = 1; r <= 9; r++) {
      const need = r === 1 || r === 9 ? 3 : 1
      if ((counts.get(base + r) ?? 0) !== need) {
        ok = false
        break
      }
    }
    if (ok) return true
  }
  return false
}

// Pure Terminal Chows (一色双龙会): pair of 5 + two 123 + two 789, all one suit.
function isPureTerminalChows(melds: Tile[][], pair: Tile): boolean {
  if (pair !== 5 && pair !== 15 && pair !== 25) return false
  const s = tileSuit(pair)
  const chows = melds.filter((m) => isChow(m) && tileSuit(m[0]) === s)
  const lows = chows.filter((m) => tileRank(m[0]) === 1).length
  const highs = chows.filter((m) => tileRank(m[0]) === 7).length
  return lows >= 2 && highs >= 2
}

// Three-Suited Terminal Chows (三色双龙会): 123 + 789 in two suits, pair of 5 in the third.
function isThreeSuitedTerminalChows(melds: Tile[][], pair: Tile): boolean {
  if (pair !== 5 && pair !== 15 && pair !== 25) return false
  const s = tileSuit(pair)
  const has = (suit: number, r: number) => melds.some((m) => isChow(m) && tileSuit(m[0]) === suit && tileRank(m[0]) === r)
  const others = [0, 1, 2].filter((x) => x !== s)
  return others.every((o) => has(o, 1) && has(o, 7))
}

// Chained Seven Pairs (连七对): seven pairs of consecutive numbers in ONE suit.
function isChainedSevenPairs(hand: Tile[]): boolean {
  if (!isSevenPairs(hand)) return false
  const counts = countTiles(hand)
  const tiles = Array.from(counts.keys())
  if (tiles.some((t) => isHonor(t))) return false
  const suits = new Set(tiles.map(tileSuit))
  if (suits.size !== 1) return false
  const ranks = tiles.map(tileRank).sort((a, b) => a - b)
  if (ranks.length !== 7) return false
  for (let i = 1; i < ranks.length; i++) if (ranks[i] !== ranks[i - 1] + 1) return false
  return true
}

// All Fives (全带五): every meld and the pair contain a 5.
function isAllFives(melds: EMeld[], pair: Tile): boolean {
  if (pair < 0 || isHonor(pair) || tileRank(pair) !== 5) return false
  return melds.length > 0 && melds.every((m) => m.tiles.some((t) => !isHonor(t) && tileRank(t) === 5))
}

// Count repeated chow-combination fans. Each chow may be used at most once
// across a combination, and chows already consumed by a higher fan (triple /
// quadruple chow, straight, shifted chows) are treated as linked.
function countChowCombos(melds: Tile[][], kind: "pure" | "mixed" | "short" | "terminal"): number {
  const chows = melds.filter((m) => isChow(m))
  const used = new Set<number>()
  let count = 0
  if (kind === "pure") {
    const groups = new Map<string, number[]>()
    chows.forEach((c, i) => {
      const k = `${tileSuit(c[0])}-${tileRank(c[0])}`
      if (!groups.has(k)) groups.set(k, [])
      groups.get(k)!.push(i)
    })
    for (const idxs of groups.values()) {
      // 3+ identical chows are Pure Triple / Quadruple Chow, not repeated pairs.
      if (idxs.length === 2) count++
    }
  } else if (kind === "mixed") {
    const byRank = new Map<number, number[]>()
    chows.forEach((c, i) => {
      const r = tileRank(c[0])
      if (!byRank.has(r)) byRank.set(r, [])
      byRank.get(r)!.push(i)
    })
    for (const idxs of byRank.values()) {
      const suits = new Set(idxs.map((i) => tileSuit(chows[i][0])))
      // 3 suits at the same rank is Mixed Triple Chow, not a repeated pair.
      if (suits.size === 2) count++
    }
  } else if (kind === "short") {
    for (let s = 0; s < 3; s++) {
      const find = (r: number) => chows.findIndex((c, i) => !used.has(i) && tileSuit(c[0]) === s && tileRank(c[0]) === r)
      const r1 = find(1)
      const r4 = find(4)
      const r7 = find(7)
      if (r1 >= 0 && r4 >= 0) {
        used.add(r1)
        used.add(r4)
        count++
      } else if (r4 >= 0 && r7 >= 0) {
        used.add(r4)
        used.add(r7)
        count++
      }
    }
  } else if (kind === "terminal") {
    for (let s = 0; s < 3; s++) {
      const find = (r: number) => chows.findIndex((c, i) => !used.has(i) && tileSuit(c[0]) === s && tileRank(c[0]) === r)
      const r1 = find(1)
      const r7 = find(7)
      if (r1 >= 0 && r7 >= 0) {
        used.add(r1)
        used.add(r7)
        count++
      }
    }
  }
  return count
}

// Double Pung (双同刻): 2 points for each number with pungs in two suits.
function countDoublePungs(melds: Tile[][]): number {
  let n = 0
  for (let r = 1; r <= 9; r++) {
    const suits = new Set<number>()
    for (const m of melds) {
      if ((isPung(m) || m.length === 4) && !isHonor(m[0]) && tileRank(m[0]) === r) suits.add(tileSuit(m[0]))
    }
    if (suits.size >= 2) n++
  }
  return n
}

// Tile Hog (四归一): 2 points for each tile with all four copies outside a kong.
function countTileHogs(hand: Tile[], melds: Meld[]): number {
  const counts = countTiles(hand.filter((t) => t < 41))
  for (const m of melds) {
    if (m.tiles.length === 4) continue
    for (const t of m.tiles) counts.set(t, (counts.get(t) ?? 0) + 1)
  }
  let n = 0
  for (const c of counts.values()) if (c === 4) n++
  return n
}

function applyExclusions(hits: FanHit[]): FanHit[] {
  const suppressed = new Set<number>()
  for (const h of hits) {
    for (const x of EXCLUSIONS[h.id] ?? []) suppressed.add(x)
  }
  // MCR "account once": a fan id is scored at most once per hand.
  const seen = new Set<number>()
  return hits.filter((h) => {
    if (suppressed.has(h.id)) return false
    if (seen.has(h.id)) return false
    seen.add(h.id)
    return true
  })
}

// Evaluate one decomposition: melds + pair → decomposition-dependent fans.
function evaluateDecomposition(
  tiles: Tile[],
  allEMelds: EMeld[],
  pair: Tile,
  ctx: ScoreContext
): FanHit[] {
  const hits: FanHit[] = []
  const add = (id: number) => hits.push(fan(id))
  const allMelds = allEMelds.map((m) => m.tiles)

  if (isAllPungs(allMelds, pair)) add(36)
  if (isOutsideHand(allMelds, pair)) add(37)
  if (isAllChows(allMelds, pair)) add(38)
  if (isAllEven(tiles) && isAllPungs(allMelds, pair)) add(28)
  if (isAllFives(allEMelds, pair)) add(33)
  if (isPureStraight(allMelds)) add(17)
  if (isMixedStraight(allMelds)) add(16)
  if (isPureTripleChow(allMelds)) add(11)
  if (isMixedTripleChow(allMelds)) add(12)
  if (isQuadrupleChow(allMelds)) add(10)
  if (isPureShiftedChows(allMelds)) add(14)
  if (isMixedShiftedChows(allMelds)) add(15)
  if (isPureShiftedPungs(allMelds)) add(8)
  if (isMixedShiftedPungs(allMelds)) add(9)
  if (isFourPureShiftedPungs(allMelds)) add(7)
  if (isFourPureShiftedChows(allMelds)) add(13)
  if (isTriplePung(allMelds)) add(23)
  const dp = countDoublePungs(allMelds)
  if (dp > 0) {
    const v = FAN_VALUES[61] ?? 2
    hits.push({ id: 61, name: FAN_NAMES[61] ?? "Double Pung", value: dp * v })
  }
  const pdc = countChowCombos(allMelds, "pure")
  if (pdc > 0) {
    const v = FAN_VALUES[57] ?? 1
    hits.push({ id: 57, name: FAN_NAMES[57] ?? "Pure Double Chow", value: pdc * v })
  }
  const mdc = countChowCombos(allMelds, "mixed")
  if (mdc > 0) {
    const v = FAN_VALUES[58] ?? 1
    hits.push({ id: 58, name: FAN_NAMES[58] ?? "Mixed Double Chow", value: mdc * v })
  }
  const ss = countChowCombos(allMelds, "short")
  if (ss > 0) {
    const v = FAN_VALUES[59] ?? 1
    hits.push({ id: 59, name: FAN_NAMES[59] ?? "Short Straight", value: ss * v })
  }
  const tc = countChowCombos(allMelds, "terminal")
  if (tc > 0) {
    const v = FAN_VALUES[60] ?? 1
    hits.push({ id: 60, name: FAN_NAMES[60] ?? "Two Terminal Chows", value: tc * v })
  }
  if (isPureTerminalChows(allMelds, pair)) add(3)
  if (isThreeSuitedTerminalChows(allMelds, pair)) add(4)
  if (isBigFourWinds(allMelds)) add(18)
  if (isLittleFourWinds(allMelds, pair)) add(19)
  if (isThreeWinds(allMelds)) add(20)
  if (isBigThreeDragons(allMelds)) add(21)
  if (isLittleThreeDragons(allMelds, pair)) add(22)
  if (isTwoDragonPungs(allMelds)) add(66)
  if (isDragonPung(allMelds)) add(65)
  if (isPrevalentWind(allMelds, ctx)) add(63)
  if (isSeatWind(allMelds, ctx)) add(64)
  const toh = countTerminalOrHonorPungs(allMelds, ctx)
  if (toh > 0) {
    const base67 = FAN_VALUES[67] ?? 1
    hits.push({ id: 67, name: FAN_NAMES[67] ?? "Terminal or Honor Pung", value: toh * base67 })
  }

  const concealedPungs = allEMelds.filter((m) => m.concealed && isPungOrKong(m)).length
  if (concealedPungs >= 4) add(47)
  else if (concealedPungs >= 3) add(48)
  else if (concealedPungs >= 2) add(49)

  if (isFourKongs(allEMelds)) add(41)
  if (isThreeKongs(allEMelds)) add(42)
  if (isTwoConcealedKongs(allEMelds)) add(43)
  if (isTwoMeldedKongs(allEMelds)) add(44)
  if (isConcealedKong(allEMelds)) add(45)
  if (isMeldedKong(allEMelds)) add(46)
  // Melded and Concealed Kongs (id 81): exactly one melded and one concealed kong.
  const ck = allEMelds.filter((m) => m.tiles.length === 4 && m.concealed).length
  const mk = allEMelds.filter((m) => m.tiles.length === 4 && !m.concealed).length
  if (ck === 1 && mk === 1) add(81)

  return hits
}

export function scoreHand(hand: Tile[], melds: Meld[], ctx: ScoreContext): ScoreResult {
  const concealedTiles = hand.filter((t) => t < 41)
  const tiles = allTiles(hand, melds)
  const flowerPoints = ctx.flowers > 0 ? ctx.flowers * (FAN_VALUES[80] ?? 1) : 0

  // ---- Special hands (no standard decomposition) ----
  const sevenPairsHand = isSevenPairs(concealedTiles) && melds.length === 0
  const thirteenOrphans = isThirteenOrphans(concealedTiles) && melds.length === 0
  const knittedStraight = isKnittedStraight(concealedTiles, melds.length)
  const honorsAndKnitted = isHonorsAndKnitted(concealedTiles) && melds.length === 0
  const sevenHonorsKnitted = isSevenHonorsAndKnitted(concealedTiles) && melds.length === 0
  const nineGates = isNineGates(concealedTiles, ctx.winningTile) && melds.length === 0

  // Tile-level + context fans shared by every candidate. Special-hand fans
  // (Nine Gates, Seven Pairs, Knitted, ...) are kept apart because they are
  // alternative interpretations of the hand, not additive with set fans.
  const base: FanHit[] = []
  if (isAllGreen(tiles)) base.push(fan(24))
  if (isAllHonors(tiles)) base.push(fan(25))
  if (isAllTerminals(tiles)) base.push(fan(26))
  if (isAllTerminalsOrHonors(tiles)) base.push(fan(27))
  if (isUpperTiles(tiles)) base.push(fan(29))
  if (isMiddleTiles(tiles)) base.push(fan(30))
  if (isLowerTiles(tiles)) base.push(fan(31))
  if (isUpperFour(tiles)) base.push(fan(32))
  if (isLowerFour(tiles)) base.push(fan(34))
  if (isReversible(tiles)) base.push(fan(35))
  if (isFullFlush(tiles)) base.push(fan(50))
  if (isHalfFlush(tiles)) base.push(fan(51))
  if (isFiveTypes(tiles)) base.push(fan(52))
  if (isOneVoidedSuit(tiles)) base.push(fan(53))
  if (isAllSimples(tiles)) base.push(fan(54))
  if (isNoHonors(tiles)) base.push(fan(55))
  const hog = countTileHogs(hand, melds)
  if (hog > 0) {
    const v = FAN_VALUES[56] ?? 2
    base.push({ id: 56, name: FAN_NAMES[56] ?? "Tile Hog", value: hog * v })
  }

  if (ctx.concealed && ctx.selfDrawn) base.push(fan(72))
  else {
    if (ctx.concealed) base.push(fan(75))
    if (ctx.selfDrawn) base.push(fan(76))
  }
  if (ctx.lastTileDraw) base.push(fan(68))
  if (ctx.replacementTile) base.push(fan(69))
  if (ctx.lastTileClaim) base.push(fan(70))
  if (ctx.fourthTile) base.push(fan(73))
  if (ctx.robbingKong) base.push(fan(74))
  if (ctx.waitType === "edge") base.push(fan(77))
  if (ctx.waitType === "closed") base.push(fan(78))
  if (ctx.waitType === "single") base.push(fan(79))
  // All Claimed (全求人): explicit flag, or a discard win with four exposed melds
  // and no concealed melds.
  const allClaimed =
    ctx.allClaimed ||
    (!ctx.selfDrawn && melds.length === 4 && melds.every((m) => !m.concealed))
  if (allClaimed) base.push(fan(71))

  // Special-hand fans: alternatives to the set-based decomposition.
  const specialFans: FanHit[] = []
  if (nineGates) specialFans.push(fan(1))
  if (thirteenOrphans) specialFans.push(fan(2))
  if (sevenPairsHand) specialFans.push(isChainedSevenPairs(concealedTiles) ? fan(39) : fan(40))
  if (knittedStraight) specialFans.push(fan(0))
  if (honorsAndKnitted) specialFans.push(fan(6))
  if (sevenHonorsKnitted) specialFans.push(fan(5))
  // Lesser Honors and Knitted Straight: all 9 knitted tiles + 5 different honors
  // is both Honors and Knitted (6) and Knitted Straight (0).
  if (honorsAndKnitted && knittedStraight) {
    const has5Honors = (() => {
      const honors = concealedTiles.filter((t) => isHonor(t))
      return honors.length === 5 && new Set(honors).size === 5
    })()
    if (has5Honors && !specialFans.some((h) => h.id === 0)) specialFans.push(fan(0))
  }

  // Deterministic tie-break: highest total, then highest single fan, then
  // fewest hits, then canonical sorted fan-id list (descending).
  function isBetter(candidate: FanHit[], candidateTotal: number, current: FanHit[] | null, currentTotal: number): boolean {
    if (candidateTotal !== currentTotal) return candidateTotal > currentTotal
    if (current === null) return true
    const cMax = Math.max(...candidate.map((h) => h.value), 0)
    const bMax = Math.max(...current.map((h) => h.value), 0)
    if (cMax !== bMax) return cMax > bMax
    if (candidate.length !== current.length) return candidate.length < current.length
    const cIds = candidate.map((h) => h.id).sort((a, b) => b - a).join(",")
    const bIds = current.map((h) => h.id).sort((a, b) => b - a).join(",")
    return cIds > bIds
  }

  let best: FanHit[] | null = null
  let bestTotal = -1
  function consider(candidate: FanHit[]) {
    const cleaned = applyExclusions(candidate)
    const t = cleaned.reduce((s, h) => s + h.value, 0)
    if (isBetter(cleaned, t, best, bestTotal)) {
      bestTotal = t
      best = cleaned
    }
  }

  // A discard win's tile is in the hand. Score every legal placement of it
  // (the pair, or each set that contains it) and keep the highest. A self-drawn
  // win never exposes a set.
  function placements(decompMelds: Tile[][], pair: Tile): EMeld[][] {
    const fixed = melds.map((m) => ({ tiles: m.tiles, concealed: m.concealed }))
    const own = () => decompMelds.map((t) => ({ tiles: t, concealed: true }))
    const w = ctx.winningTile
    const allConcealed = [[...fixed, ...own()]]
    if (ctx.selfDrawn || w === undefined || pair === w) return allConcealed
    const out: EMeld[][] = []
    decompMelds.forEach((t, i) => {
      if (!t.includes(w)) return
      const o = own()
      o[i].concealed = false
      out.push([...fixed, ...o])
    })
    return out.length ? out : allConcealed
  }

  const decomps = findDecompositions(concealedTiles)

  // ---- Standard decomposition candidates (set-based interpretation) ----
  for (const decomp of decomps) {
    for (const allEMelds of placements(decomp.melds, decomp.pair)) {
      const decompHits = evaluateDecomposition(tiles, allEMelds, decomp.pair, ctx)
      consider([...base, ...decompHits])
    }
  }

  // ---- Special-hand interpretation (Seven Pairs, Nine Gates, ...) ----
  // Scored on its own, without set fans, so the two interpretations compete.
  if (specialFans.length > 0) {
    consider([...base, ...specialFans])
  }

  // ---- Knitted Straight: score the remaining meld + pair too ----
  if (knittedStraight) {
    const need = (() => {
      for (const p of KNITTED_PERMS) {
        const n = knittedNeed(p)
        if (n.every((t) => concealedTiles.includes(t))) return n
      }
      return null
    })()
    if (need) {
      const rest = concealedTiles.slice()
      for (const t of need) {
        const i = rest.indexOf(t)
        if (i >= 0) rest.splice(i, 1)
      }
      if (melds.length === 1) {
        if (rest.length === 2 && rest[0] === rest[1]) {
          const allEMelds: EMeld[] = melds.map((m) => ({ tiles: m.tiles, concealed: m.concealed }))
          // Knitted Straight with one declared meld: drop 33 (All Fives), 36 (All Pungs), 37 (Outside Hand).
          const knittedHits = evaluateDecomposition(tiles, allEMelds, rest[0], ctx).filter(
            (h) => h.id !== 33 && h.id !== 36 && h.id !== 37
          )
          consider([...base, ...specialFans, ...knittedHits])
        }
      } else if (rest.length === 5) {
        const rc = countTiles(rest)
        for (const pairTile of Array.from(rc.keys())) {
          if ((rc.get(pairTile) ?? 0) < 2) continue
          const mt = rest.slice()
          mt.splice(mt.indexOf(pairTile), 1)
          mt.splice(mt.indexOf(pairTile), 1)
          if (isPung(mt) || isChow(mt)) {
            for (const allEMelds of placements([mt], pairTile)) {
              consider([...base, ...specialFans, ...evaluateDecomposition(tiles, allEMelds, pairTile, ctx)])
            }
          }
        }
      }
    }
  }

  // ---- Special hands with no decomposition (Seven Pairs, Thirteen Orphans, Knitted) ----
  if (decomps.length === 0 && !knittedStraight && specialFans.length === 0) {
    consider(base)
  }

  let hits: FanHit[] = best ?? []
  // Flowers are added after the Chicken Hand check so they do not block it.
  if (hits.length === 0) hits = [fan(62)]
  if (flowerPoints > 0) {
    hits = [...hits, { id: 80, name: FAN_NAMES[80] ?? "Flower Tiles", value: flowerPoints }]
  }

  const total = hits.reduce((s, h) => s + h.value, 0)
  // Flowers do not count toward the minimum fan requirement.
  const fanOnly = total - flowerPoints
  return { fans: hits, total, meetsMinimum: fanOnly >= (ctx.minFan ?? 0) }
}
