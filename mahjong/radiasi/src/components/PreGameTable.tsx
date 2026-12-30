import type { GameState, PlayerState, Seat, WallSide } from "../lib/types"
import { seatWind } from "../lib/room"
import { visualToLocal } from "../lib/wallMap"
import {
  TABLE_VISUAL,
  cloneTableVisual,
  angangCountFor,
  angangImageFor,
} from "../lib/tableVisual"
import type { TableSeatSide } from "../lib/tableVisual"
import { DiceRoll } from "./DiceRoll"
import { DiceFace } from "./DiceFace"
import { WallSideLabel } from "./WallLegend"
import { TileFace, TileBack } from "./Tile"

const WIND_NAMES = ["East", "South", "West", "North"]

function windLabel(wind: number): string {
  const idx = [30, 31, 32, 33].indexOf(wind)
  return WIND_NAMES[idx >= 0 ? idx : 0]
}

export function nameplateText(game: GameState, p: PlayerState): string {
  const name = `${p.name}${p.isBot ? " (bot)" : ""}`
  if (game.phase === "dice") {
    const roll = (game.dice?.rolls ?? []).find((r) => r.seat === p.seat)
    return `${name} | ${roll ? roll.total : "-"}`
  }
  if (game.phase === "ready" || game.phase === "lobby") {
    return `${name} | ${p.score}`
  }
  return `${name} | ${windLabel(seatWind(p.seat, game.dealerSeat))} | ${p.score}`
}

function sideToWallSide(side: TableSeatSide): WallSide {
  return side === "bottom" ? 0 : side === "right" ? 1 : side === "top" ? 2 : 3
}

export function WallSideStacks({
  side,
  config,
  wallRing,
  dealerSeat,
  breakSide,
  showLabel,
  showIndex,
}: {
  side: TableSeatSide
  config: ReturnType<typeof cloneTableVisual>
  wallRing: GameState["wallRing"]
  dealerSeat: Seat
  breakSide: WallSide | null
  showLabel: boolean
  showIndex: boolean
}) {
  const count = angangCountFor(config, side)
  const image = angangImageFor(config, side)
  const orientation = config.seats[side].angangOrientation
  const cls = config.seats[side].angangClass
  const sideIndex = sideToWallSide(side)
  const remainingByLocal: Record<number, number> = {}
  for (const stack of wallRing ?? []) {
    if (stack.side === sideIndex) remainingByLocal[stack.localIndex] = stack.remaining
  }
  return (
    <div className={`wall-side-wrap side-${side}`}>
      <div className={`${cls} side-${side}`}>
        {Array.from({ length: count }).map((_, visualIndex) => {
          const localIndex = visualToLocal(sideIndex, visualIndex, count)
          const remaining = remainingByLocal[localIndex] ?? 0
          if (remaining <= 0) {
            return (
              <span key={visualIndex} className={`angang-tile ${orientation} angang-empty`} aria-hidden="true">
                {showIndex ? <span className="wall-index">{localIndex + 1}</span> : null}
              </span>
            )
          }
          return (
            <span key={visualIndex} className={`angang-tile-wrap ${orientation}`}>
              <img
                className={`angang-tile ${orientation} remaining-${remaining}`}
                src={image}
                alt=""
                aria-hidden="true"
              />
              {showIndex ? <span className="wall-index">{localIndex + 1}</span> : null}
            </span>
          )
        })}
      </div>
      {showLabel && (
        <WallSideLabel side={sideIndex} dealerSeat={dealerSeat} breakSide={breakSide} />
      )}
    </div>
  )
}

export function PreGameTable({
  game,
  me,
  onReady,
  onDiceDone,
  onDealStep,
  showIndex = false,
  stackReady = false,
}: {
  game: GameState
  me: PlayerState | undefined
  onReady: () => void
  onDiceDone: () => void
  onDealStep: () => void
  showIndex?: boolean
  stackReady?: boolean
}) {
  const config = cloneTableVisual(TABLE_VISUAL)
  const mySeat = me?.seat ?? 0
  const seats: (PlayerState | null)[] = [0, 1, 2, 3].map(
    (s) => Object.values(game.players).find((p) => p.seat === s) ?? null,
  )
  const bySeat = (seat: Seat) => seats[seat]
  const bottom = bySeat(mySeat)
  const right = bySeat(((mySeat + 1) % 4) as Seat)
  const top = bySeat(((mySeat + 2) % 4) as Seat)
  const left = bySeat(((mySeat + 3) % 4) as Seat)
  const humans = Object.values(game.players).filter((p) => !p.isBot)
  const readyCount = humans.filter((p) => game.ready[p.id] === true).length
  const ready = humans.length > 0 && humans.every((p) => p.connected && game.ready[p.id] === true)
  const winnerRoll = (game.dice?.rolls ?? []).find((r) => r.seat === game.dealerSeat)
  const diceValues = winnerRoll?.dice ?? [0, 0]

  return (
    <div className="table-screen pre-game">
      {game.phase === "dice" && (game.dice?.rolls?.length ?? 0) > 0 && (
        <div className="dice-overlay">
          <DiceRoll
            rolls={game.dice.rolls}
            totalDice={game.dice.totalDice}
            breakSide={game.dice.breakSide}
            dealerSeat={game.dealerSeat}
            onDone={onDiceDone}
          />
        </div>
      )}
      <div className="table-bar">
        <div>
          <strong>{config.labels.room} {game.roomId}</strong>
          <span className="muted">
            {" "}· {config.labels.game} {game.handInMatch + 1}/{game.matchLength} · {windLabel(game.prevailingWind)} {config.labels.wind}
          </span>
        </div>
        <div className="table-bar-actions">
          <span className="muted">
            {game.phase === "dice" ? "Rolling dice..." : game.phase === "deal" ? `Dealing ${game.dealStep}/5` : ""}
          </span>
        </div>
      </div>

      <div className="table-felt">
        <div className="seat-top">
          {top && (
            <div className={config.seats.top.labelClass}>
              <span>{nameplateText(game, top)}</span>
            </div>
          )}
          {game.phase === "deal" && top && (
            <div className="hand-backs">
              {top.hand.map((_, i) => (
                <TileBack key={i} side="top" />
              ))}
            </div>
          )}
        </div>

        <div className="seat-left">
          {left && (
            <div className={config.seats.left.labelClass}>
              <span>{nameplateText(game, left)}</span>
            </div>
          )}
          {game.phase === "deal" && left && (
            <div className="hand-backs vertical">
              {left.hand.map((_, i) => (
                <TileBack key={i} side="left" />
              ))}
            </div>
          )}
        </div>

        <div className="seat-left-label" />

        <div className="table-center">
          <div className="pregame-center">
            <div className="pregame-wall wall-board">
              <WallSideStacks
                side="top"
                config={config}
                wallRing={game.wallRing}
                dealerSeat={game.dealerSeat}
                breakSide={game.dice.breakSide}
                showLabel={game.phase === "deal"}
                showIndex={showIndex}
              />
              <WallSideStacks
                side="bottom"
                config={config}
                wallRing={game.wallRing}
                dealerSeat={game.dealerSeat}
                breakSide={game.dice.breakSide}
                showLabel={game.phase === "deal"}
                showIndex={showIndex}
              />
              <WallSideStacks
                side="left"
                config={config}
                wallRing={game.wallRing}
                dealerSeat={game.dealerSeat}
                breakSide={game.dice.breakSide}
                showLabel={game.phase === "deal"}
                showIndex={showIndex}
              />
              <WallSideStacks
                side="right"
                config={config}
                wallRing={game.wallRing}
                dealerSeat={game.dealerSeat}
                breakSide={game.dice.breakSide}
                showLabel={game.phase === "deal"}
                showIndex={showIndex}
              />
            </div>
            <div className="pregame-center-text">
              {game.phase === "deal" ? (
                <>
                  <div className="pregame-dice-row">
                    <DiceFace face={diceValues[0]} size={28} />
                    <DiceFace face={diceValues[1]} size={28} />
                  </div>
                  <span>Dealing {game.dealStep}/5</span>
                </>
              ) : game.phase === "dice" ? (
                <span>Rolling...</span>
              ) : (
                <>
                  <span>Ready {readyCount}/{humans.length}</span>
                  {stackReady && (
                    <button
                      className="btn ready-btn"
                      onClick={onReady}
                      disabled={!me || !me.connected || game.ready[me.id]}
                    >
                      Ready
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        <div className="seat-right-label" />

        <div className="seat-right">
          {right && (
            <div className={config.seats.right.labelClass}>
              <span>{nameplateText(game, right)}</span>
            </div>
          )}
          {game.phase === "deal" && right && (
            <div className="hand-backs vertical">
              {right.hand.map((_, i) => (
                <TileBack key={i} side="right" />
              ))}
            </div>
          )}
        </div>

        <div className="seat-bottom">
          {(game.phase === "ready" || game.phase === "lobby") && !stackReady && (
            <button
              className="btn ready-btn"
              onClick={onReady}
              disabled={!me || !me.connected || game.ready[me.id]}
            >
              Ready
            </button>
          )}
          {game.phase === "deal" && bottom && (
            <div className="hand-row">
              {bottom.hand.map((t, i) => (
                <TileFace key={`${t}-${i}`} tile={t} />
              ))}
            </div>
          )}
          {bottom && (
            <div className={config.seats.bottom.labelClass}>
              <span>{nameplateText(game, bottom)}</span>
            </div>
          )}
        </div>
      </div>

      {game.phase === "deal" && (
        <div className="ready-row" style={{ marginTop: 8 }}>
          <button className="btn secondary" onClick={onDealStep}>
            Step deal
          </button>
        </div>
      )}
      {ready && game.phase !== "dice" && game.phase !== "deal" && (
        <p className="muted table-hint">All players ready. Starting...</p>
      )}
    </div>
  )
}
