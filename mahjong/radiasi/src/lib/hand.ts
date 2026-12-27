import type { Tile } from "./tiles"
import { tileSuit, tileRank, isFlower, countTiles, sortTiles } from "./tiles"

export type MeldType = "chow" | "pung" | "kong"

export interface Meld {
  type: MeldType
  tiles: Tile[]
  concealed: boolean
  claimedFrom?: number
  // The tile taken from the discarder; drawn rotated 90° ccw like the original.
  claimedTile?: Tile
}

export interface Decomposition {
  melds: Tile[][]
  pair: Tile
}

export function isChow(tiles: Tile[]): boolean {
  if (tiles.length !== 3) return false
  const s = tileSuit(tiles[0])
  if (s > 2) return false
  const r = tiles.map(tileRank).sort((a, b) => a - b)
  return r[1] === r[0] + 1 && r[2] === r[1] + 1
}

export function isPung(tiles: Tile[]): boolean {
  return tiles.length === 3 && tiles[0] === tiles[1] && tiles[1] === tiles[2]
}

export function isKong(tiles: Tile[]): boolean {
  return tiles.length === 4 && tiles[0] === tiles[1] && tiles[1] === tiles[2] && tiles[2] === tiles[3]
}

function removeOne(counts: Map<Tile, number>, t: Tile): boolean {
  const c = counts.get(t) ?? 0
  if (c <= 0) return false
  if (c === 1) counts.delete(t)
  else counts.set(t, c - 1)
  return true
}

function addOne(counts: Map<Tile, number>, t: Tile): void {
  counts.set(t, (counts.get(t) ?? 0) + 1)
}

function firstTile(counts: Map<Tile, number>): Tile | null {
  let best: Tile | null = null
  for (const t of counts.keys()) {
    if (best === null || t < best) best = t
  }
  return best
}

function decomposeMelds(counts: Map<Tile, number>): Tile[][][] {
  const t = firstTile(counts)
  if (t === null) return [[]]
  const out: Tile[][][] = []
  const c = counts.get(t) ?? 0
  if (c >= 3) {
    removeOne(counts, t)
    removeOne(counts, t)
    removeOne(counts, t)
    for (const rest of decomposeMelds(counts)) out.push([[t, t, t], ...rest])
    addOne(counts, t)
    addOne(counts, t)
    addOne(counts, t)
  }
  const s = tileSuit(t)
  if (s <= 2) {
    const r = tileRank(t)
    if (r <= 7) {
      const t2 = t + 1
      const t3 = t + 2
      if ((counts.get(t2) ?? 0) > 0 && (counts.get(t3) ?? 0) > 0) {
        removeOne(counts, t)
        removeOne(counts, t2)
        removeOne(counts, t3)
        for (const rest of decomposeMelds(counts)) out.push([[t, t2, t3], ...rest])
        addOne(counts, t)
        addOne(counts, t2)
        addOne(counts, t3)
      }
    }
  }
  return out
}

export function findDecompositions(hand: Tile[]): Decomposition[] {
  const counts = countTiles(hand)
  const results: Decomposition[] = []
  const seen = new Set<string>()
  for (const pair of Array.from(counts.keys())) {
    if ((counts.get(pair) ?? 0) < 2) continue
    removeOne(counts, pair)
    removeOne(counts, pair)
    for (const melds of decomposeMelds(counts)) {
      const key = pair + "|" + melds.map((x) => x.join(",")).sort().join(";")
      if (seen.has(key)) continue
      seen.add(key)
      results.push({ melds, pair })
    }
    addOne(counts, pair)
    addOne(counts, pair)
  }
  return results
}

export function isSevenPairs(hand: Tile[]): boolean {
  if (hand.length !== 14) return false
  const counts = countTiles(hand)
  let pairs = 0
  for (const c of counts.values()) {
    if (c % 2 !== 0) return false
    pairs += c / 2
  }
  return pairs === 7
}

export function isThirteenOrphans(hand: Tile[]): boolean {
  if (hand.length !== 14) return false
  const required = [1, 9, 11, 19, 21, 29, 30, 31, 32, 33, 34, 35, 36]
  const counts = countTiles(hand)
  for (const t of required) {
    if ((counts.get(t) ?? 0) < 1) return false
  }
  let extra = 0
  for (const t of required) {
    const c = counts.get(t) ?? 0
    if (c > 1) extra += c - 1
  }
  return extra === 1
}

export const KNITTED_PERMS = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
]

export function knittedNeed(p: number[]): Tile[] {
  const need: Tile[] = []
  for (let i = 0; i < 3; i++) {
    const base = p[i] * 10
    for (let r = 1; r <= 9; r += 3) need.push(base + r + i)
  }
  return need
}

// Knitted Straight (组合龙): the 9 knitted tiles (147 / 258 / 369 in three suits)
// plus one meld and a pair. With no melds the 5 leftover tiles form meld + pair;
// with one meld the concealed tiles are the 9 knitted + the pair. Two or more
// melds cannot be a knitted straight.
export function isKnittedStraight(hand: Tile[], meldCount = 0): boolean {
  if (meldCount > 1) return false
  const expected = meldCount === 0 ? 14 : 11
  if (hand.length !== expected) return false
  const counts = countTiles(hand)
  for (const p of KNITTED_PERMS) {
    const need = knittedNeed(p)
    if (!need.every((t) => (counts.get(t) ?? 0) >= 1)) continue
    const rest = hand.slice()
    for (const t of need) {
      const idx = rest.indexOf(t)
      if (idx >= 0) rest.splice(idx, 1)
    }
    if (meldCount === 1) {
      // Only the pair remains.
      if (rest.length === 2 && rest[0] === rest[1]) return true
      continue
    }
    if (rest.length !== 5) continue
    const rc = countTiles(rest)
    for (const pairTile of Array.from(rc.keys())) {
      if ((rc.get(pairTile) ?? 0) < 2) continue
      const meldTiles = rest.slice()
      const i1 = meldTiles.indexOf(pairTile)
      meldTiles.splice(i1, 1)
      const i2 = meldTiles.indexOf(pairTile)
      meldTiles.splice(i2, 1)
      if (isPung(meldTiles) || isChow(meldTiles)) return true
    }
  }
  return false
}

// Honors and Knitted (全不靠): 14 distinct tiles from ONE knitted permutation
// (9 tiles) plus the 7 honors. Must be checked per permutation — pooling all
// permutations would accept any 14 of the 27 suit tiles.
export function isHonorsAndKnitted(hand: Tile[]): boolean {
  if (hand.length !== 14) return false
  const counts = countTiles(hand)
  if (counts.size !== 14) return false
  const honors = [30, 31, 32, 33, 34, 35, 36]
  return KNITTED_PERMS.some((p) => {
    const pool = new Set<Tile>([...knittedNeed(p), ...honors])
    return hand.every((t) => pool.has(t))
  })
}

// Seven Honors and Knitted (七星不靠): all 7 honors + 7 of the 9 knitted tiles.
export function isSevenHonorsAndKnitted(hand: Tile[]): boolean {
  if (hand.length !== 14) return false
  const counts = countTiles(hand)
  const honors = [30, 31, 32, 33, 34, 35, 36]
  if (!honors.every((h) => (counts.get(h) ?? 0) === 1)) return false
  const rest = hand.filter((t) => !(t >= 30 && t <= 36))
  if (rest.length !== 7) return false
  if (new Set(rest).size !== 7) return false
  for (const p of KNITTED_PERMS) {
    const need = knittedNeed(p)
    if (rest.every((t) => need.includes(t))) return true
  }
  return false
}

export function isWinningHand(hand: Tile[], melds: Meld[]): boolean {
  const concealed = hand.filter((t) => !isFlower(t))
  const total = concealed.length + melds.length * 3
  if (total !== 14) return false
  if (melds.length === 0) {
    if (isSevenPairs(concealed)) return true
    if (isThirteenOrphans(concealed)) return true
    if (isKnittedStraight(concealed, 0)) return true
    if (isHonorsAndKnitted(concealed)) return true
    if (isSevenHonorsAndKnitted(concealed)) return true
  }
  // Knitted Straight can also occur with exactly one meld; the 9 knitted tiles
  // must be in the concealed hand, never taken from the meld.
  if (melds.length === 1 && isKnittedStraight(concealed, 1)) return true
  return findDecompositions(concealed).length > 0
}

export function getWaits(hand: Tile[], melds: Meld[]): Tile[] {
  const concealed = hand.filter((t) => !isFlower(t))
  const waits: Tile[] = []
  const all: Tile[] = []
  for (let t = 1; t <= 9; t++) all.push(t)
  for (let t = 11; t <= 19; t++) all.push(t)
  for (let t = 21; t <= 29; t++) all.push(t)
  for (let t = 30; t <= 36; t++) all.push(t)
  for (const t of all) {
    if (isWinningHand([...concealed, t], melds)) waits.push(t)
  }
  return waits
}

export function sortHand(hand: Tile[]): Tile[] {
  return sortTiles(hand)
}
