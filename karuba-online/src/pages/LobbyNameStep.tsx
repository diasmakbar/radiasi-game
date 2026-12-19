import type { GameMode } from "../lib/types"
import { handleCreateGame, handleJoinGame } from "../utils/lobby"

interface LobbyNameStepProps {
  gameId: string
  name: string
  setName: (name: string) => void
  playerId: string
  mode: GameMode
  isCreating: boolean
  onBack: () => void
}

export default function LobbyNameStep({ gameId, name, setName, playerId, mode, isCreating, onBack }: LobbyNameStepProps) {
  return (
    <div style={{ textAlign: "center" }}>
      <button
        type="button"
        onClick={onBack}
        style={{ display: "block", marginBottom: 8, background: "none", border: "none", color: "#475569", cursor: "pointer", fontSize: 13 }}
      >
        ← Back
      </button>
      <h2 className="font-display" style={{ marginTop: 0, marginBottom: 6 }}>
        {isCreating ? `Create ${mode} room` : `Join ${gameId}`}
      </h2>
      <p style={{ fontSize: 13, color: "#64748b", marginTop: 0, marginBottom: 14 }}>
        Room ID: <strong>{gameId}</strong>
      </p>
      <input
        placeholder="Your name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        style={{ width: "100%", padding: "10px 12px", marginBottom: 12, borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 16 }}
      />
      <button
        className="font-display"
        style={{ width: "100%", padding: "10px", fontSize: 18, borderRadius: 8, cursor: "pointer" }}
        onClick={async () => {
          const cleanId = gameId.replace(/\s/g, "")
          const { get, ref, db } = await import("../firebase")
          const gSnap = await get(ref(db, `games/karuba/${cleanId}`))
          if (!gSnap.exists()) {
            await handleCreateGame(gameId, name, playerId, mode)
          } else {
            await handleJoinGame(gameId, name, playerId)
          }
        }}
      >
        {isCreating ? "Create & Enter" : "Join"}
      </button>
    </div>
  )
}
