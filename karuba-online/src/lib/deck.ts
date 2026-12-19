import type { Branch, TileMeta, TilesMetaMap } from "./types"

export type { Branch, TileMeta, TilesMetaMap }

/** All 11 tile variants mapped to their canonical image ID (1..11). */
export const ALL_TILE_VARIANTS: TileMeta[] = [
  { image: 1, branches: ["N", "S"] },
  { image: 2, branches: ["E", "W"] },
  { image: 3, branches: ["N", "E"] },
  { image: 4, branches: ["S", "W"] },
  { image: 5, branches: ["N", "W"] },
  { image: 6, branches: ["E", "S"] },
  { image: 7, branches: ["N", "E", "S"] },
  { image: 8, branches: ["E", "S", "W"] },
  { image: 9, branches: ["N", "E", "W"] },
  { image: 10, branches: ["N", "S", "W"] },
  { image: 11, branches: ["N", "E", "S", "W"] },
]

const CW_ROTATE: Record<Branch, Branch> = { N: "E", E: "S", S: "W", W: "N" }

function branchKey(branches: Branch[]): string {
  const order: Branch[] = ["N", "E", "S", "W"]
  return order.filter((b) => branches.includes(b)).join("")
}

const VARIANT_BY_KEY = new Map(ALL_TILE_VARIANTS.map((v) => [branchKey(v.branches), v]))

/** Rotate a tile 90 degrees clockwise and resolve its matching image (1..11). */
export function rotateTileMeta(meta: TileMeta): TileMeta {
  const rotated = meta.branches.map((b) => CW_ROTATE[b])
  return VARIANT_BY_KEY.get(branchKey(rotated)) || meta
}

/**
 * Build 36 tiles with standard Karuba proportions:
 * 12 straight, 6 corner, 10 T-junction, 8 4-way, shuffled into rounds 1..36.
 */
export function generateTilesMeta(): TilesMetaMap {
  const pick = <T,>(arr: T[], k: number) => {
    const a = [...arr]
    const res: T[] = []
    for (let i = 0; i < k && a.length; i++) {
      res.push(a.splice(Math.floor(Math.random() * a.length), 1)[0])
    }
    return res
  }

  const straightSplits: [number, number][] = [[6, 6], [5, 7], [7, 5]]
  const [nsCount, ewCount] = straightSplits[Math.floor(Math.random() * straightSplits.length)]
  const cornerPick2 = pick([0, 1, 2, 3], 2)
  const tPick2 = pick([0, 1, 2, 3], 2)

  const all: TileMeta[] = []
  const pushMany = (count: number, variantIndex: number) => {
    const v = ALL_TILE_VARIANTS[variantIndex]
    for (let i = 0; i < count; i++) all.push({ branches: [...v.branches], image: v.image })
  }

  pushMany(nsCount, 0)
  pushMany(ewCount, 1)
  for (let i = 0; i < 4; i++) pushMany(cornerPick2.includes(i) ? 2 : 1, 2 + i)
  for (let i = 0; i < 4; i++) pushMany(tPick2.includes(i) ? 3 : 2, 6 + i)
  pushMany(8, 10)

  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[all[i], all[j]] = [all[j], all[i]]
  }

  const result: TilesMetaMap = {}
  all.forEach((meta, i) => {
    result[String(i + 1)] = meta
  })
  return result
}
