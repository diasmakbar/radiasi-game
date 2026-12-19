import { useEffect, useMemo, useState } from "react"
import type {
  Board as BoardGrid,
  Branch,
  Checkpoint,
  ExplorerColor,
  ExplorerState,
  GameMode,
  RewardsMap,
  TempleConfig,
  TempleWin,
  TileMeta,
  TilesMetaMap,
} from "../lib/types"
import { opp, colorIdx, dirToName, dirToArrowSrc } from "../utils/board"
import Modal, { ModalButtons } from "./Modal"
import BoardCell from "./BoardCell"
import { ANIMATION_CONFIG } from "./board/constants"
import { getBoardContainerStyle, getHighlightBottomCenterStyle } from "./board/styles"

const ARROW_SIZE = 28

export default function Board({
  myPlayerId,
  mode = "beginner",
  board,
  tilesMeta,
  tileOverrides,
  rewards,
  collectedTiles,
  checkpoints = [],
  checkpointsReached,
  revealedTemples,
  canPlace,
  onPlace,
  previewTileId,
  previewAt,
  onPreview,
  myMoves,
  myExplorers,
  temples,
  templeWins = [],
  onMoveOne,
  onEnterTemple,
  animGhost,
  isFinished: isFinishedProp,
}: {
  myPlayerId: string
  mode?: GameMode
  board: BoardGrid
  tilesMeta: TilesMetaMap
  tileOverrides?: Record<number, TileMeta>
  rewards: RewardsMap
  collectedTiles?: Record<number, boolean>
  checkpoints?: Checkpoint[]
  checkpointsReached?: Record<ExplorerColor, boolean>
  revealedTemples?: Record<ExplorerColor, boolean>
  canPlace: boolean
  onPlace: (r: number, c: number) => void
  previewTileId?: number | null
  previewAt?: { r: number; c: number } | null
  onPreview?: (r: number, c: number) => void
  myMoves: number
  myExplorers: Record<ExplorerColor, ExplorerState>
  temples: TempleConfig[]
  templeWins?: TempleWin[]
  onMoveOne: (color: ExplorerColor, dir: Branch) => void
  onEnterTemple: (color: ExplorerColor, temple: TempleConfig) => void
  animGhost?: {
    color: ExplorerColor
    from8: { r: number; c: number }
    to8: { r: number; c: number }
    stage: number
  } | null
  isFinished?: boolean
}) {
  const [confirmPlace, setConfirmPlace] = useState<{ r: number; c: number } | null>(null)
  const [selectedColor, setSelectedColor] = useState<ExplorerColor | null>(null)

  const explorers = myExplorers || ({} as Record<ExplorerColor, ExplorerState>)
  const isFinished = isFinishedProp ?? Object.keys(explorers).length === 0
  const isAnimating = !!animGhost

  const getMeta = (tid: number): TileMeta | undefined =>
    tileOverrides?.[tid] || tilesMeta?.[String(tid)]

  useEffect(() => {
    if (myMoves <= 0) setSelectedColor(null)
  }, [myMoves])

  useEffect(() => {
    if (selectedColor && !explorers[selectedColor]) setSelectedColor(null)
  }, [selectedColor, explorers])

  const winByMe = useMemo(() => {
    const m = new Map<string, TempleWin>()
    for (const w of templeWins) {
      if (w.playerId === myPlayerId) {
        const key = w.side ? `${w.side}:${w.index}` : `cell:${w.r},${w.c}`
        m.set(key, w)
      }
    }
    return m
  }, [templeWins, myPlayerId])

  const checkpointMap = useMemo(() => {
    const m = new Map<string, Checkpoint>()
    for (const cp of checkpoints) m.set(`${cp.r},${cp.c}`, cp)
    return m
  }, [checkpoints])

  const interiorTempleMap = useMemo(() => {
    const m = new Map<string, TempleConfig>()
    for (const t of temples) {
      if (t.r != null && t.c != null) m.set(`${t.r},${t.c}`, t)
    }
    return m
  }, [temples])

  const findEdgeTemple = (side: Branch, index: number) =>
    temples.find((t) => t.side === side && t.index === index)

  const occupiedByOther = (r: number, c: number, except?: ExplorerColor) =>
    Object.values(explorers).some(
      (ex) => ex.onBoard && ex.onBoard.r === r && ex.onBoard.c === c && ex.color !== except
    )

  const canEnterFromEdge = (e: ExplorerState): boolean => {
    if (!e.onEdge) return false
    const { side, index } = e.onEdge
    const r = side === "W" ? index : side === "S" ? 5 : side === "E" ? index : 0
    const c = side === "W" ? 0 : side === "S" ? index : side === "E" ? 5 : index
    const tid = board[r][c]
    if (tid <= 0) return false
    if (!getMeta(tid)?.branches?.includes(side)) return false
    return !occupiedByOther(r, c, e.color)
  }

  const edgeExplorerAt = (side: Branch, idx: number): ExplorerState | null =>
    Object.values(explorers).find((e) => e.onEdge?.side === side && e.onEdge?.index === idx) || null

  const selected = selectedColor ? explorers[selectedColor] : undefined

  const arrows = useMemo(() => {
    if (isAnimating || !selectedColor || myMoves <= 0 || !selected) return []
    const out: { r: number; c: number; dir: Branch }[] = []

    if (selected.onEdge) {
      if (!canEnterFromEdge(selected)) return out
      const { side, index } = selected.onEdge
      const r = side === "W" ? index : side === "S" ? 5 : side === "E" ? index : 0
      const c = side === "W" ? 0 : side === "S" ? index : side === "E" ? 5 : index
      return [{ r, c, dir: opp(side) }]
    }

    if (selected.onBoard) {
      const { r, c } = selected.onBoard
      const tid = board[r][c]
      // If tid === -1 (Advanced mode starting cell), all 4 exits are open to reach adjacent connected tiles
      const exits: Branch[] = tid > 0 ? getMeta(tid)?.branches || [] : tid === -1 ? ["N", "E", "S", "W"] : []

      for (const dir of exits) {
        const nr = dir === "N" ? r - 1 : dir === "S" ? r + 1 : r
        const nc = dir === "E" ? c + 1 : dir === "W" ? c - 1 : c
        if (nr < 0 || nr > 5 || nc < 0 || nc > 5) continue
        const ntid = board[nr][nc]
        if (ntid <= 0) continue
        if (!getMeta(ntid)?.branches?.includes(opp(dir))) continue
        if (occupiedByOther(nr, nc, selectedColor)) continue
        out.push({ r: nr, c: nc, dir })
      }
    }
    return out
  }, [isAnimating, selectedColor, selected, myMoves, board, tilesMeta, tileOverrides, explorers])

  const arrowsMap = useMemo(() => {
    const m = new Map<string, Branch>()
    for (const a of arrows) m.set(`${a.r},${a.c}`, a.dir)
    return m
  }, [arrows])

  // Eligible temple targets for the currently selected explorer
  const templeTargets = useMemo(() => {
    if (isAnimating || !selectedColor || !selected?.onBoard || myMoves <= 0) return []
    if (mode === "advanced" && !checkpointsReached?.[selectedColor]) return []

    const { r, c } = selected.onBoard
    const tid = board[r][c]
    if (tid <= 0) return []
    const meta = getMeta(tid)
    if (!meta) return []

    const result: TempleConfig[] = []
    for (const dir of meta.branches) {
      if (dir === "N" && r === 0) {
        const t = findEdgeTemple("N", c)
        if (t && t.color === selectedColor && !winByMe.get(`N:${c}`) && myMoves >= (mode === "advanced" ? t.entryCost ?? 1 : 1)) {
          result.push(t)
        }
      } else if (dir === "E" && c === 5) {
        const t = findEdgeTemple("E", r)
        if (t && t.color === selectedColor && !winByMe.get(`E:${r}`) && myMoves >= (mode === "advanced" ? t.entryCost ?? 1 : 1)) {
          result.push(t)
        }
      }
      const nr = dir === "N" ? r - 1 : dir === "S" ? r + 1 : r
      const nc = dir === "E" ? c + 1 : dir === "W" ? c - 1 : c
      const interior = interiorTempleMap.get(`${nr},${nc}`)
      if (
        interior &&
        interior.color === selectedColor &&
        !winByMe.get(`cell:${nr},${nc}`) &&
        myMoves >= (mode === "advanced" ? interior.entryCost ?? 1 : 1)
      ) {
        result.push(interior)
      }
    }
    return result
  }, [isAnimating, selectedColor, selected, myMoves, mode, checkpointsReached, board, tilesMeta, tileOverrides, temples, winByMe])

  const getCellCenter = (row: number, col: number) => ({
    left: `${col * 12.5 + 6.25}%`,
    top: `${row * 12.5 + 6.25}%`,
  })

  const handleCellClick = (r6: number, c6: number) => {
    if (isFinished) return
    if (selectedColor && myMoves > 0) {
      const dir = arrowsMap.get(`${r6},${c6}`)
      if (dir) {
        onMoveOne(selectedColor, dir)
        return
      }
    }
    if (!canPlace || board[r6][c6] !== -1) return
    const isPreviewHere = previewTileId && previewAt?.r === r6 && previewAt?.c === c6
    if (isPreviewHere) setConfirmPlace({ r: r6, c: c6 })
    else onPreview?.(r6, c6)
  }

  return (
    <div style={getBoardContainerStyle()} onClick={() => setSelectedColor(null)}>
      <style dangerouslySetInnerHTML={{ __html: ANIMATION_CONFIG.CONFIRM_BLINK_KEYFRAMES }} />

      {Array.from({ length: 8 }).map((_, r) =>
        Array.from({ length: 8 }).map((_, c) => {
          if ((r === 0 || r === 7) && (c === 0 || c === 7)) {
            return <div key={`corner-${r}-${c}`} style={{ width: "100%", height: "100%" }} />
          }

          // Top (N) and Right (E) edge temples
          if ((r === 0 && c >= 1 && c <= 6) || (c === 7 && r >= 1 && r <= 6)) {
            const side: Branch = r === 0 ? "N" : "E"
            const idxVal = r === 0 ? c - 1 : r - 1
            const t = findEdgeTemple(side, idxVal)
            const winMine = winByMe.get(`${side}:${idxVal}`)
            const color = winMine ? winMine.color : t?.color
            const cIdx = color ? colorIdx(color) : 0
            const suffix = side === "N" ? "top" : "side"
            const showHighlight = !!selectedColor && !winMine && templeTargets.some((tt) => tt.side === side && tt.index === idxVal)

            return (
              <div key={`${side}-${idxVal}`} style={{ width: "100%", height: "100%", position: "relative" }}>
                {t && showHighlight && (
                  <img src="/highlight.gif" alt="Temple highlight" style={getHighlightBottomCenterStyle()} />
                )}
                {t && (
                  <img
                    src={`/temples/${winMine ? "win" : "temples"}_${cIdx}_${suffix}.svg`}
                    alt={`Temple ${color}`}
                    onClick={(e) => {
                      if (!showHighlight || isFinished || !selectedColor || isAnimating) return
                      e.stopPropagation()
                      onEnterTemple(selectedColor, t)
                    }}
                    style={{
                      position: "absolute",
                      inset: 4,
                      width: "calc(100% - 8px)",
                      height: "calc(100% - 8px)",
                      objectFit: "contain",
                      zIndex: 5,
                      cursor: showHighlight ? "pointer" : "default",
                    }}
                  />
                )}
              </div>
            )
          }

          // Left (W) and Bottom (S) edge explorers
          if ((c === 0 && r >= 1 && r <= 6) || (r === 7 && c >= 1 && c <= 6)) {
            const side: Branch = c === 0 ? "W" : "S"
            const idxVal = c === 0 ? r - 1 : c - 1
            const ex = edgeExplorerAt(side, idxVal)
            if (!ex) return <div key={`edge-${side}-${idxVal}`} style={{ width: "100%", height: "100%" }} />
            const cIdx = colorIdx(ex.color)
            const highlighted = canEnterFromEdge(ex) && myMoves > 0
            const isSelected = selectedColor === ex.color
            return (
              <div key={`edge-${side}-${idxVal}`} style={{ width: "100%", height: "100%", position: "relative" }}>
                {highlighted && isSelected && (
                  <img src="/highlight.gif" alt="highlight" style={getHighlightBottomCenterStyle()} />
                )}
                {!isAnimating && (
                  <img
                    src={`/explorers/explorers_${cIdx}${ex.frame && ex.frame > 0 ? `_${ex.frame}` : ""}.svg`}
                    alt={`${ex.color} explorer`}
                    onClick={(e) => {
                      e.stopPropagation()
                      if (!myMoves || !highlighted || isFinished) return
                      setSelectedColor(isSelected ? null : ex.color)
                    }}
                    style={{
                      position: "absolute",
                      inset: 4,
                      width: "calc(100% - 8px)",
                      height: "calc(100% - 8px)",
                      objectFit: "contain",
                      transform: "scale(0.85)",
                      transformOrigin: "center",
                      zIndex: 5,
                      cursor: highlighted ? "pointer" : "default",
                    }}
                  />
                )}
              </div>
            )
          }

          // 6x6 playable grid
          const r6 = r - 1
          const c6 = c - 1
          const tileId = board[r6][c6]
          const reward = tileId > 0 ? rewards[tileId] || [] : []
          const isPreviewHere = !!canPlace && !!previewTileId && previewAt?.r === r6 && previewAt?.c === c6 && tileId === -1
          const imgId = tileId > 0 ? getMeta(tileId)?.image ?? tileId : null
          const previewImgId = previewTileId != null ? getMeta(previewTileId)?.image ?? previewTileId : null
          const interiorTemple = interiorTempleMap.get(`${r6},${c6}`)
          const interiorWin = interiorTemple ? winByMe.get(`cell:${r6},${c6}`) : undefined
          const canEnterInterior =
            !!interiorTemple &&
            !!selectedColor &&
            !interiorWin &&
            templeTargets.some((tt) => tt.r === r6 && tt.c === c6)

          return (
            <BoardCell
              key={`cell-${r}-${c}`}
              r6={r6}
              c6={c6}
              tileId={tileId}
              reward={reward}
              isCollectedReward={tileId > 0 ? !!collectedTiles?.[tileId] : false}
              checkpoint={checkpointMap.get(`${r6},${c6}`)}
              checkpointDone={
                checkpointMap.get(`${r6},${c6}`)
                  ? !!checkpointsReached?.[checkpointMap.get(`${r6},${c6}`)!.color]
                  : false
              }
              interiorTemple={interiorTemple}
              interiorTempleWin={interiorWin}
              templeRevealed={interiorTemple ? !!revealedTemples?.[interiorTemple.color] : false}
              canEnterInteriorTemple={canEnterInterior}
              onEnterInteriorTemple={() => {
                if (interiorTemple && selectedColor && !isAnimating && !isFinished) {
                  onEnterTemple(selectedColor, interiorTemple)
                }
              }}
              isPreviewHere={isPreviewHere}
              previewTileId={previewTileId ?? null}
              previewImgId={previewImgId}
              previewReward={previewTileId ? rewards[previewTileId] || null : null}
              imgId={imgId}
              onCellClick={() => handleCellClick(r6, c6)}
              selectedColor={selectedColor}
              setSelectedColor={setSelectedColor}
              myMoves={myMoves}
              myExplorers={explorers}
              arrowsMap={arrowsMap}
              highlightBottomCenterStyle={getHighlightBottomCenterStyle()}
              canStep={myMoves > 0}
              isAnimating={isAnimating}
              colorIdx={colorIdx}
              isFinished={isFinished}
            />
          )
        })
      )}

      {/* Movement Arrows */}
      {selectedColor &&
        !isAnimating &&
        selected &&
        arrows.map((a, i) => {
          let originRow = -1
          let originCol = -1
          if (selected.onEdge) {
            const { side, index } = selected.onEdge
            if (side === "W") { originRow = index + 1; originCol = 0 }
            else if (side === "S") { originRow = 7; originCol = index + 1 }
            else if (side === "E") { originRow = index + 1; originCol = 7 }
            else { originRow = 0; originCol = index + 1 }
          } else if (selected.onBoard) {
            originRow = selected.onBoard.r + 1
            originCol = selected.onBoard.c + 1
          }
          if (originRow === -1) return null

          const oC = getCellCenter(originRow, originCol)
          const tC = getCellCenter(a.r + 1, a.c + 1)
          const midLeft = (parseFloat(oC.left) + parseFloat(tC.left)) / 2
          const midTop = (parseFloat(oC.top) + parseFloat(tC.top)) / 2

          return (
            <img
              key={`arr-${i}-${a.r}-${a.c}-${a.dir}`}
              src={dirToArrowSrc(a.dir)}
              alt={`arrow ${dirToName(a.dir)}`}
              onClick={(e) => {
                e.stopPropagation()
                if (!isFinished) onMoveOne(selectedColor, a.dir)
              }}
              style={{
                position: "absolute",
                left: `${midLeft}%`,
                top: `${midTop}%`,
                width: ARROW_SIZE,
                height: ARROW_SIZE,
                transform: "translate(-50%, -50%)",
                zIndex: 4,
                cursor: "pointer",
                filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.4))",
              }}
            />
          )
        })}

      {/* Ghost movement animation */}
      {animGhost &&
        (() => {
          const idx = colorIdx(animGhost.color)
          const t = animGhost.stage === 0 ? 0 : animGhost.stage <= 12 ? animGhost.stage / 12 : 1
          const curR = animGhost.from8.r + (animGhost.to8.r - animGhost.from8.r) * t
          const curC = animGhost.from8.c + (animGhost.to8.c - animGhost.from8.c) * t
          const center = getCellCenter(curR, curC)
          const src =
            animGhost.stage === 0
              ? `/explorers/explorers_${idx}_1.svg`
              : animGhost.stage <= 12
              ? `/explorers/explorers_${idx}_2.svg`
              : `/explorers/explorers_${idx}.svg`

          return (
            <img
              key="ghost"
              src={src}
              alt="moving explorer"
              style={{
                position: "absolute",
                left: center.left,
                top: center.top,
                width: "12.5%",
                height: "12.5%",
                transform: "translate(-50%, -50%) scale(0.85)",
                objectFit: "contain",
                zIndex: 10,
                pointerEvents: "none",
              }}
            />
          )
        })()}

      {confirmPlace && (
        <Modal>
          <p>Place tile here?</p>
          <ModalButtons
            onYes={() => {
              onPlace(confirmPlace.r, confirmPlace.c)
              setConfirmPlace(null)
            }}
            onCancel={() => setConfirmPlace(null)}
          />
        </Modal>
      )}
    </div>
  )
}
