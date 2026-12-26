export type Tile = number

export const SUIT_CHAR = 0
export const SUIT_DOT = 1
export const SUIT_BAMBOO = 2
export const SUIT_HONOR = 3
export const SUIT_FLOWER = 4

export const HONOR_EAST = 30
export const HONOR_SOUTH = 31
export const HONOR_WEST = 32
export const HONOR_NORTH = 33
export const HONOR_RED = 34
export const HONOR_GREEN = 35
export const HONOR_WHITE = 36

export const WINDS = [HONOR_EAST, HONOR_SOUTH, HONOR_WEST, HONOR_NORTH]
export const DRAGONS = [HONOR_RED, HONOR_GREEN, HONOR_WHITE]

export function tileSuit(t: Tile): number {
  if (t >= 1 && t <= 9) return SUIT_CHAR
  if (t >= 11 && t <= 19) return SUIT_DOT
  if (t >= 21 && t <= 29) return SUIT_BAMBOO
  if (t >= 30 && t <= 36) return SUIT_HONOR
  return SUIT_FLOWER
}

export function tileRank(t: Tile): number {
  if (t >= 1 && t <= 9) return t
  if (t >= 11 && t <= 19) return t - 10
  if (t >= 21 && t <= 29) return t - 20
  if (t >= 30 && t <= 36) return t - 29
  return t - 40
}

export function isFlower(t: Tile): boolean {
  return t >= 41 && t <= 48
}

export function isHonor(t: Tile): boolean {
  return t >= 30 && t <= 36
}

export function isWind(t: Tile): boolean {
  return t >= 30 && t <= 33
}

export function isDragon(t: Tile): boolean {
  return t >= 34 && t <= 36
}

export function isTerminal(t: Tile): boolean {
  const s = tileSuit(t)
  if (s > 2) return false
  const r = tileRank(t)
  return r === 1 || r === 9
}

export function isSimple(t: Tile): boolean {
  const s = tileSuit(t)
  if (s > 2) return false
  const r = tileRank(t)
  return r >= 2 && r <= 8
}

export type TilePrefix = "player0_hand_pai" | "player0_pushdown" | "duimian_pushdown" | "left_pushdown" | "right_pushdown"

export function tileImage(t: Tile, prefix: TilePrefix = "player0_hand_pai"): string {
  if (t >= 41 && t <= 48) return `/tiles/player0_flower_pai_${t - 40}.png`
  if (t >= 1 && t <= 9) return `/tiles/${prefix}_wan_${t}.png`
  if (t >= 11 && t <= 19) return `/tiles/${prefix}_tong_${t - 10}.png`
  if (t >= 21 && t <= 29) return `/tiles/${prefix}_tiao_${t - 20}.png`
  if (t >= 30 && t <= 36) return `/tiles/${prefix}_zi_${t - 29}.png`
  return ""
}

const HONOR_NAMES: Record<number, string> = {
  30: "East",
  31: "South",
  32: "West",
  33: "North",
  34: "Red",
  35: "Green",
  36: "White",
}

export function tileName(t: Tile): string {
  if (t >= 1 && t <= 9) return `${t} Character`
  if (t >= 11 && t <= 19) return `${t - 10} Dot`
  if (t >= 21 && t <= 29) return `${t - 20} Bamboo`
  if (t >= 30 && t <= 36) return HONOR_NAMES[t] ?? "Honor"
  if (t >= 41 && t <= 48) return `Flower ${t - 40}`
  return "?"
}

export function buildDeck(): Tile[] {
  const deck: Tile[] = []
  const ranges: [number, number][] = [
    [1, 9],
    [11, 19],
    [21, 29],
    [30, 36],
    [41, 48],
  ]
  for (const [a, b] of ranges) {
    for (let t = a; t <= b; t++) {
      for (let c = 0; c < 4; c++) deck.push(t)
    }
  }
  return deck
}

export function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = a[i]
    a[i] = a[j]
    a[j] = tmp
  }
  return a
}

export function sortTiles(tiles: Tile[]): Tile[] {
  return tiles.slice().sort((a, b) => a - b)
}

export function countTiles(tiles: Tile[]): Map<Tile, number> {
  const m = new Map<Tile, number>()
  for (const t of tiles) m.set(t, (m.get(t) ?? 0) + 1)
  return m
}
