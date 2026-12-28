import type { Tile } from "./tiles"
import type { Meld } from "./hand"
import type { Level } from "./newbot"

export type Seat = 0 | 1 | 2 | 3

export interface PlayerState {
  id: string
  name: string
  isBot: boolean
  seat: Seat
  hand: Tile[]
  melds: Meld[]
  flowers: Tile[]
  discards: Tile[]
  score: number
  connected: boolean
  lastSeen: number
  drawnTile: Tile | null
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
  hostId: string
  round: number
  gameInRound: number
  prevailingWind: number
  dealerSeat: Seat
  turnSeat: Seat
  wall: Tile[]
  players: Record<string, PlayerState>
  lastDiscard: { tile: Tile; fromSeat: Seat } | null
  pendingClaim: PendingClaim | null
  lastEvent: string
  createdAt: number
  updatedAt: number
  kickVotes: Record<string, Record<string, boolean>>
  roundScores: Record<string, number>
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
