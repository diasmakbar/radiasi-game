import { useState } from "react"
import type { ReactNode } from "react"
import { TileFace, TileBack, DiscardRow, ActionButton, MeldRow } from "../components/Tile"
import HelpModal from "../components/HelpModal"
import type { Tile } from "../lib/tiles"
import { tileName } from "../lib/tiles"

function Item({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="gallery-item">
      <div className="gallery-stage">{children}</div>
      <div className="gallery-name">{name}</div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="gallery-section">
      <h2>{title}</h2>
      <div className="gallery-grid">{children}</div>
    </section>
  )
}

const HAND: Tile[] = [1, 2, 3, 11, 12, 13, 21, 22, 23, 30, 31, 34, 35]
const DISCARDS: Tile[] = [4, 5, 6, 14, 15, 16, 24, 25, 26, 32, 33, 36, 7, 8]
const FLOWERS: Tile[] = [41, 42, 43, 44, 45, 46, 47, 48]

// A visual question: each option is a rendered scenario the user can pick.
function Question({
  id,
  title,
  options,
}: {
  id: string
  title: string
  options: { label: string; render: ReactNode }[]
}) {
  const [picked, setPicked] = useState<string | null>(null)
  return (
    <section className="gallery-section">
      <h2>
        Q{id}. {title}
      </h2>
      <div className="gallery-grid">
        {options.map((o) => (
          <button
            key={o.label}
            className={`gallery-item gallery-option${picked === o.label ? " picked" : ""}`}
            onClick={() => setPicked(o.label)}
          >
            <div className="gallery-stage">{o.render}</div>
            <div className="gallery-name">
              {picked === o.label ? "✓ " : ""}
              {o.label}
            </div>
          </button>
        ))}
      </div>
      {picked && <p className="muted">Picked: {picked}</p>}
    </section>
  )
}

export default function Gallery() {
  const [help, setHelp] = useState(false)

  return (
    <div className="gallery-page">
      <header className="gallery-header">
        <h1>Mahjong visual gallery</h1>
        <p className="muted">Every visual rendered in the room, one per card, with its name.</p>
      </header>

      <Question
        id="1"
        title="Round finished: left/right revealed hand (chosen: A, rotated column)"
        options={[
          {
            label: "A. Rotated column (same orientation as their discards) ✓",
            render: (
              <div className="hand-backs vertical">
                {HAND.slice(0, 8).map((t, i) => (
                  <TileFace key={i} tile={t} size="small" rotated="cw" />
                ))}
              </div>
            ),
          },
          {
            label: "B. Upright column (tiles not rotated)",
            render: (
              <div className="hand-backs vertical">
                {HAND.slice(0, 8).map((t, i) => (
                  <TileFace key={i} tile={t} size="small" />
                ))}
              </div>
            ),
          },
        ]}
      />

      <Question
        id="2"
        title="Claimed meld tile: baipai (chosen: B, player0_pushdown_baipai, portrait)"
        options={[
          {
            label: "A. leftright_pushdown_baipai.png (landscape)",
            render: (
              <div className="meld-row">
                <TileFace tile={1} size="small" />
                <TileFace tile={2} size="small" />
                <TileFace tile={3} size="small" rotated="cw" rotatedBody="/tiles/leftright_pushdown_baipai.png" />
              </div>
            ),
          },
          {
            label: "B. player0_pushdown_baipai.png (portrait) ✓",
            render: (
              <div className="meld-row">
                <TileFace tile={1} size="small" />
                <TileFace tile={2} size="small" />
                <TileFace
                  tile={3}
                  size="small"
                  rotated="cw"
                  rotatedBody="/tiles/player0_pushdown_baipai.png"
                  rotatedFace={{ top: "0%", height: "82.3%" }}
                />
              </div>
            ),
          },
        ]}
      />

      <Question
        id="3"
        title="Left/right discard gap (chosen: A, between the 6-tile columns)"
        options={[
          {
            label: "A. Between the 6-tile columns (rows) ✓",
            render: (
              <div className="discard-row left">
                <div className="discard-line">
                  {DISCARDS.slice(0, 6).map((t, i) => (
                    <TileFace key={i} tile={t} size="discard" seat="left" kind="discard" />
                  ))}
                </div>
                <div className="discard-line">
                  {DISCARDS.slice(6, 12).map((t, i) => (
                    <TileFace key={i} tile={t} size="discard" seat="left" kind="discard" />
                  ))}
                </div>
              </div>
            ),
          },
          {
            label: "B. Between the discard column and the player name",
            render: (
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <div className="discard-row left">
                  <div className="discard-line">
                    {DISCARDS.slice(0, 6).map((t, i) => (
                      <TileFace key={i} tile={t} size="discard" seat="left" kind="discard" />
                    ))}
                  </div>
                </div>
                <div className="seat-label rotate-cw">
                  <span>Bot 3 (bot)</span>
                  <span className="muted">West · 0</span>
                </div>
              </div>
            ),
          },
        ]}
      />

      <Section title="Table bar">
        <Item name="table-bar (room, game, wind, menu buttons)">
          <div className="table-bar" style={{ width: 520 }}>
            <div>
              <strong>Room 123456</strong>
              <span className="muted"> · Game 1/16 · East wind</span>
            </div>
            <div className="table-bar-actions">
              <button className="btn ghost">Situation</button>
              <button className="btn ghost">Analyse</button>
              <button className="btn ghost">Visible</button>
              <button className="btn ghost">Help</button>
            </div>
          </div>
        </Item>
      </Section>

      <Section title="Seat labels">
        <Item name="seat-label (human, wind, score, Kick)">
          <div className="seat-label">
            <span>Alice</span>
            <span className="muted">East · 12</span>
            <button className="btn ghost kick-btn">Kick</button>
          </div>
        </Item>
        <Item name="seat-label (bot)">
          <div className="seat-label">
            <span>Bot 1 (bot)</span>
            <span className="muted">South · 0</span>
          </div>
        </Item>
        <Item name="seat-label active (current turn, bold)">
          <div className="seat-label active">
            <span>Alice</span>
            <span className="muted">East · 12</span>
          </div>
        </Item>
      </Section>

      <Section title="Tile backs">
        <Item name="tile-back top (duimian_hand)">
          <TileBack side="top" />
        </Item>
        <Item name="tile-back left (left_hand)">
          <TileBack side="left" />
        </Item>
        <Item name="tile-back right (right_hand)">
          <TileBack side="right" />
        </Item>
      </Section>

      <Section title="Hand tiles (player 0)">
        <Item name="hand tile (normal)">
          <TileFace tile={1} />
        </Item>
        <Item name="hand tile (selected)">
          <TileFace tile={1} selected />
        </Item>
        <Item name="hand tile (drawn, both edges)">
          <TileFace tile={1} drawn drawnEdge="both" />
        </Item>
        <Item name="hand tile (drawn, left edge)">
          <TileFace tile={1} drawn drawnEdge="left" />
        </Item>
        <Item name="hand tile (drawn, right edge)">
          <TileFace tile={1} drawn drawnEdge="right" />
        </Item>
        <Item name="hand tile (disabled)">
          <TileFace tile={1} disabled />
        </Item>
        <Item name="hand tile (flower, with baipai)">
          <TileFace tile={41} />
        </Item>
      </Section>

      <Section title="Tile sizes">
        <Item name="size small (meld / flower / visible)">
          <TileFace tile={11} size="small" />
        </Item>
        <Item name="size discard (bottom)">
          <TileFace tile={11} size="discard" seat="bottom" kind="discard" />
        </Item>
        <Item name="size discard (top)">
          <TileFace tile={11} size="discard" seat="top" kind="discard" />
        </Item>
        <Item name="size discard (left)">
          <TileFace tile={11} size="discard" seat="left" kind="discard" />
        </Item>
        <Item name="size discard (right)">
          <TileFace tile={11} size="discard" seat="right" kind="discard" />
        </Item>
        <Item name="size claim (center big)">
          <TileFace tile={11} size="claim" seat="claim" kind="claim" />
        </Item>
      </Section>

      <Section title="Discard rows">
        <Item name="discard-row top (wraps at 6)">
          <DiscardRow tiles={DISCARDS} side="top" />
        </Item>
        <Item name="discard-row bottom (wraps at 6)">
          <DiscardRow tiles={DISCARDS} side="bottom" />
        </Item>
        <Item name="discard-row left (pre-rotated)">
          <DiscardRow tiles={DISCARDS} side="left" />
        </Item>
        <Item name="discard-row right (pre-rotated)">
          <DiscardRow tiles={DISCARDS} side="right" />
        </Item>
      </Section>

      <Section title="Center area">
        <Item name="center-wall (no claim)">
          <div className="center-tile">
            <span className="center-wall">Wall 42</span>
            <img className="center-angang" src="/tiles/left_right_angang.png" alt="" aria-hidden="true" />
          </div>
        </Item>
        <Item name="center-tile (claim prompt)">
          <div className="center-tile">
            <TileFace tile={11} size="claim" seat="claim" kind="claim" />
          </div>
        </Item>
      </Section>

      <Section title="Action buttons (cpgh_back background)">
        <Item name="Chow">
          <ActionButton src="/tiles/chow_up_0.png" alt="Chow" onClick={() => {}} />
        </Item>
        <Item name="Pong">
          <ActionButton src="/tiles/pung_up_0.png" alt="Pong" onClick={() => {}} />
        </Item>
        <Item name="Kong">
          <ActionButton src="/tiles/kong_up_0.png" alt="Kong" onClick={() => {}} />
        </Item>
        <Item name="Pass">
          <ActionButton src="/tiles/pass_up_0.png" alt="Pass" onClick={() => {}} />
        </Item>
        <Item name="Win">
          <ActionButton src="/tiles/win_up_0.png" alt="Win" onClick={() => {}} />
        </Item>
        <Item name="Self drawn">
          <ActionButton src="/tiles/self_drawn_up_0.png" alt="Self drawn" onClick={() => {}} />
        </Item>
        <Item name="Discard button">
          <button className="btn">Discard</button>
        </Item>
        <Item name="Draw button">
          <button className="btn secondary">Draw</button>
        </Item>
      </Section>

      <Section title="Chi select panel">
        <Item name="chi-panel (multiple chow options, back lit)">
          <div className="chi-panel">
            <div className="chi-panel-options">
              <button className="chi-option">
                <TileFace tile={1} size="small" seat="bottom" kind="hand" />
                <TileFace tile={2} size="small" seat="bottom" kind="hand" />
                <TileFace tile={3} size="small" seat="bottom" kind="hand" />
              </button>
              <button className="chi-option">
                <TileFace tile={2} size="small" seat="bottom" kind="hand" />
                <TileFace tile={3} size="small" seat="bottom" kind="hand" />
                <TileFace tile={4} size="small" seat="bottom" kind="hand" />
              </button>
            </div>
            <button className="chi-back">
              <img src="/tiles/chi_pannel_back_up0.png" alt="Back" />
            </button>
          </div>
        </Item>
      </Section>

      <Section title="Melds and flowers">
        <Item name="meld-row (claimed chow, pong, kong with rotated tile)">
          <div className="meld-row">
            <TileFace tile={1} size="small" />
            <TileFace tile={2} size="small" />
            <TileFace tile={3} size="small" rotated="cw" rotatedBody="/tiles/leftright_pushdown_baipai.png" />
            <TileFace tile={11} size="small" />
            <TileFace tile={11} size="small" />
            <TileFace tile={11} size="small" rotated="cw" rotatedBody="/tiles/leftright_pushdown_baipai.png" />
            <TileFace tile={21} size="small" />
            <TileFace tile={21} size="small" />
            <TileFace tile={21} size="small" />
            <TileFace tile={21} size="small" rotated="cw" rotatedBody="/tiles/leftright_pushdown_baipai.png" />
          </div>
        </Item>
        <Item name="meld-row side seat (portrait baipai)">
          <div className="meld-row">
            <TileFace tile={1} size="small" />
            <TileFace tile={2} size="small" />
            <TileFace tile={3} size="small" rotated="cw" rotatedBody="/tiles/player0_pushdown_baipai.png" />
          </div>
        </Item>
        <Item name="meld-row (concealed, no rotated tile)">
          <div className="meld-row">
            <TileFace tile={4} size="small" />
            <TileFace tile={5} size="small" />
            <TileFace tile={6} size="small" />
          </div>
        </Item>
        <Item name="meld-row hand size (player0, inline left of hand)">
          <div className="hand-row">
            <MeldRow
              melds={[
                { type: "pung", tiles: [34, 34, 34], concealed: true },
                { type: "chow", tiles: [4, 5, 6], concealed: false, claimedTile: 6 },
              ]}
              size="hand"
            />
            {HAND.slice(0, 7).map((t, i) => (
              <TileFace key={i} tile={t} />
            ))}
          </div>
        </Item>
        <Item name="meld-row (flowers)">
          <div className="meld-row">
            {FLOWERS.map((t) => (
              <TileFace key={t} tile={t} size="small" />
            ))}
          </div>
        </Item>
      </Section>

      <Section title="Table hints">
        <Item name="table-hint (waiting for)">
          <p className="muted table-hint">Waiting for: 4 Character, 7 Dot</p>
        </Item>
        <Item name="table-hint (hand score)">
          <p className="muted table-hint">Hand score: 12 fan</p>
        </Item>
        <Item name="table-hint (needs min fan)">
          <p className="muted table-hint">Hand score: 4 fan (needs 8)</p>
        </Item>
        <Item name="table-hint (waiting for player)">
          <span className="muted">Waiting for Bot 1...</span>
        </Item>
      </Section>

      <Section title="Modals">
        <Item name="Round complete modal (collapsed)">
          <div className="modal" style={{ maxWidth: 300 }}>
            <h2>Round complete</h2>
            <ul className="fan-list">
              <li className="result-row">
                <button className="result-head">
                  <span>Alice</span>
                  <span>24</span>
                </button>
              </li>
              <li className="result-row">
                <button className="result-head" disabled>
                  <span>Bot 1</span>
                  <span>-8</span>
                </button>
              </li>
            </ul>
            <button className="btn" style={{ marginTop: 12 }}>
              Next game
            </button>
          </div>
        </Item>
        <Item name="Round complete modal (winner expanded)">
          <div className="modal" style={{ maxWidth: 300 }}>
            <h2>Round complete</h2>
            <ul className="fan-list">
              <li className="result-row">
                <button className="result-head">
                  <span>Alice</span>
                  <span>24</span>
                </button>
                <div className="result-detail">
                  <div className="meld-row">
                    {HAND.map((t, i) => (
                      <TileFace key={i} tile={t} size="small" />
                    ))}
                  </div>
                  <ul className="fan-list">
                    <li>
                      <span>All Chows</span>
                      <span>2</span>
                    </li>
                    <li>
                      <span>One Voided Suit</span>
                      <span>1</span>
                    </li>
                    <li className="fan-total">
                      <span>Total</span>
                      <span>3</span>
                    </li>
                  </ul>
                </div>
              </li>
              <li className="result-row">
                <button className="result-head" disabled>
                  <span>Bot 1</span>
                  <span>-8</span>
                </button>
              </li>
            </ul>
            <button className="btn" style={{ marginTop: 12 }}>
              Next game
            </button>
          </div>
        </Item>
        <Item name="Situation modal">
          <div className="modal" style={{ maxWidth: 300 }}>
            <h2>Situation</h2>
            <ul className="fan-list">
              <li>
                <span>Alice</span>
                <span>24 · 13 tiles · 0 melds</span>
              </li>
              <li>
                <span>Bot 1</span>
                <span>-8 · 10 tiles · 1 melds</span>
              </li>
            </ul>
            <p className="muted">Wall tiles left: 42</p>
          </div>
        </Item>
        <Item name="Analyse modal">
          <div className="modal" style={{ maxWidth: 300 }}>
            <h2>Analyse</h2>
            <p className="muted">Your hand: {HAND.map(tileName).join(", ")}</p>
            <p className="muted">Waiting for: 4 Character, 7 Dot</p>
            <p className="muted">Fan total: 12</p>
            <ul className="fan-list">
              <li>
                <span>All Chows</span>
                <span>2</span>
              </li>
              <li>
                <span>One Voided Suit</span>
                <span>1</span>
              </li>
            </ul>
          </div>
        </Item>
        <Item name="Visible tiles modal">
          <div className="modal" style={{ maxWidth: 300 }}>
            <h2>Visible tiles</h2>
            <div className="meld-row">
              {DISCARDS.map((t, i) => (
                <TileFace key={i} tile={t} size="small" />
              ))}
            </div>
          </div>
        </Item>
        <Item name="Help modal">
          <button className="btn" onClick={() => setHelp(true)}>
            Open Help modal
          </button>
        </Item>
      </Section>

      <Section title="Room states">
        <Item name="Room not found card">
          <div className="card" style={{ maxWidth: 300 }}>
            <h1 className="title">Room not found</h1>
            <p className="subtitle">Room not found.</p>
            <button className="btn">Back to lobby</button>
          </div>
        </Item>
        <Item name="Loading room card">
          <div className="card" style={{ maxWidth: 300 }}>
            <p className="muted">Loading room...</p>
          </div>
        </Item>
      </Section>

      <Section title="Waiting room">
        <Item name="waiting card (host)">
          <div className="card" style={{ maxWidth: 320 }}>
            <h1 className="title">Room 123456</h1>
            <p className="subtitle">Waiting for players. Empty seats become bots when the host starts.</p>
            <ul className="fan-list">
              <li>
                <span>Alice</span>
                <span className="muted">seat 1</span>
              </li>
            </ul>
            <hr className="divider" />
            <button className="btn">Start game</button>
            <button className="btn ghost" style={{ marginTop: 8 }}>
              How to play
            </button>
          </div>
        </Item>
        <Item name="waiting card (guest)">
          <div className="card" style={{ maxWidth: 320 }}>
            <h1 className="title">Room 123456</h1>
            <p className="subtitle">Waiting for players. Empty seats become bots when the host starts.</p>
            <ul className="fan-list">
              <li>
                <span>Alice</span>
                <span className="muted">seat 1</span>
              </li>
            </ul>
            <hr className="divider" />
            <p className="muted">Waiting for the host to start.</p>
            <button className="btn ghost" style={{ marginTop: 8 }}>
              How to play
            </button>
          </div>
        </Item>
      </Section>

      <Section title="Full table">
        <Item name="table-screen (assembled, in play: unclaimed pong + claimed chow + 14 discards per player)">
          <div className="table-screen" style={{ width: 720, minHeight: 520 }}>
            <div className="table-bar">
              <div>
                <strong>Room 123456</strong>
                <span className="muted"> · Game 1/16 · East wind</span>
              </div>
              <div className="table-bar-actions">
                <button className="btn ghost">Situation</button>
                <button className="btn ghost">Faan List</button>
                <button className="btn ghost">Visible</button>
                <button className="btn ghost">Help</button>
              </div>
            </div>
            <div className="table-felt">
              <div className="seat-top">
                <div className="seat-label">
                  <span>Bot 2 (bot)</span>
                  <span className="muted">North · 0</span>
                </div>
                <div className="seat-hand top">
                  <MeldRow
                    melds={[
                      { type: "pung", tiles: [11, 11, 11], concealed: true },
                      { type: "chow", tiles: [1, 2, 3], concealed: false, claimedTile: 3 },
                    ]}
                    seat="top"
                    size="hand"
                  />
                  <div className="hand-backs">
                    {Array.from({ length: 10 }).map((_, i) => (
                      <TileBack key={i} side="top" />
                    ))}
                  </div>
                </div>
                <div className="meld-row">
                  <TileFace tile={41} size="small" />
                </div>
              </div>

              <div className="seat-left">
                <div className="seat-hand left">
                  <MeldRow
                    melds={[
                      { type: "pung", tiles: [21, 21, 21], concealed: true },
                      { type: "chow", tiles: [4, 5, 6], concealed: false, claimedTile: 6 },
                    ]}
                    seat="left"
                    size="hand"
                  />
                  <div className="hand-backs vertical">
                    {Array.from({ length: 10 }).map((_, i) => (
                      <TileBack key={i} side="left" />
                    ))}
                  </div>
                </div>
                <div className="meld-row">
                  <TileFace tile={42} size="small" />
                </div>
              </div>

              <div className="seat-left-label">
                <div className="seat-label rotate-cw">
                  <span>Bot 3 (bot)</span>
                  <span className="muted">West · 0</span>
                </div>
              </div>

              <div className="table-center">
                <div className="center-discards">
                  <DiscardRow tiles={DISCARDS} side="top" />
                  <div className="center-mid">
                    <DiscardRow tiles={DISCARDS} side="left" />
                    <div className="center-tile">
                      <span className="center-wall">Wall 42</span>
                    </div>
                    <DiscardRow tiles={DISCARDS} side="right" />
                  </div>
                  <div className="table-actions">
                    <ActionButton src="/tiles/chow_up_0.png" alt="Chow" onClick={() => {}} />
                    <ActionButton src="/tiles/pung_up_0.png" alt="Pong" onClick={() => {}} />
                    <ActionButton src="/tiles/pass_up_0.png" alt="Pass" onClick={() => {}} />
                  </div>
                </div>
              </div>

              <div className="seat-right-label">
                <div className="seat-label rotate-ccw">
                  <span>Bot 1 (bot)</span>
                  <span className="muted">South · 0</span>
                </div>
              </div>

              <div className="seat-right">
                <div className="seat-hand right">
                  <MeldRow
                    melds={[
                      { type: "pung", tiles: [30, 30, 30], concealed: true },
                      { type: "chow", tiles: [11, 12, 13], concealed: false, claimedTile: 13 },
                    ]}
                    seat="right"
                    size="hand"
                  />
                  <div className="hand-backs vertical">
                    {Array.from({ length: 10 }).map((_, i) => (
                      <TileBack key={i} side="right" />
                    ))}
                  </div>
                </div>
                <div className="meld-row">
                  <TileFace tile={43} size="small" />
                </div>
              </div>

              <div className="seat-discards">
                <DiscardRow tiles={DISCARDS} side="bottom" />
              </div>

              <div className="seat-bottom">
                <div className="seat-label active">
                  <span>Alice</span>
                  <span className="muted">East · 12</span>
                </div>
                <div className="hand-row">
                  <MeldRow
                    melds={[
                      { type: "pung", tiles: [34, 34, 34], concealed: true },
                      { type: "chow", tiles: [4, 5, 6], concealed: false, claimedTile: 6 },
                    ]}
                    size="hand"
                  />
                  {HAND.slice(0, 7).map((t, i) => (
                    <TileFace key={i} tile={t} selected={i === 3} drawn={i === 6} drawnEdge="right" />
                  ))}
                </div>
                <div className="meld-row">
                  <TileFace tile={41} size="small" />
                  <TileFace tile={42} size="small" />
                </div>
              </div>
            </div>
          </div>
        </Item>
      </Section>

      <HelpModal open={help} onClose={() => setHelp(false)} />
    </div>
  )
}
