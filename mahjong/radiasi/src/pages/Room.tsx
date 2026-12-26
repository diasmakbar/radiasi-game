import { useEffect, useMemo, useState } from "react"
import { db, ref, onValue, update } from "../firebase"
import { getPlayerId } from "../lib/playerId"
import type { GameState, PlayerState } from "../lib/types"
import type { Tile, TilePrefix } from "../lib/tiles"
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
  joinGame,
  declareWin,
  normalizeGame,
  winContext,
  autoDraw,
  maxHandSize,
} from "../lib/room"
import HelpModal from "../components/HelpModal"

type SeatSide = "bottom" | "top" | "left" | "right" | "claim"

const SEAT_BODY: Record<SeatSide, string> = {
  bottom: "/tiles/player0_hand_baipai.png",
  top: "/tiles/duimian_pushdown_baipai.png",
  left: "/tiles/leftright_pushdown_baipai.png",
  right: "/tiles/leftright_pushdown_baipai.png",
  claim: "/tiles/center_big_baipai.png",
}

const DISCARD_BODY: Record<SeatSide, string> = {
  bottom: "/tiles/player0_pushdown_baipai.png",
  top: "/tiles/duimian_pushdown_baipai.png",
  left: "/tiles/leftright_pushdown_baipai.png",
  right: "/tiles/leftright_pushdown_baipai.png",
  claim: "/tiles/center_big_baipai.png",
}

const SEAT_GLYPH: Record<SeatSide, TilePrefix> = {
  bottom: "player0_hand_pai",
  top: "duimian_pushdown",
  left: "left_pushdown",
  right: "right_pushdown",
  claim: "player0_pushdown",
}

const DISCARD_GLYPH: Record<SeatSide, TilePrefix> = {
  bottom: "player0_pushdown",
  top: "duimian_pushdown",
  left: "left_pushdown",
  right: "right_pushdown",
  claim: "player0_pushdown",
}

function TileFace({
  tile,
  size = "hand",
  seat = "bottom",
  kind = "hand",
  onClick,
  selected,
  disabled,
  drawn,
  drawnEdge,
  rotate,
}: {
  tile: Tile
  size?: "hand" | "discard" | "small" | "claim"
  seat?: SeatSide
  kind?: "hand" | "discard" | "claim"
  onClick?: () => void
  selected?: boolean
  disabled?: boolean
  drawn?: boolean
  drawnEdge?: "left" | "right" | "both"
  rotate?: "cw" | "ccw"
}) {
  const body = kind === "hand" ? SEAT_BODY[seat] : DISCARD_BODY[seat]
  const glyphPrefix = kind === "hand" ? SEAT_GLYPH[seat] : DISCARD_GLYPH[seat]
  const cls = `tile-face ${size} seat-${seat} kind-${kind}${selected ? " selected" : ""}${drawn ? ` drawn drawn-${drawnEdge ?? "both"}` : ""}${rotate ? ` rotate-${rotate}` : ""}`
  const inner = tile >= 41 ? (
    <img className="tile-glyph flower" src={tileImage(tile)} alt={tileName(tile)} />
  ) : (
    <>
      <img className="tile-body" src={body} alt="" aria-hidden="true" />
      <span className="tile-face-area">
        <img className="tile-glyph" src={tileImage(tile, glyphPrefix)} alt={tileName(tile)} />
      </span>
    </>
  )
  const content = <span className="tile-inner">{inner}</span>
  if (onClick) {
    return (
      <button className={cls} onClick={onClick} disabled={disabled} aria-label={tileName(tile)}>
        {content}
      </button>
    )
  }
  return <span className={cls}>{content}</span>
}

function TileBack({ side }: { side: "top" | "left" | "right" }) {
  const src = side === "top" ? "/tiles/duimian_hand.png" : side === "left" ? "/tiles/left_hand.png" : "/tiles/right_hand.png"
  return <img className={`tile-back ${side}`} src={src} alt="" aria-hidden="true" />
}

const DISCARD_PER_ROW = 6

function DiscardRow({ tiles, side }: { tiles: Tile[]; side: "top" | "bottom" | "left" | "right" }) {
  if (tiles.length === 0) return null
  const rotate = side === "left" ? "cw" : side === "right" ? "ccw" : undefined
  const rows: Tile[][] = []
  for (let i = 0; i < tiles.length; i += DISCARD_PER_ROW) {
    rows.push(tiles.slice(i, i + DISCARD_PER_ROW))
  }
  return (
    <div className={`discard-row ${side}`}>
      {rows.map((row, ri) => (
        <div key={ri} className="discard-line">
          {row.map((t, i) => (
            <TileFace key={i} tile={t} size="discard" seat={side} kind="discard" rotate={rotate} />
          ))}
        </div>
      ))}
    </div>
  )
}

export default function Room({ roomId }: { roomId: string }) {
  const [game, setGame] = useState<GameState | null>(null)
  const [error, setError] = useState("")
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [chiSelect, setChiSelect] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [showSituation, setShowSituation] = useState(false)
  const [showAnalyse, setShowAnalyse] = useState(false)
  const [showVisible, setShowVisible] = useState(false)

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

  const me = game?.players[playerId]
  const isHost = game?.hostId === playerId
  const mySeat = me?.seat ?? 0
  const myTurn = game?.status === "playing" && game.turnSeat === mySeat && !game.pendingClaim

  const seats = useMemo(() => {
    if (!game) return []
    return [0, 1, 2, 3].map((s) => Object.values(game.players).find((p) => p.seat === s) ?? null)
  }, [game])

  const bySeat = (seat: number): PlayerState | null => seats[seat] ?? null
  const bottom = bySeat(mySeat)
  const right = bySeat((mySeat + 1) % 4)
  const top = bySeat((mySeat + 2) % 4)
  const left = bySeat((mySeat + 3) % 4)

  async function commit(next: GameState) {
    await update(ref(db, `games/mahjong/${roomId}`), next)
  }

  async function onStart() {
    if (!game) return
    await commit(startGame(game))
  }

  async function onDiscard() {
    if (!game || !me || selectedIndex === null) return
    const tile = myHand[selectedIndex]
    if (tile === undefined) return
    const next = discardTile(game, playerId, tile)
    setSelectedIndex(null)
    await commit(next)
  }

  async function onClaim(option: { type: "chow" | "pung" | "kong" | "hu"; tiles: Tile[] }) {
    if (!game) return
    setChiSelect(false)
    await commit(applyClaim(game, playerId, option))
  }

  async function onPass() {
    if (!game) return
    setChiSelect(false)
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
    await commit(nextGame(game))
  }

  async function onKick(targetId: string) {
    if (!game) return
    await commit(voteKick(game, playerId, targetId))
  }

  useEffect(() => {
    setChiSelect(false)
  }, [game?.pendingClaim?.tile, game?.pendingClaim?.playerId])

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
  const drawnIndex = me?.drawnTile != null ? myHand.indexOf(me.drawnTile) : -1
  const myFlowers = me?.flowers ?? []
  const myMelds = me?.melds ?? []
  const waits = me ? getWaits(myHand, myMelds) : []
  const complete = me ? isWinningHand(myHand, myMelds) : false
  const claim = game.pendingClaim && game.pendingClaim.playerId === playerId ? game.pendingClaim : null
  const chowOptions = claim ? claim.options.filter((o) => o.type === "chow") : []
  const otherOptions = claim ? claim.options.filter((o) => o.type !== "chow") : []
  const visibleTiles = Object.values(game.players).flatMap((p) => [...p.discards, ...p.melds.flatMap((m) => m.tiles)])

  const score = me && complete
    ? scoreHand(myHand, myMelds, winContext(game, me, false))
    : null
  const canWin = !!score && score.meetsMinimum

  const windName = ["East", "South", "West", "North"][Math.floor(game.gameInRound / 4) % 4]

  return (
    <div className="table-screen">
      <div className="table-bar">
        <div>
          <strong>Room {roomId}</strong>
          <span className="muted"> · Game {game.gameInRound + 1}/16 · {windName} wind</span>
        </div>
        <div className="table-bar-actions">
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

      <div className="table-felt">
        <div className="seat-top">
          {top && (
            <>
              <div className="seat-label">
                <span>{top.name}{top.isBot ? " (bot)" : ""}</span>
                <span className="muted">{["East", "South", "West", "North"][(top.seat - game.dealerSeat + 4) % 4]} · {top.score}</span>
                {!top.isBot && (
                  <button className="btn ghost kick-btn" onClick={() => onKick(top.id)}>
                    Kick
                  </button>
                )}
              </div>
              <div className="hand-backs">
                {top.hand.map((_, i) => (
                  <TileBack key={i} side="top" />
                ))}
              </div>
              {top.melds.length > 0 && (
                <div className="meld-row">
                  {top.melds.flatMap((m, mi) => m.tiles.map((t, ti) => <TileFace key={`${mi}-${ti}`} tile={t} size="small" />))}
                </div>
              )}
            </>
          )}
        </div>

        <div className="seat-left">
          {left && (
            <>
              <div className="seat-label">
                <span>{left.name}{left.isBot ? " (bot)" : ""}</span>
                <span className="muted">{["East", "South", "West", "North"][(left.seat - game.dealerSeat + 4) % 4]} · {left.score}</span>
                {!left.isBot && (
                  <button className="btn ghost kick-btn" onClick={() => onKick(left.id)}>
                    Kick
                  </button>
                )}
              </div>
              <div className="hand-backs vertical">
                {left.hand.map((_, i) => (
                  <TileBack key={i} side="left" />
                ))}
              </div>
              {left.melds.length > 0 && (
                <div className="meld-row">
                  {left.melds.flatMap((m, mi) => m.tiles.map((t, ti) => <TileFace key={`${mi}-${ti}`} tile={t} size="small" />))}
                </div>
              )}
            </>
          )}
        </div>

        <div className="table-center">
          <div className="center-discards">
            <DiscardRow tiles={top?.discards ?? []} side="top" />
            <div className="center-mid">
              <DiscardRow tiles={left?.discards ?? []} side="left" />
              <div className="center-tile">
                {game.lastDiscard ? (
                  <TileFace tile={game.lastDiscard.tile} size="claim" seat="claim" kind="claim" />
                ) : (
                  <span className="center-wall">Wall {game.wall.length}</span>
                )}
              </div>
              <DiscardRow tiles={right?.discards ?? []} side="right" />
            </div>
            <DiscardRow tiles={bottom?.discards ?? []} side="bottom" />
          </div>
        </div>

        <div className="seat-right">
          {right && (
            <>
              <div className="seat-label">
                <span>{right.name}{right.isBot ? " (bot)" : ""}</span>
                <span className="muted">{["East", "South", "West", "North"][(right.seat - game.dealerSeat + 4) % 4]} · {right.score}</span>
                {!right.isBot && (
                  <button className="btn ghost kick-btn" onClick={() => onKick(right.id)}>
                    Kick
                  </button>
                )}
              </div>
              <div className="hand-backs vertical">
                {right.hand.map((_, i) => (
                  <TileBack key={i} side="right" />
                ))}
              </div>
              {right.melds.length > 0 && (
                <div className="meld-row">
                  {right.melds.flatMap((m, mi) => m.tiles.map((t, ti) => <TileFace key={`${mi}-${ti}`} tile={t} size="small" />))}
                </div>
              )}
            </>
          )}
        </div>

        <div className="seat-bottom">
          <div className="hand-row">
            {myHand.map((t, i) => (
              <TileFace
                key={`${t}-${i}`}
                tile={t}
                selected={selectedIndex === i}
                drawn={i === drawnIndex}
                drawnEdge={i === drawnIndex ? (i === 0 ? "left" : i === myHand.length - 1 ? "right" : "both") : undefined}
                onClick={() => setSelectedIndex(selectedIndex === i ? null : i)}
                disabled={!myTurn}
              />
            ))}
          </div>
          {myFlowers.length > 0 && (
            <div className="meld-row">
              {myFlowers.map((t, i) => (
                <TileFace key={i} tile={t} size="small" />
              ))}
            </div>
          )}
          {myMelds.length > 0 && (
            <div className="meld-row">
              {myMelds.flatMap((m, mi) => m.tiles.map((t, ti) => <TileFace key={`${mi}-${ti}`} tile={t} size="small" />))}
            </div>
          )}
        </div>
      </div>

      <div className="table-actions">
        {claim ? (
          chiSelect && chowOptions.length > 1 ? (
            <div className="chi-panel">
              <img className="chi-panel-bg" src="/tiles/chi_pannel_back_up0.png" alt="" aria-hidden="true" />
              <div className="chi-panel-options">
                {chowOptions.map((o, i) => (
                  <button key={i} className="chi-option" onClick={() => onClaim(o)}>
                    {o.tiles.map((t, ti) => (
                      <TileFace key={ti} tile={t} size="small" seat="bottom" kind="hand" />
                    ))}
                  </button>
                ))}
              </div>
              <button className="chi-back" onClick={() => setChiSelect(false)}>
                <img src="/tiles/chi_pannel_down0.png" alt="Back" />
              </button>
            </div>
          ) : (
            <>
              {otherOptions.map((o, i) => (
                <button key={i} className="action-btn" onClick={() => onClaim(o)}>
                  <img
                    src={`/tiles/${o.type === "hu" ? "win" : o.type === "pung" ? "pung" : "kong"}_up_0.png`}
                    alt={o.type === "hu" ? "Win" : o.type === "pung" ? "Pong" : "Kong"}
                  />
                </button>
              ))}
              {chowOptions.length > 0 && (
                <button
                  className="action-btn"
                  onClick={() => (chowOptions.length > 1 ? setChiSelect(true) : onClaim(chowOptions[0]))}
                >
                  <img src="/tiles/chow_up_0.png" alt="Chow" />
                </button>
              )}
              <button className="action-btn" onClick={onPass}>
                <img src="/tiles/pass_up_0.png" alt="Pass" />
              </button>
            </>
          )
        ) : myTurn ? (
          <>
            {canWin && (
              <button className="action-btn" onClick={onSelfDrawWin}>
                <img src="/tiles/self_drawn_up_0.png" alt="Win" />
              </button>
            )}
            <button className="btn" onClick={onDiscard} disabled={selectedIndex === null}>
              Discard
            </button>
            {myHand.filter((t) => t < 41).length < maxHandSize(myMelds) && (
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
        <p className="muted table-hint">Waiting for: {waits.map(tileName).join(", ")}</p>
      )}
      {score && (
        <p className="muted table-hint">
          Hand score: {score.total} fan {score.meetsMinimum ? "" : `(needs ${game.minFan})`}
        </p>
      )}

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
            <div className="meld-row">
              {visibleTiles.map((t, i) => (
                <TileFace key={i} tile={t} size="small" />
              ))}
            </div>
          </div>
        </div>
      )}

      <HelpModal open={showHelp} onClose={() => setShowHelp(false)} />
    </div>
  )
}
