export function getPlayerId(name: string = "player"): string {
  return name.trim().toLowerCase().replace(/\s+/g, "_")
}

export function newRoomId(): string {
  return String(Math.floor(100000 + Math.random() * 900000))
}
