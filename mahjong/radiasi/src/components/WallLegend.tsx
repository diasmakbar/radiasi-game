import type { Seat, WallSide } from "../lib/types"
import { seatToSide } from "../lib/room"

const SIDE_LABEL: Record<WallSide, string> = { 0: "bottom", 1: "right", 2: "top", 3: "left" }

export function wallNumbersForSide(side: WallSide, dealerSeat: Seat): string {
  const dealerSide = seatToSide(dealerSeat)
  const offset = (side - dealerSide + 4) % 4
  return [offset + 1, offset + 5, offset + 9, offset + 13].join(", ")
}

export function WallSideLabel({
  side,
  dealerSeat,
  breakSide,
}: {
  side: WallSide
  dealerSeat: Seat
  breakSide: WallSide | null
}) {
  const active = breakSide === side
  return (
    <span
      className={`wall-side-label${active ? " active" : ""}`}
      data-side={SIDE_LABEL[side]}
    >
      Wall for Dice {wallNumbersForSide(side, dealerSeat)}
    </span>
  )
}

export function WallLegend({
  dealerSeat,
  breakSide,
  totalDice,
}: {
  dealerSeat: Seat
  breakSide: WallSide | null
  totalDice: number
}) {
  const cell = (side: WallSide) => {
    const active = breakSide === side
    return (
      <span className={`wall-legend-cell${active ? " active" : ""}`} data-side={SIDE_LABEL[side]}>
        Wall for Dice {wallNumbersForSide(side, dealerSeat)}
      </span>
    )
  }
  return (
    <div className="wall-legend" aria-label={`Wall break legend, dice ${totalDice}`}>
      <div className="wall-legend-row">{cell(2)}</div>
      <div className="wall-legend-row">
        {cell(3)}
        {cell(1)}
      </div>
      <div className="wall-legend-row">{cell(0)}</div>
    </div>
  )
}
