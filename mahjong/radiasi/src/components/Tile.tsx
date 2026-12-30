import type { CSSProperties } from "react"
import type { Tile, TilePrefix } from "../lib/tiles"
import { tileImage, tileName } from "../lib/tiles"
import type { Meld } from "../lib/hand"
import { TUNING } from "../tuning"

export type SeatSide = "bottom" | "top" | "left" | "right" | "claim"

export const SEAT_BODY: Record<SeatSide, string> = {
  bottom: "/tiles/player0_hand_baipai.png",
  top: "/tiles/duimian_pushdown_baipai.png",
  left: "/tiles/leftright_pushdown_baipai.png",
  right: "/tiles/leftright_pushdown_baipai.png",
  claim: "/tiles/center_big_baipai.png",
}

export const DISCARD_BODY: Record<SeatSide, string> = {
  bottom: "/tiles/player0_pushdown_baipai.png",
  top: "/tiles/duimian_pushdown_baipai.png",
  left: "/tiles/leftright_pushdown_baipai.png",
  right: "/tiles/leftright_pushdown_baipai.png",
  claim: "/tiles/center_big_baipai.png",
}

export const SEAT_GLYPH: Record<SeatSide, TilePrefix> = {
  bottom: "player0_hand_pai",
  top: "duimian_pushdown",
  left: "left_pushdown",
  right: "right_pushdown",
  claim: "player0_pushdown",
}

export const DISCARD_GLYPH: Record<SeatSide, TilePrefix> = {
  bottom: "player0_pushdown",
  top: "duimian_pushdown",
  left: "left_pushdown",
  right: "right_pushdown",
  claim: "player0_pushdown",
}

export function TileFace({
  tile,
  size = "hand",
  seat = "bottom",
  kind = "hand",
  flower,
  style,
  onClick,
  onDoubleClick,
  selected,
  disabled,
  drawn,
  drawnEdge,
  rotated,
  rotatedBody,
  rotatedFace,
}: {
  tile: Tile
  size?: "hand" | "discard" | "small" | "claim"
  seat?: SeatSide
  kind?: "hand" | "discard" | "claim"
  flower?: boolean
  style?: CSSProperties
  onClick?: () => void
  onDoubleClick?: () => void
  selected?: boolean
  disabled?: boolean
  drawn?: boolean
  drawnEdge?: "left" | "right" | "both"
  rotated?: "cw" | "ccw" | "180"
  rotatedBody?: string
  // Face region of the rotated baipai, as CSS top/height percentages.
  rotatedFace?: { top: string; height: string }
}) {
  const body = rotatedBody ?? (kind === "hand" ? SEAT_BODY[seat] : DISCARD_BODY[seat])
  const glyphPrefix = kind === "hand" ? SEAT_GLYPH[seat] : DISCARD_GLYPH[seat]
  const cls = `tile-face ${size} seat-${seat} kind-${kind}${flower ? " flower" : ""}${selected ? " selected" : ""}${drawn ? ` drawn drawn-${drawnEdge ?? "both"}` : ""}${rotated ? ` rot-${rotated}` : ""}`
  const inner = (
    <>
      <img className="tile-body" src={body} alt="" aria-hidden="true" />
      <span className="tile-face-area" style={rotatedFace ? { top: rotatedFace.top, height: rotatedFace.height } : undefined}>
        <img className="tile-glyph" src={tileImage(tile, glyphPrefix)} alt={tileName(tile)} />
      </span>
    </>
  )
  const content = <span className="tile-inner">{inner}</span>
  if (onClick) {
    return (
      <button className={cls} style={style} onClick={onClick} onDoubleClick={onDoubleClick} disabled={disabled} aria-label={tileName(tile)}>
        {content}
      </button>
    )
  }
  return <span className={cls} style={style}>{content}</span>
}

export function ActionButton({ src, alt, onClick }: { src: string; alt: string; onClick: () => void }) {
  return (
    <button className="action-btn" onClick={onClick}>
      <img className="action-btn-bg" src="/tiles/cpgh_back.png" alt="" aria-hidden="true" />
      <img className="action-btn-label" src={src} alt={alt} />
    </button>
  )
}

export function TileBack({ side, src: srcOverride }: { side: "top" | "left" | "right"; src?: string }) {
  const src =
    srcOverride ?? (side === "top" ? "/tiles/duimian_hand.png" : side === "left" ? "/tiles/left_hand.png" : "/tiles/right_hand.png")
  return (
    <span className={`tile-back ${side}`}>
      <img src={src} alt="" aria-hidden="true" />
    </span>
  )
}

export const DISCARD_PER_ROW = TUNING.discardPerRow

/** Offset needed to center a vertical stack whose negative margins shrink its layout box. */
export function verticalStackOffset(count: number, tileHeight: number, gap: number): number {
  if (count <= 1) return 0
  const step = tileHeight + gap
  const layoutHeight = Math.max(0, tileHeight + (count - 1) * step)
  const visualTop = step < 0 ? (count - 1) * step : 0
  const visualBottom = step < 0 ? tileHeight : layoutHeight
  const visualCenter = (visualTop + visualBottom) / 2
  return layoutHeight / 2 - visualCenter
}

export function MeldRow({ melds, seat = "bottom", size = "small" }: { melds: Meld[]; seat?: SeatSide; size?: "small" | "hand" }) {
  if (melds.length === 0) return null
  // Left/right melds use the same tile face as their discards: side baipai,
  // pre-rotated glyph, and discard face/glyph offsets.
  const side = seat === "left" || seat === "right"
  const tileSize = side ? "discard" : size
  const tileKind = side ? "discard" : "hand"
  // Claimed tile is turned 90° cw and uses the portrait player0_pushdown_baipai
  // for every seat. Its face is the top 82.3% (green strip at the bottom).
  const rotatedBody = "/tiles/player0_pushdown_baipai.png"
  const rotatedFace = { top: `${TUNING.face.rotatedTop}%`, height: `${TUNING.face.rotatedHeight}%` }
  return (
    <div className={`meld-row seat-${seat}`}>
      {melds.map((m, mi) => (
        <div key={mi} className="meld-group">
          {m.tiles.map((t, ti) => {
            const isClaimed = m.claimedTile !== undefined && t === m.claimedTile && ti === m.tiles.indexOf(m.claimedTile)
            // Left/right claimed tile uses the small tile box (26x40) with the
            // bottom-seat baipai and glyph, no rotation. Nudge it toward the
            // table center: left seat right 10px, right seat left 10px.
            if (side && isClaimed) {
              return (
                <TileFace
                  key={`${mi}-${ti}`}
                  tile={t}
                  size="small"
                  seat="bottom"
                  kind="discard"
                  style={{ transform: `translateX(${seat === "left" ? -9.5 : -9.5}px)` }}
                />
              )
            }
            return (
              <TileFace
                key={`${mi}-${ti}`}
                tile={t}
                size={tileSize}
                seat={side ? seat : "bottom"}
                kind={tileKind}
                rotated={isClaimed ? "cw" : undefined}
                rotatedBody={isClaimed ? rotatedBody : undefined}
                rotatedFace={isClaimed ? rotatedFace : undefined}
              />
            )
          })}
        </div>
      ))}
    </div>
  )
}

export function DiscardRow({ tiles, side }: { tiles: Tile[]; side: "top" | "bottom" | "left" | "right" }) {
  if (tiles.length === 0) return null
  const rows: Tile[][] = []
  for (let i = 0; i < tiles.length; i += DISCARD_PER_ROW) {
    rows.push(tiles.slice(i, i + DISCARD_PER_ROW))
  }
  // Newest row/column sits closest to the center for every seat.
  const ordered = side === "bottom" || side === "right" ? rows.slice().reverse() : rows
  const vertical = side === "left" || side === "right"
  const gap = side === "left" ? TUNING.discardGap.left : TUNING.discardGap.right
  return (
    <div className={`discard-row ${side}`}>
      {ordered.map((row, ri) => (
        <div
          key={ri}
          className="discard-line"
          style={vertical ? { transform: `translateY(${verticalStackOffset(row.length, TUNING.tile.sideDiscardHeight, gap)}px)` } : undefined}
        >
          {row.map((t, i) => (
            <TileFace
              key={i}
              tile={t}
              size="discard"
              seat={side}
              kind="discard"
              style={vertical ? { zIndex: row.length - i } : undefined}
            />
          ))}
        </div>
      ))}
    </div>
  )
}
