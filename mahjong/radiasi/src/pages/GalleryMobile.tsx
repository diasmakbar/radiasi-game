import { useState } from "react"

type Option = {
  key: string
  label: string
  note?: string
}

type Question = {
  id: string
  title: string
  prompt: string
  options: Option[]
  defaultKey?: string
}

const QUESTIONS: Question[] = [
  {
    id: "mobile-routes",
    title: "Mobile route tree",
    prompt: "How should the mobile entry points be addressed?",
    options: [
      { key: "dedicated-tree", label: "/mobile and /mobile/room/:roomId", note: "Separate route tree, shared game state" },
      { key: "query-param", label: "/room/:id?mobile=1", note: "Same route, mobile flag" },
      { key: "responsive-only", label: "Same routes, responsive layout", note: "No separate mobile routes" },
    ],
    defaultKey: "dedicated-tree",
  },
  {
    id: "redirect-trigger",
    title: "Mobile redirect trigger",
    prompt: "What should count as a mobile viewport for auto-redirect?",
    options: [
      { key: "width-900", label: "Viewport width <= 900px" },
      { key: "coarse-pointer", label: "Coarse pointer only", note: "(pointer: coarse)" },
      { key: "both", label: "Width <= 900px OR coarse pointer" },
      { key: "manual", label: "No auto-redirect, manual link only" },
    ],
    defaultKey: "both",
  },
  {
    id: "redirect-bypass",
    title: "Redirect bypass",
    prompt: "How can a user force the desktop UI on a mobile device?",
    options: [
      { key: "query-desktop", label: "?desktop=1 query param" },
      { key: "session-storage", label: "sessionStorage flag" },
      { key: "both", label: "Both query param and sessionStorage" },
      { key: "none", label: "No bypass" },
    ],
    defaultKey: "both",
  },
  {
    id: "portrait-gate",
    title: "Portrait gate",
    prompt: "What should happen when /mobile* is opened in portrait?",
    options: [
      { key: "blocking-overlay", label: "Blocking overlay: \"Please rotate your phone\"" },
      { key: "overlay-with-skip", label: "Overlay with \"continue anyway\" button" },
      { key: "no-gate", label: "No gate, let layout reflow" },
    ],
    defaultKey: "blocking-overlay",
  },
  {
    id: "orientation-lock",
    title: "Orientation lock",
    prompt: "Should we try to lock orientation programmatically?",
    options: [
      { key: "try-lock", label: "Try screen.orientation.lock(\"landscape\")", note: "Best-effort, ignored where unsupported" },
      { key: "css-only", label: "CSS/overlay gate only" },
    ],
    defaultKey: "css-only",
  },
  {
    id: "wall-ring",
    title: "Wall ring on mobile",
    prompt: "How much of the 4-sided wall ring should remain?",
    options: [
      { key: "counter-only", label: "Compact remaining-tiles counter only" },
      { key: "mini-ring", label: "Small 4-side ring" },
      { key: "keep-full", label: "Keep full wall ring" },
    ],
    defaultKey: "counter-only",
  },
  {
    id: "center-counter-scope",
    title: "Center counter scope",
    prompt: "What should the compact center indicator show?",
    options: [
      { key: "wall-only", label: "Remaining tiles only", note: "Like existing \"Wall xx\"" },
      { key: "wall-wind", label: "Remaining tiles + round/seat wind" },
      { key: "wall-wind-dealer", label: "Remaining tiles + wind + dealer badge" },
      { key: "all-plus-turn", label: "All of the above + current turn indicator" },
    ],
    defaultKey: "wall-wind-dealer",
  },
  {
    id: "discard-orientation",
    title: "Discard orientation",
    prompt: "How should discarded tiles be oriented on mobile?",
    options: [
      { key: "all-upright", label: "All upright (bottom-seat orientation)" },
      { key: "keep-rotated", label: "Keep per-seat rotation" },
      { key: "hybrid", label: "Upright tiles, rotated only for side seats" },
    ],
    defaultKey: "all-upright",
  },
  {
    id: "discard-badge",
    title: "Per-seat discard identification",
    prompt: "How should each discarded tile show which seat discarded it?",
    options: [
      { key: "colored-png", label: "New per-seat colored baipai PNGs", note: "e.g. player0_pushdown_baipai_1.png, _2.png, _3.png" },
      { key: "css-tint", label: "CSS tint/border on existing PNG" },
      { key: "symbol-badge", label: "Small symbol/icon badge overlay" },
      { key: "color-dot", label: "Colored dot + seat initial" },
    ],
    defaultKey: "symbol-badge",
  },
  {
    id: "tile-assets",
    title: "Tile asset requirement",
    prompt: "Do you want to supply new colored tile images, or should we stay CSS-only?",
    options: [
      { key: "new-pngs", label: "Yes, I will supply colored PNGs", note: "player0_pushdown_baipai_1..3.png" },
      { key: "css-only", label: "No new assets, CSS tint/badge only" },
      { key: "both", label: "New PNGs + CSS badge" },
    ],
    defaultKey: "css-only",
  },
  {
    id: "discard-layout",
    title: "Unified discard pool layout",
    prompt: "How should the unified discard area be ordered?",
    options: [
      { key: "chronological", label: "Chronological append order" },
      { key: "grouped-seat", label: "Grouped rows per seat" },
      { key: "chronological-scroll", label: "Chronological with horizontal scroll" },
    ],
    defaultKey: "chronological",
  },
  {
    id: "discard-overflow",
    title: "Discard overflow behavior",
    prompt: "What happens when the discard pool fills the landscape area?",
    options: [
      { key: "wrap", label: "Wrap to new rows" },
      { key: "scroll", label: "Horizontal scroll" },
      { key: "shrink", label: "Shrink tiles to fit" },
    ],
    defaultKey: "wrap",
  },
  {
    id: "shared-rules",
    title: "Shared MCR rules",
    prompt: "How should mobile share game rules, scoring, and Hand Complete modal?",
    options: [
      { key: "shared-hook", label: "Extract shared hook/component from Room" },
      { key: "reuse-room", label: "Reuse Room with a mobile prop" },
      { key: "duplicate", label: "Separate mobile logic", note: "Not recommended: forks rules" },
    ],
    defaultKey: "shared-hook",
  },
  {
    id: "finish-match-dest",
    title: "Finish match destination",
    prompt: "Where should \"Finish match\" go on mobile?",
    options: [
      { key: "mobile-lobby", label: "/mobile" },
      { key: "desktop-lobby", label: "/" },
      { key: "stay", label: "Stay on result modal" },
    ],
    defaultKey: "mobile-lobby",
  },
  {
    id: "hand-scaling",
    title: "Hand and tile scaling",
    prompt: "How should bottom hand, flowers, and melds scale?",
    options: [
      { key: "clamp", label: "clamp() sizing" },
      { key: "vw", label: "Viewport units (vw/vh)" },
      { key: "fixed", label: "Fixed px" },
    ],
    defaultKey: "clamp",
  },
  {
    id: "mobile-lobby-scope",
    title: "Mobile lobby scope",
    prompt: "What should /mobile lobby include?",
    options: [
      { key: "same-form", label: "Same create/join form as desktop" },
      { key: "simplified", label: "Simplified create/join only" },
      { key: "auto-join", label: "Auto-join last room" },
    ],
    defaultKey: "same-form",
  },
  {
    id: "pregame-mobile",
    title: "Mobile pre-game (dice/deal)",
    prompt: "How should dice and dealing work on mobile?",
    options: [
      { key: "reuse", label: "Reuse PreGameTable" },
      { key: "simplified", label: "Simplified dice/deal" },
      { key: "skip", label: "Skip animations" },
    ],
    defaultKey: "reuse",
  },
  {
    id: "safe-area",
    title: "Safe-area insets",
    prompt: "Should mobile layout respect notch/home indicator insets?",
    options: [
      { key: "insets", label: "Respect env(safe-area-inset-*)" },
      { key: "ignore", label: "Ignore safe areas" },
    ],
    defaultKey: "insets",
  },
  {
    id: "touch-targets",
    title: "Touch target size",
    prompt: "Minimum tap target size for mobile controls?",
    options: [
      { key: "min-44", label: "44px minimum" },
      { key: "compact", label: "Compact 32px" },
    ],
    defaultKey: "min-44",
  },
  {
    id: "mcr-rules",
    title: "MCR rules confirmation",
    prompt: "Confirm mobile uses the same MCR rules and scoring as desktop?",
    options: [
      { key: "shared", label: "Yes, share MCR rules/scoring as-is" },
      { key: "simplified", label: "Simplified scoring on mobile" },
      { key: "confirm", label: "Need to confirm before implementing" },
    ],
    defaultKey: "shared",
  },
]

export default function GalleryMobile() {
  const [picked, setPicked] = useState<Record<string, string>>(() =>
    Object.fromEntries(QUESTIONS.map((q) => [q.id, q.defaultKey ?? q.options[0].key])),
  )

  return (
    <div className="gallery-page">
      <header className="gallery-header">
        <h1>Mobile design questions</h1>
        <p className="muted">Pick one option per question. No implementation yet.</p>
      </header>

      {QUESTIONS.map((q) => (
        <section key={q.id} className="gallery-section">
          <h2>
            {q.id} · {q.title}
          </h2>
          <p className="muted">{q.prompt}</p>
          <div className="gallery-grid">
            {q.options.map((o) => {
              const active = picked[q.id] === o.key
              return (
                <button
                  key={o.key}
                  type="button"
                  className={`gallery-option${active ? " picked" : ""}`}
                  onClick={() => setPicked((prev) => ({ ...prev, [q.id]: o.key }))}
                >
                  <span className="gallery-name">
                    {o.key} — {o.label}
                  </span>
                  {o.note && <span className="gallery-name">{o.note}</span>}
                </button>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
