import { makeRewards } from "../lib/rewards"
import type {
  Board,
  Branch,
  Checkpoint,
  ExplorerColor,
  ExplorerEdge,
  Game,
  GameLayout,
  GameMode,
  Player,
  TempleConfig,
} from "../lib/types"
import { auth, authReady, db, get, ref, set, update } from "../firebase"

await authReady

const COLORS: ExplorerColor[] = ["red", "blue", "yellow", "brown"]

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function cellWeight(r: number, c: number): number {
  if (r >= 2 && r <= 3 && c >= 2 && c <= 3) return 5 // inner 2x2
  if (r >= 1 && r <= 4 && c >= 1 && c <= 4) return 3 // inner 4x4 ring
  return 1
}

function pickWeightedCell(exclude: Set<string>): { r: number; c: number } {
  const candidates: { r: number; c: number; w: number }[] = []
  let total = 0
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 6; c++) {
      if (exclude.has(`${r},${c}`)) continue
      const w = cellWeight(r, c)
      total += w
      candidates.push({ r, c, w })
    }
  }
  let roll = Math.random() * total
  for (const item of candidates) {
    roll -= item.w
    if (roll <= 0) return { r: item.r, c: item.c }
  }
  const last = candidates[candidates.length - 1]
  return { r: last.r, c: last.c }
}

function generateCheckpoints(colors: ExplorerColor[], blocked: Set<string>): Checkpoint[] {
  const used = new Set(blocked)
  return colors.map((color) => {
    const { r, c } = pickWeightedCell(used)
    used.add(`${r},${c}`)
    return { r, c, color }
  })
}

const DIRS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
] as const

function openNeighborCount(r: number, c: number, blocked: Set<string>): number {
  return DIRS.filter(([dr, dc]) => {
    const nr = r + dr
    const nc = c + dc
    return nr >= 0 && nr < 6 && nc >= 0 && nc < 6 && !blocked.has(`${nr},${nc}`)
  }).length
}

function hasBfsPath(
  start: { r: number; c: number },
  goal: { r: number; c: number },
  blocked: Set<string>
): boolean {
  const q: [number, number][] = [[start.r, start.c]]
  const seen = new Set<string>([`${start.r},${start.c}`])
  while (q.length > 0) {
    const [r, c] = q.shift()!
    if (r === goal.r && c === goal.c) return true
    for (const [dr, dc] of DIRS) {
      const nr = r + dr
      const nc = c + dc
      const key = `${nr},${nc}`
      if (nr < 0 || nr >= 6 || nc < 0 || nc >= 6 || seen.has(key)) continue
      if (blocked.has(key) && !(nr === goal.r && nc === goal.c)) continue
      seen.add(key)
      q.push([nr, nc])
    }
  }
  return false
}

export function makeRandomLayout(mode: GameMode = "beginner"): GameLayout {
  const shuffledColors = shuffle(COLORS)

  if (mode === "beginner") {
    const pickK = (pool: number[], k: number) => shuffle(pool).slice(0, k)
    const topCols = pickK([0, 1, 2, 3, 4, 5], 2)
    const rightRows = pickK([0, 1, 2, 3, 4, 5], 2)
    const leftRows = pickK([0, 1, 2, 3, 4, 5], 2)
    const bottomCols = pickK([0, 1, 2, 3, 4, 5], 2)

    const pairs = [
      { templeSide: "N" as Branch, templeIndex: topCols[0], explorerSide: "S" as Branch, explorerIndex: bottomCols[1] },
      { templeSide: "N" as Branch, templeIndex: topCols[1], explorerSide: "S" as Branch, explorerIndex: bottomCols[0] },
      { templeSide: "E" as Branch, templeIndex: rightRows[0], explorerSide: "W" as Branch, explorerIndex: leftRows[1] },
      { templeSide: "E" as Branch, templeIndex: rightRows[1], explorerSide: "W" as Branch, explorerIndex: leftRows[0] },
    ]

    const temples: TempleConfig[] = pairs.map((p, i) => ({
      side: p.templeSide,
      index: p.templeIndex,
      color: shuffledColors[i],
    }))

    const explorers = {} as Record<ExplorerColor, ExplorerEdge>
    pairs.forEach((p, i) => {
      explorers[shuffledColors[i]] = { side: p.explorerSide, index: p.explorerIndex }
    })

    const checkpoints = generateCheckpoints(shuffledColors, new Set())
    return { explorers, temples, checkpoints }
  }

  // Advanced mode: interior 6x6 spawns for explorers & temples + 1-4 entry cards + reachability guardrail
  for (let attempt = 0; attempt < 100; attempt++) {
    const occupied = new Set<string>()
    const templeCells = new Set<string>()

    // Place 4 temples in inner/mid 6x6 cells (avoiding corners so they have >= 2 neighbors)
    const temples: TempleConfig[] = []
    for (const color of shuffledColors) {
      let placed = false
      for (let tTry = 0; tTry < 25; tTry++) {
        const r = 1 + Math.floor(Math.random() * 4)
        const c = 1 + Math.floor(Math.random() * 4)
        const key = `${r},${c}`
        if (occupied.has(key)) continue
        occupied.add(key)
        templeCells.add(key)
        temples.push({
          r,
          c,
          color,
          entryCost: (1 + Math.floor(Math.random() * 4)) as 1 | 2 | 3 | 4,
        })
        placed = true
        break
      }
      if (!placed) break
    }
    if (temples.length !== 4) continue

    // Guardrail: every temple must have at least 2 open orthogonal neighbors
    if (temples.some((t) => openNeighborCount(t.r!, t.c!, templeCells) < 2)) continue

    // Place 4 explorers on distinct 6x6 cells
    const explorers = {} as Record<ExplorerColor, { r: number; c: number }>
    let expOk = true
    for (const color of shuffledColors) {
      const candidates: { r: number; c: number }[] = []
      for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 6; c++) {
          if (!occupied.has(`${r},${c}`)) candidates.push({ r, c })
        }
      }
      if (!candidates.length) {
        expOk = false
        break
      }
      const pick = candidates[Math.floor(Math.random() * candidates.length)]
      occupied.add(`${pick.r},${pick.c}`)
      explorers[color] = pick
    }
    if (!expOk) continue

    const checkpoints = generateCheckpoints(shuffledColors, occupied)

    // Guardrail: verify Start -> Checkpoint -> Temple is reachable and <= 16 Manhattan distance
    const allReachable = shuffledColors.every((color) => {
      const start = explorers[color]
      const cp = checkpoints.find((c) => c.color === color)!
      const temple = temples.find((t) => t.color === color)!
      const target = { r: temple.r!, c: temple.c! }
      const manhattan =
        Math.abs(start.r - cp.r) +
        Math.abs(start.c - cp.c) +
        Math.abs(cp.r - target.r) +
        Math.abs(cp.c - target.c)
      if (manhattan < 3 || manhattan > 16) return false
      if (openNeighborCount(start.r, start.c, templeCells) < 2) return false
      return hasBfsPath(start, cp, templeCells) && hasBfsPath(cp, target, templeCells)
    })

    if (allReachable) {
      return { explorers, temples, checkpoints }
    }
  }

  // Deterministic safe fallback for advanced mode
  const fallbackTemples: TempleConfig[] = [
    { r: 1, c: 4, color: "red", entryCost: 2 },
    { r: 4, c: 4, color: "blue", entryCost: 3 },
    { r: 1, c: 1, color: "yellow", entryCost: 1 },
    { r: 4, c: 1, color: "brown", entryCost: 4 },
  ]
  const fallbackExplorers: Record<ExplorerColor, { r: number; c: number }> = {
    red: { r: 5, c: 0 },
    blue: { r: 0, c: 0 },
    yellow: { r: 5, c: 5 },
    brown: { r: 0, c: 5 },
  }
  const fallbackCheckpoints: Checkpoint[] = [
    { r: 3, c: 2, color: "red" },
    { r: 2, c: 2, color: "blue" },
    { r: 3, c: 3, color: "yellow" },
    { r: 2, c: 3, color: "brown" },
  ]
  return { explorers: fallbackExplorers, temples: fallbackTemples, checkpoints: fallbackCheckpoints }
}

export function initialBoard(layout: GameLayout): Board {
  const b: Board = Array.from({ length: 6 }, () => Array.from({ length: 6 }, () => -1))
  for (const t of layout.temples || []) {
    if (t.r != null && t.c != null) {
      b[t.r][t.c] = -2 // reserve interior temple cell
    }
  }
  return b
}

export function createPlayerPayload(
  id: string,
  pname: string,
  layout: GameLayout,
  ownerUid: string
): Player {
  const explorers = Object.fromEntries(
    COLORS.map((c) => {
      const pos = layout.explorers[c]
      if ("side" in pos) {
        return [c, { color: c, onEdge: pos, pathHistory: [] }]
      }
      return [c, { color: c, onBoard: { r: pos.r, c: pos.c, entry: null }, pathHistory: [{ r: pos.r, c: pos.c, entry: null }] }]
    })
  ) as Player["explorers"]

  return {
    id,
    name: pname,
    ownerUid,
    joinedAt: Date.now(),
    board: initialBoard(layout),
    usedTiles: {},
    discardedTiles: [],
    explorers,
    moves: 0,
    score: 0,
    actedForRound: false,
    doneForRound: false,
    lastAction: null,
    goldCount: 0,
    crystalCount: 0,
    claimedRewards: { red: {}, blue: {}, brown: {}, yellow: {} },
    collectedTiles: {},
    checkpointsReached: { red: false, blue: false, brown: false, yellow: false },
    revealedTemples: { red: false, blue: false, brown: false, yellow: false },
    shopUses: { rotate: 0, reuse: 0 },
    swapCooldownUntilRound: 0,
    finishedAtRound: null,
    bonusPoints: 0,
  }
}

export function newGameId(): string {
  const num = Math.floor(100000 + Math.random() * 900000).toString()
  return num.slice(0, 3) + " " + num.slice(3)
}

export async function handleCreateGame(
  gameId: string,
  name: string,
  playerId: string,
  mode: GameMode = "beginner"
) {
  const cleanId = gameId.replace(/\s/g, "")
  if (!name.trim()) {
    alert("Enter your name!")
    return
  }

  await authReady
  const uid = auth.currentUser?.uid
  if (!uid) {
    alert("Auth not ready")
    return
  }

  const rewards = makeRewards()
  const layout = makeRandomLayout(mode)

  const gamePayload: Partial<Game> = {
    mode,
    status: "waiting",
    statusText: "Waiting host to start the game",
    round: 0,
    currentTile: 0,
    playersCount: 1,
    shuffleTurnUid: playerId,
    generateTurnIndex: 0,
    generateTurnUid: "",
    layout,
    rewards,
    templeWins: [],
    voteKick: null,
    lastEvent: null,
  }

  await set(ref(db, `games/karuba/${cleanId}`), gamePayload)
  const playerNode = createPlayerPayload(playerId, name.trim(), layout, uid)
  await update(ref(db, `games/karuba/${cleanId}`), {
    [`players/${playerId}`]: playerNode,
    [`owners/${uid}`]: playerId,
  })

  history.pushState({ playerName: name.trim() }, "", `/room/${cleanId}`)
  dispatchEvent(new PopStateEvent("popstate"))
}

export async function handleJoinGame(gameId: string, name: string, playerId: string) {
  const cleanId = gameId.replace(/\s/g, "")
  if (!name.trim()) {
    alert("Enter your name!")
    return
  }
  if (!/^\d{6}$/.test(cleanId)) {
    alert("Invalid Game ID")
    return
  }

  await authReady
  const uid = auth.currentUser?.uid
  if (!uid) {
    alert("Auth not ready")
    return
  }

  const gSnap = await get(ref(db, `games/karuba/${cleanId}`))
  if (!gSnap.exists()) {
    alert("Game not found!")
    return
  }

  const layout: GameLayout = gSnap.val()?.layout
  const pSnap = await get(ref(db, `games/karuba/${cleanId}/players/${playerId}`))

  if (!pSnap.exists()) {
    const playerNode = createPlayerPayload(playerId, name.trim(), layout, uid)
    const playersSnap = await get(ref(db, `games/karuba/${cleanId}/players`))
    const nextCount = playersSnap.exists() ? Object.keys(playersSnap.val() || {}).length + 1 : 1

    await update(ref(db, `games/karuba/${cleanId}`), {
      [`players/${playerId}`]: playerNode,
      [`owners/${uid}`]: playerId,
      playersCount: nextCount,
    })
  }

  history.pushState({ playerName: name.trim() }, "", `/room/${cleanId}`)
  dispatchEvent(new PopStateEvent("popstate"))
}
