import { useEffect, useState } from "react"
import type { GameState, MatchLength, Seat } from "../lib/types"
import type { Tile } from "../lib/tiles"
import { buildDeck, sortTiles, isFlower } from "../lib/tiles"
import {
  createGame,
  fillBots,
  beginDice,
  finishDice,
  stepDeal,
  runFlowerPass,
  nextGame,
  declareWin,
  drawTile,
  seatWind,
  WINDS,
} from "../lib/room"
import { PreGameTable } from "../components/PreGameTable"
import { TileFace } from "../components/Tile"
import { WallLegend } from "../components/WallLegend"
import { WallRing } from "../components/WallRing"

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function seededShuffle<T>(arr: T[], rng: () => number): T[] {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = a[i]
    a[i] = a[j]
    a[j] = tmp
  }
  return a
}

function fixedDice(seat: Seat, total: number) {
  const d1 = Math.max(1, Math.min(6, total - 1))
  const d2 = total - d1
  return { seat, dice: [d1, d2] as [number, number], total }
}

function windName(wind: number): string {
  return ["East", "South", "West", "North"][Math.max(0, WINDS.indexOf(wind))]
}

export default function MahjongSim() {
  const [matchLength, setMatchLength] = useState<MatchLength>(4)
  const [seed, setSeed] = useState(1234)
  const [manualDice, setManualDice] = useState(8)
  const [dealerSeat, setDealerSeat] = useState<Seat>(0)
  const [forceFlowers, setForceFlowers] = useState(false)
  const [game, setGame] = useState<GameState | null>(null)

  function makeBase() {
    const base = createGame("sim", "p0", "P0", 0, "medium", matchLength)
    return fillBots(base)
  }

  function makeDice() {
    return [0, 1, 2, 3].map((s) => fixedDice(s as Seat, s === dealerSeat ? manualDice : 2))
  }

  function newMatch() {
    const deck = seededShuffle(buildDeck(), mulberry32(seed))
    const started = beginDice(makeBase(), {
      deck,
      dice: makeDice(),
      forceDealerSeat: dealerSeat,
      forceFlowers,
    })
    setGame(started)
  }

  function stepDice() {
    if (!game) return
    setGame(finishDice(game))
  }

  function onStepDeal() {
    if (!game) return
    setGame(stepDeal(game, { forceFlowers }))
  }

  useEffect(() => {
    if (!game || game.phase !== "deal") return
    if (game.dealSeatIndex <= 0) return
    const t = setTimeout(() => setGame(stepDeal(game, { forceFlowers })), 500)
    return () => clearTimeout(t)
  }, [game?.phase, game?.dealStep, game?.dealSeatIndex, forceFlowers])

  function stepFlowers() {
    if (!game) return
    setGame(runFlowerPass(game))
  }

  function stepDraw() {
    if (!game) return
    const p = Object.values(game.players).find((x) => x.seat === game.turnSeat)
    if (!p) return
    setGame(drawTile(game, p.id))
  }

  function forceWin() {
    if (!game) return
    const p = Object.values(game.players).find((x) => x.seat === game.turnSeat)
    if (!p) return
    const winningHand: Tile[] = [1, 1, 1, 2, 3, 4, 5, 6, 7, 11, 12, 13, 30, 30]
    const withHand: GameState = {
      ...game,
      players: { ...game.players, [p.id]: { ...p, hand: winningHand, drawnTile: 30 } },
    }
    setGame(declareWin(withHand, p.id, true))
  }

  function forceDraw() {
    if (!game) return
    setGame({ ...game, status: "ended", phase: "ended", winResult: null, lastEvent: "Forced draw" })
  }

  function nextHand() {
    if (!game) return
    const next = nextGame(game)
    if (next.status === "ended") {
      setGame(next)
      return
    }
    const deck = seededShuffle(buildDeck(), mulberry32(seed + next.handInMatch))
    const started = beginDice(next, {
      deck,
      dice: [fixedDice(next.dealerSeat, manualDice)],
      forceDealerSeat: next.dealerSeat,
      forceFlowers,
    })
    setGame(started)
  }

  const players = game ? Object.values(game.players).sort((a, b) => a.seat - b.seat) : []
  const me = game?.players.p0

  return (
    <main className="page" style={{ alignItems: "flex-start" }}>
      <div className="card" style={{ width: "100%", maxWidth: 1100 }}>
        <h1 className="title">Mahjong Simulator</h1>
        <p className="subtitle">Local-only gameflow verification. Gated behind dev mode.</p>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
          <label className="muted">
            Match length
            <select className="field" value={matchLength} onChange={(e) => setMatchLength(Number(e.target.value) as MatchLength)}>
              <option value={1}>1</option>
              <option value={4}>4</option>
              <option value={16}>16</option>
            </select>
          </label>
          <label className="muted">
            Seed
            <input className="field" type="number" value={seed} onChange={(e) => setSeed(Number(e.target.value) || 0)} />
          </label>
          <label className="muted">
            Manual dice total
            <input className="field" type="number" min={2} max={12} value={manualDice} onChange={(e) => setManualDice(Math.max(2, Math.min(12, Number(e.target.value) || 2)))} />
          </label>
          <label className="muted">
            Dealer seat
            <select className="field" value={dealerSeat} onChange={(e) => setDealerSeat(Number(e.target.value) as Seat)}>
              <option value={0}>0</option>
              <option value={1}>1</option>
              <option value={2}>2</option>
              <option value={3}>3</option>
            </select>
          </label>
          <label className="muted" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <input type="checkbox" checked={forceFlowers} onChange={(e) => setForceFlowers(e.target.checked)} />
            Force flowers
          </label>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
          <button className="btn" onClick={newMatch}>New match</button>
          <button className="btn secondary" onClick={stepDice} disabled={!game || game.phase !== "dice"}>Step Dice</button>
          <button className="btn secondary" onClick={onStepDeal} disabled={!game || game.phase !== "deal"}>Step Deal</button>
          <button className="btn secondary" onClick={stepFlowers} disabled={!game || game.phase !== "playing"}>Step Flowers</button>
          <button className="btn secondary" onClick={stepDraw} disabled={!game || game.status !== "playing"}>Step Draw</button>
          <button className="btn secondary" onClick={forceWin} disabled={!game || game.status !== "playing"}>Force Win</button>
          <button className="btn secondary" onClick={forceDraw} disabled={!game || game.status !== "playing"}>Force Draw</button>
          <button className="btn secondary" onClick={nextHand} disabled={!game || game.status !== "ended"}>Next Hand</button>
        </div>

        {game && (game.phase === "dice" || game.phase === "deal" || game.phase === "ready" || game.phase === "lobby") && (
          <div style={{ marginBottom: 16 }}>
            <PreGameTable
              game={game}
              me={me}
              onReady={() => {}}
              onDiceDone={stepDice}
              onDealStep={onStepDeal}
              showIndex
            />
          </div>
        )}

        {game && (
          <>
            <div className="fan-list" style={{ marginBottom: 12 }}>
              <li>
                <span>Hand {game.handInMatch + 1}/{game.matchLength}</span>
                <span>{windName(game.prevailingWind)} wind · dealer seat {game.dealerSeat + 1}</span>
              </li>
              <li>
                <span>Phase / dealStep</span>
                <span>{game.phase} / {game.dealStep}</span>
              </li>
              <li>
                <span>Wall tiles</span>
                <span>{game.wall.length}</span>
              </li>
              <li>
                <span>frontIndex / replacementIndex</span>
                <span>{game.frontIndex} / {game.replacementIndex}</span>
              </li>
              <li>
                <span>Dice total / break side</span>
                <span>{game.dice.totalDice} / {game.dice.breakSide ?? "-"}</span>
              </li>
              <li>
                <span>Status</span>
                <span>{game.status} · {game.lastEvent}</span>
              </li>
            </div>

            <div style={{ position: "relative", minHeight: 180, marginBottom: 16 }}>
              {game.phase === "deal" && (
                <WallLegend dealerSeat={game.dealerSeat} breakSide={game.dice.breakSide} totalDice={game.dice.totalDice} />
              )}
              <WallRing wallRing={game.wallRing} />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
              {players.map((p) => (
                <div key={p.id} className="card" style={{ padding: 12 }}>
                  <div className="seat-label">
                    <span>{p.name} · seat {p.seat + 1} · {windName(seatWind(p.seat, game.dealerSeat))}</span>
                    <span className="muted">{p.score}</span>
                  </div>
                  <div className="meld-row">
                    {sortTiles(p.hand).map((t, i) => (
                      <TileFace key={i} tile={t} size="small" flower={isFlower(t)} />
                    ))}
                  </div>
                  {p.flowers.length > 0 && (
                    <div className="muted">Flowers: {p.flowers.length}</div>
                  )}
                </div>
              ))}
            </div>

            <div style={{ marginTop: 16 }}>
              <h3>Scoring history</h3>
              {game.handHistory.length === 0 ? (
                <p className="muted">No completed hands yet.</p>
              ) : (
                <ul className="fan-list">
                  {game.handHistory.map((rec) => (
                    <li key={rec.handInMatch}>
                      <span>
                        Hand {rec.handInMatch + 1} · {windName(rec.prevailingWind)} · dealer {rec.dealerSeat + 1}
                      </span>
                      <span>
                        {rec.winnerId ? `${game.players[rec.winnerId]?.name ?? rec.winnerId} +${rec.total} fan` : "Draw"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <h3>Match total</h3>
              <ul className="fan-list">
                {players.map((p) => (
                  <li key={p.id}>
                    <span>{p.name}</span>
                    <span>{p.score}</span>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </div>
    </main>
  )
}
