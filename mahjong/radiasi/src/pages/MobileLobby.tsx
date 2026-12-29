import { useState } from "react"
import { getPlayerId, newRoomId } from "../lib/playerId"
import { db, ref, get, set } from "../firebase"
import { createGame } from "../lib/room"
import type { Level } from "../lib/newbot"
import type { MatchLength } from "../lib/types"
import "../mobile.css"

export default function MobileLobby() {
  const [name, setName] = useState("")
  const [roomId, setRoomId] = useState("")
  const [minFan, setMinFan] = useState(0)
  const [botLevel, setBotLevel] = useState<Level>("medium")
  const [matchLength, setMatchLength] = useState<MatchLength>(16)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  const playerId = getPlayerId(name || "player")

  async function createRoom() {
    if (!name.trim()) {
      setError("Enter your name first.")
      return
    }
    setBusy(true)
    setError("")
    try {
      const id = newRoomId()
      const game = createGame(id, playerId, name.trim(), minFan, botLevel, matchLength)
      await set(ref(db, `games/mahjong/${id}`), game)
      history.pushState({ playerName: name.trim() }, "", `/mobile/room/${id}`)
      window.dispatchEvent(new PopStateEvent("popstate"))
    } catch {
      setError("Could not create room. Check your connection.")
    } finally {
      setBusy(false)
    }
  }

  async function joinRoom() {
    if (!name.trim()) {
      setError("Enter your name first.")
      return
    }
    const clean = roomId.replace(/\s/g, "")
    if (!/^\d{6}$/.test(clean)) {
      setError("Room code must be 6 digits.")
      return
    }
    setBusy(true)
    setError("")
    try {
      const snap = await get(ref(db, `games/mahjong/${clean}`))
      if (!snap.exists()) {
        setError("Room not found.")
        return
      }
      history.pushState({ playerName: name.trim() }, "", `/mobile/room/${clean}`)
      window.dispatchEvent(new PopStateEvent("popstate"))
    } catch {
      setError("Could not join room. Check your connection.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="mobile-page">
      <div className="mobile-card">
        <h1 className="title">Mahjong 13 Tiles</h1>
        <p className="subtitle">Mobile lobby. Three bots fill any empty chair.</p>

        <label className="muted" htmlFor="m-name">
          Your name
        </label>
        <input
          id="m-name"
          className="field"
          placeholder="e.g. Radiasi"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={20}
        />

        <label className="muted" htmlFor="m-minfan">
          Minimum fan to win
        </label>
        <input
          id="m-minfan"
          className="field"
          type="number"
          min={0}
          max={88}
          value={minFan}
          onChange={(e) => setMinFan(Math.max(0, Math.min(88, Number(e.target.value) || 0)))}
        />

        <label className="muted" htmlFor="m-botlevel">
          Bot level
        </label>
        <select
          id="m-botlevel"
          className="field"
          value={botLevel}
          onChange={(e) => setBotLevel(e.target.value as Level)}
        >
          <option value="easy">Easy</option>
          <option value="medium">Normal</option>
          <option value="hard">Hard</option>
        </select>

        <label className="muted" htmlFor="m-matchlength">
          Match length
        </label>
        <select
          id="m-matchlength"
          className="field"
          value={matchLength}
          onChange={(e) => setMatchLength(Number(e.target.value) as MatchLength)}
        >
          <option value={1}>1 hand</option>
          <option value={4}>4 hands</option>
          <option value={16}>16 hands</option>
        </select>

        <button className="btn" onClick={createRoom} disabled={busy}>
          Create room
        </button>

        <hr className="divider" />

        <label className="muted" htmlFor="m-room">
          Room code
        </label>
        <input
          id="m-room"
          className="field"
          inputMode="numeric"
          placeholder="123456"
          value={roomId}
          onChange={(e) => setRoomId(e.target.value.replace(/\D/g, "").slice(0, 6))}
        />
        <button className="btn secondary" onClick={joinRoom} disabled={busy}>
          Join room
        </button>

        {error && (
          <p className="muted" role="alert" style={{ color: "var(--danger)", marginTop: 12 }}>
            {error}
          </p>
        )}
      </div>
    </main>
  )
}
