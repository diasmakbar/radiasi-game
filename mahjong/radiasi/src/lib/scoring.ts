import type { Tile } from "./tiles"
import { tileSuit, tileRank, isHonor, isWind, isDragon, isTerminal, isSimple, countTiles } from "./tiles"
import type { Meld } from "./hand"
import { findDecompositions, isSevenPairs, isThirteenOrphans, isKnittedStraight, isHonorsAndKnitted, isSevenHonorsAndKnitted, isChow, isPung } from "./hand"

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
  "Flower Tiles",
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
  1,
]

// MCR exclusion / suppression map. When the key fan is present, the listed
// lower-level fans are removed. Higher fans suppress overlapping implied fans.
export const EXCLUSIONS: Record<number, number[]> = {
  // Special hands
  0: [52, 75, 79], // Knitted Straight
  1: [50, 75, 67, 48, 49, 56, 59, 60], // Nine Gates
  2: [52, 75, 79], // Thirteen Orphans
  3: [50, 75, 57, 60], // Pure Terminal Chows
  4: [52, 75, 58, 60], // Three-Suited Terminal Chows
  5: [52, 75, 79], // Seven Honors and Knitted
  6: [52, 75, 79], // Honors and Knitted
  7: [8, 9], // Four Pure Shifted Pungs
  8: [],
  9: [],
  10: [11, 57, 56], // Quadruple Chow
  11: [57, 56], // Pure Triple Chow
  12: [58, 56], // Mixed Triple Chow
  13: [14], // Four Pure Shifted Chows
  14: [],
  15: [],
  16: [],
  17: [59, 60], // Pure Straight
  18: [19, 20, 63, 64, 67, 36, 61], // Big Four Winds
  19: [20, 63, 64, 67, 36, 61], // Little Four Winds
  20: [63, 64, 67], // Three Winds
  21: [22, 66, 65, 67, 36, 61], // Big Three Dragons
  22: [66, 65, 67], // Little Three Dragons
  23: [61], // Triple Pung
  24: [], // All Green
  25: [27, 36, 67, 52], // All Honors
  26: [27, 36, 67, 61, 52], // All Terminals
  27: [36, 67, 61, 52], // All Terminals and Honors
  28: [36, 61], // All Even Pungs
  29: [32], // Upper Tiles
  30: [33], // Middle Tiles
  31: [34], // Lower Tiles
  32: [],
  33: [],
  34: [],
  35: [],
  36: [67, 61], // All Pungs
  37: [67], // Outside Hand
  38: [55], // All Chows
  39: [40, 50, 75, 79], // Chained Seven Pairs
  40: [75, 79], // Seven Pairs
  41: [42, 43, 44, 45, 46], // Four Kongs
  42: [43, 44, 45, 46], // Three Kongs
  43: [45], // Two Concealed Kongs
  44: [46], // Two Melded Kongs
  45: [],
  46: [],
  47: [48, 49], // Four Concealed Pungs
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
  65: [67], // Dragon Pung
  66: [65, 67], // Two Dragon Pungs
  67: [],
  68: [73], // Last Tile Draw
  69: [],
  70: [73], // Last Tile Claim
  71: [72, 75, 76], // All Claimed
  72: [75, 76], // Fully Concealed Hand
  73: [],
  74: [],
  75: [],
  76: [],
  77: [],
  78: [],
  79: [],
  80: [],
}

export interface ScoreContext {
  seatWind: number
  prevailingWind: number
  selfDrawn: boolean
  concealed: boolean
  // lastTile: the wall is empty. lastTileDraw / lastTileClaim split it by self-drawn.
  lastTile: boolean
  lastTileDraw: boolean
  lastTileClaim: boolean
  robbingKong: boolean
  replacementTile: boolean
  flowers: number
  waitType: "edge" | "closed" | "single" | "none"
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

function isPureDoubleChow(melds: Tile[][]): boolean {
  for (let i = 0; i < melds.length; i++) {
    for (let j = i + 1; j < melds.length; j++) {
      if (isChow(melds[i]) && isChow(melds[j]) && melds[i][0] === melds[j][0]) return true
    }
  }
  return false
}

function isMixedDoubleChow(melds: Tile[][]): boolean {
  for (let i = 0; i < melds.length; i++) {
    for (let j = i + 1; j < melds.length; j++) {
      if (isChow(melds[i]) && isChow(melds[j]) && tileRank(melds[i][0]) === tileRank(melds[j][0]) && tileSuit(melds[i][0]) !== tileSuit(melds[j][0])) return true
    }
  }
  return false
}

function isShortStraight(melds: Tile[][]): boolean {
  for (let s = 0; s < 3; s++) {
    const has = (r: number) => melds.some((m) => isChow(m) && tileSuit(m[0]) === s && tileRank(m[0]) === r)
    if ((has(1) && has(4)) || (has(4) && has(7))) return true
  }
  return false
}

function isTwoTerminalChows(melds: Tile[][]): boolean {
  for (let s = 0; s < 3; s++) {
    const has = (r: number) => melds.some((m) => isChow(m) && tileSuit(m[0]) === s && tileRank(m[0]) === r)
    if (has(1) && has(7)) return true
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

// True when `ranks` contains `count` distinct values where each successive
// step is between 1 and `maxStep`. Sliding start over unique sorted ranks.
function hasStepRun(ranks: number[], count: number, maxStep: number): boolean {
  const uniq = Array.from(new Set(ranks)).sort((a, b) => a - b)
  for (let start = 0; start < uniq.length; start++) {
    let found = 1
    let prev = uniq[start]
    for (let j = start + 1; j < uniq.length && found < count; j++) {
      const step = uniq[j] - prev
      if (step >= 1 && step <= maxStep) {
        found++
        prev = uniq[j]
      }
    }
    if (found >= count) return true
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

function isTriplePung(melds: Tile[][]): boolean {
  for (let r = 1; r <= 9; r++) {
    const suits = new Set<number>()
    for (const m of melds) {
      if ((isPung(m) || m.length === 4) && tileRank(m[0]) === r) suits.add(tileSuit(m[0]))
    }
    if (suits.size >= 3) return true
  }
  return false
}

function isDoublePung(melds: Tile[][]): boolean {
  for (let r = 1; r <= 9; r++) {
    const suits = new Set<number>()
    for (const m of melds) {
      if ((isPung(m) || m.length === 4) && tileRank(m[0]) === r) suits.add(tileSuit(m[0]))
    }
    if (suits.size >= 2) return true
  }
  return false
}

// Tile Hog (四归一): four identical tiles not used as a kong.
function isTileHog(hand: Tile[], melds: Meld[]): boolean {
  const counts = countTiles(hand.filter((t) => t < 41))
  for (const m of melds) {
    if (m.tiles.length === 4) continue // a kong is not a tile hog
    for (const t of m.tiles) counts.set(t, (counts.get(t) ?? 0) + 1)
  }
  for (const c of counts.values()) if (c === 4) return true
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
  return !hasHonors(tiles) && isAllSameSuit(tiles)
}

function isHalfFlush(tiles: Tile[]): boolean {
  return hasHonors(tiles) && isAllSameSuit(tiles)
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

function isPrevalentWind(melds: Tile[][], ctx: ScoreContext): boolean {
  return melds.some((m) => (isPung(m) || m.length === 4) && m[0] === ctx.prevailingWind)
}

function isSeatWind(melds: Tile[][], ctx: ScoreContext): boolean {
  return melds.some((m) => (isPung(m) || m.length === 4) && m[0] === ctx.seatWind)
}

function isTerminalOrHonorPung(melds: Tile[][]): boolean {
  return melds.some((m) => (isPung(m) || m.length === 4) && (isTerminal(m[0]) || isHonor(m[0])))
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

// Nine Gates (九莲宝灯): 1112345678999 + any one tile of the same suit.
function isNineGates(hand: Tile[]): boolean {
  if (hand.length !== 14) return false
  if (hand.some((t) => isHonor(t))) return false
  const suits = new Set(hand.map(tileSuit))
  if (suits.size !== 1) return false
  const s = Array.from(suits)[0]
  const base = s * 10
  const counts = countTiles(hand)
  for (let r = 1; r <= 9; r++) {
    const need = r === 1 || r === 9 ? 3 : 1
    if ((counts.get(base + r) ?? 0) < need) return false
  }
  return true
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

function isChainedSevenPairs(hand: Tile[]): boolean {
  if (!isSevenPairs(hand)) return false
  const counts = countTiles(hand)
  const ranks = Array.from(counts.keys()).filter((t) => !isHonor(t)).map(tileRank).sort((a, b) => a - b)
  if (ranks.length !== 7) return false
  for (let i = 1; i < ranks.length; i++) if (ranks[i] !== ranks[i - 1] + 1) return false
  return true
}

// All Fives (全带五): every meld and the pair contain a 5.
function isAllFives(melds: EMeld[], pair: Tile): boolean {
  if (pair < 0 || isHonor(pair) || tileRank(pair) !== 5) return false
  return melds.length > 0 && melds.every((m) => m.tiles.some((t) => !isHonor(t) && tileRank(t) === 5))
}

function applyExclusions(hits: FanHit[]): FanHit[] {
  const suppressed = new Set<number>()
  for (const h of hits) {
    for (const x of EXCLUSIONS[h.id] ?? []) suppressed.add(x)
  }
  return hits.filter((h) => !suppressed.has(h.id))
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
  if (isDoublePung(allMelds)) add(61)
  if (isPureDoubleChow(allMelds)) add(57)
  if (isMixedDoubleChow(allMelds)) add(58)
  if (isShortStraight(allMelds)) add(59)
  if (isTwoTerminalChows(allMelds)) add(60)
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
  if (isTerminalOrHonorPung(allMelds)) add(67)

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

  return hits
}

export function scoreHand(hand: Tile[], melds: Meld[], ctx: ScoreContext): ScoreResult {
  const concealedTiles = hand.filter((t) => t < 41)
  const tiles = allTiles(hand, melds)

  // ---- Special hands (no standard decomposition) ----
  const sevenPairsHand = isSevenPairs(concealedTiles) && melds.length === 0
  const thirteenOrphans = isThirteenOrphans(concealedTiles) && melds.length === 0
  const knittedStraight =
    melds.length === 0
      ? isKnittedStraight(concealedTiles)
      : isKnittedStraight([...concealedTiles, ...melds.flatMap((m) => m.tiles)])
  const honorsAndKnitted = isHonorsAndKnitted(concealedTiles) && melds.length === 0
  const sevenHonorsKnitted = isSevenHonorsAndKnitted(concealedTiles) && melds.length === 0
  const nineGates = isNineGates(concealedTiles) && melds.length === 0

  const base: FanHit[] = []
  if (nineGates) base.push(fan(1))
  if (thirteenOrphans) base.push(fan(2))
  if (sevenPairsHand) base.push(isChainedSevenPairs(concealedTiles) ? fan(39) : fan(40))
  if (knittedStraight) base.push(fan(0))
  if (honorsAndKnitted) base.push(fan(6))
  if (sevenHonorsKnitted) base.push(fan(5))

  // ---- Decomposition-independent tile fans ----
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
  if (isTileHog(hand, melds)) base.push(fan(56))

  // ---- Context fans ----
  if (ctx.concealed && ctx.selfDrawn) base.push(fan(72)) // Fully Concealed Hand (不求人)
  else {
    if (ctx.concealed) base.push(fan(75)) // Concealed Hand (门前清)
    if (ctx.selfDrawn) base.push(fan(76)) // Self-Drawn (自摸)
  }
  if (ctx.lastTileDraw) base.push(fan(68)) // Last Tile Draw (妙手回春)
  if (ctx.replacementTile) base.push(fan(69)) // Out with Replacement Tile (杠上开花)
  if (ctx.lastTileClaim) base.push(fan(70)) // Last Tile Claim (海底捞月)
  // `lastTile` = wall empty; suppressed when the draw/claim flags already fired.
  if (ctx.lastTile && !ctx.lastTileDraw && !ctx.lastTileClaim) base.push(fan(73))
  if (ctx.robbingKong) base.push(fan(74)) // Robbing the Kong (抢杠和)
  if (ctx.waitType === "edge") base.push(fan(77))
  if (ctx.waitType === "closed") base.push(fan(78))
  if (ctx.waitType === "single") base.push(fan(79))
  // Flower Tiles: 1 fan per flower tile (MCR). FAN_VALUES[80] is the per-flower value.
  if (ctx.flowers > 0) {
    const perFlower = FAN_VALUES[80] ?? 1
    base.push({ id: 80, name: FAN_NAMES[80] ?? "Flower Tiles", value: ctx.flowers * perFlower })
  }

  // ---- Decomposition-dependent fans: evaluate every decomposition ----
  const specialHand = sevenPairsHand || thirteenOrphans || honorsAndKnitted || sevenHonorsKnitted
  const decomps = specialHand ? [] : findDecompositions(concealedTiles)

  let best: FanHit[] | null = null
  let bestTotal = -1

  if (decomps.length === 0) {
    best = applyExclusions(base)
    bestTotal = best.reduce((s, h) => s + h.value, 0)
  } else {
    for (const decomp of decomps) {
      const allEMelds: EMeld[] = [
        ...melds.map((m) => ({ tiles: m.tiles, concealed: m.concealed })),
        ...decomp.melds.map((t) => ({ tiles: t, concealed: true })),
      ]
      const decompHits = evaluateDecomposition(tiles, allEMelds, decomp.pair, ctx)
      const merged = applyExclusions([...base, ...decompHits])
      const total = merged.reduce((s, h) => s + h.value, 0)
      if (total > bestTotal) {
        bestTotal = total
        best = merged
      }
    }
  }

  let hits = best ?? []
  // Chicken Hand (无番和): only when no other fan applies.
  if (hits.length === 0) hits = [fan(62)]

  const total = hits.reduce((s, h) => s + h.value, 0)
  return { fans: hits, total, meetsMinimum: total >= (ctx.minFan ?? 0) }
}
