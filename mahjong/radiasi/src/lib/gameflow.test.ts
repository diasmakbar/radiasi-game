// Lightweight assert-based self-check for gameflow.
// Run with: bun run src/lib/gameflow.test.ts
import { buildDeck, HONOR_EAST, HONOR_SOUTH, HONOR_WEST, HONOR_NORTH, isFlower } from "./tiles"
import type { Tile } from "./tiles"
import type { GameState, Seat } from "./types"
import {
  createGame,
  fillBots,
  startHand,
  nextGame,
  seatWind,
  buildWallRing,
  drawFromFront,
  drawFromBack,
  runFlowerPass,
  setReady,
  setConnected,
  allHumansReady,
  voteKick,
  declareWin,
  TOTAL_STACKS,
  STACKS_PER_SIDE,
} from "./room"

let failures = 0
function check(label: string, cond: boolean, detail?: unknown) {
  if (cond) {
    console.log(`ok   ${label}`)
  } else {
    failures++
    console.log(`FAIL ${label}`, detail ?? "")
  }
}

function baseGame(matchLength: 1 | 4 | 16 = 16): GameState {
  const g = createGame("test", "p0", "P0", 0, "medium", matchLength)
  return fillBots(g)
}

function fixedDice(seat: Seat, total: number) {
  const d1 = Math.max(1, Math.min(6, total - 1))
  const d2 = total - d1
  return { seat, dice: [d1, d2] as [number, number], total }
}

// --- seat assignment and seatWind ---
{
  const g = baseGame()
  check("host stays seat 0", g.players.p0.seat === 0)
  check("seatWind East", seatWind(0, 0) === HONOR_EAST)
  check("seatWind South", seatWind(1, 0) === HONOR_SOUTH)
  check("seatWind West", seatWind(2, 0) === HONOR_WEST)
  check("seatWind North", seatWind(3, 0) === HONOR_NORTH)
  check("seatWind wraps", seatWind(0, 1) === HONOR_NORTH)

  const started = startHand(g, { dice: [fixedDice(0, 2), fixedDice(1, 3), fixedDice(2, 4), fixedDice(3, 5)] })
  check("dealer from highest dice", started.dealerSeat === 3, started.dealerSeat)
  check(
    "seatWind stored on every player",
    Object.values(started.players).every((p) => p.seatWind === seatWind(p.seat, started.dealerSeat)),
  )
}

// --- dice and wall ring ---
{
  const g = baseGame()
  let n = 0
  const seq = [0.1, 0.9, 0.2, 0.8]
  const started = startHand(g, {
    dice: [fixedDice(0, 8), fixedDice(1, 8), fixedDice(2, 5), fixedDice(3, 4)],
    rng: () => seq[n++ % seq.length],
  })
  check("tie re-rolls only tied players", [0, 1].includes(started.dealerSeat), started.dealerSeat)

  const deck = buildDeck()
  const ring = buildWallRing(deck, 0, 8)
  check("wall ring has 72 stacks", ring.wallRing.length === TOTAL_STACKS, ring.wallRing.length)
  check("break side for dice 8", ring.breakSide === 3, ring.breakSide)
  check("break offset for dice 8", ring.breakOffset === 8, ring.breakOffset)
  check("wall has 144 tiles", ring.wall.length === 144, ring.wall.length)
  check("ring starts at break side", ring.wallRing[0].side === 3 && ring.wallRing[0].localIndex === 8)
  check("ring wraps to dealer side", ring.wallRing[STACKS_PER_SIDE - 8].side === 0)

  const before = started.wall.length
  const frontIdx = started.frontIndex
  const backIdx = started.replacementIndex
  const frontBefore = started.wallRing[frontIdx].remaining
  const backBefore = started.wallRing[backIdx].remaining
  const front = drawFromFront(started)
  check("front draw removes tile", front.tile !== null && front.game.wall.length === before - 1)
  const back = drawFromBack(front.game)
  check("back draw removes tile", back.tile !== null && back.game.wall.length === before - 2)
  check(
    "front stack decremented",
    back.game.wallRing[frontIdx].remaining === frontBefore - 1,
    back.game.wallRing[frontIdx],
  )
  check(
    "back stack decremented",
    back.game.wallRing[backIdx].remaining === backBefore - 1,
    back.game.wallRing[backIdx],
  )
}

// --- dealing and flowers ---
{
  const g = baseGame()
  const started = startHand(g, { dice: [fixedDice(0, 2), fixedDice(1, 3), fixedDice(2, 4), fixedDice(3, 5)] })
  for (const p of Object.values(started.players)) {
    const nonFlowers = p.hand.filter((t) => !isFlower(t)).length
    check(`deal count seat ${p.seat}`, nonFlowers === (p.seat === started.dealerSeat ? 14 : 13), nonFlowers)
    check(`no flowers left seat ${p.seat}`, !p.hand.some((t) => isFlower(t)))
  }

  const flowersBefore = started.players.p0.flowers.length
  const withFlower: GameState = {
    ...started,
    players: {
      ...started.players,
      p0: { ...started.players.p0, hand: [...started.players.p0.hand, 41] },
    },
  }
  const after = runFlowerPass(withFlower)
  check("flower moved to tray", after.players.p0.flowers.length === flowersBefore + 1, after.players.p0.flowers)
  check("flower replaced", !after.players.p0.hand.some((t) => isFlower(t)))
}

// --- rotation and match length ---
{
  const g = baseGame(16)
  const started = startHand(g, { dice: [fixedDice(0, 2), fixedDice(1, 3), fixedDice(2, 4), fixedDice(3, 5)] })
  const dealer = started.dealerSeat
  const nonDealer = Object.values(started.players).find((p) => p.seat !== dealer)!
  const nonDealerWin: GameState = {
    ...started,
    status: "ended",
    winResult: { winnerId: nonDealer.id, selfDrawn: true, fans: [], total: 0, hand: [], melds: [] },
  }
  const next = nextGame(nonDealerWin)
  check("non-dealer win advances dealer", next.dealerSeat === ((dealer + 1) % 4) as Seat, next.dealerSeat)
  check("handInMatch increments", next.handInMatch === 1, next.handInMatch)

  const dealerPlayer = Object.values(started.players).find((p) => p.seat === dealer)!
  const dealerWin: GameState = {
    ...started,
    status: "ended",
    winResult: { winnerId: dealerPlayer.id, selfDrawn: true, fans: [], total: 0, hand: [], melds: [] },
  }
  const nextDealerWin = nextGame(dealerWin)
  check("dealer win keeps dealer by default", nextDealerWin.dealerSeat === dealer, nextDealerWin.dealerSeat)

  const g1 = baseGame(1)
  const started1 = startHand(g1, { dice: [fixedDice(0, 2), fixedDice(1, 3), fixedDice(2, 4), fixedDice(3, 5)] })
  const ended = nextGame({ ...started1, status: "ended", winResult: null })
  check("match length 1 ends", ended.status === "ended", ended.status)

  const g4 = baseGame(4)
  let state = startHand(g4, { dice: [fixedDice(0, 2), fixedDice(1, 3), fixedDice(2, 4), fixedDice(3, 5)] })
  for (let i = 0; i < 3; i++) {
    state = nextGame({ ...state, status: "ended", winResult: null })
    check(`match length 4 keeps East at hand ${i + 2}`, state.prevailingWind === HONOR_EAST, state.prevailingWind)
    state = startHand(state)
  }
  check("match length 4 reaches hand 4", state.handInMatch === 3, state.handInMatch)
}

// --- ready gate and kick guards ---
{
  const g = baseGame(1)
  const withHuman: GameState = {
    ...g,
    players: {
      ...g.players,
      p1: { ...g.players.bot_1, id: "p1", name: "P1", isBot: false, seat: 1 as Seat, connected: false },
    },
  }
  const ready = setReady(withHuman, "p0", true)
  check("disconnected human blocks start", !allHumansReady(ready) && ready.status === "waiting", ready.status)
  const reconnected = setConnected(ready, "p1", true)
  const ready2 = setReady(reconnected, "p1", true)
  check("all ready auto-starts", ready2.status === "playing", ready2.status)

  const withHuman2: GameState = {
    ...g,
    players: {
      ...g.players,
      p1: { ...g.players.bot_1, id: "p1", name: "P1", isBot: false, seat: 1 as Seat },
    },
  }
  check("self-kick rejected", voteKick(withHuman2, "p0", "p0") === withHuman2)
  check("bot target rejected", voteKick(withHuman2, "p0", "bot_2") === withHuman2)
  const once = voteKick(withHuman2, "p0", "p1")
  check("double vote rejected", voteKick(once, "p0", "p1") === once)
}

// --- score records ---
{
  const g = baseGame(1)
  const started = startHand(g, { dice: [fixedDice(0, 2), fixedDice(1, 3), fixedDice(2, 4), fixedDice(3, 5)] })
  const p = Object.values(started.players)[0]
  const winningHand: Tile[] = [1, 1, 1, 2, 3, 4, 5, 6, 7, 11, 12, 13, 30, 30]
  const withHand: GameState = {
    ...started,
    players: { ...started.players, [p.id]: { ...p, hand: winningHand, drawnTile: 30 } },
  }
  const won = declareWin(withHand, p.id, true)
  check("hand history recorded", won.handHistory.length === 1, won.handHistory.length)
  const rec = won.handHistory[0]
  check("record winner", rec?.winnerId === p.id, rec?.winnerId)
  check("record has 4 deltas", Object.keys(rec?.deltas ?? {}).length === 4, rec?.deltas)
  check("record has 4 totals", Object.keys(rec?.totals ?? {}).length === 4, rec?.totals)
}

if (failures > 0) {
  throw new Error(`${failures} gameflow test(s) failed`)
}
console.log("\nAll gameflow tests passed")
