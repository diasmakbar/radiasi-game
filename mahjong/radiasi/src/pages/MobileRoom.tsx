import { useEffect, useLayoutEffect, useRef, useState } from "react"
import type { CSSProperties } from "react"
import type { ClaimOption, PlayerState, Seat } from "../lib/types"
import { sortTiles, type Tile } from "../lib/tiles"
import { isWinningHand } from "../lib/hand"
import { scoreHand, FAN_NAMES, FAN_VALUES } from "../lib/scoring"
import { FAN_EXAMPLES } from "../lib/fanExamples"
import { winContext, maxHandSize } from "../lib/room"
import { useRoomGame } from "../lib/useRoomGame"
import { PreGameTable, WallSideStacks } from "../components/PreGameTable"
import HelpModal from "../components/HelpModal"
import { TileFace, TileBack, ActionButton, MeldRow } from "../components/Tile"
import { TABLE_VISUAL, cloneTableVisual } from "../lib/tableVisual"
import { MOBILE_TUNING } from "../tuningmobile"
import "../mobile.css"

const SEAT_COLOR = ["#e05a4f", "#3f8fd6", "#e0a93f", "#4fae6a"]
const SEAT_SYMBOL = ["E", "S", "W", "N"]
const WIND_NAMES = ["East", "South", "West", "North"]
const DISCARDS_PER_ROW = 15

function seatWindIndex(seat: Seat, dealerSeat: Seat): number {
  return (seat - dealerSeat + 4) % 4
}

function windLabel(seat: Seat, dealerSeat: Seat): string {
  return WIND_NAMES[seatWindIndex(seat, dealerSeat)]
}

export default function MobileRoom({ roomId }: { roomId: string }) {
  const {
    game,
    error,
    me,
    mySeat,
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
  const [expanded, setExpanded] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [showFaanList, setShowFaanList] = useState(false)
  const [showScoring, setShowScoring] = useState(false)
  const [sideScale, setSideScale] = useState(1)
  const [handOverlap, setHandOverlap] = useState(0)
  const handRef = useRef<HTMLDivElement | null>(null)
  const discardGuard = useRef(0)
  const inPlay = !!game && game.status !== "waiting" && game.phase !== "dice" && game.phase !== "deal"
  const bottomMelds = inPlay && me ? me.melds ?? [] : []
  const bottomHandCount = inPlay && me ? me.hand.length : 0
  // Every bottom-seat hand tile (concealed + melds) is sized by the same mobile
  // rule; when the scaled row is wider than the viewport, tiles overlap just
  // enough to stay inside the horizontal safe-area bounds.
  const bottomTileCount = bottomHandCount + bottomMelds.reduce((sum, m) => sum + m.tiles.length, 0)
  const handGapCount = Math.max(1, bottomTileCount - bottomMelds.length - 1)
  const seatKey = seats.map((p) => p?.id ?? "").join("|")
  const sideContents = useRef<Set<HTMLDivElement>>(new Set())
  const setSideContentRef = (el: HTMLDivElement | null) => {
    if (el) {
      sideContents.current.add(el)
    } else {
      // React calls the ref with null on unmount; drop detached nodes.
      sideContents.current.forEach((node) => {
        if (!node.isConnected) sideContents.current.delete(node)
      })
    }
  }

  useEffect(() => {
    const onFs = () => setFullscreen(!!document.fullscreenElement)
    document.addEventListener("fullscreenchange", onFs)
    return () => document.removeEventListener("fullscreenchange", onFs)
  }, [])

  // Fit the side seat content to its actual grid area (rows above the own hand,
  // i.e. the shell height minus the top bar/safe areas and the hand row) instead
  // of scaling from window.innerHeight with hardcoded constants.
  useLayoutEffect(() => {
    const recompute = () => {
      let scale = 1
      sideContents.current.forEach((content) => {
        const area = content.closest(".mobile-opponent") as HTMLElement | null
        if (!area) return
        const availW = Math.max(0, area.clientWidth - 20)
        const availH = Math.max(0, area.clientHeight)
        const cw = content.offsetWidth
        const ch = content.offsetHeight
        if (cw > 0 && ch > 0) scale = Math.min(scale, availW / cw, availH / ch)
      })
      const next = Math.max(0.55, Math.min(1, scale))
      setSideScale((prev) => (Math.abs(prev - next) > 0.005 ? next : prev))
    }
    recompute()
    const ro = new ResizeObserver(recompute)
    sideContents.current.forEach((content) => {
      ro.observe(content)
      const area = content.closest(".mobile-opponent")
      if (area) ro.observe(area)
    })
    window.addEventListener("resize", recompute)
    window.addEventListener("orientationchange", recompute)
    return () => {
      ro.disconnect()
      window.removeEventListener("resize", recompute)
      window.removeEventListener("orientationchange", recompute)
    }
  }, [game?.status, game?.phase, seatKey])

  useLayoutEffect(() => {
    if (bottomTileCount === 0) {
      setHandOverlap(0)
      return
    }
    const recompute = () => {
      const el = handRef.current
      if (!el) return
      const avail = Math.max(0, el.clientWidth - 12)
      const vw = window.innerWidth
      const shortLandscape = window.innerHeight <= 560
      const tileW = (shortLandscape ? 30 : Math.min(40, Math.max(24, vw * 0.048))) * MOBILE_TUNING.handScale
      // Approximate the extra widths CSS adds between meld groups and rows.
      const natural = bottomTileCount * tileW + Math.max(0, bottomMelds.length - 1) * 8 + 6
      const overflow = natural - avail
      const maxOverlap = tileW * 0.35
      const next = overflow > 0 ? Math.min(maxOverlap, overflow / handGapCount) : 0
      setHandOverlap((prev) => (Math.abs(prev - next) > 0.5 ? next : prev))
    }
    recompute()
    const ro = new ResizeObserver(recompute)
    if (handRef.current) ro.observe(handRef.current)
    window.addEventListener("resize", recompute)
    window.addEventListener("orientationchange", recompute)
    return () => {
      ro.disconnect()
      window.removeEventListener("resize", recompute)
      window.removeEventListener("orientationchange", recompute)
    }
  }, [bottomTileCount, handGapCount])

  async function toggleFullscreen() {
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {})
      return
    }
    if (document.documentElement.requestFullscreen) {
      try {
        await document.documentElement.requestFullscreen()
        return
      } catch {
        // fall through to in-app expanded layout
      }
    }
    setExpanded((v) => !v)
  }

  const fsButton = (
    <button
      type="button"
      className="mobile-fs-btn"
      onClick={toggleFullscreen}
      aria-label={fullscreen || expanded ? "Exit fullscreen" : "Enter fullscreen"}
      title={fullscreen || expanded ? "Exit fullscreen" : "Enter fullscreen"}
    >
      {fullscreen || expanded ? "✕" : "⛶"}
    </button>
  )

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
      <div className={`mobile-shell${expanded ? " expanded" : ""}`}>
        {fsButton}
        <PreGameTable
          game={game}
          me={me}
          onReady={onReady}
          onDiceDone={onDiceDone}
          onDealStep={onDealStep}
          stackReady
        />
      </div>
    )
  }

  const myHand = me ? sortTiles(me.hand) : []
  const drawnIndex = me?.drawnTile != null ? myHand.indexOf(me.drawnTile) : -1
  const myFlowers = me?.flowers ?? []
  const myMelds = me?.melds ?? []
  const complete = me ? isWinningHand(myHand, myMelds) : false
  const claim = game.status === "playing" && game.pendingClaim && game.pendingClaim.playerId === me?.id ? game.pendingClaim : null
  const chowOptions = claim ? claim.options.filter((o) => o.type === "chow") : []
  const otherOptions = claim ? claim.options.filter((o) => o.type !== "chow") : []
  const score = me && complete ? scoreHand(myHand, myMelds, winContext(game, me, false)) : null
  const canWin = !!score && score.meetsMinimum
  const discardLog = game.discardLog ?? []
  // Wrap the full discard log into rows of 15 (1-15, 16-30, ...) instead of a
  // single capped strip.
  const discardRows: { tile: Tile; seat: Seat }[][] = []
  for (let i = 0; i < discardLog.length; i += DISCARDS_PER_ROW) {
    discardRows.push(discardLog.slice(i, i + DISCARDS_PER_ROW))
  }
  // At the end of a hand every concealed hand is turned face-up.
  const revealedHands = game.status === "ended"
  const windName = ["East", "South", "West", "North"][Math.floor(game.prevailingWind === 30 ? 0 : game.prevailingWind === 31 ? 1 : game.prevailingWind === 32 ? 2 : 3)]
  // The pre-round wall visual stays rendered during play, behind the discards.
  const wallConfig = cloneTableVisual(TABLE_VISUAL)

  async function onDiscard() {
    if (selectedIndex === null) return
    if (Date.now() - discardGuard.current < 400) return
    discardGuard.current = Date.now()
    setSelectedIndex(null)
    await discardAt(selectedIndex)
  }

  async function onDiscardIndex(i: number) {
    if (!myTurn) return
    if (Date.now() - discardGuard.current < 400) return
    discardGuard.current = Date.now()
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

  const seatLabelEl = (
    p: PlayerState,
    active: boolean,
    vertical: boolean,
    side?: "top" | "left" | "right",
  ) => (
    <div
      className={`mobile-seat${active ? " active" : ""}${
        vertical && side ? ` vertical-seat rotate-${side}` : ""
      }`}
    >
      <span className="mobile-seat-dot" style={{ background: SEAT_COLOR[seatWindIndex(p.seat, game.dealerSeat)] }} />
      <span className="mobile-seat-name">{p.name}{p.isBot ? " (bot)" : ""}</span>
      <span className="mobile-seat-wind">
        {windLabel(p.seat, game.dealerSeat)}
        {p.seat === game.dealerSeat ? " · Dealer" : ""}
      </span>
      <span className="muted">{p.score}</span>
    </div>
  )

  const bySeat = (seat: number) => seats[seat] as PlayerState | null
  const bottom = bySeat(mySeat)
  const top = bySeat((mySeat + 2) % 4)
  const left = bySeat((mySeat + 3) % 4)
  const right = bySeat((mySeat + 1) % 4)
  const opponents: { p: PlayerState | null; side: "top" | "left" | "right" }[] = [
    { p: left, side: "left" },
    { p: top, side: "top" },
    { p: right, side: "right" },
  ]

  return (
    <div className={`mobile-shell${expanded ? " expanded" : ""}`} style={{ "--side-seat-scale": sideScale } as CSSProperties}>
      {fsButton}
      <div className="mobile-bar">
        <div className="mobile-bar-left">
          <strong>Room {roomId}</strong>
          <span className="muted"> · Hand {game.handInMatch + 1}/{game.matchLength} · {windName} wind</span>
        </div>
        <div className="mobile-wall-status">Wall {game.wall.length}</div>
        <div className="mobile-bar-actions">
          <button className="btn ghost" onClick={() => setShowScoring(true)}>
            Scoring
          </button>
          <button className="btn ghost" onClick={() => setShowFaanList(true)}>
            Faan List
          </button>
          <button className="btn ghost" onClick={() => setShowHelp(true)}>
            Help
          </button>
        </div>
      </div>

      <div className="mobile-table">
        <div className="mobile-opponents">
          {opponents.map(({ p, side }) => {
            if (!p) return null
            const active = game.turnSeat === p.seat
            const vertical = side === "left" || side === "right"
            const handTiles = p.hand.map((_, i) => (
              <TileBack key={i} side={side} src={side === "top" ? undefined : "/tiles/left_right_angang.png"} />
            ))
            // Compact flower badge: one representative tile + xN (only when
            // count > 1), the bottom-seat style. For left/right the badge is
            // the last child of the vertical hand column, anchoring it to the
            // bottom of that seat's track and rotated 90deg CW.
            const flowerBadge =
              p.flowers.length > 0 ? (
                <span className="mobile-flower-count mobile-flower-badge" data-side={side}>
                  <TileFace tile={p.flowers[0]} size="small" flower />
                  {p.flowers.length > 1 && <span>x{p.flowers.length}</span>}
                </span>
              ) : null
            // Melds use the rotated hand model: a hand-like row rotated as a
            // whole. No per-tile rotation, so the claimed tile cannot be
            // double-rotated. Left/right melds sit inline at the top of the
            // vertical hand track (the flower stays at the bottom).
            const meldsEl =
              p.melds.length > 0 ? (
                <MeldRow melds={p.melds} seat={side} size="small" layout="handRotated" />
              ) : null
            // Top keeps the compact badge inline with the top player's hand row.
            const flowerEl = !vertical && p.flowers.length > 0 ? flowerBadge : null
            const revealedTiles = revealedHands
              ? (side === "right" ? p.hand.slice().reverse() : p.hand).map((t, i) => (
                  <TileFace
                    key={i}
                    tile={t}
                    size={side === "top" ? "small" : "discard"}
                    seat={side}
                    kind={side === "top" ? "hand" : "discard"}
                    // Top-seat concealed backs are drawn rotated 180; reveal
                    // with the same rotation so tiles and glyphs agree.
                    rotated={side === "top" ? "180" : undefined}
                  />
                ))
              : side === "right"
                ? handTiles.slice().reverse()
                : handTiles
            const tilesEl = (
              <div className={`mobile-op-tiles${vertical ? (revealedHands ? " column revealed" : " column") : ""}`}>
                {revealedTiles}
              </div>
            )
            const handEl = vertical ? (
              <div className="mobile-op-hand vertical">
                {meldsEl}
                {tilesEl}
                {flowerBadge}
              </div>
            ) : (
              <div className="mobile-op-hand">
                {tilesEl}
              </div>
            )
            return (
              <div key={p.id} className={`mobile-opponent ${side}`}>
                <div className="mobile-side-inner" ref={vertical ? setSideContentRef : undefined}>
                  <div className="mobile-op-tiles">
                    {handEl}
                    {!vertical ? meldsEl : null}
                    {!vertical ? flowerEl : null}
                  </div>
                  {seatLabelEl(p, active, vertical, side)}
                </div>
              </div>
            )
          })}
        </div>

        <div className="mobile-center">
          <div className="mobile-center-wall">
            <div className="mobile-inplay-wall">
              <div className="inplay-wall">
                <WallSideStacks
                  side="top"
                  config={wallConfig}
                  wallRing={game.wallRing}
                  dealerSeat={game.dealerSeat}
                  breakSide={game.dice.breakSide}
                  showLabel={false}
                  showIndex={false}
                />
                <WallSideStacks
                  side="bottom"
                  config={wallConfig}
                  wallRing={game.wallRing}
                  dealerSeat={game.dealerSeat}
                  breakSide={game.dice.breakSide}
                  showLabel={false}
                  showIndex={false}
                />
                <WallSideStacks
                  side="left"
                  config={wallConfig}
                  wallRing={game.wallRing}
                  dealerSeat={game.dealerSeat}
                  breakSide={game.dice.breakSide}
                  showLabel={false}
                  showIndex={false}
                />
                <WallSideStacks
                  side="right"
                  config={wallConfig}
                  wallRing={game.wallRing}
                  dealerSeat={game.dealerSeat}
                  breakSide={game.dice.breakSide}
                  showLabel={false}
                  showIndex={false}
                />
              </div>
            </div>
          </div>
          <div className="mobile-center-discards">
            <div className="mobile-discards">
              {discardRows.map((row, ri) => (
                <div className="mobile-discard-row" key={ri}>
                  {row.map((d, i) => {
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
              ))}
            </div>
          </div>
          {claim && game.lastDiscard && (
            <div className="mobile-claim-prompt">
              <TileFace tile={game.lastDiscard.tile} size="claim" seat="claim" kind="claim" />
            </div>
          )}
        </div>

        <div
          className={`mobile-actions${game.status === "ended" && dismissedEnd ? " is-ready" : ""}`}
        >
          {game.status === "ended" ? (
            dismissedEnd ? (
              <div className="mobile-ready-row">
                <button className="btn" onClick={onNextGame}>
                  Ready
                </button>
                <button className="btn ghost" onClick={() => setDismissedEnd(false)}>
                  View Score
                </button>
              </div>
            ) : null
          ) : claim ? (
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
                <div className="chi-panel-actions">
                  <button className="chi-back" onClick={() => setChiSelect(false)}>
                    <img src="/tiles/chi_pannel_back_up0.png" alt="Back" />
                  </button>
                  <ActionButton src="/tiles/pass_up_0.png" alt="Pass" onClick={onPass} />
                </div>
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
          ) : null}
        </div>

        <div className="mobile-hand" ref={handRef}>
          {bottom && seatLabelEl(bottom, game.turnSeat === bottom.seat, false)}
          <div
            className="mobile-hand-row"
            style={{ "--mobile-hand-overlap": `${-handOverlap}px` } as CSSProperties}
          >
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
              <span className="mobile-flower-count">
                <TileFace tile={myFlowers[0]} size="small" flower />
                <span>x{myFlowers.length}</span>
              </span>
            )}
          </div>
        </div>

        {/* {waits.length > 0 && (
          <p className="muted mobile-hint">Waiting for: {waits.map(tileName).join(", ")}</p>
        )} */}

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
                    <div className="result-hands">
                      <h3>Hands</h3>
                      {Object.values(game.players)
                        .sort((a, b) => a.seat - b.seat)
                        .map((p) => (
                          <div key={p.id} className="result-hand-player">
                            <div className="result-hand-title">
                              {p.name}
                              {p.isBot ? " (bot)" : ""}
                              {p.seat === game.dealerSeat ? " · Dealer" : ""}
                              {rec.winnerId === p.id ? " · Winner" : ""}
                            </div>
                            {p.melds.length > 0 && <MeldRow melds={p.melds} size="small" />}
                            <div className="meld-row">
                              {sortTiles(p.hand).map((t, i) => (
                                <TileFace key={i} tile={t} size="small" />
                              ))}
                            </div>
                            {p.flowers.length > 0 && (
                              <div className="meld-row">
                                {p.flowers.map((t, i) => (
                                  <TileFace key={i} tile={t} size="small" flower />
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                    </div>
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

      {showScoring && (
        <div className="modal-backdrop" onClick={() => setShowScoring(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="m-score-title" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowScoring(false)} aria-label="Close">
              ×
            </button>
            <h2 id="m-score-title">Scoring</h2>
            <ul className="fan-list">
              {Object.values(game.players)
                .sort((a, b) => b.score - a.score)
                .map((p) => (
                  <li key={p.id} className={game.winResult?.winnerId === p.id ? "winner" : ""}>
                    <span>{p.name}</span>
                    <span>{p.score}</span>
                  </li>
                ))}
            </ul>
            {game.handHistory.length > 0 && (
              <>
                <h3>Hand history</h3>
                <ul className="fan-list">
                  {game.handHistory.map((rec) => {
                    const winner = rec.winnerId ? game.players[rec.winnerId] : null
                    return (
                      <li key={rec.handInMatch}>
                        <span>
                          Hand {rec.handInMatch + 1} · {winner ? `${winner.name} wins` : "Draw"}
                        </span>
                        <span>{rec.total} fan</span>
                      </li>
                    )
                  })}
                </ul>
              </>
            )}
          </div>
        </div>
      )}

      {showFaanList && (
        <div className="modal-backdrop" onClick={() => setShowFaanList(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="m-faan-title" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowFaanList(false)} aria-label="Close">
              ×
            </button>
            <h2 id="m-faan-title">Faan List</h2>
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

      <HelpModal open={showHelp} onClose={() => setShowHelp(false)} />
    </div>
  )
}
