import { useState } from "react"
import { ALL_TILE_VARIANTS } from "../lib/deck"
import {
  buyRotatePlacedTile,
  buyRotateTile,
  buyReuseTile,
  buySabotage,
  buySwap,
  buyWildTile,
  canAfford,
  getShopCost,
} from "../lib/shop"
import type { ExplorerColor, Game, Player } from "../lib/types"

interface ShopModalProps {
  isOpen: boolean
  onClose: () => void
  game: Game
  me: Player
  players: Record<string, Player>
  gameId: string
}

export default function ShopModal({ isOpen, onClose, game, me, players, gameId }: ShopModalProps) {
  const [subView, setSubView] = useState<"menu" | "reuse" | "rotatePlaced" | "wild" | "swap" | "sabotage">("menu")
  const [swapTargetId, setSwapTargetId] = useState<string>(me.id)
  const [swapKind, setSwapKind] = useState<"explorers" | "temples">("explorers")
  const [selfColors, setSelfColors] = useState<ExplorerColor[]>([])
  const [error, setError] = useState<string | null>(null)

  if (!isOpen) return null

  const mode = game.mode || "beginner"
  const opponents = Object.values(players).filter((p) => p.id !== me.id)
  const rotateCost = getShopCost("rotate", mode, me)
  const rotatePlacedCost = getShopCost("rotatePlaced", mode, me)
  const reuseCost = getShopCost("reuse", mode, me)
  const wildCost = getShopCost("wild", mode, me)
  const swapCost = getShopCost("swap", mode, me)
  const sabotageCost = getShopCost("sabotage", mode, me)

  const canModifyCurrentTile = game.status === "playing" && game.currentTile > 0 && !me.actedForRound
  const rotateBlockReason =
    game.status !== "playing"
      ? "Game is not in progress."
      : game.currentTile <= 0
      ? "No current tile yet — wait for the tile to be generated."
      : me.actedForRound
      ? "You already placed or discarded this round's tile."
      : !canAfford(me, rotateCost)
      ? `Not enough moves (need ${rotateCost.amount}, you have ${me.moves}).`
      : null
  const discarded = me.discardedTiles || []
  const placedTiles: { r: number; c: number; tid: number }[] = []
  ;(me.board || []).forEach((row, r) =>
    row.forEach((tid, c) => {
      if (tid > 0) placedTiles.push({ r, c, tid })
    })
  )

  const toggleSelfColor = (c: ExplorerColor) => {
    setSelfColors((prev) => {
      if (prev.includes(c)) return prev.filter((x) => x !== c)
      if (prev.length >= 2) return [prev[1], c]
      return [...prev, c]
    })
  }

  const resetAndClose = () => {
    setSubView("menu")
    setError(null)
    setSelfColors([])
    onClose()
  }

  return (
    <div
      style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1300, padding: 16 }}
      onClick={resetAndClose}
    >
      <div
        style={{ background: "#fff", color: "#0f172a", padding: 20, borderRadius: 12, width: "min(440px, 100%)", maxHeight: "85vh", overflowY: "auto" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <h3 className="font-display" style={{ margin: 0 }}>
            Tactical Shop ({mode})
          </h3>
          <button type="button" onClick={resetAndClose} style={{ background: "none", border: "none", fontSize: 20, cursor: "pointer" }}>
            ×
          </button>
        </div>

        <div style={{ fontSize: 13, color: "#475569", marginBottom: 12 }}>
          Your Points: <strong>{me.score}</strong> | Moves: <strong>{me.moves}</strong>
        </div>

        {error && <div style={{ background: "#fee2e2", color: "#991b1b", padding: "8px 10px", borderRadius: 6, fontSize: 13, marginBottom: 10 }}>{error}</div>}

        {subView === "menu" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <button
              type="button"
              disabled={!canModifyCurrentTile || !canAfford(me, rotateCost)}
              title={rotateBlockReason || undefined}
              onClick={async () => {
                await buyRotateTile(game, me, gameId)
                resetAndClose()
              }}
              style={rowBtnStyle}
            >
              <span>Rotate Current Generated Tile (90° CW)</span>
              <strong>{rotateCost.amount} moves</strong>
            </button>
            {rotateBlockReason && (
              <div style={{ fontSize: 12, color: "#b45309", marginTop: -4 }}>{rotateBlockReason}</div>
            )}

            <button
              type="button"
              disabled={placedTiles.length === 0 || !canAfford(me, rotatePlacedCost)}
              onClick={() => setSubView("rotatePlaced")}
              style={rowBtnStyle}
            >
              <span>Rotate Placed Tile (90° CW)</span>
              <strong>{rotatePlacedCost.amount} moves</strong>
            </button>

            <button
              type="button"
              disabled={discarded.length === 0 || !!me.pendingReuseTile || !canAfford(me, reuseCost)}
              onClick={() => setSubView("reuse")}
              style={rowBtnStyle}
            >
              <span>Reuse Discarded Tile ({discarded.length})</span>
              <strong>{reuseCost.amount} moves</strong>
            </button>

            <button
              type="button"
              disabled={!canModifyCurrentTile || !canAfford(me, wildCost)}
              onClick={() => setSubView("wild")}
              style={rowBtnStyle}
            >
              <span>Wild Tile (Choose Path)</span>
              <strong>{wildCost.amount} pts</strong>
            </button>

            <button
              type="button"
              disabled={!canAfford(me, swapCost)}
              onClick={() => {
                setSwapTargetId(me.id)
                setSubView("swap")
              }}
              style={rowBtnStyle}
            >
              <span>Swap Positions (Self / Blind Opponent)</span>
              <strong>{swapCost.amount} pts</strong>
            </button>

            <button
              type="button"
              disabled={opponents.length === 0 || !canAfford(me, sabotageCost)}
              onClick={() => setSubView("sabotage")}
              style={rowBtnStyle}
            >
              <span>Sabotage (-2 Moves)</span>
              <strong>{sabotageCost.amount} pts</strong>
            </button>
          </div>
        )}

        {subView === "rotatePlaced" && (
          <div>
            <p style={{ fontSize: 13, marginTop: 0 }}>Pick a tile already placed on your board to rotate 90° CW:</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
              {placedTiles.map(({ r, c, tid }) => {
                const img = me.tileOverrides?.[tid]?.image ?? game.tilesMeta?.[String(tid)]?.image ?? tid
                return (
                  <button
                    key={`${r}-${c}-${tid}`}
                    type="button"
                    title={`Row ${r + 1}, Col ${c + 1}`}
                    onClick={async () => {
                      await buyRotatePlacedTile(game, me, gameId, r, c)
                      resetAndClose()
                    }}
                    style={{ padding: 4, border: "1px solid #cbd5e1", borderRadius: 8, background: "#f8fafc", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}
                  >
                    <img src={`/tiles/${img}.webp`} alt={`Tile ${tid}`} width={44} height={44} />
                    <span style={{ fontSize: 10, color: "#64748b" }}>R{r + 1}C{c + 1}</span>
                  </button>
                )
              })}
            </div>
            <button type="button" onClick={() => setSubView("menu")}>Back</button>
          </div>
        )}

        {subView === "reuse" && (
          <div>
            <p style={{ fontSize: 13, marginTop: 0 }}>Pick a discarded tile to place on your board:</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
              {discarded.map((tid, idx) => {
                const img = game.tilesMeta?.[String(tid)]?.image ?? tid
                return (
                  <button
                    key={`${tid}-${idx}`}
                    type="button"
                    onClick={async () => {
                      await buyReuseTile(game, me, gameId, tid)
                      resetAndClose()
                    }}
                    style={{ padding: 4, border: "1px solid #cbd5e1", borderRadius: 8, background: "#f8fafc", cursor: "pointer" }}
                  >
                    <img src={`/tiles/${img}.webp`} alt={`Tile ${tid}`} width={44} height={44} />
                  </button>
                )
              })}
            </div>
            <button type="button" onClick={() => setSubView("menu")}>Back</button>
          </div>
        )}

        {subView === "wild" && (
          <div>
            <p style={{ fontSize: 13, marginTop: 0 }}>Transform current tile into any path:</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, marginBottom: 12 }}>
              {ALL_TILE_VARIANTS.map((v, idx) => (
                <button
                  key={v.image}
                  type="button"
                  onClick={async () => {
                    await buyWildTile(game, me, gameId, idx)
                    resetAndClose()
                  }}
                  style={{ padding: 6, border: "1px solid #cbd5e1", borderRadius: 8, background: "#f8fafc", cursor: "pointer", display: "flex", justifyContent: "center" }}
                >
                  <img src={`/tiles/${v.image}.webp`} alt={v.branches.join("")} width={44} height={44} />
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setSubView("menu")}>Back</button>
          </div>
        )}

        {subView === "swap" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>Target Player</label>
              <select
                value={swapTargetId}
                onChange={(e) => {
                  setSwapTargetId(e.target.value)
                  setSelfColors([])
                  setError(null)
                }}
                style={{ width: "100%", padding: 8, borderRadius: 6, border: "1px solid #cbd5e1" }}
              >
                <option value={me.id}>Self ({me.name})</option>
                {opponents.map((p) => {
                  const cd = (p.swapCooldownUntilRound || 0) > game.round
                  return (
                    <option key={p.id} value={p.id} disabled={cd}>
                      {p.name} {cd ? `(Cooldown until R${p.swapCooldownUntilRound})` : "(Blind Swap)"}
                    </option>
                  )
                })}
              </select>
            </div>

            <div style={{ display: "flex", gap: 8 }}>
              {(["explorers", "temples"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSwapKind(k)}
                  style={{
                    flex: 1,
                    padding: 8,
                    borderRadius: 6,
                    border: swapKind === k ? "2px solid #0f766e" : "1px solid #cbd5e1",
                    background: swapKind === k ? "#ccfbf1" : "#fff",
                    fontWeight: 700,
                    cursor: "pointer",
                    textTransform: "capitalize",
                  }}
                >
                  Swap {k}
                </button>
              ))}
            </div>

            {swapTargetId === me.id && (
              <div>
                <div style={{ fontSize: 12, marginBottom: 4 }}>Select 2 uncompleted colors:</div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {(Object.keys(me.explorers || {}) as ExplorerColor[]).map((c) => {
                    const active = selfColors.includes(c)
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => toggleSelfColor(c)}
                        style={{
                          padding: "6px 10px",
                          borderRadius: 6,
                          border: active ? "2px solid #0f766e" : "1px solid #cbd5e1",
                          background: active ? "#ccfbf1" : "#fff",
                          textTransform: "capitalize",
                          cursor: "pointer",
                        }}
                      >
                        {c}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" onClick={() => setSubView("menu")}>Back</button>
              <button
                type="button"
                disabled={swapTargetId === me.id && selfColors.length !== 2}
                onClick={async () => {
                  const target = players[swapTargetId]
                  if (!target) return
                  const err = await buySwap(
                    game,
                    me,
                    gameId,
                    target,
                    swapKind,
                    swapTargetId === me.id ? (selfColors as [ExplorerColor, ExplorerColor]) : undefined
                  )
                  if (err) setError(err)
                  else resetAndClose()
                }}
                style={{ flex: 1, padding: 8, borderRadius: 6, background: "#0f766e", color: "#fff", border: "none", fontWeight: 700, cursor: "pointer" }}
              >
                Confirm Swap ({swapCost.amount} pts)
              </button>
            </div>
          </div>
        )}

        {subView === "sabotage" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <p style={{ fontSize: 13, margin: 0 }}>
              Choose an opponent to push back 2 moves (void if none of their explorers have moved 2+ spaces):
            </p>
            {opponents.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={async () => {
                  await buySabotage(game, me, gameId, p)
                  resetAndClose()
                }}
                style={rowBtnStyle}
              >
                <span>{p.name}</span>
                <strong>{sabotageCost.amount} pts</strong>
              </button>
            ))}
            <button type="button" onClick={() => setSubView("menu")}>Back</button>
          </div>
        )}
      </div>
    </div>
  )
}

const rowBtnStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  width: "100%",
  padding: "10px 12px",
  borderRadius: 8,
  border: "1px solid #cbd5e1",
  background: "#f8fafc",
  cursor: "pointer",
  fontSize: 14,
}
