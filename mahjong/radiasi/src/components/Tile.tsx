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
  onClick,
  onDoubleClick,
  selected,
  disabled,
  drawn,
  drawnEdge,
  rotated,
  rotatedBody,
}: {
  tile: Tile
  size?: "hand" | "discard" | "small" | "claim"
  seat?: SeatSide
  kind?: "hand" | "discard" | "claim"
  onClick?: () => void
  onDoubleClick?: () => void
  selected?: boolean
  disabled?: boolean
  drawn?: boolean
  drawnEdge?: "left" | "right" | "both"
  rotated?: "cw" | "ccw" | "180"
  rotatedBody?: string
}) {
  const body = rotatedBody ?? (kind === "hand" ? SEAT_BODY[seat] : DISCARD_BODY[seat])
  const glyphPrefix = kind === "hand" ? SEAT_GLYPH[seat] : DISCARD_GLYPH[seat]
  const cls = `tile-face ${size} seat-${seat} kind-${kind}${selected ? " selected" : ""}${drawn ? ` drawn drawn-${drawnEdge ?? "both"}` : ""}${rotated ? ` rot-${rotated}` : ""}`
  const inner = (
    <>
      <img className="tile-body" src={body} alt="" aria-hidden="true" />
      <span className="tile-face-area">
        <img className="tile-glyph" src={tileImage(tile, glyphPrefix)} alt={tileName(tile)} />
      </span>
    </>
  )
  const content = <span className="tile-inner">{inner}</span>
  if (onClick) {
    return (
      <button className={cls} onClick={onClick} onDoubleClick={onDoubleClick} disabled={disabled} aria-label={tileName(tile)}>
        {content}
      </button>
    )
  }
  return <span className={cls}>{content}</span>
}

export function ActionButton({ src, alt, onClick }: { src: string; alt: string; onClick: () => void }) {
  return (
    <button className="action-btn" onClick={onClick}>
      <img className="action-btn-bg" src="/tiles/cpgh_back.png" alt="" aria-hidden="true" />
      <img className="action-btn-label" src={src} alt={alt} />
    </button>
  )
}

export function TileBack({ side }: { side: "top" | "left" | "right" }) {
  const src = side === "top" ? "/tiles/duimian_hand.png" : side === "left" ? "/tiles/left_hand.png" : "/tiles/right_hand.png"
  return (
    <span className={`tile-back ${side}`}>
      <img src={src} alt="" aria-hidden="true" />
    </span>
  )
}

export const DISCARD_PER_ROW = TUNING.discardPerRow

export function MeldRow({ melds, seat = "bottom" }: { melds: Meld[]; seat?: SeatSide }) {
  if (melds.length === 0) return null
  // Claimed tile is turned 90° cw. Bottom/top use the landscape baipai, left/right the portrait one.
  const sideSeat = seat === "left" || seat === "right"
  const rotatedBody = sideSeat ? "/tiles/player0_pushdown_baipai.png" : "/tiles/leftright_pushdown_baipai.png"
  return (
    <div className="meld-row">
      {melds.flatMap((m, mi) =>
        m.tiles.map((t, ti) => {
          const isClaimed = m.claimedTile !== undefined && t === m.claimedTile && ti === m.tiles.indexOf(m.claimedTile)
          return (
            <TileFace
              key={`${mi}-${ti}`}
              tile={t}
              size="small"
              seat={seat}
              rotated={isClaimed ? "cw" : undefined}
              rotatedBody={isClaimed ? rotatedBody : undefined}
            />
          )
        })
      )}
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
  return (
    <div className={`discard-row ${side}`}>
      {ordered.map((row, ri) => (
        <div key={ri} className="discard-line">
          {row.map((t, i) => (
            <TileFace key={i} tile={t} size="discard" seat={side} kind="discard" />
          ))}
        </div>
      ))}
    </div>
  )
}
