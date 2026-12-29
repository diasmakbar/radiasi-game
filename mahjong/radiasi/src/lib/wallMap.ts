import type { WallSide, WallStack } from "./types"

// Explicit visual <-> logical stack mapping per wall side.
// Local stack order (logical, 0..17) is defined from each side's CCW entry edge:
//   BOTTOM (0): left -> right
//   RIGHT  (1): bottom -> top
//   TOP    (2): right -> left
//   LEFT   (3): top -> bottom
// DOM order for top/bottom rows is left -> right; for left/right cols is top -> bottom.
// So TOP and RIGHT are visually reversed relative to their logical local index.

export const SIDE_COUNT = 18

export function visualToLocal(side: WallSide, visualIndex: number, count = SIDE_COUNT): number {
  if (side === 2 || side === 1) return count - 1 - visualIndex
  return visualIndex
}

export function localToVisual(side: WallSide, localIndex: number, count = SIDE_COUNT): number {
  if (side === 2 || side === 1) return count - 1 - localIndex
  return localIndex
}

export function ringIndexFor(wallRing: WallStack[], side: WallSide, localIndex: number): number {
  return wallRing.findIndex((s) => s.side === side && s.localIndex === localIndex)
}

export function remainingBySideLocal(wallRing: WallStack[]): Record<WallSide, Record<number, number>> {
  const out: Record<WallSide, Record<number, number>> = { 0: {}, 1: {}, 2: {}, 3: {} }
  for (const stack of wallRing ?? []) {
    out[stack.side][stack.localIndex] = stack.remaining
  }
  return out
}
