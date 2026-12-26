import { useEffect } from "react"

export default function HelpModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="help-title" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close help">
          ×
        </button>
        <h2 id="help-title">How to play</h2>

        <p>
          Mahjong is a game for four players. At the start, one player is the dealer. The dealer starts with 14 tiles,
          the other three start with 13. The game ends after each of the four players has been dealer four times.
        </p>

        <p>
          The goal is to gather four sequences or triplets with 14 tiles, plus a pair. A sequence is three consecutive
          numbers of the same suit (for example 3, 4, 5 of Characters). A triplet is three identical tiles. The first
          player to complete a hand wins. The other three pay the winner according to the fan points.
        </p>

        <p>
          The dealer discards first. The player on the right may chow, pong or kong the discard. The other two players
          may only pong or kong. Pong and kong take priority over chow. A chow uses two tiles from your hand and the
          discarded tile. A pong uses two matching tiles from your hand. A kong uses three matching tiles from your hand.
          After any claim you must discard to return to 13 tiles.
        </p>

        <p>
          If nobody claims a discard, the next player draws from the wall. If you have a triplet and draw the fourth
          tile, you may kong and draw a replacement from the end of the wall. Flower tiles are replaced automatically.
        </p>

        <p>
          When your hand is one tile away from winning, you are ready. You may win on any tile that completes your hand,
          whether you draw it or another player discards it.
        </p>

        <h3>Scoring</h3>
        <p>
          Winner by self-draw: (8 + fan) x 3. Winner by discard: 8 x 3 + fan. Losers pay -(8 + fan) or -8. A hand needs
          at least 8 fan to win.
        </p>

        <h3>Controls</h3>
        <p>
          Tap a tile in your hand to select it, then tap Discard. When another player discards, claim buttons appear if
          you can chow, pong, kong or win. Use the menu for Situation, Analyse, Visible tiles and Help.
        </p>
      </div>
    </div>
  )
}
