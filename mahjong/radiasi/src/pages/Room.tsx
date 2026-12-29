import { useEffect, useMemo, useState } from "react"
import { db, ref, onValue, update } from "../firebase"
import { getPlayerId } from "../lib/playerId"
import type { GameState, PlayerState } from "../lib/types"
import type { Tile } from "../lib/tiles"
import { tileName, sortTiles } from "../lib/tiles"
import { getWaits, isWinningHand } from "../lib/hand"
import { scoreHand, FAN_NAMES, FAN_VALUES } from "../lib/scoring"
import { FAN_EXAMPLES } from "../lib/fanExamples"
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
  winContext,
  autoDraw,
  maxHandSize,
  setReady,
  finishDice,
  stepDeal,
} from "../lib/room"
import HelpModal from "../components/HelpModal"
import { PreGameTable, WallSideStacks } from "../components/PreGameTable"
import { TABLE_VISUAL } from "../lib/tableVisual"
import { TileFace, TileBack, DiscardRow, ActionButton, MeldRow, verticalStackOffset } from "../components/Tile"
import { TUNING } from "../tuning"

export default function Room({ roomId }: { roomId: string }) {
  const [game, setGame] = useState<GameState | null>(null)
  const [error, setError] = useState("")
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [chiSelect, setChiSelect] = useState(false)
  const [resultTab, setResultTab] = useState<string>("total")
  const [dismissedEnd, setDismissedEnd] = useState(false)
  const [sorting, setSorting] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [showSituation, setShowSituation] = useState(false)
  const [showFaanList, setShowFaanList] = useState(false)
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

  async function onDiscard() {
    if (!game || !me || selectedIndex === null) return
    const tile = myHand[selectedIndex]
    if (tile === undefined) return
    const next = discardTile(game, playerId, tile)
    setSelectedIndex(null)
    await commit(next)
  }

  async function onDiscardIndex(i: number) {
    if (!game || !me || !myTurn) return
    const tile = myHand[i]
    if (tile === undefined) return
    setSelectedIndex(null)
    await commit(discardTile(game, playerId, tile))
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
    if (game?.status === "playing") setDismissedEnd(false)
  }, [game?.status, game?.gameInRound])

  useEffect(() => {
    if (game?.status !== "ended") return
    const latest = game.handHistory[game.handHistory.length - 1]
    setResultTab(latest ? `hand-${latest.handInMatch}` : "total")
  }, [game?.status, game?.handInMatch])

  useEffect(() => {
    if (!game || game.status !== "playing") return
    setSorting(true)
    const t = setTimeout(() => setSorting(false), 500)
    return () => clearTimeout(t)
  }, [game?.handInMatch, game?.status])

  useEffect(() => {
    if (!game || game.phase !== "deal") return
    if (game.dealStep >= 5) return
    const t = setTimeout(() => commit(stepDeal(game)), 500)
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

  if (game.status === "waiting" || game.phase === "dice" || game.phase === "deal") {
    return (
      <>
        <PreGameTable
          game={game}
          me={me}
          onReady={onReady}
          onDiceDone={onDiceDone}
          onDealStep={onDealStep}
        />
        <HelpModal open={showHelp} onClose={() => setShowHelp(false)} />
      </>
    )
  }

  const myHand = me ? sortTiles(me.hand) : []
  const drawnIndex = me?.drawnTile != null ? myHand.indexOf(me.drawnTile) : -1
  const myFlowers = me?.flowers ?? []
  const myMelds = me?.melds ?? []
  const waits = me ? getWaits(myHand, myMelds) : []
  const complete = me ? isWinningHand(myHand, myMelds) : false
  const claim = game.status === "playing" && game.pendingClaim && game.pendingClaim.playerId === playerId ? game.pendingClaim : null
  const chowOptions = claim ? claim.options.filter((o) => o.type === "chow") : []
  const otherOptions = claim ? claim.options.filter((o) => o.type !== "chow") : []
  const visibleTiles = sortTiles(
    Object.values(game.players).flatMap((p) => [...p.discards, ...p.melds.flatMap((m) => m.tiles)])
  )

  const score = me && complete
    ? scoreHand(myHand, myMelds, winContext(game, me, false))
    : null
  const canWin = !!score && score.meetsMinimum

  const windName = ["East", "South", "West", "North"][Math.floor(game.prevailingWind === 30 ? 0 : game.prevailingWind === 31 ? 1 : game.prevailingWind === 32 ? 2 : 3)]

  return (
    <div className="table-screen">
      <div className="table-bar">
        <div>
          <strong>Room {roomId}</strong>
          <span className="muted"> · Hand {game.handInMatch + 1}/{game.matchLength} · {windName} wind</span>
        </div>
        <div className="table-bar-actions">
          <button className="btn ghost" onClick={() => setShowSituation(true)}>
            Situation
          </button>
          <button className="btn ghost" onClick={() => setShowFaanList(true)}>
            Faan List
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
              {top.flowers.length > 0 && (
                <div className="flower-row">
                  {top.flowers.map((t, i) => (
                    <TileFace key={i} tile={t} size="small" seat="top" flower />
                  ))}
                </div>
              )}
              <div className="seat-hand top">
                <MeldRow melds={top.melds} seat="top" size="small" />
                {game.status === "ended" ? (
                  <div className="meld-row">
                    {sortTiles(top.hand).map((t, i) => (
                      <TileFace key={i} tile={t} size="small" />
                    ))}
                  </div>
                ) : (
                  <div className="hand-backs">
                    {top.hand.map((_, i) => (
                      <TileBack key={i} side="top" />
                    ))}
                  </div>
                )}
              </div>
              <div className={`seat-label${game.turnSeat === top.seat ? " active" : ""}`}>
                <span>{top.name}{top.isBot ? " (bot)" : ""}</span>
                <span className="muted">{["East", "South", "West", "North"][(top.seat - game.dealerSeat + 4) % 4]} · {top.score}</span>
                {!top.isBot && (
                  <button className="btn ghost kick-btn" onClick={() => onKick(top.id)}>
                    Kick
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        <div className="seat-left">
          {left && (
            <>
              {left.flowers.length > 0 && (
                <div
                  className="flower-row vertical"
                  style={{ transform: `translateY(${verticalStackOffset(left.flowers.length, TUNING.tile.sideDiscardHeight, TUNING.flower.gapLeft)}px)` }}
                >
                  {left.flowers.map((t, i) => (
                    <TileFace key={i} tile={t} size="discard" seat="left" kind="discard" flower style={{ zIndex: left.flowers.length - i }} />
                  ))}
                </div>
              )}
              <div className="seat-hand left">
                <MeldRow melds={left.melds} seat="left" size="hand" />
                {game.status === "ended" ? (
                  <div className="hand-backs vertical">
                    {sortTiles(left.hand).map((t, i) => (
                      <TileFace key={i} tile={t} size="small" rotated="cw" />
                    ))}
                  </div>
                ) : (
                  <div className="hand-backs vertical">
                    {left.hand.map((_, i) => (
                      <TileBack key={i} side="left" />
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <div className="seat-left-label">
          {left && (
            <div className={`seat-label rotate-cw${game.turnSeat === left.seat ? " active" : ""}`}>
              <span>{left.name}{left.isBot ? " (bot)" : ""}</span>
              <span className="muted">{["East", "South", "West", "North"][(left.seat - game.dealerSeat + 4) % 4]} · {left.score}</span>
              {!left.isBot && (
                <button className="btn ghost kick-btn" onClick={() => onKick(left.id)}>
                  Kick
                </button>
              )}
            </div>
          )}
        </div>

        <div className="table-center">
          <div className="inplay-wall wall-board">
            <WallSideStacks
              side="top"
              config={TABLE_VISUAL}
              wallRing={game.wallRing}
              dealerSeat={game.dealerSeat}
              breakSide={game.dice.breakSide}
              showLabel={false}
              showIndex={false}
            />
            <WallSideStacks
              side="bottom"
              config={TABLE_VISUAL}
              wallRing={game.wallRing}
              dealerSeat={game.dealerSeat}
              breakSide={game.dice.breakSide}
              showLabel={false}
              showIndex={false}
            />
            <WallSideStacks
              side="left"
              config={TABLE_VISUAL}
              wallRing={game.wallRing}
              dealerSeat={game.dealerSeat}
              breakSide={game.dice.breakSide}
              showLabel={false}
              showIndex={false}
            />
            <WallSideStacks
              side="right"
              config={TABLE_VISUAL}
              wallRing={game.wallRing}
              dealerSeat={game.dealerSeat}
              breakSide={game.dice.breakSide}
              showLabel={false}
              showIndex={false}
            />
          </div>
          <div className="center-discards">
            <DiscardRow tiles={top?.discards ?? []} side="top" />
            <div className="center-mid">
              <DiscardRow tiles={left?.discards ?? []} side="left" />
              <div className="center-tile">
                {claim && game.lastDiscard ? (
                  <TileFace tile={game.lastDiscard.tile} size="claim" seat="claim" kind="claim" />
                ) : (
                  <>
                    <span className="center-wall">Wall {game.wall.length}</span>
                    <img className="center-angang" src="/tiles/left_right_angang.png" alt="" aria-hidden="true" />
                  </>
                )}
              </div>
              <DiscardRow tiles={right?.discards ?? []} side="right" />
            </div>
            <div className="center-bottom">
            <div className="table-actions">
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
                <span className="muted">Waiting for {seats.find((p) => p?.seat === game.turnSeat)?.name ?? "player"}...</span>
              )}
            </div>
            <DiscardRow tiles={bottom?.discards ?? []} side="bottom" />
            </div>
          </div>
        </div>

        <div className="seat-right-label">
          {right && (
            <div className={`seat-label rotate-ccw${game.turnSeat === right.seat ? " active" : ""}`}>
              <span>{right.name}{right.isBot ? " (bot)" : ""}</span>
              <span className="muted">{["East", "South", "West", "North"][(right.seat - game.dealerSeat + 4) % 4]} · {right.score}</span>
              {!right.isBot && (
                <button className="btn ghost kick-btn" onClick={() => onKick(right.id)}>
                  Kick
                </button>
              )}
            </div>
          )}
        </div>

        <div className="seat-right">
          {right && (
            <>
              <div className="seat-hand right">
                <MeldRow melds={right.melds} seat="right" size="hand" />
                {game.status === "ended" ? (
                  <div className="hand-backs vertical">
                    {sortTiles(right.hand).map((t, i) => (
                      <TileFace key={i} tile={t} size="small" rotated="ccw" />
                    ))}
                  </div>
                ) : (
                  <div className="hand-backs vertical">
                    {right.hand.map((_, i) => (
                      <TileBack key={i} side="right" />
                    ))}
                  </div>
                )}
              </div>
              {right.flowers.length > 0 && (
                <div
                  className="flower-row vertical"
                  style={{ transform: `translateY(${verticalStackOffset(right.flowers.length, TUNING.tile.sideDiscardHeight, TUNING.flower.gapRight)}px)` }}
                >
                  {right.flowers.map((t, i) => (
                    <TileFace key={i} tile={t} size="discard" seat="right" kind="discard" flower style={{ zIndex: right.flowers.length - i }} />
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        <div className="seat-bottom">
          {game.status === "ended" && (
            <div className="ready-row">
              <button className="btn" onClick={onNextGame}>
                Ready
              </button>
              <button className="btn ghost" onClick={() => setDismissedEnd(false)}>
                Show result
              </button>
            </div>
          )}
          {bottom && (
            <div className={`seat-label${game.turnSeat === bottom.seat ? " active" : ""}`}>
              <span>{bottom.name}{bottom.isBot ? " (bot)" : ""}</span>
              <span className="muted">{["East", "South", "West", "North"][(bottom.seat - game.dealerSeat + 4) % 4]} · {bottom.score}</span>
            </div>
          )}
          <div className={`hand-row${sorting ? " sorting" : ""}`}>
            <MeldRow melds={myMelds} size="hand" />
            <div className="hand-group">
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
          </div>
          {myFlowers.length > 0 && (
            <div className="flower-row">
              {myFlowers.map((t, i) => (
                <TileFace key={i} tile={t} size="small" flower />
              ))}
            </div>
          )}
        </div>
      </div>

      {waits.length > 0 && (
        <p className="muted table-hint">Waiting for: {waits.map(tileName).join(", ")}</p>
      )}
      {score && (
        <p className="muted table-hint">
          Hand score: {score.total} fan {score.meetsMinimum ? "" : `(needs ${game.minFan})`}
        </p>
      )}

      {game.status === "ended" && !dismissedEnd && (
        <div className="modal-backdrop">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="end-title">
            <button className="modal-close" onClick={() => setDismissedEnd(true)} aria-label="Close">
              ×
            </button>
            <h2 id="end-title">{game.handInMatch + 1 >= game.matchLength ? "Match complete" : "Hand complete"}</h2>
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
                  .map((p) => {
                    const isWinner = game.winResult?.winnerId === p.id
                    return (
                      <li key={p.id} className={`result-row${isWinner ? " winner" : ""}`}>
                        <div className="result-head">
                          <span>{p.name}</span>
                          <span>{p.score}</span>
                        </div>
                      </li>
                    )
                  })}
              </ul>
            ) : (
              (() => {
                const rec = game.handHistory.find((r) => `hand-${r.handInMatch}` === resultTab)
                if (!rec) return null
                const wind = ["East", "South", "West", "North"][Math.floor(rec.prevailingWind === 30 ? 0 : rec.prevailingWind === 31 ? 1 : rec.prevailingWind === 32 ? 2 : 3)]
                const dealer = Object.values(game.players).find((p) => p.seat === rec.dealerSeat)
                const winner = rec.winnerId ? game.players[rec.winnerId] : null
                return (
                  <div className="result-hand-page">
                    <p className="muted">
                      {wind} wind · Dealer {dealer?.name ?? `seat ${rec.dealerSeat + 1}`}
                      {winner ? ` · ${winner.name} wins` : ""}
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
                        .map((p) => {
                          const isWinner = rec.winnerId === p.id
                          return (
                            <li key={p.id} className={isWinner ? "winner" : ""}>
                              <span>
                                {p.name}
                                {isWinner ? " · Winner" : ""}
                              </span>
                              <span>
                                {rec.deltas[p.id] !== undefined ? `${rec.deltas[p.id] >= 0 ? "+" : ""}${rec.deltas[p.id]}` : "0"} · {rec.totals[p.id] ?? p.score}
                              </span>
                            </li>
                          )
                        })}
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

      {showFaanList && (
        <div className="modal-backdrop" onClick={() => setShowFaanList(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="faan-title" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowFaanList(false)} aria-label="Close">
              ×
            </button>
            <h2 id="faan-title">Faan List</h2>
            <ul className="faan-list">
              {FAN_NAMES.map((name, id) => (
                <li key={id} className="faan-item">
                  <div className="faan-head">
                    <span className="faan-name">{name}</span>
                    <span className="faan-value">{FAN_VALUES[id] ?? 0}</span>
                  </div>
                  <div className="meld-row">
                    {(FAN_EXAMPLES[id] ?? []).map((t, i) => (
                      <TileFace key={i} tile={t} size="small" />
                    ))}
                  </div>
                </li>
              ))}
            </ul>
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
