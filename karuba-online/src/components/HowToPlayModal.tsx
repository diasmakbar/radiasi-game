import { useState, type ReactNode } from "react"
import Modal from "./Modal"

interface HowToPlayModalProps {
  isOpen: boolean
  onClose: () => void
  onPlay?: () => void
}

interface GuidePage {
  title: string
  icons: string[]
  body: ReactNode
}

const pStyle: React.CSSProperties = { margin: "0 0 10px", fontSize: 14, lineHeight: 1.5, color: "#334155" }
const ulStyle: React.CSSProperties = { margin: 0, paddingLeft: 18, fontSize: 13.5, lineHeight: 1.55, color: "#334155", display: "flex", flexDirection: "column", gap: 6 }

const PAGES: GuidePage[] = [
  {
    title: "Goal of the Game",
    icons: ["/explorers/explorers_1.svg", "/temples/win_1_top.svg"],
    body: (
      <>
        <p style={pStyle}>
          Guide all 4 of your explorers to their matching colored temples before other players do, while collecting gold and crystals along the way.
        </p>
        <p style={pStyle}>
          Every player gets the same 36 path tiles in the same order—how you place, discard, and spend power-ups decides the winner.
        </p>
      </>
    ),
  },
  {
    title: "Game Modes: Beginner & Advanced",
    icons: ["/explorers/explorers_2.svg", "/temples/temples_2_top.svg"],
    body: (
      <ul style={ulStyle}>
        <li>
          <strong>Beginner Mode:</strong> Explorers and temples spawn on the board edges. Colored checkpoints on the 6×6 grid are <em>optional</em> (+2 bonus points when crossed).
        </li>
        <li>
          <strong>Advanced Mode:</strong> Explorers and temples can spawn inside the 6×6 grid. Colored checkpoints are <em>mandatory</em> before entering a temple, and each temple has a hidden <strong>1–4 move</strong> entry card that flips open when you reach an adjacent tile.
        </li>
      </ul>
    ),
  },
  {
    title: "Each Round: Place or Discard",
    icons: ["/tiles/11.webp", "/trash.svg", "/discarded.svg"],
    body: (
      <ul style={ulStyle}>
        <li>
          <strong>Place Tile:</strong> Tap an empty cell to preview, then tap again and confirm to build your path.
        </li>
        <li>
          <strong>Discard Tile:</strong> Tap the trash icon to discard the current tile and gain moves equal to its open exits (2 for straight/corner, 3 for T-junction, 4 for 4-way).
        </li>
      </ul>
    ),
  },
  {
    title: "Moving & Temple Entry",
    icons: ["/arrows/arrow_right.svg", "/temples/temples_3_top.svg"],
    body: (
      <ul style={ulStyle}>
        <li>
          Tap an explorer with available moves, then tap a highlighted arrow or adjacent connected tile to step forward.
        </li>
        <li>
          In <strong>Advanced Mode</strong>, you must cross your matching colored checkpoint first, then have at least the temple&apos;s revealed entry cost (1–4 moves) to enter—excess moves are discarded.
        </li>
        <li>
          Use <strong>Undo / Redo</strong> arrows anytime before clicking Ready.
        </li>
      </ul>
    ),
  },
  {
    title: "Tactical Shop & Power-Ups",
    icons: ["/tiles/7.webp", "/tiles/1.webp"],
    body: (
      <ul style={ulStyle}>
        <li>
          <strong>Rotate Current Generated Tile:</strong> Rotate this round's generated tile 90° CW before placing it (spend moves; cost escalates each use).
        </li>
        <li>
          <strong>Rotate Placed Tile:</strong> Rotate a tile already placed on your board 90° CW (spend moves; cost escalates each use).
        </li>
        <li>
          <strong>Reuse Discarded:</strong> Spend moves to place a previously discarded tile (cost escalates each use).
        </li>
        <li>
          <strong>Wild Tile:</strong> Spend points to turn the current tile into any of the 11 path shapes.
        </li>
        <li>
          <strong>Swap Positions:</strong> Swap 2 uncompleted explorers or temples (self, or blind-swap an opponent with cooldown).
        </li>
        <li>
          <strong>Sabotage (-2 Moves):</strong> Force an opponent to push back an explorer that has moved 2+ spaces (void if none qualify).
        </li>
      </ul>
    ),
  },
  {
    title: "Scoring, Rewards & Vote Kick",
    icons: ["/tiles/gold.webp", "/tiles/crystal.webp"],
    body: (
      <ul style={ulStyle}>
        <li>
          <strong>Temples:</strong> First to reach a color earns <code>players + 1</code> pts, decreasing by 1 for each later finisher.
        </li>
        <li>
          <strong>Rewards:</strong> Gold = +2 pts, Crystal = +1 pt (collected once per tile, never re-farmable).
        </li>
        <li>
          <strong>Vote Kick:</strong> If a player disconnects or goes AFK, remaining players can unanimously (100%) vote to remove them so the match continues.
        </li>
      </ul>
    ),
  },
]

export default function HowToPlayModal({ isOpen, onClose, onPlay }: HowToPlayModalProps) {
  const [currentPage, setCurrentPage] = useState(0)

  if (!isOpen) return null

  const page = PAGES[currentPage]
  const isLastPage = currentPage === PAGES.length - 1

  return (
    <Modal width={420}>
      <div style={{ position: "relative" }}>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            background: "rgba(0,0,0,0.08)",
            border: "none",
            fontSize: 18,
            color: "#475569",
            cursor: "pointer",
            width: 28,
            height: 28,
            borderRadius: "50%",
          }}
        >
          ×
        </button>

        <h2 className="font-display" style={{ margin: "0 0 12px", textAlign: "center", fontSize: 20 }}>
          How to Play
        </h2>

        <div style={{ display: "flex", justifyContent: "center", gap: 12, marginBottom: 12 }}>
          {page.icons.map((src) => (
            <img
              key={src}
              src={src}
              alt=""
              style={{ width: 44, height: 44, objectFit: "contain", borderRadius: 6, background: "#f1f5f9", padding: 4 }}
            />
          ))}
        </div>

        <h3 style={{ margin: "0 0 10px", fontSize: 16, color: "#0f172a" }}>{page.title}</h3>
        <div style={{ minHeight: 150 }}>{page.body}</div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 18 }}>
          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
            disabled={currentPage === 0}
            style={{
              padding: "8px 14px",
              background: currentPage === 0 ? "#cbd5e1" : "#334155",
              color: "#fff",
              border: "none",
              borderRadius: 6,
              cursor: currentPage === 0 ? "not-allowed" : "pointer",
            }}
          >
            Previous
          </button>

          <span style={{ fontSize: 12, color: "#64748b" }}>
            {currentPage + 1} / {PAGES.length}
          </span>

          <button
            type="button"
            onClick={() => {
              if (!isLastPage) setCurrentPage((p) => p + 1)
              else {
                onClose()
                onPlay?.()
              }
            }}
            style={{
              padding: "8px 16px",
              background: "#0f766e",
              color: "#fff",
              border: "none",
              borderRadius: 6,
              cursor: "pointer",
              fontWeight: 700,
            }}
          >
            {isLastPage ? "Got it!" : "Next"}
          </button>
        </div>
      </div>
    </Modal>
  )
}
