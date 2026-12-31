// Visual tuning for the mahjong table. Edit the numbers here, reload, done.
// Every value is applied as a CSS custom property on :root, so styles.css picks it up.

export const TUNING = {
  // Tile box sizes (px)
  tile: {
    handWidth: 44,
    handHeight: 69,
    discardWidth: 30,
    discardHeight: 46,
    // Side discards are the rotated equivalent of the top/bottom discard box.
    sideDiscardWidth: 46,
    sideDiscardHeight: 30,
    smallWidth: 26,
    smallHeight: 40,
    claimWidth: 64,
    claimHeight: 98,
  },

  // Glyph size inside the tile face, as a % of the face area
  glyph: {
    hand: 70,
    small: 66.5,
    discardTop: 70,
    discardBottom: 70,
    discardLeft: 70,
    discardRight: 70,
    claim: 70,
  },

  // Flower glyph size (% of face), screen-space nudge (% of glyph size) and
  // column gap (px) per direction.
  flower: {
    glyphTop: 70,
    glyphBottom: 70,
    glyphLeft: 85,
    glyphRight: 85,
    offsetXTop: 0,
    offsetYTop: -45,
    offsetXBottom: 0,
    offsetYBottom: 0,
    offsetXLeft: 0,
    offsetYLeft: -10,
    offsetXRight: 0,
    offsetYRight: -10,
    gapLeft: -50,
    gapRight: -50,
  },

  // Glyph vertical nudge, as a % of the glyph height. Positive = down, negative = up.
  glyphOffset: {
    hand: 5,
    small: 0,
    discardTop: -10,
    discardBottom: -5,
    discardLeft: -15,
    discardRight: -15,
    claim: 10,
  },

  // Face region of each baipai, as % of the tile box (top + height)
  face: {
    handTop: 19.4,
    handHeight: 80.6,
    smallTop: 19.4,
    smallHeight: 80.6,
    // Rotated claimed tile uses player0_pushdown_baipai (portrait), whose face
    // is the top 82.3% (green strip at the bottom).
    rotatedTop: -10,
    rotatedHeight: 82.3,
    discardTopTop: 0,
    discardTopHeight: 82.9,
    discardBottomTop: 0,
    discardBottomHeight: 82.3,
    discardLeftTop: 0,
    discardLeftHeight: 73.6,
    discardRightTop: 0,
    discardRightHeight: 73.6,
    claimTop: 14.5,
    claimHeight: 85.5,
  },

  // Extra margin around the newly drawn tile (px)
  drawn: {
    both: 10,
    left: 10,
    right: 10,
  },

  // Gap between adjacent discard tiles (px). Negative = overlap.
  discardGap: {
    top: 0,
    bottom: 0,
    left: -50,
    right: -50,
  },

  // Gap between the 12-tile rows/columns of discards (px). Negative = overlap.
  discardColumnGap: {
    top: -5,
    bottom: -5,
    left: -10,
    right: -10,
  },

  // Margin around the rotated claimed tile in a meld row (px).
  meldRotatedMargin: 0,

  // Nudge for the rotated claimed tile in a meld row (px). Negative = up/left.
  meldRotatedOffsetX: 0,
  meldRotatedOffsetY: -10,

  // Gap between melds and between the melds and the concealed hand (px).
  meldGap: 8,

  // Opponent (top/left/right) melds are rendered with the rotated hand model:
  // a horizontal hand-like row that is rotated as a whole. These are the tile
  // box size (px) and the gap between meld groups (px). top/left rotate -90deg
  // (CCW), right rotates 90deg (CW).
  opponentMeld: {
    width: 14,
    height: 22,
    groupGap: 4,
  },

  // Gap between a seat label and that seat's hand/meld cluster (px), per side.
  seatLabelGap: {
    top: 6,
    left: 10,
    right: 10,
    bottom: 6,
  },

  // Compact flower badge (one representative tile + optional xN count) used for
  // top/left/right seats. width/height = tile box, gap = tile↔count gap,
  // badgeFontSize = count text, badgeGap = space above/below the badge when it
  // is anchored in the hand column (left top, right bottom; top stays in the
  // tile row). Offsets are the per-seat nudge applied to the badge.
  flowerSide: {
    width: 18,
    height: 28,
    gap: 2,
    offsetX: -20,
    offsetY: 0,
    top: { offsetX: 0, offsetY: 0 },
    left: { offsetX: 0, offsetY: 0 },
    right: { offsetX: 0, offsetY: 0 },
    badgeGap: 2,
    badgeFontSize: 10,
    // Horizontal margin around the top seat's compact flower badge so it does
    // not sit flush against the hand/meld row.
    topGap: 8,
    // Side-seat (left/right) flower badge rotation in degrees counter-clockwise
    // (negative = CCW). Both sides share the same orientation, anchored at the
    // bottom of the seat's vertical hand column.
    rotateDeg: -90,
  },

  // Mobile bottom-seat hand scale relative to the compact mobile base tile
  // size (width/height are multiplied by this factor, then capped to fit the
  // available horizontal width by overlapping tiles when needed).
  mobileHand: {
    scale: 1.5,
  },

  // Mobile side-seat (left/right opponent) layout knobs.
  // handSize: multiplier on the current side-hand tile size (1 = current size).
  // handMargin: margin applied around that seat's vertical hand column (px).
  // handLabelGap: gap between the hand/meld cluster and the seat label (px).
  // flowerOffsetX/Y: extra nudge for that seat's compact flower badge (px).
  // top.flowerOffsetX/Y nudge the top seat's badge; top has no hand knobs.
  mobileSeatLayout: {
    top: {
      flowerOffsetX: 20,
      flowerOffsetY: 0,
    },
    left: {
      handSize: 1.25,
      handMargin: 0,
      handLabelGap: 5,
      flowerOffsetX: 0,
      flowerOffsetY: 0,
    },
    right: {
      handSize: 1.25,
      handMargin: 0,
      handLabelGap: 5,
      flowerOffsetX: 0,
      flowerOffsetY: 0,
    },
  },

  // Revealed top-seat hand at end of round: tile scale plus an extra glyph
  // rotation/offset applied on top of the consistent 180deg tile rotation.
  mobileRevealedTop: {
    tileScale: 1,
    glyphRotationDeg: 0,
    glyphOffsetX: 0,
    glyphOffsetY: -8,
  },

  // Side-player hand track tile gaps (px): active gameplay vs revealed
  // end-of-round hands.
  mobileSideSeats: {
    tileGap: 0,
    revealedTileGap: 0,
  },

  // Pull left/right discard columns toward their hand (px). Negative = closer.
  discardEdgeGap: {
    left: 0,
    right: 0,
  },

  // Action buttons (chow / pong / kong / pass / win)
  actionButton: {
    width: 72,
    height: 68,
    labelWidth: 56,
    labelHeight: 36,
  },

  // Chi select panel
  chiPanel: {
    padding: 8,
    gap: 10,
    backHeight: 40,
  },

  // Pre-game / dealing wall (angang) offset from table center (px)
  wallOffset: {
    topX: -10,
    topY: -90,
    bottomX: 20,
    bottomY: 90,
    leftX: -130,
    leftY: 0,
    rightX: 130,
    rightY: 0,
  },

  // Wall side label ("Wall for Dice ...") rotation, size and per-side nudge (px)
  wallLabel: {
    rotationDeg: -30,
    sideRotationDeg: 60,
    fontSize: 9,
    topX: -13,
    topY: -30,
    bottomX: 15,
    bottomY: 5,
    leftX: -15,
    leftY: -100,
    rightX: 20,
    rightY: -120,
  },

  // Seat label text
  seatLabel: {
    fontSize: 13,
  },

  // Discards per row before wrapping
  discardPerRow: 12,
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
  root.setProperty("--glyph-scale-discard-top", pct(t.glyph.discardTop))
  root.setProperty("--glyph-scale-discard-bottom", pct(t.glyph.discardBottom))
  root.setProperty("--glyph-scale-discard-left", pct(t.glyph.discardLeft))
  root.setProperty("--glyph-scale-discard-right", pct(t.glyph.discardRight))
  root.setProperty("--glyph-scale-claim", pct(t.glyph.claim))

  root.setProperty("--flower-glyph-top", pct(t.flower.glyphTop))
  root.setProperty("--flower-glyph-bottom", pct(t.flower.glyphBottom))
  root.setProperty("--flower-glyph-left", pct(t.flower.glyphLeft))
  root.setProperty("--flower-glyph-right", pct(t.flower.glyphRight))
  root.setProperty("--flower-offset-x-top", pct(t.flower.offsetXTop))
  root.setProperty("--flower-offset-y-top", pct(t.flower.offsetYTop))
  root.setProperty("--flower-offset-x-bottom", pct(t.flower.offsetXBottom))
  root.setProperty("--flower-offset-y-bottom", pct(t.flower.offsetYBottom))
  root.setProperty("--flower-offset-x-left", pct(t.flower.offsetXLeft))
  root.setProperty("--flower-offset-y-left", pct(t.flower.offsetYLeft))
  root.setProperty("--flower-offset-x-right", pct(t.flower.offsetXRight))
  root.setProperty("--flower-offset-y-right", pct(t.flower.offsetYRight))
  root.setProperty("--flower-gap-left", px(t.flower.gapLeft))
  root.setProperty("--flower-gap-right", px(t.flower.gapRight))

  root.setProperty("--glyph-offset-hand", pct(t.glyphOffset.hand))
  root.setProperty("--glyph-offset-small", pct(t.glyphOffset.small))
  root.setProperty("--glyph-offset-discard-top", pct(t.glyphOffset.discardTop))
  root.setProperty("--glyph-offset-discard-bottom", pct(t.glyphOffset.discardBottom))
  root.setProperty("--glyph-offset-discard-left", pct(t.glyphOffset.discardLeft))
  root.setProperty("--glyph-offset-discard-right", pct(t.glyphOffset.discardRight))
  root.setProperty("--glyph-offset-claim", pct(t.glyphOffset.claim))

  root.setProperty("--face-hand-top", pct(t.face.handTop))
  root.setProperty("--face-hand-height", pct(t.face.handHeight))
  root.setProperty("--face-small-top", pct(t.face.smallTop))
  root.setProperty("--face-small-height", pct(t.face.smallHeight))
  root.setProperty("--face-rotated-top", pct(t.face.rotatedTop))
  root.setProperty("--face-rotated-height", pct(t.face.rotatedHeight))
  root.setProperty("--face-discard-top-top", pct(t.face.discardTopTop))
  root.setProperty("--face-discard-top-height", pct(t.face.discardTopHeight))
  root.setProperty("--face-discard-bottom-top", pct(t.face.discardBottomTop))
  root.setProperty("--face-discard-bottom-height", pct(t.face.discardBottomHeight))
  root.setProperty("--face-discard-left-top", pct(t.face.discardLeftTop))
  root.setProperty("--face-discard-left-height", pct(t.face.discardLeftHeight))
  root.setProperty("--face-discard-right-top", pct(t.face.discardRightTop))
  root.setProperty("--face-discard-right-height", pct(t.face.discardRightHeight))
  root.setProperty("--face-claim-top", pct(t.face.claimTop))
  root.setProperty("--face-claim-height", pct(t.face.claimHeight))

  root.setProperty("--drawn-both", px(t.drawn.both))
  root.setProperty("--drawn-left", px(t.drawn.left))
  root.setProperty("--drawn-right", px(t.drawn.right))

  root.setProperty("--discard-gap-top", px(t.discardGap.top))
  root.setProperty("--discard-gap-bottom", px(t.discardGap.bottom))
  root.setProperty("--discard-gap-left", px(t.discardGap.left))
  root.setProperty("--discard-gap-right", px(t.discardGap.right))
  root.setProperty("--discard-column-gap-top", px(t.discardColumnGap.top))
  root.setProperty("--discard-column-gap-bottom", px(t.discardColumnGap.bottom))
  root.setProperty("--discard-column-gap-left", px(t.discardColumnGap.left))
  root.setProperty("--discard-column-gap-right", px(t.discardColumnGap.right))
  root.setProperty("--discard-edge-gap-left", px(t.discardEdgeGap.left))
  root.setProperty("--discard-edge-gap-right", px(t.discardEdgeGap.right))
  root.setProperty("--meld-rotated-margin", px(t.meldRotatedMargin))
  root.setProperty("--meld-rotated-offset-x", px(t.meldRotatedOffsetX))
  root.setProperty("--meld-rotated-offset-y", px(t.meldRotatedOffsetY))
  root.setProperty("--meld-gap", px(t.meldGap))

  root.setProperty("--opponent-meld-w", px(t.opponentMeld.width))
  root.setProperty("--opponent-meld-h", px(t.opponentMeld.height))
  root.setProperty("--opponent-meld-gap", px(t.opponentMeld.groupGap))

  root.setProperty("--seat-label-gap-top", px(t.seatLabelGap.top))
  root.setProperty("--seat-label-gap-left", px(t.seatLabelGap.left))
  root.setProperty("--seat-label-gap-right", px(t.seatLabelGap.right))
  root.setProperty("--seat-label-gap-bottom", px(t.seatLabelGap.bottom))

  root.setProperty("--flower-side-w", px(t.flowerSide.width))
  root.setProperty("--flower-side-h", px(t.flowerSide.height))
  root.setProperty("--flower-side-gap", px(t.flowerSide.gap))
  root.setProperty("--flower-side-offset-x", px(t.flowerSide.offsetX))
  root.setProperty("--flower-side-offset-y", px(t.flowerSide.offsetY))
  root.setProperty("--flower-side-top-offset-x", px(t.flowerSide.top.offsetX))
  root.setProperty("--flower-side-top-offset-y", px(t.flowerSide.top.offsetY))
  root.setProperty("--flower-side-left-offset-x", px(t.flowerSide.left.offsetX))
  root.setProperty("--flower-side-left-offset-y", px(t.flowerSide.left.offsetY))
  root.setProperty("--flower-side-right-offset-x", px(t.flowerSide.right.offsetX))
  root.setProperty("--flower-side-right-offset-y", px(t.flowerSide.right.offsetY))
  root.setProperty("--flower-side-badge-gap", px(t.flowerSide.badgeGap))
  root.setProperty("--flower-side-badge-font-size", px(t.flowerSide.badgeFontSize))
  root.setProperty("--flower-side-top-gap", px(t.flowerSide.topGap))
  root.setProperty("--flower-side-rotate", `${t.flowerSide.rotateDeg}deg`)
  root.setProperty("--mobile-hand-scale", `${t.mobileHand.scale}`)

  const mobileSeats = t.mobileSeatLayout
  root.setProperty("--mobile-top-flower-offset-x", px(mobileSeats.top.flowerOffsetX))
  root.setProperty("--mobile-top-flower-offset-y", px(mobileSeats.top.flowerOffsetY))
  for (const side of ["left", "right"] as const) {
    const seat = mobileSeats[side]
    root.setProperty(`--mobile-${side}-hand-scale`, String(seat.handSize))
    root.setProperty(`--mobile-${side}-hand-margin`, px(seat.handMargin))
    root.setProperty(`--mobile-${side}-hand-label-gap`, px(seat.handLabelGap))
    root.setProperty(`--mobile-${side}-flower-offset-x`, px(seat.flowerOffsetX))
    root.setProperty(`--mobile-${side}-flower-offset-y`, px(seat.flowerOffsetY))
  }

  root.setProperty("--mobile-revealed-top-scale", String(t.mobileRevealedTop.tileScale))
  root.setProperty("--mobile-revealed-top-glyph-rotate", `${t.mobileRevealedTop.glyphRotationDeg}deg`)
  root.setProperty("--mobile-revealed-top-glyph-x", px(t.mobileRevealedTop.glyphOffsetX))
  root.setProperty("--mobile-revealed-top-glyph-y", px(t.mobileRevealedTop.glyphOffsetY))
  root.setProperty("--mobile-side-tile-gap", px(t.mobileSideSeats.tileGap))
  root.setProperty("--mobile-side-revealed-tile-gap", px(t.mobileSideSeats.revealedTileGap))

  root.setProperty("--action-btn-w", px(t.actionButton.width))
  root.setProperty("--action-btn-h", px(t.actionButton.height))
  root.setProperty("--action-btn-label-w", px(t.actionButton.labelWidth))
  root.setProperty("--action-btn-label-h", px(t.actionButton.labelHeight))

  root.setProperty("--chi-panel-padding", px(t.chiPanel.padding))
  root.setProperty("--chi-panel-gap", px(t.chiPanel.gap))
  root.setProperty("--chi-back-h", px(t.chiPanel.backHeight))

  root.setProperty("--wall-offset-top-x", px(t.wallOffset.topX))
  root.setProperty("--wall-offset-top-y", px(t.wallOffset.topY))
  root.setProperty("--wall-offset-bottom-x", px(t.wallOffset.bottomX))
  root.setProperty("--wall-offset-bottom-y", px(t.wallOffset.bottomY))
  root.setProperty("--wall-offset-left-x", px(t.wallOffset.leftX))
  root.setProperty("--wall-offset-left-y", px(t.wallOffset.leftY))
  root.setProperty("--wall-offset-right-x", px(t.wallOffset.rightX))
  root.setProperty("--wall-offset-right-y", px(t.wallOffset.rightY))

  root.setProperty("--wall-label-rot", `${t.wallLabel.rotationDeg}deg`)
  root.setProperty("--wall-label-rot-side", `${t.wallLabel.sideRotationDeg}deg`)
  root.setProperty("--wall-label-size", px(t.wallLabel.fontSize))
  root.setProperty("--wall-label-top-x", px(t.wallLabel.topX))
  root.setProperty("--wall-label-top-y", px(t.wallLabel.topY))
  root.setProperty("--wall-label-bottom-x", px(t.wallLabel.bottomX))
  root.setProperty("--wall-label-bottom-y", px(t.wallLabel.bottomY))
  root.setProperty("--wall-label-left-x", px(t.wallLabel.leftX))
  root.setProperty("--wall-label-left-y", px(t.wallLabel.leftY))
  root.setProperty("--wall-label-right-x", px(t.wallLabel.rightX))
  root.setProperty("--wall-label-right-y", px(t.wallLabel.rightY))

  root.setProperty("--seat-label-size", px(t.seatLabel.fontSize))
}
