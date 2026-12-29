// Authoritative pre-game / round table visual config.
// Mirrors the bottom-most rendered entry in src/pages/Gallery.tsx:
// "table-screen (18 closed angang per side, labels + wall)".
// Gallery.tsx stays untouched; this module is the single typed source for
// the pre-game table layout, angang stack count, rotation, and labels.

export type TableSeatSide = "top" | "left" | "right" | "bottom"

export interface TableSeatVisual {
  side: TableSeatSide
  labelClass: string
  angangClass: string
  angangImage: string
  angangOrientation: "portrait" | "landscape"
  angangCount: number
  angangRotationDeg: number
}

export interface TableVisualConfig {
  source: string
  angangCount: number
  angangRotationDeg: number
  angangImagePortrait: string
  angangImageLandscape: string
  seats: Record<TableSeatSide, TableSeatVisual>
  labels: {
    room: string
    game: string
    wind: string
    wall: string
  }
  theme: {
    felt: string
    ink: string
    muted: string
    accent: string
  }
}

const DEFAULT_ANGANG_COUNT = 18
const DEFAULT_ANGANG_ROTATION_DEG = -30
const DEFAULT_PORTRAIT = "/tiles/player02_angang.png"
const DEFAULT_LANDSCAPE = "/tiles/left_right_angang.png"

export const TABLE_VISUAL: TableVisualConfig = {
  source: "Gallery.tsx:593 table-screen (18 closed angang per side, labels + wall)",
  angangCount: DEFAULT_ANGANG_COUNT,
  angangRotationDeg: DEFAULT_ANGANG_ROTATION_DEG,
  angangImagePortrait: DEFAULT_PORTRAIT,
  angangImageLandscape: DEFAULT_LANDSCAPE,
  seats: {
    top: {
      side: "top",
      labelClass: "seat-label",
      angangClass: "angang-row",
      angangImage: DEFAULT_PORTRAIT,
      angangOrientation: "portrait",
      angangCount: DEFAULT_ANGANG_COUNT,
      angangRotationDeg: DEFAULT_ANGANG_ROTATION_DEG,
    },
    left: {
      side: "left",
      labelClass: "seat-label rotate-cw",
      angangClass: "angang-col",
      angangImage: DEFAULT_LANDSCAPE,
      angangOrientation: "landscape",
      angangCount: DEFAULT_ANGANG_COUNT,
      angangRotationDeg: DEFAULT_ANGANG_ROTATION_DEG,
    },
    right: {
      side: "right",
      labelClass: "seat-label rotate-ccw",
      angangClass: "angang-col",
      angangImage: DEFAULT_LANDSCAPE,
      angangOrientation: "landscape",
      angangCount: DEFAULT_ANGANG_COUNT,
      angangRotationDeg: DEFAULT_ANGANG_ROTATION_DEG,
    },
    bottom: {
      side: "bottom",
      labelClass: "seat-label active",
      angangClass: "angang-row",
      angangImage: DEFAULT_PORTRAIT,
      angangOrientation: "portrait",
      angangCount: DEFAULT_ANGANG_COUNT,
      angangRotationDeg: DEFAULT_ANGANG_ROTATION_DEG,
    },
  },
  labels: {
    room: "Room",
    game: "Game",
    wind: "wind",
    wall: "Wall",
  },
  theme: {
    felt: "#1f6f4a",
    ink: "#1f2a24",
    muted: "#5b6b60",
    accent: "#1f6f4a",
  },
}

export function cloneTableVisual(config: TableVisualConfig = TABLE_VISUAL): TableVisualConfig {
  return {
    ...config,
    seats: {
      top: { ...config.seats.top },
      left: { ...config.seats.left },
      right: { ...config.seats.right },
      bottom: { ...config.seats.bottom },
    },
    labels: { ...config.labels },
    theme: { ...config.theme },
  }
}

export function angangCountFor(config: TableVisualConfig, side: TableSeatSide): number {
  const count = config.seats[side]?.angangCount ?? config.angangCount
  return Number.isFinite(count) && count > 0 ? Math.floor(count) : DEFAULT_ANGANG_COUNT
}

export function angangImageFor(config: TableVisualConfig, side: TableSeatSide): string {
  return config.seats[side]?.angangImage || config.angangImagePortrait || DEFAULT_PORTRAIT
}

export function angangRotationFor(config: TableVisualConfig, side: TableSeatSide): number {
  const deg = config.seats[side]?.angangRotationDeg ?? config.angangRotationDeg
  return Number.isFinite(deg) ? deg : DEFAULT_ANGANG_ROTATION_DEG
}
