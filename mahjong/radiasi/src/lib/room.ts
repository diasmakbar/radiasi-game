import type { Tile } from "./tiles"
import { buildDeck, shuffle, sortTiles, isFlower, tileSuit, tileRank, isHonor, HONOR_EAST, HONOR_SOUTH, HONOR_WEST, HONOR_NORTH } from "./tiles"
import type { Meld } from "./hand"
import { isWinningHand } from "./hand"
import type { GameState, PlayerState, Seat, ClaimOption } from "./types"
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
    wall: raw.wall ?? [],
    players,
    kickVotes: raw.kickVotes ?? {},
    roundScores: raw.roundScores ?? {},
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

export function seatWind(seat: Seat, dealerSeat: Seat): number {
  return WINDS[(seat - dealerSeat + 4) % 4]
}

export function nextSeat(seat: Seat): Seat {
  return ((seat + 1) % 4) as Seat
}

export function createPlayer(id: string, name: string, seat: Seat, isBot: boolean): PlayerState {
  return {
    id,
    name,
    isBot,
    seat,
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

export function createGame(roomId: string, hostId: string, hostName: string, minFan = 0, botLevel: Level = "medium"): GameState {
  const players: Record<string, PlayerState> = {}
  players[hostId] = createPlayer(hostId, hostName, 0, false)
  return {
    roomId,
    status: "waiting",
    hostId,
    round: 0,
    gameInRound: 0,
    prevailingWind: HONOR_EAST,
    dealerSeat: 0,
    turnSeat: 0,
    wall: [],
    players,
    lastDiscard: null,
    pendingClaim: null,
    lastEvent: "",
    createdAt: Date.now(),
    updatedAt: Date.now(),
    kickVotes: {},
    roundScores: {},
    minFan,
    botLevel,
    winResult: null,
  }
}

export function joinGame(game: GameState, playerId: string, name: string): GameState {
  if (game.players[playerId]) return game
  const usedSeats = new Set(Object.values(game.players).map((p) => p.seat))
  const free = SEATS.find((s) => !usedSeats.has(s))
  if (free === undefined) return game
  return {
    ...game,
    players: { ...game.players, [playerId]: createPlayer(playerId, name, free, false) },
    updatedAt: Date.now(),
  }
}

export function fillBots(game: GameState): GameState {
  const players = { ...game.players }
  const usedSeats = new Set(Object.values(players).map((p) => p.seat))
  let botIndex = 1
  for (const seat of SEATS) {
    if (usedSeats.has(seat)) continue
    const id = `bot_${seat}`
    players[id] = createPlayer(id, `Bot ${botIndex}`, seat, true)
    botIndex++
  }
  return { ...game, players }
}

export function startGame(game: GameState): GameState {
  const filled = fillBots(game)
  const deck = shuffle(buildDeck())
  const players: Record<string, PlayerState> = {}
  for (const p of Object.values(filled.players)) {
    players[p.id] = { ...p, hand: [], melds: [], flowers: [], discards: [] }
  }
  const order = Object.values(players).sort((a, b) => a.seat - b.seat)
  const dealer = order.find((p) => p.seat === filled.dealerSeat) ?? order[0]
  let wall = deck
  for (const p of order) {
    const count = p.id === dealer.id ? 14 : 13
    const drawn: Tile[] = []
    for (let i = 0; i < count; i++) {
      const t = wall.shift()
      if (t !== undefined) drawn.push(t)
    }
    players[p.id] = { ...players[p.id], hand: sortTiles(drawn) }
  }
  const state: GameState = {
    ...filled,
    status: "playing",
    wall,
    players,
    turnSeat: filled.dealerSeat,
    lastDiscard: null,
    pendingClaim: null,
    winResult: null,
    lastEvent: "Game started",
    updatedAt: Date.now(),
  }
  return autoFlowers(state)
}

export function autoFlowers(game: GameState): GameState {
  let state = game
  let changed = true
  while (changed) {
    changed = false
    const players = { ...state.players }
    let wall = state.wall.slice()
    for (const p of Object.values(players)) {
      const flowers = p.hand.filter((t) => isFlower(t))
      if (flowers.length === 0) continue
      const hand = p.hand.filter((t) => !isFlower(t))
      const newFlowers = [...p.flowers, ...flowers]
      const replacement: Tile[] = []
      for (let i = 0; i < flowers.length; i++) {
        const t = wall.pop()
        if (t !== undefined) replacement.push(t)
      }
      players[p.id] = { ...p, hand: sortTiles([...hand, ...replacement]), flowers: newFlowers }
      changed = true
    }
    state = { ...state, players, wall }
  }
  return state
}

export function maxHandSize(melds: Meld[]): number {
  return 14 - melds.length * 3
}

export function drawTile(game: GameState, playerId: string): GameState {
  if (game.wall.length === 0) return { ...game, status: "ended", lastEvent: "Wall empty, draw" }
  const p = game.players[playerId]
  if (!p) return game
  if (p.hand.filter((t) => !isFlower(t)).length >= maxHandSize(p.melds)) return game
  const wall = game.wall.slice()
  const tile = wall.shift()!
  const players = { ...game.players, [playerId]: { ...p, hand: sortTiles([...p.hand, tile]), drawnTile: tile } }
  return autoFlowers({ ...game, wall, players, updatedAt: Date.now() })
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
    return drawTile({ ...game, players, turnSeat: p.seat, lastDiscard: null, pendingClaim: null, lastEvent: `${p.name} kong` }, playerId)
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
  return {
    ...game,
    players,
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
  const p = Object.values(game.players).find((x) => x.seat === game.turnSeat)
  if (!p || !p.isBot) return game
  const bot = makeBot(game)
  const view = buildView(game, p)
  const hand = p.hand.filter((t) => !isFlower(t))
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
  const nextGameInRound = game.gameInRound + 1
  if (nextGameInRound >= TOTAL_GAMES) {
    return { ...game, status: "ended", lastEvent: "Round complete" }
  }
  const nextDealer = nextGameInRound % ROUNDS_PER_WIND === 0 ? nextSeat(game.dealerSeat) : game.dealerSeat
  const nextWind = WINDS[Math.floor(nextGameInRound / ROUNDS_PER_WIND) % 4]
  return startGame({
    ...game,
    gameInRound: nextGameInRound,
    dealerSeat: nextDealer,
    prevailingWind: nextWind,
    lastEvent: `Game ${nextGameInRound + 1}`,
  })
}

export function voteKick(game: GameState, voterId: string, targetId: string): GameState {
  if (voterId === targetId) return game
  const votes = { ...(game.kickVotes[targetId] ?? {}), [voterId]: true }
  const humans = Object.values(game.players).filter((p) => !p.isBot && p.id !== targetId)
  const allAgree = humans.length > 0 && humans.every((p) => votes[p.id])
  if (!allAgree) return { ...game, kickVotes: { ...game.kickVotes, [targetId]: votes } }
  const target = game.players[targetId]
  if (!target) return game
  const players = { ...game.players }
  players[targetId] = { ...target, isBot: true, name: `${target.name} (bot)`, connected: false }
  const kickVotes = { ...game.kickVotes }
  delete kickVotes[targetId]
  return { ...game, players, kickVotes, lastEvent: `${target.name} was replaced by a bot` }
}
