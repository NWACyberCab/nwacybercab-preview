// The flexible outer section of the cover wraps the sidewall. The centre
// is a shallow dish with a smaller, smoothly pressed depression in the middle.
const { PI, sin, cos, max, min, exp } = Math
const tau = 2 * PI
const clamp = (t) => max(0, min(t, 1))
const tyreMaps = new Map()

// Unwrap the tyre circumference horizontally. A shared greyscale map adds
// moulded grooves, sipes and fine embossing without hundreds of separate meshes.
function treadMap(T, front) {
  if (tyreMaps.has(front)) return tyreMaps.get(front)
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#d1d1d1'
  ctx.fillRect(0, 0, 2048, 256)
  for (const y of [66, 105, 145, 184]) {
    ctx.fillStyle = '#313131'
    ctx.fillRect(0, y - 3, 2048, 6)
  }
  for (let i = -1; i < 73; i++) {
    const x = (i * 2048) / 72 + 1.4 * sin((i * PI) / 3)
    for (const k of [0, 1]) {
      ctx.save()
      ctx.translate(x + 8 * k, 125)
      if (k) ctx.scale(1, -1)
      ctx.beginPath()
      ctx.moveTo(-5, 58)
      ctx.bezierCurveTo(-3, 71, 7, 87, 8, 104)
      ctx.lineWidth = 3.5
      ctx.strokeStyle = '#414141'
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(7, 61)
      ctx.lineTo(12, 78)
      ctx.lineTo(9, 80)
      ctx.lineTo(16, 94)
      ctx.moveTo(-9, 20)
      ctx.lineTo(-1, 36)
      ctx.lineTo(-3, 38)
      ctx.lineTo(6, 59)
      ctx.moveTo(10, 20)
      ctx.lineTo(15, 36)
      ctx.strokeStyle = '#666'
      ctx.lineWidth = 1.5
      ctx.stroke()
      ctx.restore()
    }
    ctx.beginPath()
    ctx.moveTo(x - 12, 105)
    ctx.lineTo(x, 128)
    ctx.lineTo(x - 3, 131)
    ctx.lineTo(x + 4, 144)
    ctx.strokeStyle = '#696969'
    ctx.stroke()
  }
  ctx.fillStyle = '#878787'
  for (let i = 0; i < 2048; i += 4) ctx.fillRect(i, 229, 1, 4)
  ctx.fillRect(0, 233, 2048, 1)
  ctx.fillRect(0, 245, 2048, 1)
  ctx.font = 'bold 10px Arial, sans-serif'
  ctx.textAlign = 'center'
  for (let i = 0; i < 4; i++) {
    const text = i % 2 ? 'RADIAL  TUBELESS' : front ? '215/60 R18' : '225/60 R21'
    ctx.fillStyle = '#454545'
    ctx.fillText(text, 172 + 512 * i + 1.1, 244.2)
    ctx.fillStyle = '#f5f5f5'
    ctx.fillText(text, 172 + 512 * i, 243)
  }
  const texture = new T.CanvasTexture(canvas)
  texture.wrapS = T.RepeatWrapping
  texture.anisotropy = 4
  tyreMaps.set(front, texture)
  return texture
}

export function wheel(g, x, r, a, helpers) {
  const { T, mesh, group, finish, line, surface, gold, black, width, base, lerp } = helpers
  const axleHeight = r - 0.006
  const hub = group(g, x, axleHeight, 0.804)
  const map = treadMap(T, x < 0)
  const tyre = finish(0x262626, 0, 0.64, {
    envMapIntensity: 0.75,
    map,
    bumpMap: map,
    bumpScale: 0.003,
    vertexColors: true,
  })
  const face = finish(0xe0b86f, 0.68, 0.39, { vertexColors: true })
  const lip = finish(0xe3b364, 0.55, 0.41, { vertexColors: true })

  // Profile stations are (radius fraction, axial offset, texture row).
  // Occlusion is baked into the vertices. Only the tyre compresses under load.
  function revolve(mat, profile) {
    const n = 128
    const geometry = new T.LatheGeometry(
      profile.map(([s, d]) => new T.Vector2(s * r, d)),
      n,
    )
    const { position, uv } = geometry.attributes
    const shade = []
    for (let i = 0; i <= n; i++) {
      const theta = (tau * i) / n
      for (let j = 0; j < profile.length; j++) {
        const [s, d, row] = profile[j]
        const id = i * profile.length + j
        const y = -s * cos(theta)
        let value = 1 - 0.16 * clamp(y) ** 2
        if (mat === tyre) {
          uv.setXY(id, 1 - i / n, 1 - row / 256)
          const load = clamp((-y - 0.81) / 0.19)
          position.setZ(id, min(position.getZ(id), axleHeight))
          position.setY(id, d * (1 + 0.04 * load ** 2))
          value *= (1 - 0.66 * load ** 2) * (0.34 + 0.66 * clamp((d + 0.03) / 0.137))
          value *= 1 - 0.65 * clamp((0.89 - s) / 0.04)
        } else if (mat === lip) {
          value *= 1 - 0.085 * exp(-(((s - 0.673) / 0.012) ** 2))
        }
        shade.push(value, value, value)
      }
    }
    geometry.setAttribute('color', new T.Float32BufferAttribute(shade, 3))
    mesh(hub, geometry, mat).rotation.x = PI / 2
  }
  revolve(tyre, [
    [0, -0.102, 0],
    [0.82, -0.104, 5],
    [0.915, -0.106, 12],
    [0.96, -0.099, 19],
    [0.986, -0.091, 27],
    [0.997, -0.076, 42],
    [1, -0.047, 72],
    [1, 0.047, 178],
    [0.997, 0.076, 208],
    [0.986, 0.091, 218],
    [0.96, 0.103, 229],
    [0.934, 0.109, 234],
    [0.916, 0.113, 238],
    [0.888, 0.117, 245],
    [0.878, 0.1184, 247],
    [0.873, 0.118, 249],
    [0.848, 0.118, 253],
    [0.822, 0.113, 255],
    [0.796, 0.103, 255],
  ])
  revolve(face, [
    [0, 0.098],
    [0.012, 0.0982],
    [0.034, 0.1003],
    [0.065, 0.1072],
    [0.081, 0.1093],
    [0.099, 0.1101],
    [0.22, 0.1116],
    [0.38, 0.1157],
    [0.52, 0.1222],
    [0.627, 0.1293],
    [0.661, 0.1318],
    [0.667, 0.1324],
    [0.671, 0.132],
    [0.672, 0.1308],
  ])
  revolve(lip, [
    [0.672, 0.1308],
    [0.675, 0.1319],
    [0.695, 0.132],
    [0.748, 0.1309],
    [0.79, 0.1283],
    [0.828, 0.1242],
    [0.844, 0.1213],
    [0.849, 0.1197],
    [0.85, 0.118],
    [0.849, 0.116],
  ])

  // Roll the painted edge into the black arch liner.
  const recess = x < 0 ? 0.751 : 0.697
  const arch = (u) => {
    const X = x + a * cos(PI * u),
      Y = max(base(X), r + a * sin(PI * u))
    return [X, Y, width(X, Y)]
  }
  surface(g, black, 96, 1, (u, v) => [x + a * cos(PI * u) * v, r + a * sin(PI * u) * v, recess])
  surface(g, black, 96, 1, (u, v) => {
    const [X, Y, Z] = arch(u)
    return [X, Y, lerp(recess, Z, v)]
  })
  const floor = (X) => 0.182 + 0.08 * max(0, X - 1)
  surface(g, black, 4, 1, (u, v) => {
    const X = x + (2 * u - 1) * a
    return [X, lerp(floor(X), r, v), recess]
  })
  for (const e of [-1, 1]) {
    const X = x + e * a
    surface(g, black, 1, 12, (u, v) => {
      const Y = lerp(floor(X), r, v)
      const t = clamp((base(X) - Y) / (base(X) - floor(X)))
      return [X, Y, lerp(recess, width(X, Y) - 0.045 * t + 0.018 * sin(t * PI), u)]
    })
  }
  line(g, gold, 0.0033, arch, 96)
}
