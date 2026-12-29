import { useEffect, useState } from "react"
import Lobby from "./pages/Lobby"
import Room from "./pages/Room"
import Gallery from "./pages/Gallery"
import MahjongSim from "./pages/MahjongSim"

export default function App() {
  const [path, setPath] = useState(location.pathname)

  useEffect(() => {
    const onPop = () => setPath(location.pathname)
    window.addEventListener("popstate", onPop)
    return () => window.removeEventListener("popstate", onPop)
  }, [])

  if (path.startsWith("/room/")) {
    const roomId = path.split("/").pop()!
    return <Room roomId={roomId} />
  }

  if (path === "/gallery") return <Gallery />

  if (path === "/dev/mahjong-sim" && import.meta.env.DEV) return <MahjongSim />

  return <Lobby />
}
