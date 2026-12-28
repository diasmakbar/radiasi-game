import type { Tile } from "./tiles"
import { WINDS, isFlower } from "./tiles"
import type { Meld } from "./hand"
import type { ClaimOption, GameState, PlayerState } from "./types"
import { scoreHand } from "./scoring"
import type { ScoreContext } from "./scoring"
import { Bot } from "./newbot"
import type { Claim, Level, Meld as BotMeld, Scorer, View } from "./newbot"

/** Public table info the bot is allowed to see. */
export interface BotTable {
  seatWind: number
  prevailingWind: number
  flowers: number
  wallEmpty: boolean
  visible: Tile[]
}

export function toBotTile(t: Tile): number {
  if (t >= 1 && t <= 9) return t - 1
  if (t >= 11 && t <= 19) return t - 2
  if (t >= 21 && t <= 29) return t - 3
  if (t >= 30 && t <= 36) return t - 3
  throw new Error(`unsupported tile ${t}`)
}

export function fromBotTile(t: number): Tile {
  if (t >= 0 && t <= 8) return t + 1
  if (t >= 9 && t <= 17) return t + 2
  if (t >= 18 && t <= 26) return t + 3
  if (t >= 27 && t <= 33) return t + 3
  throw new Error(`unsupported bot tile ${t}`)
}

export function toBotMeld(m: Meld): BotMeld {
  return { type: m.type, tiles: m.tiles.map(toBotTile), concealed: m.concealed }
}

export function toEngineMeld(m: BotMeld): Meld {
  return { type: m.type, tiles: m.tiles.map(fromBotTile), concealed: m.concealed ?? true }
}

/** Builds the bot view from public game state only. Never includes the wall or other hands. */
export function buildView(game: GameState, p: PlayerState): View {
  const seen: Tile[] = []
  for (const q of Object.values(game.players)) {
    seen.push(...q.discards)
    for (const m of q.melds) if (!m.concealed) seen.push(...m.tiles)
  }
  const table: BotTable = {
    seatWind: WINDS[(p.seat - game.dealerSeat + 4) % 4],
    prevailingWind: game.prevailingWind,
    flowers: p.flowers.length,
    wallEmpty: game.wall.length === 0,
    visible: seen.slice(),
  }
  return {
    hand: p.hand.filter((t) => !isFlower(t)).map(toBotTile),
    melds: p.melds.map(toBotMeld),
    seen: seen.map(toBotTile),
    table,
  }
}

/** Wraps the engine scorer. Flowers are excluded from the fan total. */
export function makeScorer(): Scorer {
  return (ctx) => {
    const table = ctx.view.table as BotTable | undefined
    const hand = ctx.concealed.map(fromBotTile)
    const melds = ctx.melds.map(toEngineMeld)
    const winTile = fromBotTile(ctx.winTile)
    const visible = table?.visible ?? []
    const ownConcealedMeldTiles = ctx.melds
      .filter((m) => m.concealed)
      .flatMap((m) => m.tiles)
      .map(fromBotTile)
    const seenCount =
      visible.filter((t) => t === winTile).length +
      ownConcealedMeldTiles.filter((t) => t === winTile).length
    const inOwnHand = hand.filter((t) => t === winTile).length
    const fourthTile = seenCount + inOwnHand >= 3
    const scoreCtx: ScoreContext = {
      seatWind: table?.seatWind ?? -1,
      prevailingWind: table?.prevailingWind ?? -1,
      selfDrawn: ctx.selfDraw,
      concealed: melds.every((m) => m.concealed),
      fourthTile,
      lastTileDraw: ctx.selfDraw && (table?.wallEmpty ?? false),
      lastTileClaim: !ctx.selfDraw && (table?.wallEmpty ?? false),
      robbingKong: false,
      replacementTile: false,
      flowers: table?.flowers ?? 0,
      waitType: "none",
      winningTile: winTile,
      minFan: 0,
    }
    const result = scoreHand(hand, melds, scoreCtx)
    return result.fans.filter((f) => f.id !== 80).reduce((s, f) => s + f.value, 0)
  }
}

export function makeBot(game: GameState, random?: () => number): Bot {
  const level: Level =
    game.botLevel === "easy" ? "easy" : game.botLevel === "hard" ? "hard" : "medium"
  return new Bot({ level, minFan: game.minFan ?? 0, scorer: makeScorer(), random })
}

export function toBotClaims(
  options: ClaimOption[],
  tile: Tile,
): { claim: Claim; option: ClaimOption }[] {
  const out: { claim: Claim; option: ClaimOption }[] = []
  for (const option of options) {
    if (option.type === "hu") continue
    if (option.type === "pung") {
      out.push({ claim: { type: "pung", use: [toBotTile(tile), toBotTile(tile)] }, option })
    } else if (option.type === "kong") {
      out.push({
        claim: { type: "kong", use: [toBotTile(tile), toBotTile(tile), toBotTile(tile)] },
        option,
      })
    } else if (option.type === "chow") {
      const use = option.tiles.filter((t) => t !== tile).map(toBotTile)
      out.push({ claim: { type: "chow", use }, option })
    }
  }
  return out
}

export function toEngineClaimOption(claim: Claim, tile: Tile): ClaimOption {
  const tiles = [...claim.use.map(fromBotTile), tile].sort((a, b) => a - b)
  return { type: claim.type, tiles }
}
