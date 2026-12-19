import { useEffect, useMemo, useRef, useState } from "react"
import { db, ref, onValue, update, get } from "../firebase"
import { getPlayerId } from "../lib/playerId"
import { getEffectiveTileMeta, resolveSabotageChoice } from "../lib/shop"
import Board from "../components/Board"
import Controls from "../components/Controls"
import ResultModal from "../components/ResultModal"
import ShopModal from "../components/ShopModal"
import type { Game, Player, Branch, ExplorerColor, ExplorerState, TempleConfig } from "../lib/types"
import {
  opp,
  isOccupiedByOther,
  onStartOrGenerate,
  placeTile,
  discardTile,
  onReadyNextRound,
  validateInternalMove,
  calculateReward,
  createMoveState,
  enterTemple as commitEnterTemple,
  getPlayerTemples,
  isAdjacentToOwnTemple,
  initiateVoteKick,
  castVoteKick,
} from "../utils/room"

function TileIcon({
  id,
  tilesMeta,
  tileOverrides,
  size = 40,
  reward,
}: {
  id: number
  tilesMeta: Record<string, { image?: number }>
  tileOverrides?: Record<number, { image?: number }>
  size?: number
  reward?: ("gold" | "crystal")[] | "gold" | "crystal" | null
}) {
  const img = tileOverrides?.[id]?.image ?? tilesMeta?.[String(id)]?.image ?? id
  const rewardsArray: ("gold" | "crystal")[] = Array.isArray(reward) ? reward : reward ? [reward] : []

  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <img
        src={`/tiles/${img}.webp`}
        alt={`Tile ${id}`}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain" }}
      />
      {rewardsArray.map((r, index) => (
        <img
          key={r + index}
          src={`/tiles/${r}.webp`}
          alt={r === "gold" ? "Gold" : "Crystal"}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "contain",
            transform: rewardsArray.length > 1 ? `translate(${index * 2}px, ${index * 2}px)` : undefined,
          }}
        />
      ))}
    </div>
  )
}

export default function Room({ gameId }: { gameId: string }) {
  const [game, setGame] = useState<Game | null>(null)
  const [players, setPlayers] = useState<Record<string, Player>>({})
  const [error, setError] = useState<string | null>(null)
  const [showDiscardList, setShowDiscardList] = useState(false)
  const [showResult, setShowResult] = useState(false)
  const [showShop, setShowShop] = useState(false)
  const [animGhost, setAnimGhost] = useState<{
    color: ExplorerColor
    from8: { r: number; c: number }
    to8: { r: number; c: number }
    stage: number
  } | null>(null)
  const [previewAt, setPreviewAt] = useState<{ r: number; c: number } | null>(null)
  const [showIdleModal, setShowIdleModal] = useState(false)
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastAlertAtRef = useRef<number>(0)

  const playerName = (history.state as { playerName?: string } | null)?.playerName || "Unknown"
  const playerId = getPlayerId(playerName)
  const me: Player | undefined = players[playerId]

  const showToast = (msg: string) => {
    setToastMessage(msg)
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 4000)
  }

  useEffect(() => {
    const off1 = onValue(ref(db, `games/karuba/${gameId}`), (s) => setGame(s.val()))
    const off2 = onValue(ref(db, `games/karuba/${gameId}/players`), (s) => setPlayers(s.val() || {}))
    return () => {
      off1()
      off2()
    }
  }, [gameId])

  useEffect(() => {
    const boot = async () => {
      try {
        const gRef = ref(db, `games/karuba/${gameId}`)
        const snap = await get(gRef)
        const g = snap.val()
        if (!g) return
        if (g.round == null || g.currentTile == null || g.status == null) {
          await update(gRef, { round: 0, currentTile: 0, status: "waiting", statusText: "Waiting host to start the game" })
        }
        const plist = await get(ref(db, `games/karuba/${gameId}/players`))
        await update(gRef, { playersCount: Object.keys(plist.val() || {}).length })
      } catch (e) {
        console.error("Boot error:", e)
      }
    }
    boot()
  }, [gameId])

  useEffect(() => {
    if (game?.status === "ended") setShowResult(true)
  }, [game?.status])

  useEffect(() => {
    if (game?.lastEvent) showToast(game.lastEvent)
  }, [game?.lastEvent])

  useEffect(() => {
    if (me?.alertMessage && me.alertMessage.at > lastAlertAtRef.current) {
      lastAlertAtRef.current = me.alertMessage.at
      showToast(me.alertMessage.text)
    }
  }, [me?.alertMessage])

  // Auto-ready when actedForRound and moves === 0, or when finished
  useEffect(() => {
    if (game?.status === "playing" && me) {
      const finished = !me.explorers || Object.keys(me.explorers).length === 0
      if ((me.actedForRound && me.moves === 0 && !me.doneForRound) || (finished && !me.doneForRound)) {
        onReadyNextRound(game, me, playerId, gameId, players, db)
      }
    }
  }, [me?.actedForRound, me?.moves, me?.doneForRound, me?.explorers, game?.status])

  // Idle reminder modal after 5s
  useEffect(() => {
    if (!me || !game || game.status !== "playing") return
    if (me.actedForRound && !me.doneForRound) {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current)
      idleTimerRef.current = setTimeout(() => setShowIdleModal(true), 5000)
    } else {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current)
      setShowIdleModal(false)
    }
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current)
    }
  }, [me?.actedForRound, me?.doneForRound, game?.status])

  // Skip generateTurnUid if current turn owner already finished
  useEffect(() => {
    if (!game || !players || !game.generateTurnUid) return
    const cur = players[game.generateTurnUid]
    if (!cur) return
    const finished = !cur.explorers || Object.keys(cur.explorers).length === 0
    if (!finished) return
    const ord = Object.values(players).sort((a, b) => a.joinedAt - b.joinedAt).map((p) => p.id)
    const idx = ord.indexOf(game.generateTurnUid)
    for (let offset = 1; offset < ord.length; offset++) {
      const nextId = ord[(idx + offset) % ord.length]
      const np = players[nextId]
      if (np?.explorers && Object.keys(np.explorers).length > 0) {
        update(ref(db, `games/karuba/${gameId}`), { generateTurnUid: nextId })
        break
      }
    }
  }, [game?.generateTurnUid, players])

  const isFinished = !me?.explorers || Object.keys(me.explorers).length === 0
  const order = useMemo(
    () => Object.values(players).sort((a, b) => a.joinedAt - b.joinedAt).map((p) => p.id),
    [players]
  )
  const activePreviewTile = me?.pendingReuseTile ?? (game?.currentTile && !me?.actedForRound ? game.currentTile : null)
  const canPlace =
    !!game &&
    !!me &&
    game.status === "playing" &&
    !isFinished &&
    (me.pendingReuseTile != null || (game.currentTile > 0 && !me.actedForRound))

  useEffect(() => {
    if (!canPlace) {
      setPreviewAt(null)
      return
    }
    if (previewAt && me?.board?.[previewAt.r]?.[previewAt.c] !== -1) {
      setPreviewAt(null)
    }
  }, [canPlace, me?.board, previewAt])

  const isHost = !!game && game.shuffleTurnUid === playerId
  const isGenerateTurnOwner = !!game && game.generateTurnUid === playerId
  const canGenerateValue = !!game && game.status === "playing" && game.round >= 2 && isGenerateTurnOwner && game.currentTile === 0

  const maybeAutoFinishMe = async (newExplorers: Record<string, ExplorerState>) => {
    if (!game || !me || game.status !== "playing") return
    if (Object.keys(newExplorers || {}).length > 0) return
    const updates: Record<string, any> = {}
    if (me.finishedAtRound == null) updates.finishedAtRound = game.round
    if (game.currentTile > 0 && !me.actedForRound) {
      const branches = getEffectiveTileMeta(game, me, game.currentTile)?.branches || []
      updates.moves = (me.moves || 0) + branches.length
      updates.lastDiscardDirs = branches
      updates.actedForRound = true
      updates.lastAction = "auto"
      updates.discardedTiles = [...(me.discardedTiles || []), game.currentTile]
      updates.usedTiles = { ...(me.usedTiles || {}), [game.currentTile]: true }
    }
    if (Object.keys(updates).length > 0) {
      await update(ref(db, `games/karuba/${gameId}/players/${playerId}`), updates)
    }
  }

  const runGhostAnim = async (
    color: ExplorerColor,
    from8: { r: number; c: number },
    to8: { r: number; c: number },
    afterCommit: () => Promise<void>
  ) => {
    setAnimGhost({ color, from8, to8, stage: 0 })
    await new Promise((r) => setTimeout(r, 120))
    for (let i = 1; i <= 12; i += 2) {
      setAnimGhost({ color, from8, to8, stage: i })
      await new Promise((r) => setTimeout(r, 45))
    }
    setAnimGhost({ color, from8, to8, stage: 13 })
    await new Promise((r) => setTimeout(r, 80))
    await afterCommit()
    setAnimGhost(null)
  }

  const moveOne = async (color: ExplorerColor, dir: Branch) => {
    try {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current)
      setShowIdleModal(false)
      if (!game || !me) return

      const playerSnap = await get(ref(db, `games/karuba/${gameId}/players/${playerId}`))
      const currentMe: Player = playerSnap.val()
      if (!currentMe || currentMe.moves <= 0) return

      const ex = currentMe.explorers?.[color]
      if (!ex) return

      const newMovesHistory = [...(currentMe.movesHistory || []), createMoveState(currentMe)]

      // Enter board from edge
      if (ex.onEdge) {
        const { side, index } = ex.onEdge
        const r = side === "W" ? index : side === "S" ? 5 : side === "E" ? index : 0
        const c = side === "W" ? 0 : side === "S" ? index : side === "E" ? 5 : index
        const tid = currentMe.board[r][c]
        if (tid <= 0) return
        const meta = getEffectiveTileMeta(game, currentMe, tid)
        if (!meta?.branches?.includes(side)) return
        if (isOccupiedByOther(r, c, currentMe.explorers, color)) return

        const from8 =
          side === "W" ? { r: r + 1, c: 0 } : side === "S" ? { r: 7, c: c + 1 } : side === "E" ? { r: r + 1, c: 7 } : { r: 0, c: c + 1 }
        const to8 = { r: r + 1, c: c + 1 }
        const { gain, addGold, addCrystal, nextClaimed, nextCollected } = calculateReward(
          tid,
          color,
          game.rewards,
          currentMe.claimedRewards,
          currentMe.collectedTiles
        )

        const cp = game.layout.checkpoints?.find((cpItem) => cpItem.r === r && cpItem.c === c && cpItem.color === color)
        const cpAlready = !!currentMe.checkpointsReached?.[color]
        const cpBonus = cp && !cpAlready && game.mode !== "advanced" ? 2 : 0
        const nextCheckpoints = cp ? { ...(currentMe.checkpointsReached || {}), [color]: true } : currentMe.checkpointsReached
        const shouldReveal = game.mode === "advanced" && isAdjacentToOwnTemple(r, c, color, tid, game, currentMe)
        const nextRevealed = shouldReveal ? { ...(currentMe.revealedTemples || {}), [color]: true } : currentMe.revealedTemples
        const nextPos = { r, c, entry: side }

        await runGhostAnim(color, from8, to8, async () => {
          await update(ref(db, `games/karuba/${gameId}/players/${playerId}`), {
            movesHistory: newMovesHistory,
            redoHistory: [],
            moves: currentMe.moves - 1,
            score: currentMe.score + gain + cpBonus,
            goldCount: (currentMe.goldCount || 0) + addGold,
            crystalCount: (currentMe.crystalCount || 0) + addCrystal,
            claimedRewards: nextClaimed,
            collectedTiles: nextCollected,
            ...(nextCheckpoints ? { checkpointsReached: nextCheckpoints } : {}),
            ...(nextRevealed ? { revealedTemples: nextRevealed } : {}),
            [`explorers/${color}`]: {
              color,
              onBoard: nextPos,
              pathHistory: [nextPos],
              stepsMoved: (ex.stepsMoved || 0) + 1,
            },
          })
        })
        return
      }

      // Move inside 6x6 board
      if (ex.onBoard) {
        const { r, c } = ex.onBoard
        const tid = currentMe.board[r][c]
        const res = validateInternalMove(r, c, dir, currentMe.board, game, currentMe, currentMe.explorers, color)
        if (!res) return
        const { nr, nc, nextTid } = res

        const r1 = calculateReward(nextTid, color, game.rewards, currentMe.claimedRewards, currentMe.collectedTiles)
        const r2 = calculateReward(tid, color, game.rewards, r1.nextClaimed, r1.nextCollected)

        const cp = game.layout.checkpoints?.find((cpItem) => cpItem.r === nr && cpItem.c === nc && cpItem.color === color)
        const cpAlready = !!currentMe.checkpointsReached?.[color]
        const cpBonus = cp && !cpAlready && game.mode !== "advanced" ? 2 : 0
        const nextCheckpoints = cp ? { ...(currentMe.checkpointsReached || {}), [color]: true } : currentMe.checkpointsReached
        const shouldReveal = game.mode === "advanced" && isAdjacentToOwnTemple(nr, nc, color, nextTid, game, currentMe)
        const nextRevealed = shouldReveal ? { ...(currentMe.revealedTemples || {}), [color]: true } : currentMe.revealedTemples
        const nextPos = { r: nr, c: nc, entry: opp(dir) }

        await runGhostAnim(color, { r: r + 1, c: c + 1 }, { r: nr + 1, c: nc + 1 }, async () => {
          await update(ref(db, `games/karuba/${gameId}/players/${playerId}`), {
            movesHistory: newMovesHistory,
            redoHistory: [],
            moves: currentMe.moves - 1,
            score: currentMe.score + r1.gain + r2.gain + cpBonus,
            goldCount: (currentMe.goldCount || 0) + r1.addGold + r2.addGold,
            crystalCount: (currentMe.crystalCount || 0) + r1.addCrystal + r2.addCrystal,
            claimedRewards: r2.nextClaimed,
            collectedTiles: r2.nextCollected,
            ...(nextCheckpoints ? { checkpointsReached: nextCheckpoints } : {}),
            ...(nextRevealed ? { revealedTemples: nextRevealed } : {}),
            [`explorers/${color}`]: {
              color,
              onBoard: nextPos,
              pathHistory: [...(ex.pathHistory || []), nextPos],
              stepsMoved: (ex.stepsMoved || 0) + 1,
            },
          })
        })
      }
    } catch (e: any) {
      setError("Explorer step error: " + e.message)
    }
  }

  const undoMove = async () => {
    if (!me?.movesHistory?.length) return
    const prev = me.movesHistory[me.movesHistory.length - 1]
    await update(ref(db, `games/karuba/${gameId}/players/${playerId}`), {
      explorers: prev.explorers,
      score: prev.score,
      moves: prev.moves,
      claimedRewards: prev.claimedRewards || { red: {}, blue: {}, brown: {}, yellow: {} },
      collectedTiles: prev.collectedTiles || {},
      checkpointsReached: prev.checkpointsReached || { red: false, blue: false, brown: false, yellow: false },
      goldCount: prev.goldCount,
      crystalCount: prev.crystalCount,
      movesHistory: me.movesHistory.slice(0, -1),
      redoHistory: [...(me.redoHistory || []), createMoveState(me)],
    })
  }

  const redoMove = async () => {
    if (!me?.redoHistory?.length) return
    const next = me.redoHistory[me.redoHistory.length - 1]
    await update(ref(db, `games/karuba/${gameId}/players/${playerId}`), {
      explorers: next.explorers,
      score: next.score,
      moves: next.moves,
      claimedRewards: next.claimedRewards || { red: {}, blue: {}, brown: {}, yellow: {} },
      collectedTiles: next.collectedTiles || {},
      checkpointsReached: next.checkpointsReached || { red: false, blue: false, brown: false, yellow: false },
      goldCount: next.goldCount,
      crystalCount: next.crystalCount,
      movesHistory: [...(me.movesHistory || []), createMoveState(me)],
      redoHistory: me.redoHistory.slice(0, -1),
    })
  }

  const handleEnterTemple = async (color: ExplorerColor, temple: TempleConfig) => {
    if (!game || !me) return
    await commitEnterTemple(color, temple, game, me, playerId, players, gameId, db, maybeAutoFinishMe)
    setAnimGhost(null)
  }

  if (error) return <div style={{ padding: 16, color: "red" }}>{error}</div>
  if (!game || !me) return <div style={{ padding: 16 }}>Loading game...</div>

  const handleTrash = () => {
    if (!canPlace || game.currentTile <= 0 || me.pendingReuseTile != null) return
    const branches = getEffectiveTileMeta(game, me, game.currentTile)?.branches || []
    if (confirm(`Discard tile? Gain +${branches.length} moves.`)) {
      discardTile(game.currentTile, branches, game, me, playerId, gameId, db)
    }
  }

  const vk = game.voteKick
  const remainingCount = vk ? Object.keys(players).filter((pid) => pid !== vk.targetId).length : 0
  const yesCount = vk ? Object.values(vk.votes || {}).filter(Boolean).length : 0
  const sabotageEligible = me.pendingSabotage
    ? Object.values(me.explorers || {}).filter((ex) => (ex.stepsMoved || 0) >= 2)
    : []

  return (
    <main className="page">
      <div className="page-inner">
        <div className="card" style={{ padding: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
            <h2 style={{ margin: 0 }} className="font-display">
              Jelajah Radiasi
            </h2>
            <span style={{ fontSize: 12, fontWeight: 800, padding: "4px 10px", borderRadius: 999, background: game.mode === "advanced" ? "#fef3c7" : "#ccfbf1", color: game.mode === "advanced" ? "#92400e" : "#115e59", textTransform: "uppercase" }}>
              {game.mode || "beginner"} mode
            </span>
          </div>

          <p style={{ margin: "8px 0 0", fontSize: 14 }}>
            Game ID: <strong>{gameId}</strong> |{" "}
            {game.status === "waiting"
              ? "Waiting host to start"
              : game.status === "playing" && game.currentTile === 0 && game.round >= 2
              ? isGenerateTurnOwner
                ? "Your turn to generate tile"
                : `Waiting for ${players[game.generateTurnUid]?.name || "player"} to generate tile`
              : `Round ${game.round} of 36`}
          </p>

          <Controls
            isHost={isHost}
            status={game.status}
            round={game.round}
            canGenerate={canGenerateValue}
            onStartOrGenerate={() => onStartOrGenerate(game, gameId, isHost, isGenerateTurnOwner, order, db)}
            onReady={() => onReadyNextRound(game, me, playerId, gameId, players, db)}
            onShowScoreboard={() => setShowResult(true)}
            readyDisabled={!me.actedForRound || me.doneForRound}
            waitingLabel=""
            playerMoves={me.moves}
            unfinishedExplorers={Object.keys(me.explorers || {}).length}
          />

          <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 12, flexWrap: "wrap" }}>
            <strong>{me.pendingReuseTile != null ? "Reusing Tile:" : "Current Tile:"}</strong>
            {me.pendingReuseTile != null ? (
              <TileIcon
                id={me.pendingReuseTile}
                tilesMeta={(game.tilesMeta || {}) as any}
                tileOverrides={me.tileOverrides}
                size={40}
                reward={game.rewards?.[me.pendingReuseTile]}
              />
            ) : me.actedForRound ? (
              <span>{me.lastAction === "placed" ? "Placed!" : "Discarded!"}</span>
            ) : game.currentTile > 0 ? (
              <TileIcon
                id={game.currentTile}
                tilesMeta={(game.tilesMeta || {}) as any}
                tileOverrides={me.tileOverrides}
                size={40}
                reward={game.rewards?.[game.currentTile]}
              />
            ) : (
              <span>-</span>
            )}
            <span>| Moves: <strong>{me.moves}</strong> | Score: <strong>{me.score}</strong></span>
            {game.status === "playing" && (
              <button
                type="button"
                onClick={() => setShowShop(true)}
                style={{ padding: "6px 12px", borderRadius: 8, background: "#0f766e", color: "#fff", border: "none", fontWeight: 700, cursor: "pointer" }}
              >
                Shop
              </button>
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, marginTop: 10 }}>
            <img
              src="/trash.svg"
              alt="Trash"
              title={game.currentTile > 0 && canPlace && me.pendingReuseTile == null ? "Discard tile" : "Unavailable"}
              onClick={handleTrash}
              style={{ width: 30, height: 30, cursor: game.currentTile > 0 && canPlace && me.pendingReuseTile == null ? "pointer" : "default", opacity: game.currentTile > 0 && canPlace && me.pendingReuseTile == null ? 1 : 0.45 }}
            />
            <img src="/discarded.svg" alt="Discarded Tiles" title="Discarded Tiles" onClick={() => setShowDiscardList(true)} style={{ width: 38, height: 38, cursor: "pointer" }} />
            <img
              src="/arrows/arrow_left.svg"
              alt="Undo Move"
              title="Undo Move"
              onClick={undoMove}
              style={{ width: 38, height: 38, cursor: me.movesHistory?.length ? "pointer" : "default", opacity: me.movesHistory?.length ? 1 : 0.45 }}
            />
            <img
              src="/arrows/arrow_right.svg"
              alt="Redo Move"
              title="Redo Move"
              onClick={redoMove}
              style={{ width: 38, height: 38, cursor: me.redoHistory?.length ? "pointer" : "default", opacity: me.redoHistory?.length ? 1 : 0.45 }}
            />
          </div>
        </div>

        {/* Active Vote Kick Banner */}
        {vk && vk.targetId !== playerId && (
          <div className="card" style={{ padding: 12, background: "#fef2f2", borderColor: "#fecaca", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
            <span style={{ fontSize: 14, color: "#991b1b" }}>
              Vote kick <strong>{vk.targetName}</strong>? ({yesCount}/{remainingCount} yes — needs 100%)
            </span>
            <div style={{ display: "flex", gap: 8 }}>
              {!vk.votes?.[playerId] && (
                <button type="button" onClick={() => castVoteKick(game, gameId, players, playerId, true, db)} style={{ padding: "6px 10px", borderRadius: 6, background: "#dc2626", color: "#fff", border: "none", cursor: "pointer" }}>
                  Vote Yes
                </button>
              )}
              <button type="button" onClick={() => castVoteKick(game, gameId, players, playerId, false, db)} style={{ padding: "6px 10px", borderRadius: 6, background: "#fff", border: "1px solid #cbd5e1", cursor: "pointer" }}>
                Dismiss
              </button>
            </div>
          </div>
        )}

        <div className="board-scroll">
          <div className="board-frame">
            <Board
              myPlayerId={playerId}
              mode={game.mode || "beginner"}
              board={me.board}
              tilesMeta={(game.tilesMeta || {}) as any}
              tileOverrides={me.tileOverrides}
              rewards={game.rewards || {}}
              collectedTiles={me.collectedTiles}
              checkpoints={game.layout?.checkpoints || []}
              checkpointsReached={me.checkpointsReached}
              revealedTemples={me.revealedTemples}
              canPlace={canPlace}
              onPlace={(r, c) => placeTile(r, c, game, me, playerId, gameId, db)}
              previewTileId={activePreviewTile}
              previewAt={previewAt}
              onPreview={(r, c) => setPreviewAt({ r, c })}
              myMoves={me.moves}
              myExplorers={me.explorers}
              temples={getPlayerTemples(game, me)}
              templeWins={game.templeWins || []}
              onMoveOne={moveOne}
              onEnterTemple={handleEnterTemple}
              animGhost={animGhost}
              isFinished={isFinished}
            />
          </div>
        </div>

        <div className="card" style={{ padding: 18 }}>
          <h3 style={{ marginTop: 0, marginBottom: 10 }} className="font-display">Players</h3>
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 6 }}>
            {Object.values(players)
              .sort((a, b) => b.score - a.score)
              .map((p) => {
                const isTurn = game.generateTurnUid === p.id && game.round >= 2 && game.currentTile === 0
                const pFinished = !p.explorers || Object.keys(p.explorers).length === 0
                const state = pFinished ? "finished" : p.doneForRound ? "ready ✓" : p.actedForRound ? "placed tile" : "playing"
                return (
                  <li key={p.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontWeight: isTurn ? 700 : 400 }}>
                    <span>
                      {p.name} — Score: {p.score} ({state})
                    </span>
                    {p.id !== playerId && !vk && Object.keys(players).length > 1 && (
                      <button
                        type="button"
                        onClick={() => initiateVoteKick(gameId, p, playerId, db)}
                        style={{ padding: "3px 8px", fontSize: 12, borderRadius: 6, border: "1px solid #fca5a5", background: "#fff", color: "#b91c1c", cursor: "pointer" }}
                      >
                        Kick
                      </button>
                    )}
                  </li>
                )
              })}
          </ul>
        </div>

        {showDiscardList && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }} onClick={() => setShowDiscardList(false)}>
            <div style={{ background: "#fff", padding: 16, borderRadius: 10, width: 360 }} onClick={(e) => e.stopPropagation()}>
              <h4 style={{ marginTop: 0 }} className="font-display">Discarded Tiles</h4>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {me.discardedTiles?.length ? (
                  me.discardedTiles.map((tid, i) => (
                    <TileIcon key={`${tid}-${i}`} id={tid} tilesMeta={(game.tilesMeta || {}) as any} size={42} reward={game.rewards?.[tid]} />
                  ))
                ) : (
                  <div>No discarded tiles</div>
                )}
              </div>
              <div style={{ marginTop: 10, textAlign: "center" }}>
                <button onClick={() => setShowDiscardList(false)}>Close</button>
              </div>
            </div>
          </div>
        )}

        <ShopModal isOpen={showShop} onClose={() => setShowShop(false)} game={game} me={me} players={players} gameId={gameId} />

        <ResultModal game={game} players={players} showResult={showResult} setShowResult={setShowResult} />

        {/* Sabotage -2 Moves Choice Modal */}
        {me.pendingSabotage && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1400 }}>
            <div style={{ background: "#fff", padding: 20, borderRadius: 12, width: "min(360px, 92vw)", textAlign: "center" }}>
              <h3 style={{ marginTop: 0 }} className="font-display">Sabotage (-2 Moves)</h3>
              <p style={{ fontSize: 14, color: "#475569" }}>
                {me.pendingSabotage.fromPlayerName} sabotaged you! Choose an explorer to move back 2 spaces:
              </p>
              <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
                {sabotageEligible.map((ex) => (
                  <button
                    key={ex.color}
                    type="button"
                    onClick={() => resolveSabotageChoice(game, me, gameId, ex.color)}
                    style={{ padding: "8px 14px", borderRadius: 8, border: "1px solid #cbd5e1", background: "#f8fafc", fontWeight: 700, textTransform: "capitalize", cursor: "pointer" }}
                  >
                    {ex.color} ({ex.stepsMoved} moves)
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {showIdleModal && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1200 }}>
            <div style={{ background: "#fff", padding: 24, borderRadius: 12, width: 320, textAlign: "center" }}>
              <h3 style={{ marginTop: 0, marginBottom: 12 }} className="font-display">Ready for next round?</h3>
              <p style={{ marginBottom: 18, color: "#64748b", fontSize: 14 }}>You have acted this round but haven't clicked ready yet.</p>
              <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
                <button type="button" onClick={() => setShowIdleModal(false)} style={{ padding: "8px 14px", border: "1px solid #cbd5e1", background: "#f8fafc", borderRadius: 6, cursor: "pointer" }}>
                  Not yet
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowIdleModal(false)
                    onReadyNextRound(game, me, playerId, gameId, players, db)
                  }}
                  style={{ padding: "8px 14px", border: "none", background: "#0f766e", color: "#fff", borderRadius: 6, cursor: "pointer", fontWeight: 700 }}
                >
                  Yes, ready!
                </button>
              </div>
            </div>
          </div>
        )}

        {toastMessage && (
          <div
            onClick={() => setToastMessage(null)}
            style={{ position: "fixed", top: 18, left: "50%", transform: "translateX(-50%)", background: "#0f172a", color: "#fff", padding: "10px 18px", borderRadius: 8, zIndex: 1500, maxWidth: 400, textAlign: "center", fontSize: 14, cursor: "pointer" }}
          >
            {toastMessage}
          </div>
        )}
      </div>
    </main>
  )
}
