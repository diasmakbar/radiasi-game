export type Status = "waiting" | "playing" | "ended"
export type GameMode = "beginner" | "advanced"
export type Branch = "N" | "E" | "S" | "W"
export type Board = number[][] // 6x6, -1 = empty, -2 = temple cell (advanced), >0 = tileId

export type ExplorerColor = "blue" | "yellow" | "brown" | "red"

export interface TileMeta {
  branches: Branch[]
  image: number
}
export type TilesMetaMap = Record<string, TileMeta>
export type RewardsMap = Record<number, ("gold" | "crystal")[] | "gold" | "crystal" | null>

export interface ExplorerEdge {
  side: Branch
  index: number
}

export interface ExplorerOnBoard {
  r: number
  c: number
  entry: Branch | null
}

export interface ExplorerState {
  color: ExplorerColor
  onEdge?: ExplorerEdge
  onBoard?: ExplorerOnBoard
  pathHistory?: ExplorerOnBoard[]
  stepsMoved?: number
  isAnimating?: boolean
  frame?: 0 | 1 | 2 | 3
}

export interface Checkpoint {
  r: number
  c: number
  color: ExplorerColor
}

export interface TempleConfig {
  side?: Branch
  index?: number
  r?: number
  c?: number
  color: ExplorerColor
  entryCost?: number // 1-4 in advanced mode
}

export interface VoteKickState {
  targetId: string
  targetName: string
  initiatorId: string
  votes: Record<string, boolean>
  createdAt: number
}

export interface PendingSabotage {
  fromPlayerId: string
  fromPlayerName: string
  createdAt: number
}

export interface MoveSnapshot {
  explorers: Record<ExplorerColor, ExplorerState>
  score: number
  moves: number
  claimedRewards: Record<ExplorerColor, Record<number, boolean>>
  collectedTiles?: Record<number, boolean>
  checkpointsReached?: Record<ExplorerColor, boolean>
  goldCount: number
  crystalCount: number
}

export interface Player {
  id: string
  name: string
  ownerUid?: string
  joinedAt: number
  board: Board
  score: number

  actedForRound: boolean
  doneForRound: boolean
  lastAction: "placed" | "discarded" | "auto" | null

  moves: number
  lastDiscardDirs?: Branch[]
  usedTiles?: Record<number, true>
  explorers: Record<ExplorerColor, ExplorerState>
  discardedTiles?: number[]
  tileOverrides?: Record<number, TileMeta>
  pendingReuseTile?: number | null

  // Rewards & Checkpoints (isCollected / claimedRewards prevents re-farming)
  claimedRewards?: Record<ExplorerColor, Record<number, boolean>>
  collectedTiles?: Record<number, boolean>
  checkpointsReached?: Record<ExplorerColor, boolean>
  revealedTemples?: Record<ExplorerColor, boolean>
  templesOverride?: TempleConfig[]
  shopUses?: { rotate?: number; reuse?: number; rotatePlaced?: number }
  swapCooldownUntilRound?: number
  pendingSabotage?: PendingSabotage | null
  alertMessage?: { text: string; at: number } | null

  goldCount?: number
  crystalCount?: number
  finishedAtRound?: number | null
  baseBonus?: number
  placementBonus?: number
  bonusPoints?: number
  movesHistory?: MoveSnapshot[]
  redoHistory?: MoveSnapshot[]
}

export interface GameLayout {
  explorers: Record<ExplorerColor, ExplorerEdge | { r: number; c: number }>
  temples: TempleConfig[]
  checkpoints?: Checkpoint[]
}

export interface TempleWin {
  side?: Branch
  index?: number
  r?: number
  c?: number
  color: ExplorerColor
  playerId: string
  order: number
}

export interface Game {
  id?: string
  mode?: GameMode
  status: Status
  statusText: string
  createdAt?: number

  round: number
  currentTile: number
  deck?: number[]

  generateTurnIndex: number
  generateTurnUid: string
  shuffleTurnUid: string

  boardSize?: number
  rules?: { noRotation: boolean; infiniteRewards: boolean }

  layout: GameLayout
  tilesMeta?: TilesMetaMap
  rewards: RewardsMap
  playersCount: number

  templeWins?: TempleWin[]
  voteKick?: VoteKickState | null
  lastEvent?: string | null
  players?: Record<string, Player>
}
