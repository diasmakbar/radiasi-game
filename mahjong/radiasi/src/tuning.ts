// Visual tuning for the mahjong table. Edit the numbers here, reload, done.
// Every value is applied as a CSS custom property on :root, so styles.css picks it up.

export const TUNING = {
  // Tile box sizes (px)
  tile: {
    handWidth: 44,
    handHeight: 69,
    discardWidth: 30,
    discardHeight: 46,
    sideDiscardWidth: 42,
    sideDiscardHeight: 24,
    smallWidth: 26,
    smallHeight: 40,
    claimWidth: 64,
    claimHeight: 98,
  },

  // Glyph size inside the tile face, as a % of the face area
  glyph: {
    hand: 70,
    small: 66.5,
    discard: 70,
    claim: 80,
  },

  // Glyph vertical nudge in px. Positive = down, negative = up.
  glyphOffset: {
    hand: 0,
    small: 0,
    discard: -5,
    claim: 0,
  },

  // Face region of each baipai, as % of the tile box (top + height)
  face: {
    handTop: 19.4,
    handHeight: 80.6,
    smallTop: 19.4,
    smallHeight: 80.6,
    discardBottomTop: 0,
    discardBottomHeight: 82.3,
    discardTopTop: 0,
    discardTopHeight: 82.9,
    discardSideTop: 0,
    discardSideHeight: 73.6,
    claimTop: 14.5,
    claimHeight: 85.5,
  },

  // Extra margin around the newly drawn tile (px)
  drawn: {
    both: 10,
    left: 10,
    right: 10,
  },

  // Action buttons (chow / pong / kong / pass / win)
  actionButton: {
    width: 72,
    height: 68,
    labelHeight: 42,
  },

  // Chi select panel
  chiPanel: {
    padding: 8,
    gap: 10,
    backHeight: 40,
  },

  // Seat label text
  seatLabel: {
    fontSize: 13,
  },

  // Discards per row before wrapping
  discardPerRow: 6,
}

export function applyTuning() {
  const t = TUNING
  const root = document.documentElement.style
  const px = (n: number) => `${n}px`
  const pct = (n: number) => `${n}%`

  root.setProperty("--tile-hand-w", px(t.tile.handWidth))
  root.setProperty("--tile-hand-h", px(t.tile.handHeight))
  root.setProperty("--tile-discard-w", px(t.tile.discardWidth))
  root.setProperty("--tile-discard-h", px(t.tile.discardHeight))
  root.setProperty("--tile-side-discard-w", px(t.tile.sideDiscardWidth))
  root.setProperty("--tile-side-discard-h", px(t.tile.sideDiscardHeight))
  root.setProperty("--tile-small-w", px(t.tile.smallWidth))
  root.setProperty("--tile-small-h", px(t.tile.smallHeight))
  root.setProperty("--tile-claim-w", px(t.tile.claimWidth))
  root.setProperty("--tile-claim-h", px(t.tile.claimHeight))

  root.setProperty("--glyph-scale", pct(t.glyph.hand))
  root.setProperty("--glyph-scale-small", pct(t.glyph.small))
  root.setProperty("--glyph-scale-discard", pct(t.glyph.discard))
  root.setProperty("--glyph-scale-claim", pct(t.glyph.claim))

  root.setProperty("--glyph-offset-hand", px(t.glyphOffset.hand))
  root.setProperty("--glyph-offset-small", px(t.glyphOffset.small))
  root.setProperty("--glyph-offset-discard", px(t.glyphOffset.discard))
  root.setProperty("--glyph-offset-claim", px(t.glyphOffset.claim))

  root.setProperty("--face-hand-top", pct(t.face.handTop))
  root.setProperty("--face-hand-height", pct(t.face.handHeight))
  root.setProperty("--face-small-top", pct(t.face.smallTop))
  root.setProperty("--face-small-height", pct(t.face.smallHeight))
  root.setProperty("--face-discard-bottom-top", pct(t.face.discardBottomTop))
  root.setProperty("--face-discard-bottom-height", pct(t.face.discardBottomHeight))
  root.setProperty("--face-discard-top-top", pct(t.face.discardTopTop))
  root.setProperty("--face-discard-top-height", pct(t.face.discardTopHeight))
  root.setProperty("--face-discard-side-top", pct(t.face.discardSideTop))
  root.setProperty("--face-discard-side-height", pct(t.face.discardSideHeight))
  root.setProperty("--face-claim-top", pct(t.face.claimTop))
  root.setProperty("--face-claim-height", pct(t.face.claimHeight))

  root.setProperty("--drawn-both", px(t.drawn.both))
  root.setProperty("--drawn-left", px(t.drawn.left))
  root.setProperty("--drawn-right", px(t.drawn.right))

  root.setProperty("--action-btn-w", px(t.actionButton.width))
  root.setProperty("--action-btn-h", px(t.actionButton.height))
  root.setProperty("--action-btn-label-h", px(t.actionButton.labelHeight))

  root.setProperty("--chi-panel-padding", px(t.chiPanel.padding))
  root.setProperty("--chi-panel-gap", px(t.chiPanel.gap))
  root.setProperty("--chi-back-h", px(t.chiPanel.backHeight))

  root.setProperty("--seat-label-size", px(t.seatLabel.fontSize))
}
