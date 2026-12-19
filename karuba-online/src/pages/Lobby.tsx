import { useState } from "react"
import { getPlayerId } from "../lib/playerId"
import type { GameMode } from "../lib/types"
import LobbyGameStep from "./LobbyGameStep"
import LobbyNameStep from "./LobbyNameStep"
import HowToPlayModal from "../components/HowToPlayModal"

export default function Lobby() {
  const [step, setStep] = useState<"game" | "name">("game")
  const [gameId, setGameId] = useState("")
  const [mode, setMode] = useState<GameMode>("beginner")
  const [isCreating, setIsCreating] = useState(false)
  const [name, setName] = useState("")
  const [showHowToPlay, setShowHowToPlay] = useState(false)
  const playerId = getPlayerId(name)

  return (
    <main className="page" style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh" }}>
      <div className="page-inner" style={{ width: 380, maxWidth: "100%", display: "flex", flexDirection: "column", alignItems: "center" }}>
        <button
          className="font-display"
          onClick={() => setShowHowToPlay(true)}
          style={{
            width: "100%",
            marginBottom: 12,
            padding: "10px",
            fontSize: 18,
            borderRadius: 8,
            background: "#f8f9fa",
            border: "1px solid #dee2e6",
            color: "#334155",
            cursor: "pointer",
          }}
        >
          How to Play
        </button>

        <div className="card" style={{ padding: 24, borderRadius: 12, width: "100%" }}>
          {step === "game" ? (
            <LobbyGameStep
              gameId={gameId}
              setGameId={setGameId}
              mode={mode}
              setMode={setMode}
              onNext={(creating) => {
                setIsCreating(creating)
                setStep("name")
              }}
            />
          ) : (
            <LobbyNameStep
              gameId={gameId}
              name={name}
              setName={setName}
              playerId={playerId}
              mode={mode}
              isCreating={isCreating}
              onBack={() => setStep("game")}
            />
          )}
        </div>
      </div>

      <HowToPlayModal isOpen={showHowToPlay} onClose={() => setShowHowToPlay(false)} />
    </main>
  )
}
