// Seeded bot-only simulator. Run with: bun run src/lib/newbot.sim.ts
import { buildDeck, sortTiles, isFlower } from "./tiles"
import type { Tile } from "./tiles"
import type { GameState, PlayerState, Seat } from "./types"
import { createGame, fillBots, botTurn, botClaim, autoDraw } from "./room"
import type { Level } from "./newbot"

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

function deal(seed: number, dealerSeat: Seat): GameState {
  const rng = mulberry32(seed)
  const deck = seededShuffle(buildDeck(), rng)
  const base = createGame("sim", "p0", "P0", 0, "medium")
  const filled = fillBots(base)
  const players: Record<string, PlayerState> = {}
  for (const p of Object.values(filled.players)) {
    players[p.id] = { ...p, isBot: true, hand: [], melds: [], flowers: [], discards: [] }
  }
  const order = Object.values(players).sort((a, b) => a.seat - b.seat)
  const dealer = order.find((p) => p.seat === dealerSeat) ?? order[0]
  const wall = deck.slice()
  for (const p of order) {
    const count = p.id === dealer.id ? 14 : 13
    const drawn: Tile[] = []
    for (let i = 0; i < count; i++) {
      const t = wall.shift()
      if (t !== undefined) drawn.push(t)
    }
    players[p.id] = { ...players[p.id], hand: sortTiles(drawn) }
  }
  return {
    ...filled,
    status: "playing",
    wall,
    players,
    turnSeat: dealerSeat,
    lastDiscard: null,
    pendingClaim: null,
    winResult: null,
    lastEvent: "sim",
  }
}

function autoFlowersSim(game: GameState): GameState {
  let state = game
  let changed = true
  while (changed) {
    changed = false
    const players = { ...state.players }
    const wall = state.wall.slice()
    for (const p of Object.values(players)) {
      const flowers = p.hand.filter((t) => isFlower(t))
      if (flowers.length === 0) continue
      const hand = p.hand.filter((t) => !isFlower(t))
      const replacement: Tile[] = []
      for (let i = 0; i < flowers.length; i++) {
        const t = wall.pop()
        if (t !== undefined) replacement.push(t)
      }
      players[p.id] = { ...p, hand: sortTiles([...hand, ...replacement]), flowers: [...p.flowers, ...flowers] }
      changed = true
    }
    state = { ...state, players, wall }
  }
  return state
}

function playGame(seed: number, level: Level, minFan: number, dealerSeat: Seat) {
  let game = autoFlowersSim({ ...deal(seed, dealerSeat), botLevel: level, minFan })
  let steps = 0
  while (game.status === "playing" && steps < 2000) {
    steps++
    if (game.pendingClaim) {
      game = botClaim(game)
    } else {
      const p = Object.values(game.players).find((x) => x.seat === game.turnSeat)
      if (!p) break
      const before = game
      game = botTurn(game)
      if (game === before) game = autoDraw(game)
    }
  }
  return game
}

function run(level: Level, minFan: number, games: number) {
  const wins = new Map<string, number>()
  let totalWins = 0
  let totalDealIns = 0
  let totalFans = 0
  let totalSteps = 0
  let totalWinnerScore = 0
  const start = performance.now()
  for (let i = 0; i < games; i++) {
    const dealerSeat = (i % 4) as Seat
    const game = playGame(1000 + i, level, minFan, dealerSeat)
    if (game.winResult) {
      totalWins++
      totalFans += game.winResult.total
      const winner = game.winResult.winnerId
      wins.set(winner, (wins.get(winner) ?? 0) + 1)
      totalWinnerScore += game.players[winner]?.score ?? 0
      if (!game.winResult.selfDrawn && game.winResult.chuckerSeat !== undefined) {
        totalDealIns++
      }
    }
    totalSteps += game.wall.length
  }
  const elapsed = performance.now() - start
  const winRate = totalWins / games
  const dealInRate = totalDealIns / games
  const avgFan = totalWins > 0 ? totalFans / totalWins : 0
  const avgRemaining = totalSteps / games
  const avgWinnerScore = totalWins > 0 ? totalWinnerScore / totalWins : 0
  console.log(
    `${level.padEnd(6)} minFan=${minFan} games=${games} winRate=${(winRate * 100).toFixed(1)}% ` +
      `dealIn=${(dealInRate * 100).toFixed(1)}% avgFan=${avgFan.toFixed(1)} ` +
      `winnerScore=${avgWinnerScore.toFixed(1)} wallLeft=${avgRemaining.toFixed(1)} ` +
      `ms/game=${(elapsed / games).toFixed(1)}`,
  )
}

const games = 10
for (const minFan of [0, 8]) {
  for (const level of ["easy", "medium", "hard"] as const) {
    run(level, minFan, games)
  }
}
