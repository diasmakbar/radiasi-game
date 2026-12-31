// Mobile-only visual tuning. Shared/desktop values live in ./tuning.
// Every value is applied as a CSS custom property on :root; mobile.css consumes
// them with var(--m-*, fallback) fallbacks so the sheet stays readable.

export const MOBILE_TUNING = {
  // Moved from the shared tuning object (mobile-only behavior).
  handScale: 1.5,
  seatLayout: {
    top: { flowerOffsetX: 20, flowerOffsetY: 0 },
    left: { handSize: 1.25, handMargin: 0, handLabelGap: 5, flowerOffsetX: 0, flowerOffsetY: 0 },
    right: { handSize: 1.25, handMargin: 0, handLabelGap: 5, flowerOffsetX: 0, flowerOffsetY: 0 },
  },
  revealedTop: { tileScale: 1, glyphRotationDeg: 0, glyphOffsetX: 0, glyphOffsetY: -8 },
  sideSeats: { tileGap: 0, revealedTileGap: 0 },

  // Colors and surface textures.
  colors: {
    text: "#f3efe2",
    muted: "#c9d6c6",
    onDark: "#ffffff",
    shellBg: "#1c3a2a",
    shellImage: "/tiles/game_bg.png",
    barBg: "rgba(12, 26, 18, 0.72)",
    seatBg: "rgba(12, 26, 18, 0.55)",
    fsBg: "rgba(12, 26, 18, 0.72)",
    fsBorder: "rgba(255, 255, 255, 0.35)",
    ghostBorder: "rgba(255, 255, 255, 0.5)",
    activeOutline: "#f3efe2",
  },

  // Top bar / fullscreen.
  topBar: {
    fsSize: 32,
    fsInset: 4,
    fsRadius: 7,
    fsFontSize: 14,
    fsBorderWidth: 1,
    barPaddingY: 3,
    barPaddingLeft: 8,
    barPaddingRight: 40,
    barGap: 4,
    barFontSize: 11,
    barLineHeight: 1.15,
    barButtonHeight: 30,
    barButtonPaddingX: 6,
    barButtonFontSize: 11,
    barButtonLineHeight: 1.1,
    barButtonGap: 3,
    wallStatusFontSize: 10,
    wallStatusLineHeight: 1.1,
    wallStatusPaddingX: 6,
    wallStatusPaddingY: 1,
    wallStatusRadius: 5,
  },

  // Table / seat geometry.
  layout: {
    tableGap: 6,
    tablePaddingX: 8,
    tablePaddingY: 6,
    opponentGap: 2,
    opponentMaxWidth: 32,
    sideMaxWidth: 26,
    sidePaddingX: 10,
    centerWallSplit: 1,
    centerDiscardSplit: 3,
    wallScale: 0.25,
    pregameGap: 6,
    pregameReadyMinHeight: 44,
    pregameReadyPaddingY: 8,
    pregameReadyPaddingX: 18,
    claimZIndex: 6,
    claimWidth: [32, 9, 48],
    claimHeight: [49, 14, 73],
  },

  seats: {
    gap: 4,
    paddingX: 6,
    paddingY: 2,
    radius: 6,
    fontSize: 11,
    activeOutlineWidth: 2,
    dotSize: 8,
    windFontSize: 10,
    vertical: {
      fontSize: 12,
      lineHeight: 1.2,
      gap: 4,
      paddingX: 8,
      paddingY: 4,
      marginY: 6,
      textMarginY: 2,
    },
  },

  misc: {
    opTilesGap: 4,
    opHandGap: 0,
    sideInnerGap: 0,
    handRowGap: 6,
    flowerCountGap: 2,
    flowerCountFontSize: 10,
    flowerCountColor: "#f3efe2",
    countTileWidth: [12, 2, 18],
    countTileHeight: [18, 3, 26],
    seatsRowGap: 6,
  },

  hands: {
    // Concealed/revealed opponent tile boxes (min, vw, max).
    baseWidth: [14, 2.5, 26],
    baseHeight: [21, 4, 40],
    sideWidth: [20, 3.6, 32],
    sideHeight: [12, 2.2, 20],
    revealedWidth: [22, 3.6, 32],
    revealedHeight: [14, 2.1, 20],
    topWidth: [12, 2.5, 24],
    topHeight: [19, 3.8, 34],
    topRevealedWidth: [14, 2.4, 20],
    topRevealedHeight: [22, 3.8, 31],
    // Bottom hand tiles.
    width: [24, 4.8, 40],
    height: [38, 7.4, 62],
    maxWidth: 60,
    smallWidth: [18, 3.4, 26],
    smallHeight: [28, 5.2, 40],
    // Short-landscape overrides.
    short: {
      maxHeight: 560,
      handWidth: 45,
      handHeight: 69,
      actionWidth: 48,
      actionHeight: 44,
      seatFontSize: 10,
    },
  },

  discards: {
    perRow: 15,
    rowGap: 2,
    columnGap: 1,
    paddingY: 2,
    tileWidth: 24,
    tileScale: 0.75,
    aspectWidth: 24,
    aspectHeight: 38,
    badgeSize: 12,
    badgeOffset: 2,
    badgeFontSize: 8,
    badgeLineHeight: 12,
    badgeWeight: 700,
  },

  actions: {
    gap: 6,
    minHeight: 48,
    padding: 4,
    zIndex: 5,
    readyMinHeight: 0,
    readyPaddingY: 2,
    readyButtonHeight: 25,
    readyButtonPaddingY: 3,
    readyButtonPaddingX: 8,
    readyButtonFontSize: 11,
    readyGap: 6,
    actionWidth: [52, 10, 68],
    actionHeight: [12, 2, 14],
    buttonMinHeight: 44,
    buttonPaddingY: 8,
    buttonPaddingX: 14,
    chiOption: 44,
    chiPanelGap: 6,
  },

  resultModal: {
    gap: 10,
    maxHeightVh: 40,
    marginTop: 10,
    paddingTop: 10,
    playerGap: 4,
    titleFontSize: 14,
    tileWidth: 22,
    tileHeight: 34,
  },

  card: { padding: 18, maxWidth: 420, radius: 10, borderWidth: 1 },
  hint: { fontSize: 11 },

  responsive: {
    maxHeight: 560,
    cardPadding: 12,
    titleFontSize: 20,
    subtitleMarginBottom: 10,
    subtitleFontSize: 12,
    fieldMarginBottom: 8,
    fieldPaddingY: 8,
    fieldPaddingX: 10,
    buttonPaddingY: 8,
    buttonPaddingX: 12,
    dividerMargin: 10,
  },

  portraitGate: { gap: 10, padding: 24, titleFontSize: 20, bodyFontSize: 13 },
}

const clamp = (v: number[]) => `clamp(${v[0]}px, ${v[1]}vw, ${v[2]}px)`
const px = (n: number) => `${n}px`

export function applyMobileTuning() {
  const t = MOBILE_TUNING
  const root = document.documentElement.style
  const set = (name: string, value: string) => root.setProperty(name, value)

  // Moved from tuning.ts.
  set("--mobile-hand-scale", String(t.handScale))
  set("--mobile-top-flower-offset-x", px(t.seatLayout.top.flowerOffsetX))
  set("--mobile-top-flower-offset-y", px(t.seatLayout.top.flowerOffsetY))
  for (const side of ["left", "right"] as const) {
    const s = t.seatLayout[side]
    set(`--mobile-${side}-hand-scale`, String(s.handSize))
    set(`--mobile-${side}-hand-margin`, px(s.handMargin))
    set(`--mobile-${side}-hand-label-gap`, px(s.handLabelGap))
    set(`--mobile-${side}-flower-offset-x`, px(s.flowerOffsetX))
    set(`--mobile-${side}-flower-offset-y`, px(s.flowerOffsetY))
  }
  set("--mobile-revealed-top-scale", String(t.revealedTop.tileScale))
  set("--mobile-revealed-top-glyph-rotate", `${t.revealedTop.glyphRotationDeg}deg`)
  set("--mobile-revealed-top-glyph-x", px(t.revealedTop.glyphOffsetX))
  set("--mobile-revealed-top-glyph-y", px(t.revealedTop.glyphOffsetY))
  set("--mobile-side-tile-gap", px(t.sideSeats.tileGap))
  set("--mobile-side-revealed-tile-gap", px(t.sideSeats.revealedTileGap))

  // Colors / surfaces.
  set("--m-text", t.colors.text)
  set("--m-muted", t.colors.muted)
  set("--m-on-dark", t.colors.onDark)
  set("--m-shell-bg", t.colors.shellBg)
  set("--m-shell-image", `url("${t.colors.shellImage}")`)
  set("--m-bar-bg", t.colors.barBg)
  set("--m-seat-bg", t.colors.seatBg)
  set("--m-fs-bg", t.colors.fsBg)
  set("--m-fs-border", t.colors.fsBorder)
  set("--m-ghost-border", t.colors.ghostBorder)
  set("--m-active-outline", t.colors.activeOutline)

  // Top bar.
  set("--m-fs-size", px(t.topBar.fsSize))
  set("--m-fs-inset", px(t.topBar.fsInset))
  set("--m-fs-radius", px(t.topBar.fsRadius))
  set("--m-fs-font-size", px(t.topBar.fsFontSize))
  set("--m-fs-border-width", px(t.topBar.fsBorderWidth))
  set("--m-bar-padding-y", px(t.topBar.barPaddingY))
  set("--m-bar-padding-x", px(t.topBar.barPaddingLeft))
  set("--m-bar-padding-right", px(t.topBar.barPaddingRight))
  set("--m-bar-gap", px(t.topBar.barGap))
  set("--m-bar-font-size", px(t.topBar.barFontSize))
  set("--m-bar-line-height", String(t.topBar.barLineHeight))
  set("--m-bar-button-height", px(t.topBar.barButtonHeight))
  set("--m-bar-button-padding-x", px(t.topBar.barButtonPaddingX))
  set("--m-bar-button-font-size", px(t.topBar.barButtonFontSize))
  set("--m-bar-button-line-height", String(t.topBar.barButtonLineHeight))
  set("--m-bar-button-gap", px(t.topBar.barButtonGap))
  set("--m-wall-status-font-size", px(t.topBar.wallStatusFontSize))
  set("--m-wall-status-line-height", String(t.topBar.wallStatusLineHeight))
  set("--m-wall-status-padding-x", px(t.topBar.wallStatusPaddingX))
  set("--m-wall-status-padding-y", px(t.topBar.wallStatusPaddingY))
  set("--m-wall-status-radius", px(t.topBar.wallStatusRadius))

  // Table / seat geometry.
  set("--m-table-gap", px(t.layout.tableGap))
  set("--m-table-padding-x", px(t.layout.tablePaddingX))
  set("--m-table-padding-y", px(t.layout.tablePaddingY))
  set("--m-opponent-gap", px(t.layout.opponentGap))
  set("--m-opponent-max-width", `${t.layout.opponentMaxWidth}%`)
  set("--m-side-max-width", `${t.layout.sideMaxWidth}%`)
  set("--m-side-padding-x", px(t.layout.sidePaddingX))
  set("--m-center-wall-split", String(t.layout.centerWallSplit))
  set("--m-center-discard-split", String(t.layout.centerDiscardSplit))
  set("--m-center-columns", `minmax(0, 1fr) minmax(0, ${t.layout.centerDiscardSplit}fr)`)
  set("--m-wall-scale", String(t.layout.wallScale))
  set("--m-claim-z-index", String(t.layout.claimZIndex))
  set("--m-pregame-gap", px(t.layout.pregameGap))
  set("--m-pregame-ready-min-height", px(t.layout.pregameReadyMinHeight))
  set("--m-pregame-ready-padding-y", px(t.layout.pregameReadyPaddingY))
  set("--m-pregame-ready-padding-x", px(t.layout.pregameReadyPaddingX))
  set("--m-claim-width", clamp(t.layout.claimWidth))
  set("--m-claim-height", clamp(t.layout.claimHeight))

  // Seats.
  set("--m-seat-gap", px(t.seats.gap))
  set("--m-seat-padding-x", px(t.seats.paddingX))
  set("--m-seat-padding-y", px(t.seats.paddingY))
  set("--m-seat-radius", px(t.seats.radius))
  set("--m-seat-font-size", px(t.seats.fontSize))
  set("--m-seat-outline-width", px(t.seats.activeOutlineWidth))
  set("--m-seat-dot-size", px(t.seats.dotSize))
  set("--m-seat-wind-font-size", px(t.seats.windFontSize))
  set("--m-seat-vertical-font-size", px(t.seats.vertical.fontSize))
  set("--m-seat-vertical-line-height", String(t.seats.vertical.lineHeight))
  set("--m-seat-vertical-gap", px(t.seats.vertical.gap))
  set("--m-seat-vertical-padding-x", px(t.seats.vertical.paddingX))
  set("--m-seat-vertical-padding-y", px(t.seats.vertical.paddingY))
  set("--m-seat-vertical-margin-y", px(t.seats.vertical.marginY))
  set("--m-seat-vertical-text-margin-y", px(t.seats.vertical.textMarginY))
  set("--m-op-tiles-gap", px(t.misc.opTilesGap))
  set("--m-op-hand-gap", px(t.misc.opHandGap))
  set("--m-side-inner-gap", px(t.misc.sideInnerGap))
  set("--m-hand-row-gap", px(t.misc.handRowGap))
  set("--m-flower-count-gap", px(t.misc.flowerCountGap))
  set("--m-flower-count-font-size", px(t.misc.flowerCountFontSize))
  set("--m-flower-count-color", t.misc.flowerCountColor)
  set("--m-count-tile-w", clamp(t.misc.countTileWidth))
  set("--m-count-tile-h", clamp(t.misc.countTileHeight))
  set("--m-seats-row-gap", px(t.misc.seatsRowGap))

  // Opponent/bottom hand tile boxes.
  set("--m-base-tile-w", clamp(t.hands.baseWidth))
  set("--m-base-tile-h", clamp(t.hands.baseHeight))
  set("--m-side-tile-w", clamp(t.hands.sideWidth))
  set("--m-side-tile-h", clamp(t.hands.sideHeight))
  set("--m-revealed-side-tile-w", clamp(t.hands.revealedWidth))
  set("--m-revealed-side-tile-h", clamp(t.hands.revealedHeight))
  set("--m-top-tile-w", clamp(t.hands.topWidth))
  set("--m-top-tile-h", clamp(t.hands.topHeight))
  set("--m-top-revealed-tile-w", clamp(t.hands.topRevealedWidth))
  set("--m-top-revealed-tile-h", clamp(t.hands.topRevealedHeight))
  set("--m-hand-tile-w", clamp(t.hands.width))
  set("--m-hand-tile-h", clamp(t.hands.height))
  set("--m-hand-max-w", px(t.hands.maxWidth))
  set("--m-small-tile-w", clamp(t.hands.smallWidth))
  set("--m-small-tile-h", clamp(t.hands.smallHeight))
  set("--m-short-max-height", String(t.hands.short.maxHeight))
  set("--m-short-hand-w", px(t.hands.short.handWidth))
  set("--m-short-hand-h", px(t.hands.short.handHeight))
  set("--m-short-action-w", px(t.hands.short.actionWidth))
  set("--m-short-action-h", px(t.hands.short.actionHeight))
  set("--m-short-seat-font-size", px(t.hands.short.seatFontSize))

  // Discards.
  set("--m-discard-per-row", String(t.discards.perRow))
  set("--m-discard-row-gap", px(t.discards.rowGap))
  set("--m-discard-column-gap", px(t.discards.columnGap))
  set("--m-discard-padding-y", px(t.discards.paddingY))
  set("--m-discard-base-w", px(t.discards.tileWidth))
  set("--m-discard-scale", String(t.discards.tileScale))
  set("--m-discard-aspect-w", String(t.discards.aspectWidth))
  set("--m-discard-aspect-h", String(t.discards.aspectHeight))
  set("--m-discard-badge-size", px(t.discards.badgeSize))
  set("--m-discard-badge-offset", px(t.discards.badgeOffset))
  set("--m-discard-badge-font-size", px(t.discards.badgeFontSize))
  set("--m-discard-badge-line-height", px(t.discards.badgeLineHeight))
  set("--m-discard-badge-weight", String(t.discards.badgeWeight))

  // Actions / claim / ready row.
  set("--m-actions-gap", px(t.actions.gap))
  set("--m-actions-min-height", px(t.actions.minHeight))
  set("--m-actions-padding", px(t.actions.padding))
  set("--m-actions-z-index", String(t.actions.zIndex))
  set("--m-ready-min-height", px(t.actions.readyMinHeight))
  set("--m-ready-padding-y", px(t.actions.readyPaddingY))
  set("--m-ready-button-height", px(t.actions.readyButtonHeight))
  set("--m-ready-button-padding-y", px(t.actions.readyButtonPaddingY))
  set("--m-ready-button-padding-x", px(t.actions.readyButtonPaddingX))
  set("--m-ready-button-font-size", px(t.actions.readyButtonFontSize))
  set("--m-ready-gap", px(t.actions.readyGap))
  set("--m-action-w", clamp(t.actions.actionWidth))
  set("--m-action-h", clamp(t.actions.actionHeight))
  set("--m-action-btn-min-height", px(t.actions.buttonMinHeight))
  set("--m-action-btn-padding-y", px(t.actions.buttonPaddingY))
  set("--m-action-btn-padding-x", px(t.actions.buttonPaddingX))
  set("--m-chi-option", px(t.actions.chiOption))
  set("--m-chi-panel-gap", px(t.actions.chiPanelGap))

  // Results modal / portrait gate.
  set("--m-result-modal-gap", px(t.resultModal.gap))
  set("--m-result-modal-max-height-vh", `${t.resultModal.maxHeightVh}vh`)
  set("--m-result-modal-margin-top", px(t.resultModal.marginTop))
  set("--m-result-modal-padding-top", px(t.resultModal.paddingTop))
  set("--m-result-player-gap", px(t.resultModal.playerGap))
  set("--m-result-title-font-size", px(t.resultModal.titleFontSize))
  set("--m-result-tile-w", px(t.resultModal.tileWidth))
  set("--m-result-tile-h", px(t.resultModal.tileHeight))
  set("--m-gate-gap", px(t.portraitGate.gap))
  set("--m-gate-padding", px(t.portraitGate.padding))
  set("--m-gate-title-font-size", px(t.portraitGate.titleFontSize))
  set("--m-gate-body-font-size", px(t.portraitGate.bodyFontSize))

  // Card / hint / short-landscape overrides.
  set("--m-card-padding", px(t.card.padding))
  set("--m-card-max-width", `${t.card.maxWidth}px`)
  set("--m-card-radius", px(t.card.radius))
  set("--m-card-border-width", px(t.card.borderWidth))
  set("--m-hint-font-size", px(t.hint.fontSize))
  set("--m-short-max-height", `${t.responsive.maxHeight}px`)
  set("--m-short-card-padding", px(t.responsive.cardPadding))
  set("--m-short-title-font-size", px(t.responsive.titleFontSize))
  set("--m-short-subtitle-margin-bottom", px(t.responsive.subtitleMarginBottom))
  set("--m-short-subtitle-font-size", px(t.responsive.subtitleFontSize))
  set("--m-short-field-margin-bottom", px(t.responsive.fieldMarginBottom))
  set("--m-short-field-padding-y", px(t.responsive.fieldPaddingY))
  set("--m-short-field-padding-x", px(t.responsive.fieldPaddingX))
  set("--m-short-button-padding-y", px(t.responsive.buttonPaddingY))
  set("--m-short-button-padding-x", px(t.responsive.buttonPaddingX))
  set("--m-short-divider-margin", px(t.responsive.dividerMargin))
}