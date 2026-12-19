import { db, ref, update } from "../firebase"
import { ALL_TILE_VARIANTS, rotateTileMeta } from "./deck"
import type {
  ExplorerColor,
  ExplorerState,
  Game,
  GameMode,
  Player,
  TempleConfig,
  TileMeta,
} from "./types"

export type ShopAction = "rotate" | "reuse" | "rotatePlaced" | "wild" | "swap" | "sabotage"

export interface ShopCost {
  currency: "moves" | "score"
  amount: number
}

export function getShopCost(action: ShopAction, mode: GameMode = "beginner", player?: Player): ShopCost {
  const uses = player?.shopUses || {}
  const isAdv = mode === "advanced"
  switch (action) {
    case "rotate":
      return { currency: "moves", amount: (isAdv ? 2 : 1) + (uses.rotate || 0) }
    case "rotatePlaced":
      return { currency: "moves", amount: (isAdv ? 3 : 2) + (uses.rotatePlaced || 0) }
    case "reuse":
      return { currency: "moves", amount: (isAdv ? 3 : 2) + (uses.reuse || 0) * 2 }
    case "wild":
      return { currency: "score", amount: isAdv ? 4 : 2 }
    case "swap":
      return { currency: "score", amount: isAdv ? 4 : 2 }
    case "sabotage":
      return { currency: "score", amount: isAdv ? 5 : 3 }
  }
}

export function canAfford(player: Player, cost: ShopCost): boolean {
  return (cost.currency === "moves" ? player.moves : player.score) >= cost.amount
}

function spendFields(player: Player, cost: ShopCost): Partial<Player> {
  return cost.currency === "moves"
    ? { moves: player.moves - cost.amount }
    : { score: player.score - cost.amount }
}

/** Resolve effective tile metadata for a player (respecting rotate/wild overrides). */
export function getEffectiveTileMeta(game: Game, player: Player | undefined, tileId: number): TileMeta | undefined {
  return player?.tileOverrides?.[tileId] || game.tilesMeta?.[String(tileId)]
}

export async function buyRotateTile(game: Game, me: Player, gameId: string): Promise<void> {
  if (!game.currentTile || me.actedForRound) return
  const cost = getShopCost("rotate", game.mode || "beginner", me)
  if (!canAfford(me, cost)) return
  const base = getEffectiveTileMeta(game, me, game.currentTile)
  if (!base) return
  const rotated = rotateTileMeta(base)
  await update(ref(db, `games/karuba/${gameId}/players/${me.id}`), {
    ...spendFields(me, cost),
    [`tileOverrides/${game.currentTile}`]: rotated,
    "shopUses/rotate": (me.shopUses?.rotate || 0) + 1,
  })
}

/** Rotate a tile that is already placed on the player's board 90° clockwise. */
export async function buyRotatePlacedTile(
  game: Game,
  me: Player,
  gameId: string,
  r: number,
  c: number
): Promise<void> {
  if (game.status !== "playing") return
  const tileId = me.board?.[r]?.[c]
  if (!tileId || tileId <= 0) return
  const cost = getShopCost("rotatePlaced", game.mode || "beginner", me)
  if (!canAfford(me, cost)) return
  const base = getEffectiveTileMeta(game, me, tileId)
  if (!base) return
  const rotated = rotateTileMeta(base)
  await update(ref(db, `games/karuba/${gameId}/players/${me.id}`), {
    ...spendFields(me, cost),
    [`tileOverrides/${tileId}`]: rotated,
    "shopUses/rotatePlaced": (me.shopUses?.rotatePlaced || 0) + 1,
  })
}

export async function buyWildTile(game: Game, me: Player, gameId: string, variantIndex: number): Promise<void> {
  if (!game.currentTile || me.actedForRound) return
  const variant = ALL_TILE_VARIANTS[variantIndex]
  if (!variant) return
  const cost = getShopCost("wild", game.mode || "beginner", me)
  if (!canAfford(me, cost)) return
  await update(ref(db, `games/karuba/${gameId}/players/${me.id}`), {
    ...spendFields(me, cost),
    [`tileOverrides/${game.currentTile}`]: { branches: [...variant.branches], image: variant.image },
  })
}

export async function buyReuseTile(game: Game, me: Player, gameId: string, tileId: number): Promise<void> {
  if (!me.discardedTiles?.includes(tileId) || me.pendingReuseTile) return
  const cost = getShopCost("reuse", game.mode || "beginner", me)
  if (!canAfford(me, cost)) return
  await update(ref(db, `games/karuba/${gameId}/players/${me.id}`), {
    ...spendFields(me, cost),
    pendingReuseTile: tileId,
    "shopUses/reuse": (me.shopUses?.reuse || 0) + 1,
  })
}

/** Swap two uncompleted explorer positions OR two uncompleted temple colors. */
export async function buySwap(
  game: Game,
  me: Player,
  gameId: string,
  targetPlayer: Player,
  kind: "explorers" | "temples",
  explicitColors?: [ExplorerColor, ExplorerColor]
): Promise<string | null> {
  const isSelf = targetPlayer.id === me.id
  if (!isSelf && game.round < (targetPlayer.swapCooldownUntilRound || 0)) {
    return `${targetPlayer.name} is on swap cooldown until round ${targetPlayer.swapCooldownUntilRound}.`
  }

  const cost = getShopCost("swap", game.mode || "beginner", me)
  if (!canAfford(me, cost)) return "Not enough points."

  // Uncompleted colors only (still present in targetPlayer.explorers)
  const activeColors = Object.keys(targetPlayer.explorers || {}) as ExplorerColor[]
  if (activeColors.length < 2) return `${targetPlayer.name} has fewer than 2 uncompleted colors.`

  let c1: ExplorerColor
  let c2: ExplorerColor
  if (explicitColors && activeColors.includes(explicitColors[0]) && activeColors.includes(explicitColors[1]) && explicitColors[0] !== explicitColors[1]) {
    ;[c1, c2] = explicitColors
  } else {
    const shuffled = [...activeColors].sort(() => Math.random() - 0.5)
    c1 = shuffled[0]
    c2 = shuffled[1]
  }

  const updates: Record<string, any> = {}
  const spent = spendFields(me, cost)
  if (spent.score !== undefined) updates[`players/${me.id}/score`] = spent.score

  if (kind === "explorers") {
    const e1: ExplorerState = { ...targetPlayer.explorers[c1], color: c2 }
    const e2: ExplorerState = { ...targetPlayer.explorers[c2], color: c1 }
    // Swap their board/edge positions while keeping each color's identity
    updates[`players/${targetPlayer.id}/explorers/${c1}`] = { ...e2, color: c1 }
    updates[`players/${targetPlayer.id}/explorers/${c2}`] = { ...e1, color: c2 }
  } else {
    const baseTemples: TempleConfig[] = (targetPlayer.templesOverride || game.layout.temples || []).map((t) => ({ ...t }))
    const idx1 = baseTemples.findIndex((t) => t.color === c1)
    const idx2 = baseTemples.findIndex((t) => t.color === c2)
    if (idx1 === -1 || idx2 === -1) return "Could not find both temples."
    baseTemples[idx1].color = c2
    baseTemples[idx2].color = c1
    updates[`players/${targetPlayer.id}/templesOverride`] = baseTemples
  }

  if (!isSelf) {
    updates[`players/${targetPlayer.id}/swapCooldownUntilRound`] = game.round + 2
    updates[`players/${targetPlayer.id}/alertMessage`] = {
      text: `${me.name} blind-swapped two of your ${kind}!`,
      at: Date.now(),
    }
    updates["lastEvent"] = `${me.name} used Blind Swap (${kind}) on ${targetPlayer.name}!`
  } else {
    updates["lastEvent"] = `${me.name} swapped two of their ${kind}.`
  }

  await update(ref(db, `games/karuba/${gameId}`), updates)
  return null
}

/** Sabotage -2 Moves: prompts target to push back an explorer with >= 2 moves, or voids if none qualify. */
export async function buySabotage(
  game: Game,
  me: Player,
  gameId: string,
  targetPlayer: Player
): Promise<void> {
  if (targetPlayer.id === me.id) return
  const cost = getShopCost("sabotage", game.mode || "beginner", me)
  if (!canAfford(me, cost)) return

  const eligible = Object.values(targetPlayer.explorers || {}).filter((ex) => (ex.stepsMoved || 0) >= 2)
  const updates: Record<string, any> = {
    [`players/${me.id}/score`]: me.score - cost.amount,
  }

  if (eligible.length === 0) {
    updates["lastEvent"] = `${me.name} used Sabotage (-2 Moves) on ${targetPlayer.name}, but no explorer had >= 2 moves (wasted!).`
    updates[`players/${targetPlayer.id}/alertMessage`] = {
      text: `${me.name} tried Sabotage (-2 Moves) on you, but it was void!`,
      at: Date.now(),
    }
  } else {
    updates[`players/${targetPlayer.id}/pendingSabotage`] = {
      fromPlayerId: me.id,
      fromPlayerName: me.name,
      createdAt: Date.now(),
    }
    updates[`players/${targetPlayer.id}/alertMessage`] = {
      text: `${me.name} sabotaged you! Choose an explorer to move back 2 spaces.`,
      at: Date.now(),
    }
    updates["lastEvent"] = `${me.name} targeted ${targetPlayer.name} with Sabotage (-2 Moves)!`
  }

  await update(ref(db, `games/karuba/${gameId}`), updates)
}

/** Apply the -2 moves pushback chosen by the sabotaged player without deducting collected rewards. */
export async function resolveSabotageChoice(
  game: Game,
  me: Player,
  gameId: string,
  color: ExplorerColor
): Promise<void> {
  const ex = me.explorers?.[color]
  if (!ex || (ex.stepsMoved || 0) < 2) return
  const history = ex.pathHistory || []
  const newSteps = Math.max(0, (ex.stepsMoved || 0) - 2)
  const trimmedHistory = history.slice(0, Math.max(0, history.length - 2))

  let updatedExplorer: ExplorerState
  if (trimmedHistory.length === 0 && game.layout.explorers[color] && "side" in game.layout.explorers[color]) {
    updatedExplorer = {
      color,
      onEdge: game.layout.explorers[color] as any,
      pathHistory: [],
      stepsMoved: 0,
    }
  } else {
    const fallbackPos = trimmedHistory[trimmedHistory.length - 1] || ex.onBoard!
    updatedExplorer = {
      color,
      onBoard: fallbackPos,
      pathHistory: trimmedHistory,
      stepsMoved: newSteps,
    }
  }

  await update(ref(db, `games/karuba/${gameId}/players/${me.id}`), {
    [`explorers/${color}`]: updatedExplorer,
    pendingSabotage: null,
  })
}
