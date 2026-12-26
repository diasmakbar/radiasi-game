import type { Tile } from "./tiles"
import { isFlower, sortTiles, tileSuit, tileRank, isHonor } from "./tiles"
import type { Meld } from "./hand"
import { isWinningHand, getWaits, findDecompositions } from "./hand"

export interface BotView {
  hand: Tile[]
  melds: Meld[]
  visible: Tile[]
  wallCount: number
}

function tileScore(t: Tile, hand: Tile[]): number {
  const counts = new Map<Tile, number>()
  for (const x of hand) counts.set(x, (counts.get(x) ?? 0) + 1)
  const c = counts.get(t) ?? 0
  let score = 0
  if (c >= 2) score += 6
  if (c >= 3) score += 10
  if (!isHonor(t)) {
    const s = tileSuit(t)
    const r = tileRank(t)
    const base = s * 10
    if (r > 1 && (counts.get(base + r - 1) ?? 0) > 0) score += 3
    if (r < 9 && (counts.get(base + r + 1) ?? 0) > 0) score += 3
    if (r > 2 && (counts.get(base + r - 2) ?? 0) > 0) score += 1
    if (r < 8 && (counts.get(base + r + 2) ?? 0) > 0) score += 1
    if (r >= 3 && r <= 7) score += 1
  } else {
    score += 1
  }
  return score
}

export function botChooseDiscard(view: BotView): Tile {
  const hand = view.hand.filter((t) => !isFlower(t))
  if (hand.length === 0) return view.hand[0]
  let best = hand[0]
  let bestScore = Infinity
  for (const t of hand) {
    const s = tileScore(t, hand)
    if (s < bestScore) {
      bestScore = s
      best = t
    }
  }
  return best
}

export function botShouldClaim(view: BotView, tile: Tile, type: "chow" | "pung" | "kong"): boolean {
  const hand = view.hand.filter((t) => !isFlower(t))
  const before = getWaits(hand, view.melds).length
  const afterHand = hand.slice()
  if (type === "pung") {
    const idx = afterHand.indexOf(tile)
    if (idx >= 0) afterHand.splice(idx, 1)
    const idx2 = afterHand.indexOf(tile)
    if (idx2 >= 0) afterHand.splice(idx2, 1)
  } else if (type === "kong") {
    for (let i = 0; i < 3; i++) {
      const idx = afterHand.indexOf(tile)
      if (idx >= 0) afterHand.splice(idx, 1)
    }
  } else {
    const idx = afterHand.indexOf(tile)
    if (idx >= 0) afterHand.splice(idx, 1)
  }
  const after = getWaits(afterHand, view.melds).length
  return after > before
}

export function botShouldWin(hand: Tile[], melds: Meld[]): boolean {
  return isWinningHand(hand, melds)
}

export function botSortHand(hand: Tile[]): Tile[] {
  return sortTiles(hand)
}

export function botDecompose(hand: Tile[]): number {
  return findDecompositions(hand.filter((t) => !isFlower(t))).length
}
