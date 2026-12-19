import type { GameMode } from "../lib/types"
import { newGameId } from "../utils/lobby"

interface LobbyGameStepProps {
  gameId: string
  setGameId: (gameId: string) => void
  mode: GameMode
  setMode: (mode: GameMode) => void
  onNext: (creating: boolean) => void
}

export default function LobbyGameStep({ gameId, setGameId, mode, setMode, onNext }: LobbyGameStepProps) {
  return (
    <div style={{ textAlign: "center" }}>
      <h2 className="font-display" style={{ marginTop: 0, marginBottom: 16 }}>
        Jelajah Radiasi
      </h2>

      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        placeholder="123 456"
        value={gameId}
        onChange={(e) => setGameId(e.target.value.replace(/\D/g, "").slice(0, 6))}
        style={{ width: "100%", padding: "10px 12px", marginBottom: 10, borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 16 }}
      />
      <button
        className="font-display"
        style={{ width: "100%", marginBottom: 18, padding: "10px", fontSize: 17, borderRadius: 8, cursor: "pointer" }}
        onClick={() => {
          if (/^\d{3}\s?\d{3}$/.test(gameId)) onNext(false)
          else alert("Game ID must be 6 digits")
        }}
      >
        Join Game
      </button>

      <div style={{ borderTop: "1px solid #e2e8f0", paddingTop: 14 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: "#475569", marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.6 }}>
          New Match Mode
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 10 }}>
          {(["beginner", "advanced"] as GameMode[]).map((m) => {
            const active = mode === m
            return (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                style={{
                  padding: "8px 10px",
                  borderRadius: 8,
                  border: active ? "2px solid #0f766e" : "1px solid #cbd5e1",
                  background: active ? "#ccfbf1" : "#fff",
                  color: active ? "#115e59" : "#334155",
                  fontWeight: 700,
                  cursor: "pointer",
                  textTransform: "capitalize",
                }}
              >
                {m}
              </button>
            )
          })}
        </div>
        <p style={{ fontSize: 12, color: "#64748b", margin: "0 0 12px", minHeight: 32 }}>
          {mode === "beginner"
            ? "Edge spawns, optional bonus checkpoints, lighter shop costs."
            : "Center spawns, mandatory checkpoints, 1–4 move temple entry cards."}
        </p>
        <button
          className="font-display"
          style={{ width: "100%", padding: "10px", fontSize: 17, borderRadius: 8, cursor: "pointer" }}
          onClick={() => {
            setGameId(newGameId())
            onNext(true)
          }}
        >
          Create {mode === "beginner" ? "Beginner" : "Advanced"} Game
        </button>
      </div>
    </div>
  )
}
