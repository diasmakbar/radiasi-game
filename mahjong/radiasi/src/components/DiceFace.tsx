export function DiceFace({ face, size = 44 }: { face: number; size?: number }) {
  const value = Math.max(1, Math.min(6, Math.floor(face) || 1))
  const frameW = 132
  const frameH = 138
  const scale = size / frameW
  return (
    <span
      className="dice-face"
      role="img"
      aria-label={`Dice ${value}`}
      style={{
        width: size,
        height: frameH * scale,
        backgroundImage: "url(/tiles/dice.png)",
        backgroundSize: `${frameW * 6 * scale}px ${frameH * scale}px`,
        backgroundPosition: `-${(value - 1) * frameW * scale}px 0`,
      }}
    />
  )
}
