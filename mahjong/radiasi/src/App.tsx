import { useEffect, useState } from "react"
import Lobby from "./pages/Lobby"
import Room from "./pages/Room"
import Gallery from "./pages/Gallery"
import GalleryMobile from "./pages/GalleryMobile"
import MahjongSim from "./pages/MahjongSim"
import MobileLobby from "./pages/MobileLobby"
import MobileRoom from "./pages/MobileRoom"

const MOBILE_QUERY = "(max-width: 900px)"
const PORTRAIT_QUERY = "(orientation: portrait)"
const DESKTOP_BYPASS_KEY = "mahjong-desktop"

function isMobileViewport(): boolean {
  return window.matchMedia(MOBILE_QUERY).matches
}

function hasDesktopBypass(): boolean {
  const params = new URLSearchParams(location.search)
  if (params.get("desktop") === "1") {
    sessionStorage.setItem(DESKTOP_BYPASS_KEY, "1")
    return true
  }
  return sessionStorage.getItem(DESKTOP_BYPASS_KEY) === "1"
}

function isPortrait(): boolean {
  return window.matchMedia(PORTRAIT_QUERY).matches || window.innerHeight > window.innerWidth
}

export default function App() {
  const [path, setPath] = useState(location.pathname)
  const [portrait, setPortrait] = useState(isPortrait)

  useEffect(() => {
    const onPop = () => setPath(location.pathname)
    window.addEventListener("popstate", onPop)
    return () => window.removeEventListener("popstate", onPop)
  }, [])

  useEffect(() => {
    const onResize = () => setPortrait(isPortrait())
    window.addEventListener("resize", onResize)
    window.addEventListener("orientationchange", onResize)
    return () => {
      window.removeEventListener("resize", onResize)
      window.removeEventListener("orientationchange", onResize)
    }
  }, [])

  useEffect(() => {
    if (path.startsWith("/mobile")) return
    if (!isMobileViewport() || hasDesktopBypass()) return
    const target = path.startsWith("/room/") ? `/mobile${path}` : "/mobile"
    history.replaceState(history.state, "", `${target}${location.search}`)
    window.dispatchEvent(new PopStateEvent("popstate"))
  }, [path])

  useEffect(() => {
    if (!path.startsWith("/mobile/room/")) return
    const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }
    orientation.lock?.("landscape").catch(() => {})
  }, [path])

  // Always start view/route transitions at the top and let the app own scroll
  // restoration so mobile browsers don't restore a stale scroll offset.
  useEffect(() => {
    history.scrollRestoration = "manual"
    return () => {
      history.scrollRestoration = "auto"
    }
  }, [])

  useEffect(() => {
    window.scrollTo(0, 0)
    document.documentElement.scrollTop = 0
    document.body.scrollTop = 0
  }, [path])

  if (path.startsWith("/mobile/room/") && portrait) {
    return (
      <div className="mobile-portrait-gate" role="alert">
        <h2>Please rotate your phone</h2>
        <p>Turn your device to landscape to play.</p>
      </div>
    )
  }

  if (path === "/mobile") return <MobileLobby />

  if (path.startsWith("/mobile/room/")) {
    const roomId = path.split("/").pop()!
    return <MobileRoom roomId={roomId} />
  }

  if (path.startsWith("/room/")) {
    const roomId = path.split("/").pop()!
    return <Room roomId={roomId} />
  }

  if (path === "/gallery") return <Gallery />

  if (path === "/gallery-mobile") return <GalleryMobile />

  if (path === "/dev/mahjong-sim" && import.meta.env.DEV) return <MahjongSim />

  return <Lobby />
}
