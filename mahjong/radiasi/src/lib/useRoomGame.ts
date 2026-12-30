import { useEffect, useMemo, useState } from "react"
import { db, ref, onValue, update } from "../firebase"
import { getPlayerId } from "./playerId"
import type { ClaimOption, GameState } from "./types"
import { sortTiles } from "./tiles"
import {
  discardTile,
  drawTile,
  applyClaim,
  botTurn,
  botClaim,
  nextGame,
  voteKick,
  joinGame,
  declareWin,
  normalizeGame,
  autoDraw,
  setReady,
  finishDice,
  stepDeal,
} from "./room"

const PLAYER_NAME_KEY = "mahjong-playerName"

export function useRoomGame(roomId: string, lobbyPath: string) {
  const [game, setGame] = useState<GameState | null>(null)
  const [error, setError] = useState("")

  const stateName = (history.state as { playerName?: string } | null)?.playerName
  if (stateName) localStorage.setItem(PLAYER_NAME_KEY, stateName)
  const playerName = stateName || localStorage.getItem(PLAYER_NAME_KEY) || "Player"
  const playerId = getPlayerId(playerName)

  useEffect(() => {
    const off = onValue(ref(db, `games/mahjong/${roomId}`), (snap) => {
      const val = snap.val() as GameState | null
      if (!val) {
        setError("Room not found.")
        return
      }
      setGame(normalizeGame(val))
    })
    return () => off()
  }, [roomId])

  useEffect(() => {
    if (!game || game.status !== "waiting") return
    if (game.players[playerId]) return
    const next = joinGame(game, playerId, playerName)
    if (next !== game) update(ref(db, `games/mahjong/${roomId}`), next)
  }, [game?.status, game?.players, playerId, playerName, roomId])

  // Direct room URLs / reloads lose history.state; fall back to the human seat so the bottom hand still renders.
  const me = game?.players[playerId] ?? Object.values(game?.players ?? {}).find((p) => !p.isBot)
  const mySeat = me?.seat ?? 0
  const myTurn = game?.status === "playing" && game.turnSeat === mySeat && !game.pendingClaim

  const seats = useMemo(() => {
    if (!game) return []
    return [0, 1, 2, 3].map((s) => Object.values(game.players).find((p) => p.seat === s) ?? null)
  }, [game])

  async function commit(next: GameState) {
    await update(ref(db, `games/mahjong/${roomId}`), next)
  }

  async function onReady() {
    if (!game) return
    await commit(setReady(game, playerId, true))
  }

  async function onDiceDone() {
    if (!game) return
    await commit(finishDice(game))
  }

  async function onDealStep() {
    if (!game) return
    await commit(stepDeal(game))
  }

  async function discardAt(i: number) {
    if (!game || !me) return
    const tile = sortTiles(me.hand)[i]
    if (tile === undefined) return
    await commit(discardTile(game, playerId, tile))
  }

  async function onClaim(option: ClaimOption) {
    if (!game) return
    await commit(applyClaim(game, playerId, option))
  }

  async function onPass() {
    if (!game) return
    await commit(autoDraw({ ...game, pendingClaim: null }))
  }

  async function onDraw() {
    if (!game || !me) return
    await commit(drawTile(game, playerId))
  }

  async function onSelfDrawWin() {
    if (!game) return
    await commit(declareWin(game, playerId, true))
  }

  async function onNextGame() {
    if (!game) return
    if (game.handInMatch + 1 >= game.matchLength) {
      history.pushState({ playerName }, "", lobbyPath)
      window.dispatchEvent(new PopStateEvent("popstate"))
      return
    }
    await commit(nextGame(game))
  }

  async function onKick(targetId: string) {
    if (!game) return
    await commit(voteKick(game, playerId, targetId))
  }

  useEffect(() => {
    if (!game || game.phase !== "deal") return
    const t = setTimeout(() => commit(stepDeal(game)), game.dealStep >= 5 ? 1000 : 500)
    return () => clearTimeout(t)
  }, [game?.phase, game?.dealStep, game?.dealSeatIndex])

  useEffect(() => {
    if (!game || game.status !== "playing" || game.phase !== "playing") return
    if (game.pendingClaim) {
      const p = game.players[game.pendingClaim.playerId]
      if (p?.isBot) {
        const t = setTimeout(() => commit(botClaim(game)), 500)
        return () => clearTimeout(t)
      }
      return
    }
    const current = Object.values(game.players).find((p) => p.seat === game.turnSeat)
    if (current?.isBot) {
      const t = setTimeout(() => commit(botTurn(game)), 600)
      return () => clearTimeout(t)
    }
  }, [game?.turnSeat, game?.pendingClaim, game?.status, game?.phase])

  return {
    game,
    error,
    playerId,
    me,
    mySeat,
    myTurn,
    seats,
    onReady,
    onDiceDone,
    onDealStep,
    discardAt,
    onClaim,
    onPass,
    onDraw,
    onSelfDrawWin,
    onNextGame,
    onKick,
  }
}
