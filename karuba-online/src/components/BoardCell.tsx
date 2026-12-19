import React from "react"
import type { Checkpoint, ExplorerColor, ExplorerState, TempleConfig, TempleWin } from "../lib/types"

const CHECKPOINT_OVERLAY: Record<ExplorerColor, string> = {
  red: "rgba(239, 68, 68, 0.30)",
  blue: "rgba(59, 130, 246, 0.30)",
  yellow: "rgba(234, 179, 8, 0.32)",
  brown: "rgba(120, 53, 15, 0.38)",
}

const CHECKPOINT_BADGE: Record<ExplorerColor, { bg: string; symbol: string }> = {
  red: { bg: "#dc2626", symbol: "●" },
  blue: { bg: "#2563eb", symbol: "▲" },
  yellow: { bg: "#ca8a04", symbol: "★" },
  brown: { bg: "#5c2d0c", symbol: "■" },
}

interface BoardCellProps {
  r6: number
  c6: number
  tileId: number
  reward: ("gold" | "crystal")[] | "gold" | "crystal" | null
  isCollectedReward?: boolean
  checkpoint?: Checkpoint
  checkpointDone?: boolean
  interiorTemple?: TempleConfig
  interiorTempleWin?: TempleWin
  templeRevealed?: boolean
  canEnterInteriorTemple?: boolean
  onEnterInteriorTemple?: () => void
  isPreviewHere: boolean
  previewTileId: number | null
  previewImgId: number | null
  previewReward: ("gold" | "crystal")[] | "gold" | "crystal" | null
  imgId: number | null
  onCellClick: () => void
  selectedColor: ExplorerColor | null
  setSelectedColor: (color: ExplorerColor | null) => void
  myMoves: number
  myExplorers: Record<ExplorerColor, ExplorerState>
  arrowsMap: Map<string, unknown>
  highlightBottomCenterStyle: React.CSSProperties
  canStep: boolean
  isAnimating: boolean
  colorIdx: (color: ExplorerColor) => number
  isFinished: boolean
}

export default function BoardCell(props: BoardCellProps) {
  const {
    r6,
    c6,
    tileId,
    reward,
    isCollectedReward,
    checkpoint,
    interiorTemple,
    interiorTempleWin,
    templeRevealed,
    canEnterInteriorTemple,
    onEnterInteriorTemple,
    isPreviewHere,
    previewTileId,
    previewImgId,
    imgId,
    onCellClick,
    selectedColor,
    setSelectedColor,
    myMoves,
    myExplorers,
    arrowsMap,
    highlightBottomCenterStyle,
    canStep,
    isAnimating,
    colorIdx,
    isFinished,
  } = props

  const rewardsArray: ("gold" | "crystal")[] = Array.isArray(reward) ? reward : reward ? [reward] : []
  const previewRewardsArray: ("gold" | "crystal")[] = Array.isArray(props.previewReward)
    ? props.previewReward
    : props.previewReward
    ? [props.previewReward]
    : []

  const cursor =
    canEnterInteriorTemple || (selectedColor && myMoves > 0 && arrowsMap.has(`${r6},${c6}`))
      ? "pointer"
      : tileId === -1
      ? "pointer"
      : "default"

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        position: "relative",
        border: "3px solid var(--cell-border)",
        background: "transparent",
        borderRadius: 6,
        overflow: "hidden",
        cursor,
      }}
      onClick={() => {
        if (canEnterInteriorTemple && onEnterInteriorTemple) {
          onEnterInteriorTemple()
          return
        }
        onCellClick()
      }}
      data-cell={`${r6},${c6}`}
    >
      {/* Semi-transparent colored checkpoint overlay with small solid top-right symbol */}
      {checkpoint && (
        <>
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: CHECKPOINT_OVERLAY[checkpoint.color],
              zIndex: 3,
              pointerEvents: "none",
            }}
          />
          <span
            aria-label={`${checkpoint.color} checkpoint`}
            style={{
              position: "absolute",
              top: 2,
              right: 2,
              zIndex: 4,
              width: 14,
              height: 14,
              borderRadius: 3,
              background: CHECKPOINT_BADGE[checkpoint.color].bg,
              color: "#fff",
              border: "1px solid rgba(255,255,255,0.85)",
              fontSize: 8,
              lineHeight: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              pointerEvents: "none",
            }}
          >
            {CHECKPOINT_BADGE[checkpoint.color].symbol}
          </span>
        </>
      )}

      {/* Interior temple (Advanced Mode) */}
      {interiorTemple && (
        <>
          {canEnterInteriorTemple && (
            <img src="/highlight.gif" alt="Temple highlight" style={highlightBottomCenterStyle} />
          )}
          <img
            src={
              interiorTempleWin
                ? `/temples/win_${colorIdx(interiorTemple.color)}_top.svg`
                : `/temples/temples_${colorIdx(interiorTemple.color)}_top.svg`
            }
            alt={`Temple ${interiorTemple.color}`}
            style={{
              position: "absolute",
              inset: 4,
              width: "calc(100% - 8px)",
              height: "calc(100% - 8px)",
              objectFit: "contain",
              zIndex: 5,
            }}
          />
          {interiorTemple.entryCost != null && !interiorTempleWin && (
            <span
              title={templeRevealed ? `Requires ${interiorTemple.entryCost} moves` : "Hidden entry cost"}
              style={{
                position: "absolute",
                top: 2,
                right: 2,
                zIndex: 7,
                minWidth: 18,
                height: 18,
                padding: "0 4px",
                borderRadius: 4,
                background: templeRevealed ? "#0f172a" : "#334155",
                color: templeRevealed ? "#fde047" : "#e2e8f0",
                fontSize: 11,
                fontWeight: 800,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                border: "1px solid rgba(255,255,255,0.45)",
              }}
            >
              {templeRevealed ? interiorTemple.entryCost : "?"}
            </span>
          )}
        </>
      )}

      {tileId > 0 && imgId != null && (
        <img
          src={`/tiles/${imgId}.webp`}
          alt={`Tile ${tileId}`}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain", zIndex: 1 }}
        />
      )}

      {!isCollectedReward &&
        rewardsArray.map((r, index) => (
          <img
            key={r + index}
            src={`/tiles/${r}.webp`}
            alt={r === "gold" ? "Gold" : "Crystal"}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "contain",
              zIndex: 2,
              transform: rewardsArray.length > 1 ? `translate(${index * 2}px, ${index * 2}px)` : undefined,
            }}
          />
        ))}

      {isPreviewHere && previewImgId != null && (
        <>
          <img
            src={`/tiles/${previewImgId}.webp`}
            alt={`Preview tile ${previewTileId}`}
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain", zIndex: 1, opacity: 0.95 }}
          />
          {previewRewardsArray.map((r, index) => (
            <img
              key={r + index}
              src={`/tiles/${r}.webp`}
              alt={r === "gold" ? "Gold" : "Crystal"}
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "contain",
                zIndex: 2,
                opacity: 0.95,
                transform: previewRewardsArray.length > 1 ? `translate(${index * 2}px, ${index * 2}px)` : undefined,
              }}
            />
          ))}
          <img
            src="/tiles/confirm.png"
            alt="confirm border"
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "contain",
              zIndex: 8,
              pointerEvents: "none",
              animation: "confirmBlink 1s ease-in-out infinite",
            }}
          />
        </>
      )}

      {Object.values(myExplorers || {}).map((ex) => {
        if (!ex.onBoard || ex.onBoard.r !== r6 || ex.onBoard.c !== c6) return null
        if (isAnimating) return null
        const idx = colorIdx(ex.color)
        const isSelected = selectedColor === ex.color
        const frameSuffix = ex.frame && ex.frame > 0 ? `_${ex.frame}` : ""
        return (
          <React.Fragment key={`ex-${ex.color}-${r6}-${c6}`}>
            {canStep && isSelected && (
              <img src="/highlight.gif" alt="highlight" style={highlightBottomCenterStyle} />
            )}
            <img
              src={`/explorers/explorers_${idx}${frameSuffix}.svg`}
              alt={`${ex.color} explorer`}
              style={{
                position: "absolute",
                inset: 4,
                width: "calc(100% - 8px)",
                height: "calc(100% - 8px)",
                objectFit: "contain",
                transform: "scale(0.85)",
                transformOrigin: "center",
                zIndex: 5,
                display: "block",
                cursor: canStep ? "pointer" : "default",
              }}
              onClick={(e) => {
                if (!canStep || isAnimating || isFinished) return
                e.stopPropagation()
                setSelectedColor(isSelected ? null : ex.color)
              }}
            />
          </React.Fragment>
        )
      })}
    </div>
  )
}
