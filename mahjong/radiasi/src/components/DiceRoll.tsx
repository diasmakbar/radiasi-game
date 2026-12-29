import { useEffect, useMemo, useRef, useState } from "react"
import type { DiceRoll, Seat, WallSide } from "../lib/types"
import { DiceFace } from "./DiceFace"

const NPC_FOR_SEAT: Record<Seat, number> = { 0: 0, 1: 2, 2: 3, 3: 0 }
const ROLL_MS = 260
const FRAME_MS = 45
const RESULT_MS = 5000

export function DiceRoll({
  rolls,
  totalDice,
  breakSide,
  dealerSeat,
  onDone,
}: {
  rolls: DiceRoll[]
  totalDice: number
  breakSide: WallSide | null
  dealerSeat: Seat
  onDone?: () => void
}) {
  const [index, setIndex] = useState(0)
  const [frame, setFrame] = useState(0)
  const [done, setDone] = useState(false)
  const [remaining, setRemaining] = useState(Math.ceil(RESULT_MS / 1000))
  const onDoneRef = useRef(onDone)
  onDoneRef.current = onDone

  const signature = useMemo(
    () => rolls.map((r) => `${r.seat}:${r.dice[0]}+${r.dice[1]}=${r.total}`).join("|"),
    [rolls],
  )

  useEffect(() => {
    setIndex(0)
    setFrame(0)
    setDone(false)
    setRemaining(Math.ceil(RESULT_MS / 1000))
  }, [signature])

  useEffect(() => {
    if (rolls.length === 0 || done) return
    const frameTimer = setInterval(() => setFrame((f) => (f + 1) % 9), FRAME_MS)
    const rollTimer = setTimeout(() => {
      if (index + 1 < rolls.length) {
        setIndex(index + 1)
        setFrame(0)
      } else {
        setDone(true)
      }
    }, ROLL_MS)
    return () => {
      clearInterval(frameTimer)
      clearTimeout(rollTimer)
    }
  }, [index, rolls, done])

  useEffect(() => {
    if (!done) return
    setRemaining(Math.ceil(RESULT_MS / 1000))
    const tick = setInterval(() => {
      setRemaining((r) => Math.max(0, r - 1))
    }, 1000)
    const t = setTimeout(() => onDoneRef.current?.(), RESULT_MS)
    return () => {
      clearInterval(tick)
      clearTimeout(t)
    }
  }, [done])

  if (rolls.length === 0) return null
  const current = rolls[Math.min(index, rolls.length - 1)]
  const npc = NPC_FOR_SEAT[current.seat]
  const src = `/tiles/dice_npc${npc}_${frame}.png`
  const winner = rolls.find((r) => r.seat === dealerSeat)

  return (
    <div className="dice-roll" role="status" aria-live="polite">
      {done && winner ? (
        <div className="dice-roll-faces">
          <DiceFace face={winner.dice[0]} size={64} />
          <DiceFace face={winner.dice[1]} size={64} />
        </div>
      ) : (
        <img className="dice-roll-sprite" src={src} alt={`Seat ${current.seat + 1} dice`} />
      )}
      <div className="dice-roll-info">
        <span>Seat {current.seat + 1} rolls {current.total}</span>
        <div className="dice-roll-results">
          {rolls.map((r) => (
            <span key={r.seat} className={r.seat === current.seat ? "active" : ""}>
              Seat {r.seat + 1}: {r.total}
            </span>
          ))}
        </div>
        {done && (
          <span className="muted">
            Dealer seat {dealerSeat + 1} · total {totalDice} · break side {breakSide ?? "-"}
          </span>
        )}
      </div>
      {done && (
        <div className="dice-roll-actions">
          <button className="btn" onClick={() => onDoneRef.current?.()}>
            View
          </button>
          <button className="btn secondary" onClick={() => onDoneRef.current?.()}>
            Close ({remaining}s)
          </button>
        </div>
      )}
    </div>
  )
}
