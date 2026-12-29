import { useEffect, useState } from "react"
import type { ClaimOption, PlayerState, Seat } from "../lib/types"
import { tileName, sortTiles } from "../lib/tiles"
import { getWaits, isWinningHand } from "../lib/hand"
import { scoreHand } from "../lib/scoring"
import { winContext, maxHandSize } from "../lib/room"
import { useRoomGame } from "../lib/useRoomGame"
import { PreGameTable } from "../components/PreGameTable"
import { TileFace, ActionButton, MeldRow } from "../components/Tile"
import "../mobile.css"

const SEAT_COLOR = ["#e05a4f", "#3f8fd6", "#e0a93f", "#4fae6a"]
const SEAT_SYMBOL = ["E", "S", "W", "N"]

function seatWindIndex(seat: Seat, dealerSeat: Seat): number {
  return (seat - dealerSeat + 4) % 4
}

export default function MobileRoom({ roomId }: { roomId: string }) {
  const {
    game,
    error,
    me,
    myTurn,
    seats,
    onReady,
    onDiceDone,
    onDealStep,
    discardAt,
    onClaim: claimOption,
    onPass: passTurn,
    onDraw,
    onSelfDrawWin,
    onNextGame,
  } = useRoomGame(roomId, "/mobile")
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [chiSelect, setChiSelect] = useState(false)
  const [resultTab, setResultTab] = useState<string>("total")
  const [dismissedEnd, setDismissedEnd] = useState(false)

  useEffect(() => {
    setChiSelect(false)
  }, [game?.pendingClaim?.tile, game?.pendingClaim?.playerId])

  useEffect(() => {
    if (game?.status === "playing") setDismissedEnd(false)
  }, [game?.status, game?.gameInRound])

  useEffect(() => {
    if (game?.status !== "ended") return
    const latest = game.handHistory[game.handHistory.length - 1]
    setResultTab(latest ? `hand-${latest.handInMatch}` : "total")
  }, [game?.status, game?.handInMatch])

  if (error) {
    return (
      <main className="mobile-page">
        <div className="mobile-card">
          <h1 className="title">Room not found</h1>
          <p className="subtitle">{error}</p>
          <button className="btn" onClick={() => (location.href = "/mobile")}>
            Back to lobby
          </button>
        </div>
      </main>
    )
  }

  if (!game) {
    return (
      <main className="mobile-page">
        <div className="mobile-card">
          <p className="muted">Loading room...</p>
        </div>
      </main>
    )
  }

  if (game.status === "waiting" || game.phase === "dice" || game.phase === "deal") {
    return (
      <div className="mobile-shell">
        <PreGameTable
          game={game}
          me={me}
          onReady={onReady}
          onDiceDone={onDiceDone}
          onDealStep={onDealStep}
        />
      </div>
    )
  }

  const myHand = me ? sortTiles(me.hand) : []
  const drawnIndex = me?.drawnTile != null ? myHand.indexOf(me.drawnTile) : -1
  const myFlowers = me?.flowers ?? []
  const myMelds = me?.melds ?? []
  const waits = me ? getWaits(myHand, myMelds) : []
  const complete = me ? isWinningHand(myHand, myMelds) : false
  const claim = game.status === "playing" && game.pendingClaim && game.pendingClaim.playerId === me?.id ? game.pendingClaim : null
  const chowOptions = claim ? claim.options.filter((o) => o.type === "chow") : []
  const otherOptions = claim ? claim.options.filter((o) => o.type !== "chow") : []
  const score = me && complete ? scoreHand(myHand, myMelds, winContext(game, me, false)) : null
  const canWin = !!score && score.meetsMinimum
  const discardLog = game.discardLog ?? []
  const windName = ["East", "South", "West", "North"][Math.floor(game.prevailingWind === 30 ? 0 : game.prevailingWind === 31 ? 1 : game.prevailingWind === 32 ? 2 : 3)]

  async function onDiscard() {
    if (selectedIndex === null) return
    setSelectedIndex(null)
    await discardAt(selectedIndex)
  }

  async function onDiscardIndex(i: number) {
    if (!myTurn) return
    setSelectedIndex(null)
    await discardAt(i)
  }

  async function onClaim(option: ClaimOption) {
    setChiSelect(false)
    await claimOption(option)
  }

  async function onPass() {
    setChiSelect(false)
    await passTurn()
  }

  const seatLabel = (seat: Seat) => {
    const p = seats[seat] as PlayerState | null
    return p ? `${p.name}${p.isBot ? " (bot)" : ""}` : `Seat ${seat + 1}`
  }

  return (
    <div className="mobile-shell">
      <div className="mobile-bar">
        <div>
          <strong>Room {roomId}</strong>
          <span className="muted"> · Hand {game.handInMatch + 1}/{game.matchLength} · {windName} wind</span>
        </div>
        <div className="mobile-bar-actions">
          <button className="btn ghost" onClick={() => (location.href = "/mobile")}>
            Lobby
          </button>
        </div>
      </div>

      <div className="mobile-table">
        <div className="mobile-seats">
          {[0, 1, 2, 3].map((s) => {
            const p = seats[s] as PlayerState | null
            if (!p) return null
            const active = game.turnSeat === p.seat
            return (
              <div key={p.id} className={`mobile-seat${active ? " active" : ""}`}>
                <span className="mobile-seat-dot" style={{ background: SEAT_COLOR[seatWindIndex(p.seat, game.dealerSeat)] }} />
                <span className="mobile-seat-name">{seatLabel(p.seat)}</span>
                <span className="muted">{p.score}</span>
                {p.seat === game.dealerSeat && <span className="mobile-dealer">庄</span>}
              </div>
            )
          })}
        </div>

        <div className="mobile-center">
          <div className="mobile-wall">
            <span>Wall {game.wall.length}</span>
          </div>
          <div className="mobile-discards">
            {discardLog.map((d, i) => {
              const color = SEAT_COLOR[seatWindIndex(d.seat, game.dealerSeat)]
              return (
                <span key={i} className="mobile-discard">
                  <TileFace tile={d.tile} size="discard" seat="bottom" kind="discard" />
                  <span className="mobile-discard-badge" style={{ background: color }}>
                    {SEAT_SYMBOL[seatWindIndex(d.seat, game.dealerSeat)]}
                  </span>
                </span>
              )
            })}
          </div>
        </div>

        <div className="mobile-actions">
          {game.status === "ended" ? null : claim ? (
            chiSelect && chowOptions.length > 1 ? (
              <div className="chi-panel">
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
                  <img src="/tiles/chi_pannel_back_up0.png" alt="Back" />
                </button>
              </div>
            ) : (
              <>
                {otherOptions.map((o, i) => (
                  <ActionButton
                    key={i}
                    src={`/tiles/${o.type === "hu" ? "win" : o.type === "pung" ? "pung" : "kong"}_up_0.png`}
                    alt={o.type === "hu" ? "Win" : o.type === "pung" ? "Pong" : "Kong"}
                    onClick={() => onClaim(o)}
                  />
                ))}
                {chowOptions.length > 0 && (
                  <ActionButton
                    src="/tiles/chow_up_0.png"
                    alt="Chow"
                    onClick={() => (chowOptions.length > 1 ? setChiSelect(true) : onClaim(chowOptions[0]))}
                  />
                )}
                <ActionButton src="/tiles/pass_up_0.png" alt="Pass" onClick={onPass} />
              </>
            )
          ) : myTurn ? (
            <>
              {canWin && <ActionButton src="/tiles/self_drawn_up_0.png" alt="Win" onClick={onSelfDrawWin} />}
              {selectedIndex !== null && (
                <button className="btn" onClick={onDiscard}>
                  Discard
                </button>
              )}
              {myHand.filter((t) => t < 41).length < maxHandSize(myMelds) && (
                <button className="btn secondary" onClick={onDraw}>
                  Draw
                </button>
              )}
            </>
          ) : (
            <span className="muted">Waiting for {seatLabel(game.turnSeat)}...</span>
          )}
        </div>

        <div className="mobile-hand">
          <MeldRow melds={myMelds} size="hand" />
          <div className="mobile-hand-group">
            {myHand.map((t, i) => (
              <TileFace
                key={`${t}-${i}`}
                tile={t}
                selected={selectedIndex === i}
                drawn={i === drawnIndex}
                drawnEdge={i === drawnIndex ? (i === 0 ? "left" : i === myHand.length - 1 ? "right" : "both") : undefined}
                onClick={() => setSelectedIndex(selectedIndex === i ? null : i)}
                onDoubleClick={() => onDiscardIndex(i)}
                disabled={!myTurn}
              />
            ))}
          </div>
          {myFlowers.length > 0 && (
            <div className="mobile-flowers">
              {myFlowers.map((t, i) => (
                <TileFace key={i} tile={t} size="small" flower />
              ))}
            </div>
          )}
        </div>

        {waits.length > 0 && (
          <p className="muted mobile-hint">Waiting for: {waits.map(tileName).join(", ")}</p>
        )}
        {score && (
          <p className="muted mobile-hint">
            Hand score: {score.total} fan {score.meetsMinimum ? "" : `(needs ${game.minFan})`}
          </p>
        )}
      </div>

      {game.status === "ended" && !dismissedEnd && (
        <div className="modal-backdrop">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="m-end-title">
            <button className="modal-close" onClick={() => setDismissedEnd(true)} aria-label="Close">
              ×
            </button>
            <h2 id="m-end-title">{game.handInMatch + 1 >= game.matchLength ? "Match complete" : "Hand complete"}</h2>
            <div className="result-tabs" role="tablist">
              <button
                className={`result-tab${resultTab === "total" ? " active" : ""}`}
                role="tab"
                aria-selected={resultTab === "total"}
                onClick={() => setResultTab("total")}
              >
                Total
              </button>
              {game.handHistory.map((rec) => (
                <button
                  key={rec.handInMatch}
                  className={`result-tab${resultTab === `hand-${rec.handInMatch}` ? " active" : ""}`}
                  role="tab"
                  aria-selected={resultTab === `hand-${rec.handInMatch}`}
                  onClick={() => setResultTab(`hand-${rec.handInMatch}`)}
                >
                  Hand {rec.handInMatch + 1}
                </button>
              ))}
            </div>
            {resultTab === "total" ? (
              <ul className="fan-list">
                {Object.values(game.players)
                  .sort((a, b) => b.score - a.score)
                  .map((p) => (
                    <li key={p.id} className={`result-row${game.winResult?.winnerId === p.id ? " winner" : ""}`}>
                      <div className="result-head">
                        <span>{p.name}</span>
                        <span>{p.score}</span>
                      </div>
                    </li>
                  ))}
              </ul>
            ) : (
              (() => {
                const rec = game.handHistory.find((r) => `hand-${r.handInMatch}` === resultTab)
                if (!rec) return null
                const winner = rec.winnerId ? game.players[rec.winnerId] : null
                return (
                  <div className="result-hand-page">
                    <p className="muted">
                      {winner ? `${winner.name} wins` : "Draw"}
                    </p>
                    {rec.hand && (
                      <div className="winning-hand-row">
                        <MeldRow melds={rec.melds ?? []} />
                        <div className="meld-row">
                          {rec.hand.map((t, i) => (
                            <TileFace key={i} tile={t} size="small" />
                          ))}
                        </div>
                      </div>
                    )}
                    {rec.fans.length > 0 && (
                      <ul className="fan-list">
                        {rec.fans.map((f, i) => (
                          <li key={i}>
                            <span>{f.name}</span>
                            <span>{f.value}</span>
                          </li>
                        ))}
                        <li className="fan-total">
                          <span>Total</span>
                          <span>{rec.total}</span>
                        </li>
                      </ul>
                    )}
                    <ul className="fan-list">
                      {Object.values(game.players)
                        .sort((a, b) => a.seat - b.seat)
                        .map((p) => (
                          <li key={p.id} className={rec.winnerId === p.id ? "winner" : ""}>
                            <span>
                              {p.name}
                              {rec.winnerId === p.id ? " · Winner" : ""}
                            </span>
                            <span>
                              {rec.deltas[p.id] !== undefined ? `${rec.deltas[p.id] >= 0 ? "+" : ""}${rec.deltas[p.id]}` : "0"} · {rec.totals[p.id] ?? p.score}
                            </span>
                          </li>
                        ))}
                    </ul>
                  </div>
                )
              })()
            )}
            <button className="btn" style={{ marginTop: 12 }} onClick={onNextGame}>
              {game.handInMatch + 1 >= game.matchLength ? "Finish match" : "Next hand"}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
