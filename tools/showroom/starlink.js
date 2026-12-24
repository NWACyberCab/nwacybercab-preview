import * as T from 'three'

// Three illustrative layers follow the compound curvature of the moving
// liftgate. Only the cover and its perimeter are visible in normal use.
export function starlink(lid, { group, mesh, surface, finish, dark, seal, gloss, roof, roofEdge }) {
  const terminal = group(lid)
  terminal.userData.part = 'starlink'
  const cover = group(terminal),
    antenna = group(terminal),
    base = group(terminal)
  antenna.visible = false
  const champagne = finish(0xc59d64, 0.67, 0.31)
  const frame = finish(0x585653, 0.71, 0.34)
  const composite = finish(0x303134, 0.17, 0.46)
  const bright = finish(0xb6a37d, 0.78, 0.3)
  const center = 1.261
  const normal = new T.Vector3(0.29, 0.957, 0).normalize()
  function point(dx, z, d) {
    const x = center + dx
    const p = roof(x, Math.abs(z) / roofEdge(x)[2])
    return [p[0] + d * normal.x, p[1] + d * normal.y, z]
  }

  // The same samples form the faces, chamfers and returns. A flat box
  // on the arched sheet metal would leave a visible air gap at the sides.
  function layer(g, material, length, width, radius, high, low, bevel, edge = material) {
    const grid = (u, v, offset, height) => {
      const x = -(length / 2 - offset) * Math.cos(Math.PI * u)
      const r = radius - offset
      const a = Math.max(0, Math.abs(x) - length / 2 + radius)
      const w = width / 2 - radius + Math.sqrt(Math.max(0, r * r - a * a))
      return point(x, (2 * v - 1) * w, height)
    }
    const top = surface(g, material, 32, 12, (u, v) => grid(u, v, bevel, high))
    // UVs track distance across the panel, even along the rounded edges.
    const uv = top.geometry.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setX(i, (1 - Math.cos(Math.PI * uv.getX(i))) / 2)
    surface(g, edge, 32, 12, (u, v) => grid(u, 1 - v, bevel, low))
    const steps = [
      [bevel, high],
      [0, high - bevel],
      [0, low + bevel],
      [bevel, low],
    ]
    for (const end of [0, 1]) {
      for (const horizontal of [true, false]) {
        surface(g, edge, horizontal ? 32 : 12, 3, (u, v) => {
          const [offset, y] = steps[Math.round(v * 3)]
          return horizontal ? grid(u, end, offset, y) : grid(end, u, offset, y)
        })
      }
    }
  }
  layer(base, seal, 0.328, 0.497, 0.024, 0.0015, -0.012, 0.001)
  layer(base, frame, 0.315, 0.484, 0.02, 0.003, -0.002, 0.001)
  layer(base, composite, 0.301, 0.468, 0.018, 0.0038, -0.001, 0.001, seal)
  layer(base, dark, 0.274, 0.44, 0.015, 0.0045, 0.001, 0.001)
  // A stylized pattern suggests the antenna face without implying a
  // specific element count or reproducing an undocumented circuit layout.
  const tile = document.createElement('canvas')
  tile.width = tile.height = 64
  const c = tile.getContext('2d')
  c.fillStyle = '#464540'
  c.fillRect(0, 0, 64, 64)
  c.fillStyle = '#a68b57'
  c.beginPath()
  c.arc(32, 32, 22, 0, Math.PI * 2)
  c.fill()
  c.fillStyle = '#786344'
  c.fillRect(29, 19, 6, 26)
  const grid = new T.CanvasTexture(tile)
  grid.colorSpace = T.SRGBColorSpace
  grid.wrapS = grid.wrapT = T.RepeatWrapping
  grid.repeat.set(20, 32)
  grid.anisotropy = 4
  const array = finish(0xfff8e1, 0.51, 0.41, { map: grid })
  layer(antenna, frame, 0.295, 0.464, 0.021, -0.005, -0.034, 0.003, composite)
  layer(antenna, bright, 0.285, 0.454, 0.018, -0.003, -0.007, 0.001)
  layer(antenna, array, 0.277, 0.445, 0.014, -0.001, -0.005, 0.001, gloss)
  layer(cover, champagne, 0.32, 0.489, 0.02, 0.0065, -0.007, 0.0024)
  layer(cover, seal, 0.31, 0.477, 0.018, -0.006, -0.011, 0.0015)
  for (const x of [-0.144, 0.144])
    for (const z of [-0.223, 0.223]) {
      mesh(base, new T.CylinderGeometry(0.006, 0.0065, 0.003, 12), frame, ...point(x, z, 0.0039)).rotation.z =
        -0.294
      mesh(base, new T.CylinderGeometry(0.0025, 0.0025, 0.002, 6), seal, ...point(x, z, 0.005)).rotation.z =
        -0.294
    }
  const focus = new T.Vector3(...point(0, 0, 0))
  const anchors = [cover, antenna, base].map((g) => group(g, ...point(0.113, -0.205, 0.003)))
  return {
    focus,
    anchors,
    separate(t) {
      cover.position.copy(normal).multiplyScalar(0.555 * t)
      antenna.position.copy(normal).multiplyScalar(0.285 * t)
      antenna.visible = t > 0
    },
  }
}
