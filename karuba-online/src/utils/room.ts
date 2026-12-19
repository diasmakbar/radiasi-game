import { ref, update, get, remove } from "../firebase"
import type {
  Game,
  Player,
  Branch,
  ExplorerColor,
  ExplorerState,
  TempleConfig,
  MoveSnapshot,
} from "../lib/types"
import { generateTilesMeta } from "../lib/deck"
import { getEffectiveTileMeta } from "../lib/shop"

export const opp = (b: Branch): Branch =>
  b === "N" ? "S" : b === "S" ? "N" : b === "E" ? "W" : "E"

export const rewardGain = (
  tileId: number | null | undefined,
  rewards: Game["rewards"]
) => {
  if (!tileId || !rewards) return 0
  const r = rewards[tileId]
  if (!r) return 0
  const arr = Array.isArray(r) ? r : [r]
  return arr.reduce((sum, item) => sum + (item === "gold" ? 2 : item === "crystal" ? 1 : 0), 0)
}

export const rewardKind = (
  tileId: number | null | undefined,
  rewards: Game["rewards"]
): ("gold" | "crystal")[] => {
  if (!tileId || !rewards) return []
  const r = rewards[tileId]
  if (!r) return []
  return Array.isArray(r) ? r : [r]
}

export const isOccupiedByOther = (
  r: number,
  c: number,
  explorers: Record<string, ExplorerState>,
  exceptColor?: string
) =>
  Object.values(explorers || {}).some(
    (ex) => ex.onBoard && ex.onBoard.r === r && ex.onBoard.c === c && ex.color !== exceptColor
  )

export const getPlayerTemples = (game: Game, player?: Player): TempleConfig[] =>
  player?.templesOverride || game.layout?.temples || []

export const calculateReward = (
  tileId: number,
  color: ExplorerColor,
  rewards: Game["rewards"] | undefined,
  claimedRewards: Record<ExplorerColor, Record<number, boolean>> | undefined,
  collectedTiles: Record<number, boolean> | undefined
) => {
  const safeClaimed = claimedRewards || { red: {}, blue: {}, brown: {}, yellow: {} }
  const safeCollected = collectedTiles || {}
  const alreadyClaimed = !!(safeClaimed[color]?.[tileId] || safeCollected[tileId])
  const gain = alreadyClaimed ? 0 : rewardGain(tileId, rewards || {})
  const kinds = rewardKind(tileId, rewards || {})
  const addGold = !alreadyClaimed ? kinds.filter((k) => k === "gold").length : 0
  const addCrystal = !alreadyClaimed ? kinds.filter((k) => k === "crystal").length : 0

  const nextClaimed =
    !alreadyClaimed && kinds.length > 0
      ? {
          ...safeClaimed,
          [color]: { ...(safeClaimed[color] || {}), [tileId]: true },
        }
      : safeClaimed
  const nextCollected =
    !alreadyClaimed && kinds.length > 0
      ? { ...safeCollected, [tileId]: true }
      : safeCollected

  return { gain, addGold, addCrystal, nextClaimed, nextCollected }
}

export const createMoveState = (me: Player): MoveSnapshot => ({
  explorers: { ...me.explorers },
  score: me.score,
  moves: me.moves,
  claimedRewards: me.claimedRewards || { red: {}, blue: {}, brown: {}, yellow: {} },
  collectedTiles: me.collectedTiles || {},
  checkpointsReached: me.checkpointsReached || { red: false, blue: false, brown: false, yellow: false },
  goldCount: me.goldCount || 0,
  crystalCount: me.crystalCount || 0,
})

export const endGame = async (gameId: string, players: Record<string, Player>, db: any) => {
  if (!players) {
    await update(ref(db, `games/karuba/${gameId}`), { status: "ended", statusText: "Game ended" })
    return
  }
  const plist = Object.values(players)
  const finished = plist
    .filter((p) => p.finishedAtRound != null)
    .sort((a, b) => (a.finishedAtRound ?? 99) - (b.finishedAtRound ?? 99))

  const updates: Record<string, any> = {
    status: "ended",
    statusText: "Game ended",
  }
  for (const p of plist) {
    let baseBonus = 0
    let placementBonus = 0
    if (p.finishedAtRound != null) {
      baseBonus = Math.min(36 - p.finishedAtRound, 8)
      if (finished[0]?.id === p.id) placementBonus = 2
      else if (finished[1]?.id === p.id) placementBonus = 1
    }
    const totalBonus = baseBonus + placementBonus
    updates[`players/${p.id}/baseBonus`] = baseBonus
    updates[`players/${p.id}/placementBonus`] = placementBonus
    updates[`players/${p.id}/bonusPoints`] = totalBonus
    updates[`players/${p.id}/score`] = (p.score ?? 0) + totalBonus
  }
  await update(ref(db, `games/karuba/${gameId}`), updates)
}

export const onStartOrGenerate = async (
  game: Game,
  gameId: string,
  isHost: boolean,
  isGenerateTurnOwner: boolean,
  order: string[],
  db: any
) => {
  if (!game) return
  if (game.status === "waiting") {
    if (!isHost) return
    const tilesMeta = generateTilesMeta()
    const idxForRound2 = order.length > 1 ? 1 : 0
    const updates: Record<string, any> = {
      status: "playing",
      statusText: "Round 1",
      round: 1,
      currentTile: 1,
      generateTurnIndex: idxForRound2,
      generateTurnUid: order[idxForRound2] || "",
      templeWins: game.templeWins || [],
      tilesMeta,
      lastEvent: null,
    }
    for (const pid of order) {
      updates[`players/${pid}/actedForRound`] = false
      updates[`players/${pid}/doneForRound`] = false
      updates[`players/${pid}/lastAction`] = null
    }
    await update(ref(db, `games/karuba/${gameId}`), updates)
    return
  }

  if (game.status === "playing" && game.round >= 2) {
    if (!isGenerateTurnOwner || game.currentTile !== 0) return
    await update(ref(db, `games/karuba/${gameId}`), {
      currentTile: game.round,
      statusText: `Round ${game.round}`,
    })
  }
}

export const placeTile = async (
  r: number,
  c: number,
  game: Game,
  me: Player,
  playerId: string,
  gameId: string,
  db: any
) => {
  const board = me.board.map((row) => row.slice())
  if (board[r][c] !== -1) return // -1 only; -2 is reserved for interior temples

  // Reusing a previously discarded tile from the shop
  if (me.pendingReuseTile != null) {
    const reuseId = me.pendingReuseTile
    board[r][c] = reuseId
    const idx = (me.discardedTiles || []).indexOf(reuseId)
    const nextDiscarded = [...(me.discardedTiles || [])]
    if (idx !== -1) nextDiscarded.splice(idx, 1)
    await update(ref(db, `games/karuba/${gameId}/players/${playerId}`), {
      board,
      pendingReuseTile: null,
      discardedTiles: nextDiscarded,
    })
    return
  }

  if (game.currentTile <= 0 || me.actedForRound) return
  board[r][c] = game.currentTile

  await update(ref(db, `games/karuba/${gameId}/players/${playerId}`), {
    board,
    actedForRound: true,
    lastAction: "placed",
    usedTiles: { ...(me.usedTiles || {}), [game.currentTile]: true },
  })
}

export const discardTile = async (
  tileId: number,
  branches: Branch[],
  game: Game,
  me: Player,
  playerId: string,
  gameId: string,
  db: any
) => {
  if (tileId !== game.currentTile || me.actedForRound) return
  const effective = getEffectiveTileMeta(game, me, tileId)
  const dirs = effective?.branches || branches
  await update(ref(db, `games/karuba/${gameId}/players/${playerId}`), {
    moves: (me.moves || 0) + dirs.length,
    lastDiscardDirs: dirs,
    actedForRound: true,
    lastAction: "discarded",
    discardedTiles: [...(me.discardedTiles || []), tileId],
    usedTiles: { ...(me.usedTiles || {}), [tileId]: true },
  })
}

export const maybeAdvanceRound = async (
  game: Game,
  players: Record<string, Player>,
  gameId: string,
  db: any
) => {
  const plist = await get(ref(db, `games/karuba/${gameId}/players`))
  const pObj: Record<string, Player> = plist.val() || {}
  const activePlayers = Object.values(pObj).filter(
    (p) => Object.keys(p.explorers || {}).length > 0
  )

  if (activePlayers.length === 0) {
    await endGame(gameId, pObj, db)
    return
  }

  if (!activePlayers.every((p) => p.doneForRound)) return

  const order = Object.values(pObj)
    .sort((a, b) => a.joinedAt - b.joinedAt)
    .map((p) => p.id)
  const nextRound = game.round + 1

  if (nextRound > 36) {
    await endGame(gameId, pObj, db)
    return
  }

  let nextIdx = game.generateTurnIndex
  if (nextRound !== 2) nextIdx = (game.generateTurnIndex + 1) % order.length

  const updates: Record<string, any> = {
    round: nextRound,
    currentTile: 0,
    generateTurnIndex: nextIdx,
    generateTurnUid: order[nextIdx] || order[0],
    statusText: `Round ${nextRound} (waiting generate)`,
  }

  for (const pid of order) {
    if (Object.keys(pObj[pid]?.explorers || {}).length > 0) {
      updates[`players/${pid}/actedForRound`] = false
      updates[`players/${pid}/doneForRound`] = false
      updates[`players/${pid}/lastAction`] = null
    }
  }

  await update(ref(db, `games/karuba/${gameId}`), updates)
}

export const onReadyNextRound = async (
  game: Game,
  me: Player,
  playerId: string,
  gameId: string,
  players: Record<string, Player>,
  db: any
) => {
  if (!me.actedForRound || me.doneForRound) return
  await update(ref(db, `games/karuba/${gameId}/players/${playerId}`), { doneForRound: true })
  await maybeAdvanceRound(game, players, gameId, db)
}

export const validateInternalMove = (
  r: number,
  c: number,
  dir: Branch,
  board: number[][],
  game: Game,
  me: Player,
  explorers: Record<ExplorerColor, ExplorerState>,
  color: ExplorerColor
) => {
  const tid = board[r][c]
  if (tid === -2) return null
  if (tid > 0) {
    const meta = getEffectiveTileMeta(game, me, tid)
    if (!meta?.branches?.includes(dir)) return null
  }

  const nr = dir === "N" ? r - 1 : dir === "S" ? r + 1 : r
  const nc = dir === "E" ? c + 1 : dir === "W" ? c - 1 : c
  if (nr < 0 || nr > 5 || nc < 0 || nc > 5) return null
  const nextTid = board[nr][nc]
  if (nextTid <= 0) return null
  const nextMeta = getEffectiveTileMeta(game, me, nextTid)
  if (!nextMeta?.branches?.includes(opp(dir))) return null
  if (isOccupiedByOther(nr, nc, explorers, color)) return null
  return { nr, nc, nextTid }
}

/** Check if an explorer standing at (r, c) is 1 move away from its matching temple (for card reveal). */
export function isAdjacentToOwnTemple(
  r: number,
  c: number,
  color: ExplorerColor,
  tid: number,
  game: Game,
  me: Player
): boolean {
  if (tid <= 0) return false
  const meta = getEffectiveTileMeta(game, me, tid)
  if (!meta) return false
  const temple = getPlayerTemples(game, me).find((t) => t.color === color)
  if (!temple) return false

  if (temple.side === "N" && r === 0 && temple.index === c && meta.branches.includes("N")) return true
  if (temple.side === "E" && c === 5 && temple.index === r && meta.branches.includes("E")) return true
  if (temple.r != null && temple.c != null) {
    if (temple.r === r - 1 && temple.c === c && meta.branches.includes("N")) return true
    if (temple.r === r + 1 && temple.c === c && meta.branches.includes("S")) return true
    if (temple.r === r && temple.c === c + 1 && meta.branches.includes("E")) return true
    if (temple.r === r && temple.c === c - 1 && meta.branches.includes("W")) return true
  }
  return false
}

export const enterTemple = async (
  color: ExplorerColor,
  temple: TempleConfig,
  game: Game,
  me: Player,
  playerId: string,
  players: Record<string, Player>,
  gameId: string,
  db: any,
  maybeAutoFinishMe: (newExplorers: Record<string, ExplorerState>) => Promise<void>
) => {
  if (temple.color !== color) return
  const isAdv = game.mode === "advanced"

  if (isAdv && !me.checkpointsReached?.[color]) {
    return // Mandatory checkpoint not reached yet
  }

  const requiredMoves = isAdv ? temple.entryCost ?? 1 : 1
  if (me.moves < requiredMoves) return

  const ex = me.explorers[color]
  if (!ex?.onBoard) return
  const { r, c } = ex.onBoard
  const tid = me.board[r][c]
  if (tid <= 0) return
  const meta = getEffectiveTileMeta(game, me, tid)
  if (!meta) return

  // Verify branch points toward temple
  let neededDir: Branch | null = null
  if (temple.side === "N" && r === 0 && temple.index === c) neededDir = "N"
  else if (temple.side === "E" && c === 5 && temple.index === r) neededDir = "E"
  else if (temple.r != null && temple.c != null) {
    if (temple.r === r - 1 && temple.c === c) neededDir = "N"
    else if (temple.r === r + 1 && temple.c === c) neededDir = "S"
    else if (temple.r === r && temple.c === c + 1) neededDir = "E"
    else if (temple.r === r && temple.c === c - 1) neededDir = "W"
  }
  if (!neededDir || !meta.branches.includes(neededDir)) return

  const wins = game.templeWins || []
  const orderReach = wins.filter((w) => w.color === color).length + 1
  const nPlayers = game.playersCount || Object.keys(players || {}).length || 1
  const gain = Math.max(0, nPlayers + 2 - orderReach)

  const newWins = [
    ...wins,
    {
      ...(temple.side ? { side: temple.side, index: temple.index } : { r: temple.r, c: temple.c }),
      color,
      playerId,
      order: orderReach,
    },
  ]
  const newExplorers = { ...me.explorers }
  delete newExplorers[color]

  await update(ref(db, `games/karuba/${gameId}`), {
    templeWins: newWins,
    lastEvent: `${players[playerId]?.name || "Player"} reached the ${color} temple (+${gain} pts)!`,
  })
  await update(ref(db, `games/karuba/${gameId}/players/${playerId}`), {
    moves: me.moves - requiredMoves,
    explorers: newExplorers,
    score: me.score + gain,
  })

  await maybeAutoFinishMe(newExplorers)
}

// === Vote Kick ===
export const initiateVoteKick = async (
  gameId: string,
  target: Player,
  initiatorId: string,
  db: any
) => {
  await update(ref(db, `games/karuba/${gameId}`), {
    voteKick: {
      targetId: target.id,
      targetName: target.name,
      initiatorId,
      votes: { [initiatorId]: true },
      createdAt: Date.now(),
    },
  })
}

export const castVoteKick = async (
  game: Game,
  gameId: string,
  players: Record<string, Player>,
  voterId: string,
  approve: boolean,
  db: any
) => {
  const vk = game.voteKick
  if (!vk || voterId === vk.targetId) return

  if (!approve) {
    await update(ref(db, `games/karuba/${gameId}`), {
      voteKick: null,
      lastEvent: `Vote kick against ${vk.targetName} was dismissed.`,
    })
    return
  }

  const nextVotes = { ...(vk.votes || {}), [voterId]: true }
  const remainingIds = Object.keys(players).filter((pid) => pid !== vk.targetId)
  const unanimous = remainingIds.length > 0 && remainingIds.every((pid) => nextVotes[pid] === true)

  if (!unanimous) {
    await update(ref(db, `games/karuba/${gameId}/voteKick/votes`), { [voterId]: true })
    return
  }

  // Unanimous kick: remove target player & advance turn/round if needed
  await remove(ref(db, `games/karuba/${gameId}/players/${vk.targetId}`))

  const nextPlayers = { ...players }
  delete nextPlayers[vk.targetId]
  const nextOrder = Object.values(nextPlayers)
    .sort((a, b) => a.joinedAt - b.joinedAt)
    .map((p) => p.id)

  const updates: Record<string, any> = {
    voteKick: null,
    playersCount: nextOrder.length,
    lastEvent: `${vk.targetName} was removed from the match by unanimous vote.`,
  }

  if (game.generateTurnUid === vk.targetId && nextOrder.length > 0) {
    const nextIdx = game.generateTurnIndex % nextOrder.length
    updates.generateTurnIndex = nextIdx
    updates.generateTurnUid = nextOrder[nextIdx]
  }

  await update(ref(db, `games/karuba/${gameId}`), updates)
  if (game.status === "playing") {
    await maybeAdvanceRound({ ...game, ...updates }, nextPlayers, gameId, db)
  }
}
