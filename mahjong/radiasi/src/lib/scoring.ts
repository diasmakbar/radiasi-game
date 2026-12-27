import type { Tile } from "./tiles"
import { tileSuit, tileRank, isHonor, isWind, isDragon, isTerminal, isSimple, countTiles, HONOR_EAST, HONOR_SOUTH, HONOR_WEST, HONOR_NORTH, HONOR_RED, HONOR_GREEN, HONOR_WHITE } from "./tiles"
import type { Meld } from "./hand"
import { findDecompositions, isSevenPairs, isThirteenOrphans, isKnittedStraight, isHonorsAndKnitted, isChow, isPung } from "./hand"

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

export interface ScoreContext {
  seatWind: number
  prevailingWind: number
  selfDrawn: boolean
  concealed: boolean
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

function meldTiles(melds: Meld[]): Tile[][] {
  return melds.map((m) => m.tiles)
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

function isAllGreen(tiles: Tile[]): boolean {
  const green = new Set([21, 23, 25, 27, 29, 35])
  return tiles.every((t) => green.has(t))
}

function isAllTerminals(tiles: Tile[]): boolean {
  return tiles.every((t) => isTerminal(t))
}

function isAllTerminalsOrHonors(tiles: Tile[]): boolean {
  return tiles.every((t) => isTerminal(t) || isHonor(t))
}

function isAllHonors(tiles: Tile[]): boolean {
  return tiles.every((t) => isHonor(t))
}

function isAllEven(tiles: Tile[]): boolean {
  return tiles.every((t) => !isHonor(t) && tileRank(t) % 2 === 0)
}

function isAllSimples(tiles: Tile[]): boolean {
  return tiles.every((t) => isSimple(t))
}

function isUpperTiles(tiles: Tile[]): boolean {
  return tiles.every((t) => !isHonor(t) && tileRank(t) >= 7)
}

function isMiddleTiles(tiles: Tile[]): boolean {
  return tiles.every((t) => !isHonor(t) && tileRank(t) >= 4 && tileRank(t) <= 6)
}

function isLowerTiles(tiles: Tile[]): boolean {
  return tiles.every((t) => !isHonor(t) && tileRank(t) <= 3)
}

function isUpperFour(tiles: Tile[]): boolean {
  return tiles.every((t) => !isHonor(t) && tileRank(t) >= 6)
}

function isLowerFour(tiles: Tile[]): boolean {
  return tiles.every((t) => !isHonor(t) && tileRank(t) <= 4)
}

function isAllFives(tiles: Tile[]): boolean {
  return tiles.every((t) => !isHonor(t) && tileRank(t) === 5)
}

function isReversible(tiles: Tile[]): boolean {
  const ok = new Set([1, 2, 3, 4, 5, 8, 9, 11, 12, 13, 14, 15, 18, 19, 21, 22, 23, 24, 25, 28, 29, 36])
  return tiles.every((t) => ok.has(t))
}

function isAllPungs(melds: Tile[][], pair: Tile): boolean {
  return melds.length > 0 && melds.every((m) => isPung(m) || m.length === 4) && pair >= 0
}

function isAllChows(melds: Tile[][], pair: Tile): boolean {
  return melds.length > 0 && melds.every((m) => isChow(m)) && !isHonor(pair)
}

function isOutsideHand(melds: Tile[][], pair: Tile): boolean {
  if (!(isTerminal(pair) || isHonor(pair))) return false
  return melds.every((m) => m.some((t) => isTerminal(t) || isHonor(t)))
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

function isPureShiftedChows(melds: Tile[][]): boolean {
  for (let s = 0; s < 3; s++) {
    const ranks = melds.filter((m) => isChow(m) && tileSuit(m[0]) === s).map((m) => tileRank(m[0])).sort((a, b) => a - b)
    for (let i = 0; i + 2 < ranks.length; i++) {
      if (ranks[i + 1] - ranks[i] === 1 && ranks[i + 2] - ranks[i + 1] === 1) return true
    }
  }
  return false
}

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

function isPureShiftedPungs(melds: Tile[][]): boolean {
  for (let s = 0; s < 3; s++) {
    const ranks = melds.filter((m) => (isPung(m) || m.length === 4) && tileSuit(m[0]) === s).map((m) => tileRank(m[0])).sort((a, b) => a - b)
    for (let i = 0; i + 2 < ranks.length; i++) {
      if (ranks[i + 1] - ranks[i] === 1 && ranks[i + 2] - ranks[i + 1] === 1) return true
    }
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

function isFourPureShiftedPungs(melds: Tile[][]): boolean {
  for (let s = 0; s < 3; s++) {
    const ranks = melds.filter((m) => (isPung(m) || m.length === 4) && tileSuit(m[0]) === s).map((m) => tileRank(m[0])).sort((a, b) => a - b)
    if (ranks.length >= 4 && ranks[1] - ranks[0] === 1 && ranks[2] - ranks[1] === 1 && ranks[3] - ranks[2] === 1) return true
  }
  return false
}

function isFourPureShiftedChows(melds: Tile[][]): boolean {
  for (let s = 0; s < 3; s++) {
    const ranks = melds.filter((m) => isChow(m) && tileSuit(m[0]) === s).map((m) => tileRank(m[0])).sort((a, b) => a - b)
    if (ranks.length >= 4 && ranks[1] - ranks[0] === 1 && ranks[2] - ranks[1] === 1 && ranks[3] - ranks[2] === 1) return true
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

function isTileHog(tiles: Tile[]): boolean {
  const counts = countTiles(tiles)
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
  return !hasHonors(tiles)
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

function isFourConcealedPungs(melds: Tile[][], concealed: boolean): boolean {
  if (!concealed) return false
  return melds.length > 0 && melds.every((m) => isPung(m) || m.length === 4)
}

function isThreeConcealedPungs(melds: Tile[][]): boolean {
  return melds.filter((m) => isPung(m) || m.length === 4).length >= 3
}

function isTwoConcealedPungs(melds: Tile[][]): boolean {
  return melds.filter((m) => isPung(m) || m.length === 4).length >= 2
}

function isFourKongs(melds: Tile[][]): boolean {
  return melds.filter((m) => m.length === 4).length >= 4
}

function isThreeKongs(melds: Tile[][]): boolean {
  return melds.filter((m) => m.length === 4).length >= 3
}

function isTwoConcealedKongs(melds: Meld[]): boolean {
  return melds.filter((m) => m.tiles.length === 4 && m.concealed).length >= 2
}

function isTwoMeldedKongs(melds: Meld[]): boolean {
  return melds.filter((m) => m.tiles.length === 4 && !m.concealed).length >= 2
}

function isConcealedKong(melds: Meld[]): boolean {
  return melds.some((m) => m.tiles.length === 4 && m.concealed)
}

function isMeldedKong(melds: Meld[]): boolean {
  return melds.some((m) => m.tiles.length === 4 && !m.concealed)
}

function isNineGates(hand: Tile[]): boolean {
  if (hand.length !== 14) return false
  const counts = countTiles(hand)
  const suits = new Set<number>()
  for (const t of hand) {
    if (isHonor(t)) return false
    suits.add(tileSuit(t))
  }
  if (suits.size !== 1) return false
  const s = Array.from(suits)[0]
  const base = s * 10
  const need = [1, 1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 9]
  for (const r of need) {
    const t = base + r
    if ((counts.get(t) ?? 0) < 1) return false
  }
  return true
}

function isPureTerminalChows(melds: Tile[][], pair: Tile): boolean {
  if (pair !== 5 && pair !== 15 && pair !== 25) return false
  const s = tileSuit(pair)
  const has = (r: number) => melds.some((m) => isChow(m) && tileSuit(m[0]) === s && tileRank(m[0]) === r)
  return has(1) && has(7) && melds.filter((m) => isChow(m) && tileSuit(m[0]) === s).length >= 4
}

function isThreeSuitedTerminalChows(melds: Tile[][], pair: Tile): boolean {
  if (pair !== 5 && pair !== 15 && pair !== 25) return false
  const s = tileSuit(pair)
  const has = (suit: number, r: number) => melds.some((m) => isChow(m) && tileSuit(m[0]) === suit && tileRank(m[0]) === r)
  const others = [0, 1, 2].filter((x) => x !== s)
  return has(s, 1) && has(s, 7) && has(others[0], 1) && has(others[0], 7) && has(others[1], 1) && has(others[1], 7)
}

function isChainedSevenPairs(hand: Tile[]): boolean {
  if (!isSevenPairs(hand)) return false
  const counts = countTiles(hand)
  const ranks = Array.from(counts.keys()).filter((t) => !isHonor(t)).map(tileRank).sort((a, b) => a - b)
  if (ranks.length !== 7) return false
  for (let i = 1; i < ranks.length; i++) if (ranks[i] !== ranks[i - 1] + 1) return false
  return true
}

function isSevenHonorsAndKnitted(hand: Tile[]): boolean {
  if (hand.length !== 14) return false
  const counts = countTiles(hand)
  const honors = [HONOR_EAST, HONOR_SOUTH, HONOR_WEST, HONOR_NORTH, HONOR_RED, HONOR_GREEN, HONOR_WHITE]
  for (const h of honors) if ((counts.get(h) ?? 0) < 1) return false
  const rest = hand.filter((t) => !isHonor(t))
  if (rest.length !== 7) return false
  const perms = [
    [0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0],
  ]
  for (const p of perms) {
    const need: Tile[] = []
    for (let i = 0; i < 3; i++) {
      const base = p[i] * 10
      for (let r = 1; r <= 9; r += 3) need.push(base + r + i)
    }
    if (need.every((t) => (counts.get(t) ?? 0) >= 1)) return true
  }
  return false
}

export function scoreHand(hand: Tile[], melds: Meld[], ctx: ScoreContext): ScoreResult {
  const tiles = allTiles(hand, melds)
  const hits: FanHit[] = []
  const add = (id: number) => hits.push(fan(id))

  const concealedTiles = hand.filter((t) => t < 41)
  // A Seven Pairs hand has no chows/pungs, so do not let a chow decomposition
  // (e.g. 11223344556677 -> 123,123,456,456,77) add chow-based fans.
  const sevenPairsHand = isSevenPairs(concealedTiles) && melds.length === 0
  const decomps = sevenPairsHand ? [] : findDecompositions(concealedTiles)
  const decomp = decomps[0]
  const allMelds = decomp ? [...meldTiles(melds), ...decomp.melds] : meldTiles(melds)
  const pair = decomp ? decomp.pair : -1

  if (isNineGates(concealedTiles) && melds.length === 0) add(1)
  if (isThirteenOrphans(concealedTiles) && melds.length === 0) add(2)
  if (isSevenPairs(concealedTiles) && melds.length === 0) {
    if (isChainedSevenPairs(concealedTiles)) add(39)
    else add(40)
  }
  if (isKnittedStraight(concealedTiles) && melds.length === 0) add(0)
  if (isHonorsAndKnitted(concealedTiles) && melds.length === 0) add(6)
  if (isSevenHonorsAndKnitted(concealedTiles) && melds.length === 0) add(5)
  if (isPureTerminalChows(allMelds, pair)) add(3)
  if (isThreeSuitedTerminalChows(allMelds, pair)) add(4)

  if (isAllGreen(tiles)) add(24)
  if (isAllHonors(tiles)) add(25)
  if (isAllTerminals(tiles)) add(26)
  if (isAllTerminalsOrHonors(tiles)) add(27)
  if (isAllEven(tiles)) add(28)
  if (isUpperTiles(tiles)) add(29)
  if (isMiddleTiles(tiles)) add(30)
  if (isLowerTiles(tiles)) add(31)
  if (isUpperFour(tiles)) add(32)
  if (isAllFives(tiles)) add(33)
  if (isLowerFour(tiles)) add(34)
  if (isReversible(tiles)) add(35)
  if (isAllPungs(allMelds, pair)) add(36)
  if (isOutsideHand(allMelds, pair)) add(37)
  if (isAllChows(allMelds, pair)) add(38)
  if (isFullFlush(tiles)) add(50)
  if (isHalfFlush(tiles)) add(51)
  if (isFiveTypes(tiles)) add(52)
  if (isOneVoidedSuit(tiles)) add(53)
  if (isAllSimples(tiles)) add(54)
  if (isNoHonors(tiles)) add(55)
  if (isTileHog(tiles)) add(56)
  if (isPureDoubleChow(allMelds)) add(57)
  if (isMixedDoubleChow(allMelds)) add(58)
  if (isShortStraight(allMelds)) add(59)
  if (isTwoTerminalChows(allMelds)) add(60)
  if (isDoublePung(allMelds)) add(61)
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
  if (isFourConcealedPungs(allMelds, ctx.concealed)) add(47)
  if (isThreeConcealedPungs(allMelds)) add(48)
  if (isTwoConcealedPungs(allMelds)) add(49)
  if (isFourKongs(allMelds)) add(41)
  if (isThreeKongs(allMelds)) add(42)
  if (isTwoConcealedKongs(melds)) add(43)
  if (isTwoMeldedKongs(melds)) add(44)
  if (isConcealedKong(melds)) add(45)
  if (isMeldedKong(melds)) add(46)

  if (ctx.selfDrawn) add(76)
  if (ctx.concealed) add(75)
  if (ctx.lastTileDraw) add(68)
  if (ctx.replacementTile) add(69)
  if (ctx.lastTileClaim) add(70)
  if (ctx.lastTile) add(73)
  if (ctx.robbingKong) add(74)
  if (ctx.waitType === "edge") add(77)
  if (ctx.waitType === "closed") add(78)
  if (ctx.waitType === "single") add(79)
  if (ctx.flowers > 0) add(80)

  if (hits.length === 0) add(62)

  const total = hits.reduce((s, h) => s + h.value, 0)
  return { fans: hits, total, meetsMinimum: total >= (ctx.minFan ?? 0) }
}
