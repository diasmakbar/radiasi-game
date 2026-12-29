import type { Tile } from "./tiles"
import { buildDeck, shuffle, sortTiles, isFlower, tileSuit, tileRank, isHonor, HONOR_EAST, HONOR_SOUTH, HONOR_WEST, HONOR_NORTH } from "./tiles"
import type { Meld } from "./hand"
import { isWinningHand } from "./hand"
import type { GameState, PlayerState, Seat, ClaimOption, MatchLength, WallSide, WallStack, DiceRoll, DiceState, RoundScoreRecord, DrawRecord } from "./types"
import type { Level } from "./newbot"
import { buildView, fromBotTile, makeBot, toBotClaims, toBotTile, toEngineClaimOption } from "./newbotAdapter"
import { scoreHand } from "./scoring"
import type { ScoreContext } from "./scoring"

// Firebase drops empty arrays, so every array field can come back undefined.
export function normalizeGame(raw: GameState): GameState {
  const players: Record<string, PlayerState> = {}
  for (const [id, p] of Object.entries(raw.players ?? {})) {
    players[id] = {
      ...p,
      seatWind: p.seatWind ?? seatWind(p.seat, raw.dealerSeat ?? 0),
      hand: p.hand ?? [],
      melds: p.melds ?? [],
      flowers: p.flowers ?? [],
      discards: p.discards ?? [],
      score: p.score ?? 0,
      drawnTile: p.drawnTile ?? null,
    }
  }
  return {
    ...raw,
    phase: raw.phase ?? (raw.status === "playing" ? "playing" : raw.status === "ended" ? "ended" : "lobby"),
    dealStep: raw.dealStep ?? 0,
    dealSeatIndex: raw.dealSeatIndex ?? 0,
    handInMatch: raw.handInMatch ?? raw.gameInRound ?? 0,
    matchLength: raw.matchLength ?? 16,
    rotateDealerOnWin: raw.rotateDealerOnWin ?? false,
    wall: raw.wall ?? [],
    wallRing: raw.wallRing ?? [],
    drawLog: raw.drawLog ?? [],
    frontIndex: raw.frontIndex ?? 0,
    replacementIndex: raw.replacementIndex ?? 0,
    dice: {
      rolls: raw.dice?.rolls ?? [],
      winnerSeat: raw.dice?.winnerSeat ?? null,
      totalDice: raw.dice?.totalDice ?? 0,
      breakSide: raw.dice?.breakSide ?? null,
      breakOffset: raw.dice?.breakOffset ?? 0,
    },
    ready: raw.ready ?? {},
    players,
    kickVotes: raw.kickVotes ?? {},
    roundScores: raw.roundScores ?? {},
    handHistory: raw.handHistory ?? [],
    discardLog: raw.discardLog ?? [],
    minFan: raw.minFan ?? 0,
    botLevel: raw.botLevel ?? "medium",
    winResult: raw.winResult
      ? {
          ...raw.winResult,
          fans: raw.winResult.fans ?? [],
          hand: raw.winResult.hand ?? [],
          melds: (raw.winResult.melds ?? []).map((m) => ({ ...m, tiles: m.tiles ?? [] })),
        }
      : null,
    pendingClaim: raw.pendingClaim
      ? { ...raw.pendingClaim, options: raw.pendingClaim.options ?? [] }
      : null,
  }
}

export const SEATS: Seat[] = [0, 1, 2, 3]
export const WINDS = [HONOR_EAST, HONOR_SOUTH, HONOR_WEST, HONOR_NORTH]
export const ROUNDS_PER_WIND = 4
export const TOTAL_GAMES = 16
export const STACKS_PER_SIDE = 18
export const TOTAL_STACKS = 72

export function seatWind(seat: Seat, dealerSeat: Seat): number {
  return WINDS[(seat - dealerSeat + 4) % 4]
}

export function nextSeat(seat: Seat): Seat {
  return ((seat + 1) % 4) as Seat
}

export function seatToSide(seat: Seat): WallSide {
  return seat as WallSide
}

export function sideAtOffsetCCW(side: WallSide, offset: number): WallSide {
  return ((side + offset) % 4) as WallSide
}

export function rollTwoDice(rng: () => number = Math.random): [number, number] {
  const d1 = 1 + Math.floor(rng() * 6)
  const d2 = 1 + Math.floor(rng() * 6)
  return [d1, d2]
}

export function rollDiceForSeats(seats: Seat[], rng: () => number = Math.random): DiceRoll[] {
  return seats.map((seat) => {
    const dice = rollTwoDice(rng)
    return { seat, dice, total: dice[0] + dice[1] }
  })
}

export function resolveDiceWinner(
  rolls: DiceRoll[],
  rng: () => number = Math.random,
): { rolls: DiceRoll[]; winnerSeat: Seat; totalDice: number } {
  let display = rolls.slice()
  let candidates = rolls.slice()
  for (let attempt = 0; attempt < 100; attempt++) {
    const max = Math.max(...candidates.map((r) => r.total))
    const tied = candidates.filter((r) => r.total === max)
    if (tied.length === 1) {
      return { rolls: display, winnerSeat: tied[0].seat, totalDice: tied[0].total }
    }
    const tiedSeats = tied.map((r) => r.seat)
    const rerolls = rollDiceForSeats(tiedSeats, rng)
    display = display.map((r) => rerolls.find((x) => x.seat === r.seat) ?? r)
    candidates = rerolls
  }
  const fallback = candidates[0]
  return { rolls: display, winnerSeat: fallback.seat, totalDice: fallback.total }
}

export function buildWallRing(
  deck: Tile[],
  dealerSeat: Seat,
  totalDice: number,
): { wall: Tile[]; wallRing: WallStack[]; frontIndex: number; replacementIndex: number; breakSide: WallSide; breakOffset: number } {
  const dealerSide = seatToSide(dealerSeat)
  const breakSide = sideAtOffsetCCW(dealerSide, (totalDice - 1) % 4)
  const breakOffset = totalDice % STACKS_PER_SIDE
  const wallRing: WallStack[] = []
  for (let i = 0; i < TOTAL_STACKS; i++) {
    const pos = breakOffset + i
    const side = sideAtOffsetCCW(breakSide, Math.floor(pos / STACKS_PER_SIDE) % 4)
    const localIndex = pos % STACKS_PER_SIDE
    wallRing.push({ side, localIndex, remaining: 2 })
  }
  const wall = deck.slice(0, TOTAL_STACKS * 2)
  return { wall, wallRing, frontIndex: 0, replacementIndex: TOTAL_STACKS - 1, breakSide, breakOffset }
}

function nextFrontStack(game: GameState): number {
  for (let i = game.frontIndex; i <= game.replacementIndex; i++) {
    if ((game.wallRing[i]?.remaining ?? 0) > 0) return i
  }
  return -1
}

function nextBackStack(game: GameState): number {
  for (let i = game.replacementIndex; i >= game.frontIndex; i--) {
    if ((game.wallRing[i]?.remaining ?? 0) > 0) return i
  }
  return -1
}

export function drawFromFront(game: GameState): { game: GameState; tile: Tile | null } {
  if (game.wall.length === 0) return { game, tile: null }
  const idx = nextFrontStack(game)
  if (idx < 0) return { game, tile: null }
  const wall = game.wall.slice()
  const tile = wall.shift()!
  const wallRing = game.wallRing.map((s, i) =>
    i === idx ? { ...s, remaining: (s.remaining - 1) as 0 | 1 | 2 } : s,
  )
  const drawLog = [...(game.drawLog ?? []), { stackIndex: idx, tile, source: "front" as const }]
  let frontIndex = game.frontIndex
  if (wallRing[idx].remaining === 0) {
    frontIndex = idx + 1
    while (frontIndex <= game.replacementIndex && (wallRing[frontIndex]?.remaining ?? 0) === 0) frontIndex++
  }
  return { game: { ...game, wall, wallRing, drawLog, frontIndex }, tile }
}

export function drawFromBack(game: GameState): { game: GameState; tile: Tile | null } {
  if (game.wall.length === 0) return { game, tile: null }
  const idx = nextBackStack(game)
  if (idx < 0) return { game, tile: null }
  const wall = game.wall.slice()
  const tile = wall.pop()!
  const wallRing = game.wallRing.map((s, i) =>
    i === idx ? { ...s, remaining: (s.remaining - 1) as 0 | 1 | 2 } : s,
  )
  const drawLog = [...(game.drawLog ?? []), { stackIndex: idx, tile, source: "back" as const }]
  let replacementIndex = game.replacementIndex
  if (wallRing[idx].remaining === 0) {
    replacementIndex = idx - 1
    while (replacementIndex >= game.frontIndex && (wallRing[replacementIndex]?.remaining ?? 0) === 0) replacementIndex--
  }
  return { game: { ...game, wall, wallRing, drawLog, replacementIndex }, tile }
}

export function remainingFromDrawLog(wallRing: WallStack[], drawLog: DrawRecord[]): WallStack[] {
  const counts = new Map<number, number>()
  for (const d of drawLog ?? []) counts.set(d.stackIndex, (counts.get(d.stackIndex) ?? 0) + 1)
  return wallRing.map((s, i) => {
    const used = counts.get(i) ?? 0
    return { ...s, remaining: Math.max(0, 2 - used) as 0 | 1 | 2 }
  })
}

function shuffleWithRng<T>(arr: T[], rng: () => number): T[] {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = a[i]
    a[i] = a[j]
    a[j] = tmp
  }
  return a
}

function ccwSeatsFrom(dealerSeat: Seat): Seat[] {
  return [dealerSeat, nextSeat(dealerSeat), nextSeat(nextSeat(dealerSeat)), nextSeat(nextSeat(nextSeat(dealerSeat)))]
}

function playerAtSeat(players: Record<string, PlayerState>, seat: Seat): PlayerState | undefined {
  return Object.values(players).find((p) => p.seat === seat)
}

function assignSeats(game: GameState, rng: () => number): GameState {
  const host = game.players[game.hostId]
  if (!host) return game
  const others = Object.values(game.players).filter((p) => p.id !== game.hostId)
  const shuffled = shuffleWithRng(others, rng)
  const players = { ...game.players }
  players[host.id] = { ...host, seat: 0 }
  const seats: Seat[] = [1, 2, 3]
  shuffled.forEach((p, i) => {
    players[p.id] = { ...p, seat: seats[i] }
  })
  return { ...game, players }
}

export function createPlayer(id: string, name: string, seat: Seat, isBot: boolean): PlayerState {
  return {
    id,
    name,
    isBot,
    seat,
    seatWind: seatWind(seat, 0),
    hand: [],
    melds: [],
    flowers: [],
    discards: [],
    score: 0,
    connected: true,
    lastSeen: Date.now(),
    drawnTile: null,
  }
}

export function createGame(
  roomId: string,
  hostId: string,
  hostName: string,
  minFan = 0,
  botLevel: Level = "medium",
  matchLength: MatchLength = 16,
  rotateDealerOnWin = false,
): GameState {
  const players: Record<string, PlayerState> = {}
  players[hostId] = createPlayer(hostId, hostName, 0, false)
  return {
    roomId,
    status: "waiting",
    phase: "lobby",
    hostId,
    round: 0,
    gameInRound: 0,
    handInMatch: 0,
    dealStep: 0,
    dealSeatIndex: 0,
    matchLength,
    rotateDealerOnWin,
    prevailingWind: HONOR_EAST,
    dealerSeat: 0,
    turnSeat: 0,
    wall: [],
    wallRing: [],
    drawLog: [],
    frontIndex: 0,
    replacementIndex: 0,
    dice: { rolls: [], winnerSeat: null, totalDice: 0, breakSide: null, breakOffset: 0 },
    ready: {},
    players,
    lastDiscard: null,
    discardLog: [],
    pendingClaim: null,
    lastEvent: "",
    createdAt: Date.now(),
    updatedAt: Date.now(),
    kickVotes: {},
    roundScores: {},
    handHistory: [],
    minFan,
    botLevel,
    winResult: null,
  }
}

export function joinGame(game: GameState, playerId: string, name: string): GameState {
  if (game.players[playerId]) return game
  const usedSeats = new Set(Object.values(game.players).map((p) => p.seat))
  const free = SEATS.filter((s) => s !== 0 && !usedSeats.has(s))
  if (free.length === 0) return game
  const seat = free[Math.floor(Math.random() * free.length)]
  return {
    ...game,
    players: { ...game.players, [playerId]: createPlayer(playerId, name, seat, false) },
    updatedAt: Date.now(),
  }
}

export function fillBots(game: GameState): GameState {
  const players = { ...game.players }
  const usedSeats = new Set(Object.values(players).map((p) => p.seat))
  const freeSeats = SEATS.filter((s) => !usedSeats.has(s))
  const shuffled = shuffleWithRng(freeSeats, Math.random)
  let botIndex = 1
  for (const seat of shuffled) {
    const id = `bot_${seat}`
    players[id] = createPlayer(id, `Bot ${botIndex}`, seat, true)
    botIndex++
  }
  return { ...game, players }
}

export function replaceFlowersForPlayer(game: GameState, playerId: string): GameState {
  let state = game
  let guard = 0
  while (guard++ < 20) {
    const p = state.players[playerId]
    if (!p) break
    const flowers = p.hand.filter((t) => isFlower(t))
    if (flowers.length === 0) break
    const hand = p.hand.filter((t) => !isFlower(t))
    const newFlowers = [...p.flowers, ...flowers]
    const replacement: Tile[] = []
    for (let i = 0; i < flowers.length; i++) {
      const r = drawFromBack(state)
      state = r.game
      if (r.tile !== null) replacement.push(r.tile)
    }
    const players = {
      ...state.players,
      [playerId]: { ...p, hand: sortTiles([...hand, ...replacement]), flowers: newFlowers },
    }
    state = { ...state, players }
  }
  return state
}

export function runFlowerPass(game: GameState): GameState {
  let state = game
  const order = ccwSeatsFrom(state.dealerSeat)
  for (const seat of order) {
    const p = playerAtSeat(state.players, seat)
    if (!p) continue
    state = replaceFlowersForPlayer(state, p.id)
  }
  return state
}

export function autoFlowers(game: GameState): GameState {
  return runFlowerPass(game)
}

export interface StartHandOptions {
  rng?: () => number
  deck?: Tile[]
  dice?: DiceRoll[]
  forceDealerSeat?: Seat
  forceFlowers?: boolean
  skipFlowerPass?: boolean
}

export function beginDice(game: GameState, opts?: StartHandOptions): GameState {
  const rng = opts?.rng ?? Math.random
  let state = fillBots(game)
  if (state.handInMatch === 0) {
    state = assignSeats(state, rng)
  }
  let dice = state.dice
  if (state.handInMatch === 0) {
    const rolls = opts?.dice ?? rollDiceForSeats([0, 1, 2, 3], rng)
    const resolved = resolveDiceWinner(rolls, rng)
    const dealerSeat = opts?.forceDealerSeat ?? resolved.winnerSeat
    const totalDice = resolved.totalDice
    const breakSide = sideAtOffsetCCW(seatToSide(dealerSeat), (totalDice - 1) % 4)
    dice = {
      rolls: resolved.rolls,
      winnerSeat: dealerSeat,
      totalDice,
      breakSide,
      breakOffset: totalDice % STACKS_PER_SIDE,
    }
    state = { ...state, dealerSeat, dice }
  } else {
    const dealerSeat = opts?.forceDealerSeat ?? state.dealerSeat
    if (dice.totalDice === 0 || dice.winnerSeat === null || opts?.forceDealerSeat !== undefined) {
      const rolls = opts?.dice ?? rollDiceForSeats([dealerSeat], rng)
      const totalDice = rolls[0]?.total ?? 2
      const breakSide = sideAtOffsetCCW(seatToSide(dealerSeat), (totalDice - 1) % 4)
      dice = {
        rolls,
        winnerSeat: dealerSeat,
        totalDice,
        breakSide,
        breakOffset: totalDice % STACKS_PER_SIDE,
      }
    }
    state = { ...state, dealerSeat, dice }
  }
  const hasWall = state.wallRing.length > 0 && state.wall.length > 0
  const deck = opts?.deck ?? shuffle(buildDeck())
  const ring = hasWall
    ? {
        wall: state.wall,
        wallRing: state.wallRing,
        frontIndex: state.frontIndex,
        replacementIndex: state.replacementIndex,
        breakSide: state.dice.breakSide ?? sideAtOffsetCCW(seatToSide(state.dealerSeat), (dice.totalDice - 1) % 4),
        breakOffset: state.dice.breakOffset,
      }
    : buildWallRing(deck, state.dealerSeat, dice.totalDice)
  const players: Record<string, PlayerState> = {}
  for (const p of Object.values(state.players)) {
    players[p.id] = {
      ...p,
      hand: [],
      melds: [],
      flowers: [],
      discards: [],
      drawnTile: null,
      seatWind: seatWind(p.seat, state.dealerSeat),
    }
  }
  return {
    ...state,
    wall: ring.wall,
    wallRing: ring.wallRing,
    drawLog: hasWall ? state.drawLog : [],
    frontIndex: ring.frontIndex,
    replacementIndex: ring.replacementIndex,
    players,
    status: "playing",
    phase: "dice",
    dealStep: 0,
    dealSeatIndex: 0,
    turnSeat: state.dealerSeat,
    lastDiscard: null,
    discardLog: [],
    pendingClaim: null,
    winResult: null,
    ready: {},
    lastEvent: `Hand ${state.handInMatch + 1} dice`,
    updatedAt: Date.now(),
  }
}

export function finishDice(game: GameState): GameState {
  if (game.phase !== "dice") return game
  return { ...game, phase: "deal", dealStep: 0, dealSeatIndex: 0, lastEvent: "Dealing", updatedAt: Date.now() }
}

const DEAL_STEPS = 5

export function stepDeal(game: GameState, opts?: StartHandOptions): GameState {
  if (game.phase !== "deal") return game
  const step = game.dealStep
  if (step >= DEAL_STEPS) {
    let state = game
    if (opts?.forceFlowers) {
      const flowerTiles = [41, 42, 43, 44]
      const players = { ...state.players }
      let i = 0
      for (const p of Object.values(players)) {
        const hand = p.hand.slice()
        if (hand.length > 0) hand[0] = flowerTiles[i % flowerTiles.length]
        players[p.id] = { ...p, hand }
        i++
      }
      state = { ...state, players }
    }
    if (!opts?.skipFlowerPass) state = runFlowerPass(state)
    const sortedPlayers: Record<string, PlayerState> = {}
    for (const p of Object.values(state.players)) {
      sortedPlayers[p.id] = { ...p, hand: sortTiles(p.hand) }
    }
    return {
      ...state,
      players: sortedPlayers,
      phase: "playing",
      dealSeatIndex: 0,
      lastEvent: `Hand ${state.handInMatch + 1} started`,
      updatedAt: Date.now(),
    }
  }
  const order = ccwSeatsFrom(game.dealerSeat)
  const seatsForStep = step === 4 ? [game.dealerSeat] : order
  const seatIdx = game.dealSeatIndex
  if (seatIdx >= seatsForStep.length) {
    return { ...game, dealStep: step + 1, dealSeatIndex: 0, updatedAt: Date.now() }
  }
  let state = game
  const players = { ...state.players }
  const seat = seatsForStep[seatIdx]
  const p = playerAtSeat(players, seat)
  if (p) {
    const count = step < 3 ? 4 : 1
    const drawn: Tile[] = []
    for (let i = 0; i < count; i++) {
      const r = drawFromFront(state)
      state = r.game
      if (r.tile !== null) drawn.push(r.tile)
    }
    players[p.id] = { ...players[p.id], hand: [...players[p.id].hand, ...drawn] }
  }
  const nextSeatIdx = seatIdx + 1
  if (nextSeatIdx >= seatsForStep.length) {
    return { ...state, players, dealStep: step + 1, dealSeatIndex: 0, updatedAt: Date.now() }
  }
  return { ...state, players, dealSeatIndex: nextSeatIdx, updatedAt: Date.now() }
}

export function startHand(game: GameState, opts?: StartHandOptions): GameState {
  let state = beginDice(game, opts)
  state = finishDice(state)
  let guard = 0
  while (state.phase === "deal" && guard++ <= DEAL_STEPS * 4 + 4) {
    state = stepDeal(state, opts)
  }
  return state
}

export function startGame(game: GameState): GameState {
  return startHand(game)
}

export function allHumansReady(game: GameState): boolean {
  const humans = Object.values(game.players).filter((p) => !p.isBot)
  if (humans.length === 0) return false
  return humans.every((p) => p.connected && game.ready[p.id] === true)
}

export function setReady(game: GameState, playerId: string, ready: boolean): GameState {
  const p = game.players[playerId]
  if (!p || p.isBot) return game
  if (!p.connected) return game
  let state = game
  if (state.status === "waiting" && state.handInMatch === 0) {
    state = fillBots(state)
  }
  const nextReady = { ...state.ready, [playerId]: ready }
  state = { ...state, ready: nextReady, phase: state.phase === "lobby" ? "ready" : state.phase, updatedAt: Date.now() }
  if (state.status === "waiting" && allHumansReady(state)) {
    return beginDice(state)
  }
  return state
}

export function setConnected(game: GameState, playerId: string, connected: boolean): GameState {
  const p = game.players[playerId]
  if (!p) return game
  return {
    ...game,
    players: { ...game.players, [playerId]: { ...p, connected, lastSeen: Date.now() } },
    updatedAt: Date.now(),
  }
}

export function maxHandSize(melds: Meld[]): number {
  return 14 - melds.length * 3
}

function zeroDeltas(game: GameState): Record<string, number> {
  const deltas: Record<string, number> = {}
  for (const p of Object.values(game.players)) deltas[p.id] = 0
  return deltas
}

function recordHand(
  game: GameState,
  winnerId: string | null,
  selfDrawn: boolean,
  fans: { name: string; value: number }[],
  total: number,
  deltas: Record<string, number>,
  hand?: Tile[],
  melds?: Meld[],
): GameState {
  if (game.handHistory.some((r) => r.handInMatch === game.handInMatch)) return game
  const totals: Record<string, number> = {}
  for (const p of Object.values(game.players)) totals[p.id] = p.score
  const record: RoundScoreRecord = {
    handInMatch: game.handInMatch,
    prevailingWind: game.prevailingWind,
    dealerSeat: game.dealerSeat,
    winnerId,
    selfDrawn,
    fans,
    total,
    deltas,
    totals,
    ...(hand ? { hand } : {}),
    ...(melds ? { melds } : {}),
  }
  return { ...game, handHistory: [...game.handHistory, record], roundScores: totals }
}

function endDrawHand(game: GameState): GameState {
  const recorded = recordHand(game, null, false, [], 0, zeroDeltas(game))
  return { ...recorded, status: "ended", lastEvent: "Wall empty, draw", updatedAt: Date.now() }
}

export function drawTile(game: GameState, playerId: string): GameState {
  if (game.wall.length === 0) return endDrawHand({ ...game, lastEvent: "Wall empty, draw" })
  const p = game.players[playerId]
  if (!p) return game
  if (p.hand.filter((t) => !isFlower(t)).length >= maxHandSize(p.melds)) return game
  const r = drawFromFront(game)
  if (r.tile === null) return endDrawHand({ ...game, lastEvent: "Wall empty, draw" })
  const players = { ...r.game.players, [playerId]: { ...p, hand: sortTiles([...p.hand, r.tile]), drawnTile: r.tile } }
  return replaceFlowersForPlayer({ ...r.game, players, updatedAt: Date.now() }, playerId)
}

export function drawReplacementTile(game: GameState, playerId: string): GameState {
  const p = game.players[playerId]
  if (!p) return game
  const r = drawFromBack(game)
  if (r.tile === null) return endDrawHand({ ...game, lastEvent: "Wall empty, draw" })
  const players = { ...r.game.players, [playerId]: { ...p, hand: sortTiles([...p.hand, r.tile]), drawnTile: r.tile } }
  return replaceFlowersForPlayer({ ...r.game, players, updatedAt: Date.now() }, playerId)
}

export function discardTile(game: GameState, playerId: string, tile: Tile): GameState {
  const p = game.players[playerId]
  if (!p) return game
  const idx = p.hand.indexOf(tile)
  if (idx < 0) return game
  const hand = p.hand.slice()
  hand.splice(idx, 1)
  const players = {
    ...game.players,
    [playerId]: { ...p, hand: sortTiles(hand), discards: [...p.discards, tile], drawnTile: null },
  }
  const next = nextSeat(p.seat)
  const base: GameState = {
    ...game,
    players,
    turnSeat: next,
    lastDiscard: { tile, fromSeat: p.seat },
    discardLog: [...(game.discardLog ?? []), { tile, seat: p.seat }],
    pendingClaim: null,
    lastEvent: `${p.name} discarded ${tile}`,
    updatedAt: Date.now(),
  }
  const claimed = findPendingClaim(base, tile, p.seat)
  if (claimed.pendingClaim) return claimed
  return autoDraw(claimed)
}

export function autoDraw(game: GameState): GameState {
  if (game.status !== "playing" || game.pendingClaim) return game
  const p = Object.values(game.players).find((x) => x.seat === game.turnSeat)
  if (!p) return game
  if (p.hand.filter((t) => !isFlower(t)).length >= maxHandSize(p.melds)) return game
  return drawTile(game, p.id)
}

function findPendingClaim(game: GameState, tile: Tile, fromSeat: Seat): GameState {
  const order: Seat[] = [nextSeat(fromSeat), nextSeat(nextSeat(fromSeat)), nextSeat(nextSeat(nextSeat(fromSeat)))]
  let best: { playerId: string; options: ClaimOption[]; rank: number } | null = null
  for (const seat of order) {
    const p = Object.values(game.players).find((x) => x.seat === seat)
    if (!p) continue
    const options = getClaimOptions(game, p.id, tile, fromSeat)
    if (options.length === 0) continue
    const rank = options.some((o) => o.type === "hu") ? 3 : options.some((o) => o.type === "pung" || o.type === "kong") ? 2 : 1
    if (!best || rank > best.rank) best = { playerId: p.id, options, rank }
  }
  if (!best) return game
  return {
    ...game,
    pendingClaim: {
      playerId: best.playerId,
      tile,
      fromSeat,
      options: best.options,
      deadline: Date.now() + 15000,
    },
  }
}

export function getClaimOptions(game: GameState, playerId: string, tile: Tile, fromSeat: Seat): ClaimOption[] {
  const p = game.players[playerId]
  if (!p) return []
  const hand = p.hand.filter((t) => !isFlower(t))
  const options: ClaimOption[] = []
  if (isWinningHand([...hand, tile], p.melds)) {
    const withTile = { ...p, hand: [...hand, tile] }
    if (canWinWithFan(game, withTile, false)) options.push({ type: "hu", tiles: [tile] })
  }
  const count = hand.filter((t) => t === tile).length
  if (count >= 2) options.push({ type: "pung", tiles: [tile, tile, tile] })
  if (count >= 3) options.push({ type: "kong", tiles: [tile, tile, tile, tile] })
  if (p.seat === nextSeat(fromSeat) && !isHonor(tile)) {
    const s = tileSuit(tile)
    const r = tileRank(tile)
    const base = s * 10
    const has = (x: number) => hand.includes(x)
    if (r >= 3 && has(base + r - 2) && has(base + r - 1)) options.push({ type: "chow", tiles: [base + r - 2, base + r - 1, tile] })
    if (r >= 2 && r <= 8 && has(base + r - 1) && has(base + r + 1)) options.push({ type: "chow", tiles: [base + r - 1, tile, base + r + 1] })
    if (r <= 7 && has(base + r + 1) && has(base + r + 2)) options.push({ type: "chow", tiles: [tile, base + r + 1, base + r + 2] })
  }
  return options
}

export function applyClaim(game: GameState, playerId: string, option: ClaimOption): GameState {
  const p = game.players[playerId]
  if (!p) return game
  const hand = p.hand.slice()
  const remove = (t: Tile) => {
    const i = hand.indexOf(t)
    if (i >= 0) hand.splice(i, 1)
  }
  if (option.type === "hu") {
    return declareWin(game, playerId, false, game.lastDiscard?.fromSeat)
  }
  if (option.type === "pung") {
    remove(option.tiles[0])
    remove(option.tiles[0])
    const meld: Meld = { type: "pung", tiles: [option.tiles[0], option.tiles[0], option.tiles[0]], concealed: false, claimedFrom: game.lastDiscard?.fromSeat, claimedTile: option.tiles[0] }
    const players = { ...game.players, [playerId]: { ...p, hand: sortTiles(hand), melds: [...p.melds, meld], drawnTile: null } }
    return { ...game, players, turnSeat: p.seat, lastDiscard: null, pendingClaim: null, lastEvent: `${p.name} pong`, updatedAt: Date.now() }
  }
  if (option.type === "kong") {
    remove(option.tiles[0])
    remove(option.tiles[0])
    remove(option.tiles[0])
    const meld: Meld = { type: "kong", tiles: [option.tiles[0], option.tiles[0], option.tiles[0], option.tiles[0]], concealed: false, claimedFrom: game.lastDiscard?.fromSeat, claimedTile: option.tiles[0] }
    const players = { ...game.players, [playerId]: { ...p, hand: sortTiles(hand), melds: [...p.melds, meld], drawnTile: null } }
    return drawReplacementTile({ ...game, players, turnSeat: p.seat, lastDiscard: null, pendingClaim: null, lastEvent: `${p.name} kong` }, playerId)
  }
  if (option.type === "chow") {
    const tiles = option.tiles.slice()
    const claimed = tiles.find((t) => t === game.lastDiscard?.tile) ?? tiles[0]
    const rest = tiles.filter((t) => t !== claimed)
    for (const t of rest) remove(t)
    const meld: Meld = { type: "chow", tiles: sortTiles(tiles), concealed: false, claimedFrom: game.lastDiscard?.fromSeat, claimedTile: claimed }
    const players = { ...game.players, [playerId]: { ...p, hand: sortTiles(hand), melds: [...p.melds, meld], drawnTile: null } }
    return { ...game, players, turnSeat: p.seat, lastDiscard: null, pendingClaim: null, lastEvent: `${p.name} chow`, updatedAt: Date.now() }
  }
  return game
}

export function winContext(game: GameState, p: PlayerState, selfDrawn: boolean, extra?: Partial<ScoreContext>): ScoreContext {
  const winningTile = selfDrawn ? (p.drawnTile ?? undefined) : (game.lastDiscard?.tile ?? undefined)
  // Last Tile (和绝张): the winning tile is the 4th copy and the other three are visible.
  let fourthTile = false
  if (winningTile !== undefined) {
    const visible = Object.values(game.players).flatMap((x) => [
      ...x.discards,
      ...x.melds.flatMap((m) => m.tiles),
    ])
    const seen = visible.filter((t) => t === winningTile).length
    const inOwnHand = p.hand.filter((t) => t === winningTile).length
    fourthTile = seen + inOwnHand >= 3
  }
  return {
    seatWind: seatWind(p.seat, game.dealerSeat),
    prevailingWind: game.prevailingWind,
    selfDrawn,
    concealed: p.melds.every((m) => m.concealed),
    fourthTile,
    lastTileDraw: selfDrawn && game.wall.length === 0,
    lastTileClaim: !selfDrawn && game.wall.length === 0,
    robbingKong: false,
    replacementTile: false,
    flowers: p.flowers.length,
    waitType: "none",
    winningTile,
    minFan: game.minFan ?? 0,
    ...extra,
  }
}

export function canWinWithFan(game: GameState, p: PlayerState, selfDrawn: boolean, extra?: Partial<ScoreContext>): boolean {
  const result = scoreHand(p.hand, p.melds, winContext(game, p, selfDrawn, extra))
  return result.meetsMinimum
}

export function declareWin(game: GameState, playerId: string, selfDrawn: boolean, chuckerSeat?: Seat, extra?: Partial<ScoreContext>): GameState {
  const p = game.players[playerId]
  if (!p) return game
  // The winning tile is not in the hand yet when winning on a discard; add it so the
  // hand has 14 tiles and can be decomposed (otherwise scoring sees a 13-tile hand).
  const winningTile = selfDrawn ? undefined : game.lastDiscard?.tile
  const hand = winningTile !== undefined ? sortTiles([...p.hand, winningTile]) : p.hand
  const result = scoreHand(hand, p.melds, winContext(game, { ...p, hand }, selfDrawn, extra))
  if (!result.meetsMinimum) return game
  const before: Record<string, number> = {}
  for (const q of Object.values(game.players)) before[q.id] = q.score
  const players = { ...game.players }
  const total = result.total
  if (selfDrawn) {
    players[playerId] = { ...p, hand, score: p.score + (8 + total) * 3 }
    for (const other of Object.values(players)) {
      if (other.id === playerId) continue
      players[other.id] = { ...other, score: other.score - (8 + total) }
    }
  } else {
    players[playerId] = { ...p, hand, score: p.score + 8 * 3 + total }
    for (const other of Object.values(players)) {
      if (other.id === playerId) continue
      const pay = other.seat === chuckerSeat ? 8 + total : 8
      players[other.id] = { ...other, score: other.score - pay }
    }
    // The claimed tile moves from the discarder's pile into the winner's hand.
    const chucker = Object.values(players).find((x) => x.seat === chuckerSeat)
    if (chucker && winningTile !== undefined) {
      const discards = chucker.discards.slice()
      const idx = discards.lastIndexOf(winningTile)
      if (idx >= 0) discards.splice(idx, 1)
      players[chucker.id] = { ...chucker, discards }
    }
  }
  const discardLog = (game.discardLog ?? []).slice()
  if (!selfDrawn && winningTile !== undefined) {
    const logIdx = discardLog.map((d) => d.tile).lastIndexOf(winningTile)
    if (logIdx >= 0) discardLog.splice(logIdx, 1)
  }
  const deltas: Record<string, number> = {}
  for (const q of Object.values(players)) deltas[q.id] = q.score - (before[q.id] ?? 0)
  const recorded = recordHand(
    { ...game, players, discardLog },
    playerId,
    selfDrawn,
    result.fans.map((f) => ({ name: f.name, value: f.value })),
    total,
    deltas,
    hand,
    p.melds,
  )
  return {
    ...recorded,
    status: "ended",
    winResult: {
      winnerId: playerId,
      selfDrawn,
      fans: result.fans.map((f) => ({ name: f.name, value: f.value })),
      total,
      hand,
      melds: p.melds,
      // Firebase rejects `undefined` values, so omit chuckerSeat on a self-drawn win.
      ...(chuckerSeat !== undefined ? { chuckerSeat } : {}),
    },
    lastEvent: `${p.name} wins with ${total} fan`,
    updatedAt: Date.now(),
  }
}

export function botTurn(game: GameState): GameState {
  if (game.phase !== "playing") return game
  const p = Object.values(game.players).find((x) => x.seat === game.turnSeat)
  if (!p || !p.isBot) return game
  const bot = makeBot(game)
  const view = buildView(game, p)
  const hand = p.hand.filter((t) => !isFlower(t))
  if (hand.length === 0) return game
  const drawn = p.drawnTile !== null && !isFlower(p.drawnTile) ? p.drawnTile : hand[hand.length - 1]
  if (drawn !== undefined && bot.shouldWin(view, toBotTile(drawn), true)) {
    return declareWin(game, p.id, true)
  }
  const tile = fromBotTile(bot.chooseDiscard(view))
  return discardTile(game, p.id, tile)
}

export function botClaim(game: GameState): GameState {
  if (!game.pendingClaim) return game
  const p = game.players[game.pendingClaim.playerId]
  if (!p || !p.isBot) return game
  const option = game.pendingClaim.options.find((o) => o.type === "hu")
  if (option) return applyClaim(game, p.id, option)
  const bot = makeBot(game)
  const view = buildView(game, p)
  const tile = game.pendingClaim.tile
  if (bot.shouldWin(view, toBotTile(tile), false)) {
    return declareWin(game, p.id, false, game.pendingClaim.fromSeat)
  }
  const candidates = toBotClaims(game.pendingClaim.options, tile)
  const choice = bot.chooseClaim(view, toBotTile(tile), candidates.map((c) => c.claim))
  if (choice) {
    const picked = candidates.find((c) => c.claim === choice)
    if (picked) return applyClaim(game, p.id, toEngineClaimOption(choice, tile))
  }
  return autoDraw({ ...game, pendingClaim: null })
}

export function nextGame(game: GameState): GameState {
  const nextHand = game.handInMatch + 1
  if (nextHand >= game.matchLength) {
    return { ...game, status: "ended", lastEvent: "Match complete", updatedAt: Date.now() }
  }
  const dealerPlayer = Object.values(game.players).find((p) => p.seat === game.dealerSeat)
  const dealerWon = !!game.winResult && game.winResult.winnerId === dealerPlayer?.id
  const nextDealer = dealerWon && !game.rotateDealerOnWin ? game.dealerSeat : nextSeat(game.dealerSeat)
  const nextWind = WINDS[Math.floor(nextHand / 4) % 4]
  const players: Record<string, PlayerState> = {}
  for (const p of Object.values(game.players)) {
    players[p.id] = {
      ...p,
      hand: [],
      melds: [],
      flowers: [],
      discards: [],
      drawnTile: null,
      seatWind: seatWind(p.seat, nextDealer),
    }
  }
  const rolls = rollDiceForSeats([nextDealer], Math.random)
  const totalDice = rolls[0]?.total ?? 2
  const breakSide = sideAtOffsetCCW(seatToSide(nextDealer), (totalDice - 1) % 4)
  const dice: DiceState = {
    rolls,
    winnerSeat: nextDealer,
    totalDice,
    breakSide,
    breakOffset: totalDice % STACKS_PER_SIDE,
  }
  return {
    ...game,
    status: "waiting",
    phase: "ready",
    handInMatch: nextHand,
    gameInRound: nextHand,
    dealStep: 0,
    dealerSeat: nextDealer,
    prevailingWind: nextWind,
    players,
    wall: [],
    wallRing: [],
    frontIndex: 0,
    replacementIndex: 0,
    dice,
    ready: {},
    lastDiscard: null,
    discardLog: [],
    pendingClaim: null,
    winResult: null,
    lastEvent: `Ready for hand ${nextHand + 1}`,
    updatedAt: Date.now(),
  }
}

export function voteKick(game: GameState, voterId: string, targetId: string): GameState {
  if (voterId === targetId) return game
  const voter = game.players[voterId]
  const target = game.players[targetId]
  if (!voter || voter.isBot) return game
  if (!target || target.isBot) return game
  const existing = game.kickVotes[targetId] ?? {}
  if (existing[voterId]) return game
  const votes = { ...existing, [voterId]: true }
  const humans = Object.values(game.players).filter((p) => !p.isBot && p.id !== targetId)
  const allAgree = humans.length > 0 && humans.every((p) => votes[p.id])
  if (!allAgree) return { ...game, kickVotes: { ...game.kickVotes, [targetId]: votes }, updatedAt: Date.now() }
  const players = { ...game.players }
  players[targetId] = { ...target, isBot: true, name: `${target.name} (bot)`, connected: false }
  const kickVotes = { ...game.kickVotes }
  delete kickVotes[targetId]
  const ready = { ...game.ready, [targetId]: true }
  let state: GameState = { ...game, players, kickVotes, ready, lastEvent: `${target.name} was replaced by a bot`, updatedAt: Date.now() }
  if (state.status === "waiting" && allHumansReady(state)) {
    state = beginDice(state)
  }
  return state
}
