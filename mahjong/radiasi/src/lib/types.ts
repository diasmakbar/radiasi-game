import type { Tile } from "./tiles"
import type { Meld } from "./hand"
import type { Level } from "./newbot"

export type Seat = 0 | 1 | 2 | 3
export type WallSide = 0 | 1 | 2 | 3
export type MatchLength = 1 | 4 | 16
export type TablePhase = "lobby" | "ready" | "dice" | "deal" | "playing" | "ended"

export interface PlayerState {
  id: string
  name: string
  isBot: boolean
  seat: Seat
  seatWind: number
  hand: Tile[]
  melds: Meld[]
  flowers: Tile[]
  discards: Tile[]
  score: number
  connected: boolean
  lastSeen: number
  drawnTile: Tile | null
}

export interface WallStack {
  side: WallSide
  localIndex: number
  remaining: 0 | 1 | 2
}

export interface DrawRecord {
  stackIndex: number
  tile: Tile
  source: "front" | "back"
}

export interface DiceRoll {
  seat: Seat
  dice: [number, number]
  total: number
}

export interface DiceState {
  rolls: DiceRoll[]
  winnerSeat: Seat | null
  totalDice: number
  breakSide: WallSide | null
  breakOffset: number
}

export interface RoundScoreRecord {
  handInMatch: number
  prevailingWind: number
  dealerSeat: Seat
  winnerId: string | null
  selfDrawn: boolean
  fans: { name: string; value: number }[]
  total: number
  deltas: Record<string, number>
  totals: Record<string, number>
  hand?: Tile[]
  melds?: Meld[]
}

export interface ClaimOption {
  type: "chow" | "pung" | "kong" | "hu"
  tiles: Tile[]
}

export interface WinResult {
  winnerId: string
  selfDrawn: boolean
  fans: { name: string; value: number }[]
  total: number
  hand: Tile[]
  melds: Meld[]
  // Omitted on a self-drawn win (Firebase rejects undefined values).
  chuckerSeat?: Seat
}

export interface PendingClaim {
  playerId: string
  tile: Tile
  fromSeat: Seat
  options: ClaimOption[]
  deadline: number
}

export interface GameState {
  roomId: string
  status: "waiting" | "playing" | "ended"
  phase: TablePhase
  hostId: string
  round: number
  gameInRound: number
  handInMatch: number
  dealStep: number
  dealSeatIndex: number
  matchLength: MatchLength
  rotateDealerOnWin: boolean
  prevailingWind: number
  dealerSeat: Seat
  turnSeat: Seat
  wall: Tile[]
  wallRing: WallStack[]
  drawLog: DrawRecord[]
  frontIndex: number
  replacementIndex: number
  dice: DiceState
  ready: Record<string, boolean>
  players: Record<string, PlayerState>
  lastDiscard: { tile: Tile; fromSeat: Seat } | null
  discardLog: { tile: Tile; seat: Seat }[]
  pendingClaim: PendingClaim | null
  lastEvent: string
  createdAt: number
  updatedAt: number
  kickVotes: Record<string, Record<string, boolean>>
  roundScores: Record<string, number>
  handHistory: RoundScoreRecord[]
  minFan: number
  botLevel: Level
  winResult: WinResult | null
}

export interface RoomMeta {
  roomId: string
  hostId: string
  status: "waiting" | "playing" | "ended"
  createdAt: number
}
