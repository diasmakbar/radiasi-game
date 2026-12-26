import { useEffect, useMemo, useState } from "react"
import { db, ref, onValue, update } from "../firebase"
import { getPlayerId } from "../lib/playerId"
import type { GameState } from "../lib/types"
import type { Tile } from "../lib/tiles"
import { tileImage, tileName, sortTiles } from "../lib/tiles"
import { getWaits, isWinningHand } from "../lib/hand"
import { scoreHand } from "../lib/scoring"
import {
  startGame,
  discardTile,
  drawTile,
  applyClaim,
  botTurn,
  botClaim,
  nextGame,
  voteKick,
  seatWind,
  joinGame,
  declareWin,
  normalizeGame,
} from "../lib/room"
import HelpModal from "../components/HelpModal"

function TileImg({ tile, small, onClick, selected, disabled }: { tile: Tile; small?: boolean; onClick?: () => void; selected?: boolean; disabled?: boolean }) {
  const cls = `tile${small ? " small" : ""}${selected ? " selected" : ""}`
  if (onClick) {
    return (
      <button className={cls} onClick={onClick} disabled={disabled} aria-label={tileName(tile)}>
        <img src={tileImage(tile)} alt={tileName(tile)} width={small ? 30 : 44} height={small ? 38 : 55} />
      </button>
    )
  }
  return (
    <span className={cls}>
      <img src={tileImage(tile)} alt={tileName(tile)} width={small ? 30 : 44} height={small ? 38 : 55} />
    </span>
  )
}

function TileBack({ small }: { small?: boolean }) {
  return <span className={`tile back${small ? " small" : ""}`} aria-hidden="true" />
}

export default function Room({ roomId }: { roomId: string }) {
  const [game, setGame] = useState<GameState | null>(null)
  const [error, setError] = useState("")
  const [selected, setSelected] = useState<Tile | null>(null)
  const [showHelp, setShowHelp] = useState(false)
  const [showSituation, setShowSituation] = useState(false)
  const [showAnalyse, setShowAnalyse] = useState(false)
  const [showVisible, setShowVisible] = useState(false)
  const [toast, setToast] = useState("")

  const playerName = (history.state as { playerName?: string } | null)?.playerName || "Player"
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

  useEffect(() => {
    if (!game) return
    if (game.lastEvent) setToast(game.lastEvent)
  }, [game?.lastEvent])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(""), 3000)
    return () => clearTimeout(t)
  }, [toast])

  const me = game?.players[playerId]
  const isHost = game?.hostId === playerId
  const mySeat = me?.seat ?? 0
  const myTurn = game?.status === "playing" && game.turnSeat === mySeat && !game.pendingClaim

  const seats = useMemo(() => {
    if (!game) return []
    return [0, 1, 2, 3].map((s) => Object.values(game.players).find((p) => p.seat === s) ?? null)
  }, [game])

  async function commit(next: GameState) {
    await update(ref(db, `games/mahjong/${roomId}`), next)
  }

  async function onStart() {
    if (!game) return
    await commit(startGame(game))
  }

  async function onDiscard() {
    if (!game || !me || selected === null) return
    const next = discardTile(game, playerId, selected)
    setSelected(null)
    await commit(next)
  }

  async function onDraw() {
    if (!game || !me) return
    await commit(drawTile(game, playerId))
  }

  async function onClaim(option: { type: "chow" | "pung" | "kong" | "hu"; tiles: Tile[] }) {
    if (!game) return
    await commit(applyClaim(game, playerId, option))
  }

  async function onPass() {
    if (!game) return
    await commit({ ...game, pendingClaim: null })
  }

  async function onSelfDrawWin() {
    if (!game) return
    await commit(declareWin(game, playerId, true))
  }

  async function onNextGame() {
    if (!game) return
    await commit(nextGame(game))
  }

  async function onKick(targetId: string) {
    if (!game) return
    await commit(voteKick(game, playerId, targetId))
  }

  useEffect(() => {
    if (!game || game.status !== "playing") return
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
  }, [game?.turnSeat, game?.pendingClaim, game?.status])

  if (error) {
    return (
      <main className="page">
        <div className="card">
          <h1 className="title">Room not found</h1>
          <p className="subtitle">{error}</p>
          <button className="btn" onClick={() => (location.href = "/")}>
            Back to lobby
          </button>
        </div>
      </main>
    )
  }

  if (!game) {
    return (
      <main className="page">
        <div className="card">
          <p className="muted">Loading room...</p>
        </div>
      </main>
    )
  }

  if (game.status === "waiting") {
    const humans = Object.values(game.players).filter((p) => !p.isBot)
    return (
      <main className="page">
        <div className="card">
          <h1 className="title">Room {roomId}</h1>
          <p className="subtitle">Waiting for players. Empty seats become bots when the host starts.</p>
          <ul className="fan-list">
            {humans.map((p) => (
              <li key={p.id}>
                <span>{p.name}</span>
                <span className="muted">seat {p.seat + 1}</span>
              </li>
            ))}
          </ul>
          <hr className="divider" />
          {isHost ? (
            <button className="btn" onClick={onStart}>
              Start game
            </button>
          ) : (
            <p className="muted">Waiting for the host to start.</p>
          )}
          <button className="btn ghost" style={{ marginTop: 8 }} onClick={() => setShowHelp(true)}>
            How to play
          </button>
        </div>
        <HelpModal open={showHelp} onClose={() => setShowHelp(false)} />
      </main>
    )
  }

  const myHand = me ? sortTiles(me.hand) : []
  const myFlowers = me?.flowers ?? []
  const myMelds = me?.melds ?? []
  const waits = me ? getWaits(myHand, myMelds) : []
  const canWin = me ? isWinningHand(myHand, myMelds) : false
  const claim = game.pendingClaim && game.pendingClaim.playerId === playerId ? game.pendingClaim : null
  const visibleTiles = Object.values(game.players).flatMap((p) => [...p.discards, ...p.melds.flatMap((m) => m.tiles)])

  const score = me && canWin
    ? scoreHand(myHand, myMelds, {
        seatWind: seatWind(mySeat, game.dealerSeat),
        prevailingWind: game.prevailingWind,
        selfDrawn: false,
        concealed: myMelds.every((m) => m.concealed),
        lastTile: false,
        lastTileDraw: false,
        lastTileClaim: false,
        robbingKong: false,
        replacementTile: false,
        flowers: myFlowers.length,
        waitType: "none",
      })
    : null

  return (
    <div className="table-wrap">
      <div className="table-top">
        <div>
          <strong>Room {roomId}</strong>
          <span className="muted"> · Game {game.gameInRound + 1}/16 · Wind {["East", "South", "West", "North"][Math.floor(game.gameInRound / 4) % 4]}</span>
        </div>
        <div className="row" style={{ flex: "0 0 auto" }}>
          <button className="btn ghost" onClick={() => setShowSituation(true)}>
            Situation
          </button>
          <button className="btn ghost" onClick={() => setShowAnalyse(true)}>
            Analyse
          </button>
          <button className="btn ghost" onClick={() => setShowVisible(true)}>
            Visible
          </button>
          <button className="btn ghost" onClick={() => setShowHelp(true)}>
            Help
          </button>
        </div>
      </div>

      <div className="table-center">
        {seats.map((p, idx) => {
          if (!p) return <div key={idx} className="seat" />
          const isMe = p.id === playerId
          const active = game.turnSeat === p.seat
          return (
            <div key={p.id} className={`seat${active ? " active" : ""}`}>
              <div className="seat-name">
                <span>
                  {p.name}
                  {p.isBot ? " (bot)" : ""}
                </span>
                <span className="tag">
                  {["East", "South", "West", "North"][(p.seat - game.dealerSeat + 4) % 4]} · {p.score}
                </span>
              </div>
              {!isMe && (
                <div className="tiles">
                  {p.hand.map((_, i) => (
                    <TileBack key={i} small />
                  ))}
                </div>
              )}
              {p.melds.length > 0 && (
                <div className="tiles">
                  {p.melds.flatMap((m, mi) => m.tiles.map((t, ti) => <TileImg key={`${mi}-${ti}`} tile={t} small />))}
                </div>
              )}
              {p.flowers.length > 0 && (
                <div className="tiles">
                  {p.flowers.map((t, i) => (
                    <TileImg key={i} tile={t} small />
                  ))}
                </div>
              )}
              {!isMe && !p.isBot && (
                <button className="btn ghost" style={{ padding: "4px 8px", fontSize: 12 }} onClick={() => onKick(p.id)}>
                  Vote kick
                </button>
              )}
            </div>
          )
        })}
      </div>

      <div className="center">
        <div className="center-head">
          <span>Wall: {game.wall.length}</span>
          <span>{game.lastDiscard ? `Last discard: ${tileName(game.lastDiscard.tile)}` : "No discard"}</span>
        </div>
        <div className="discards">
          {game.lastDiscard && <TileImg tile={game.lastDiscard.tile} small />}
        </div>
      </div>

      <div className="hand">
        <div className="hand-tiles">
          {myHand.map((t, i) => (
            <TileImg
              key={`${t}-${i}`}
              tile={t}
              selected={selected === t}
              onClick={() => setSelected(selected === t ? null : t)}
              disabled={!myTurn}
            />
          ))}
        </div>
        {myFlowers.length > 0 && (
          <div className="tiles" style={{ justifyContent: "center" }}>
            {myFlowers.map((t, i) => (
              <TileImg key={i} tile={t} small />
            ))}
          </div>
        )}
        {myMelds.length > 0 && (
          <div className="tiles" style={{ justifyContent: "center" }}>
            {myMelds.flatMap((m, mi) => m.tiles.map((t, ti) => <TileImg key={`${mi}-${ti}`} tile={t} small />))}
          </div>
        )}

        <div className="actions">
          {claim ? (
            <>
              {claim.options.map((o, i) => (
                <button key={i} className="btn" onClick={() => onClaim(o)}>
                  {o.type === "hu" ? "Win" : o.type === "chow" ? "Chow" : o.type === "pung" ? "Pong" : "Kong"}
                </button>
              ))}
              <button className="btn ghost" onClick={onPass}>
                Pass
              </button>
            </>
          ) : myTurn ? (
            <>
              {canWin && (
                <button className="btn" onClick={onSelfDrawWin}>
                  Win
                </button>
              )}
              <button className="btn" onClick={onDiscard} disabled={selected === null}>
                Discard
              </button>
              {myHand.length < 14 && (
                <button className="btn secondary" onClick={onDraw}>
                  Draw
                </button>
              )}
            </>
          ) : (
            <span className="muted">Waiting for {seats.find((p) => p?.seat === game.turnSeat)?.name ?? "player"}...</span>
          )}
        </div>

        {waits.length > 0 && (
          <p className="muted" style={{ textAlign: "center", margin: 0 }}>
            Waiting for: {waits.map(tileName).join(", ")}
          </p>
        )}
        {score && (
          <p className="muted" style={{ textAlign: "center", margin: 0 }}>
            Hand score: {score.total} fan {score.meetsMinimum ? "" : "(needs 8)"}
          </p>
        )}
      </div>

      {game.status === "ended" && (
        <div className="modal-backdrop">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="end-title">
            <h2 id="end-title">Round complete</h2>
            <ul className="fan-list">
              {Object.values(game.players)
                .sort((a, b) => b.score - a.score)
                .map((p) => (
                  <li key={p.id}>
                    <span>{p.name}</span>
                    <span>{p.score}</span>
                  </li>
                ))}
            </ul>
            <button className="btn" style={{ marginTop: 12 }} onClick={onNextGame}>
              Next game
            </button>
          </div>
        </div>
      )}

      {showSituation && (
        <div className="modal-backdrop" onClick={() => setShowSituation(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="sit-title" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowSituation(false)} aria-label="Close">
              ×
            </button>
            <h2 id="sit-title">Situation</h2>
            <ul className="fan-list">
              {Object.values(game.players)
                .sort((a, b) => b.score - a.score)
                .map((p) => (
                  <li key={p.id}>
                    <span>{p.name}</span>
                    <span>
                      {p.score} · {p.hand.length} tiles · {p.melds.length} melds
                    </span>
                  </li>
                ))}
            </ul>
            <p className="muted">Wall tiles left: {game.wall.length}</p>
          </div>
        </div>
      )}

      {showAnalyse && (
        <div className="modal-backdrop" onClick={() => setShowAnalyse(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="ana-title" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowAnalyse(false)} aria-label="Close">
              ×
            </button>
            <h2 id="ana-title">Analyse</h2>
            <p className="muted">Your hand: {myHand.map(tileName).join(", ")}</p>
            <p className="muted">Waiting for: {waits.length > 0 ? waits.map(tileName).join(", ") : "not ready"}</p>
            {score && (
              <>
                <p className="muted">Fan total: {score.total}</p>
                <ul className="fan-list">
                  {score.fans.map((f, i) => (
                    <li key={i}>
                      <span>{f.name}</span>
                      <span>{f.value}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      )}

      {showVisible && (
        <div className="modal-backdrop" onClick={() => setShowVisible(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="vis-title" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowVisible(false)} aria-label="Close">
              ×
            </button>
            <h2 id="vis-title">Visible tiles</h2>
            <div className="tiles">
              {visibleTiles.map((t, i) => (
                <TileImg key={i} tile={t} small />
              ))}
            </div>
          </div>
        </div>
      )}

      <HelpModal open={showHelp} onClose={() => setShowHelp(false)} />
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
