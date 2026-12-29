import type { WallStack, WallSide } from "../lib/types"

const SIDE_ORDER: WallSide[] = [2, 1, 0, 3]

export function WallRing({ wallRing }: { wallRing: WallStack[] }) {
  if (wallRing.length === 0) return null
  const bySide: Record<WallSide, (0 | 1 | 2)[]> = { 0: [], 1: [], 2: [], 3: [] }
  for (const stack of wallRing) {
    bySide[stack.side][stack.localIndex] = stack.remaining
  }
  return (
    <div className="wall-ring" aria-label="Wall stacks">
      {SIDE_ORDER.map((side) => (
        <div key={side} className={`wall-ring-side side-${side}`}>
          {bySide[side].map((remaining, i) => (
            <span
              key={i}
              className={`wall-stack remaining-${remaining ?? 0}`}
              title={`Side ${side} stack ${i + 1}: ${remaining ?? 0} tiles`}
            />
          ))}
        </div>
      ))}
    </div>
  )
}
