import { starlink } from './starlink.js'
import { cargoBay } from './cargo.js'
import { cabin } from './cabin.js'
import { letteringOn, plate, doorTrim, centerCameras, sideCameras, windshieldCamera } from './details.js'
import { wheel } from './wheels.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Share draw calls across fixed surfaces. Keep glass, hinges and the mirrored
// halves separate so each rigid assembly can still move and be picked.
function batch(parent) {
  const sets = new Map()
  for (const child of parent.children) {
    if (child.isGroup) {
      batch(child)
      continue
    }
    if (!child.isMesh || child.material.transparent) continue
    const key = child.material.uuid + !!child.geometry.index
    if (!sets.has(key)) sets.set(key, [])
    sets.get(key).push(child)
  }
  for (const siblings of sets.values()) {
    if (siblings.length < 2) continue
    const merged = mergeGeometries(
      siblings.map((m) => {
        m.updateMatrix()
        return m.geometry.applyMatrix4(m.matrix)
      }),
    )
    if (!merged) throw new Error('Incompatible showroom surfaces')
    parent.remove(...siblings)
    mesh(parent, merged, siblings[0].material)
    for (const item of siblings) item.geometry.dispose()
  }
}
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
const { sin, cos, PI, exp, max, min, pow } = Math
const lerp = (a, b, t) => a + (b - a) * t,
  mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t))
const clamp = (t) => min(1, max(0, t)),
  sq = (t) => t * t,
  bump = (x, w) => exp(-sq(x / w))
function curve(keys, x) {
  let i = 0
  while (i < keys.length - 2 && keys[i + 1][0] < x) i++
  const [a, y] = keys[i],
    [b, z] = keys[i + 1],
    [p, u] = keys[max(0, i - 1)],
    [q, v] = keys[min(keys.length - 1, i + 2)]
  const t = clamp((x - a) / (b - a))
  return (
    lerp(y, z, t * t * (3 - 2 * t)) +
    (b - a) * t * (1 - t) * (((z - u) / (b - p)) * (1 - t) - ((v - y) / (q - a)) * t)
  )
}
const vec = (p) => new T.Vector3(...p)
function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
function mesh(g, geometry, material, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geometry, material)
  m.position.set(x, y, z)
  g.add(m)
  return m
}
function surface(g, mat, n, m, fn) {
  const pos = [],
    uv = [],
    idx = []
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        v = j / m,
        k = j * (n + 1) + i
      pos.push(...fn(u, v))
      uv.push(u, v)
      if (i < n && j < m) idx.push(k, k + 1, k + n + 1, k + n + 1, k + 1, k + n + 2)
    }
  const geom = new T.BufferGeometry()
  geom.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geom.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geom.setIndex(idx)
  geom.computeVertexNormals()
  return mesh(g, geom, mat)
}
function line(g, mat, r, fn, n = 24) {
  const pts = Array.from({ length: n + 1 }, (_, i) => vec(fn(i / n)))
  return mesh(g, new T.TubeGeometry(new T.CatmullRomCurve3(pts), n, r, r <= 0.004 ? 5 : 7, false), mat)
}
function box(g, mat, p, size, r = 0.012) {
  // Tiny switch bezels and grille slats need far fewer facets than cushions.
  const segments = r <= 0.008 ? 1 : r <= 0.024 ? 2 : 3
  return mesh(g, r ? new RoundedBoxGeometry(...size, segments, r) : new T.BoxGeometry(...size), mat, ...p)
}
const finish = (color, metalness = 0.1, roughness = 0.45, opts = {}) =>
  new T.MeshStandardMaterial({ color, metalness, roughness, side: T.DoubleSide, ...opts })
const lit = (color) => new T.MeshBasicMaterial({ color, side: T.DoubleSide, toneMapped: false })
const gold = finish(0xe0b471, 0.785, 0.24)
const dark = finish(0x131417, 0.14, 0.52, { envMapIntensity: 0.44 }),
  seal = finish(0x08080a, 0.1, 0.63)
const gloss = finish(0x090a0c, 0.38, 0.18),
  black = lit(0x090809),
  chrome = finish(0xa5a6ac, 0.93, 0.18)
const glass = finish(0x0a0f16, 0.39, 0.115, {
  envMapIntensity: 0.44,
  transparent: true,
  opacity: 0.86,
  depthWrite: false,
})
glass.forceSinglePass = true
const white = lit(0xf3fbff),
  blue = lit(0xa6daff),
  red = lit(0xff3330),
  orange = lit(0xe99132)
const charcoal = finish(0x262527, 0, 0.84, { envMapIntensity: 0.32 })
const headliner = finish(0x777778, 0, 0.91, { envMapIntensity: 0.56 })
const wheels = [
  [-1.49, 0.384, 0.439],
  [1.38, 0.414, 0.466],
]

// x runs from the nose to the tail. The left half is mirrored in z.
const base = (x) => 0.321 + 0.02 * (x + 1) + 0.08 * clamp((x - 1) / 1.13)
const crease = (x) =>
  curve(
    [
      [-2.02, 0.716],
      [-1.49, 0.875],
      [-0.84, 0.884],
      [0.58, 0.989],
      [1.38, 1.024],
      [2.13, 0.978],
    ],
    x,
  )
function width(x, y) {
  const f = clamp((y - base(x)) / (crease(x) - base(x)))
  return (
    0.939 +
    0.025 * bump(x + 1.49, 0.48) +
    0.035 * bump(x - 1.38, 0.58) -
    0.108 * sq(clamp((-1.55 - x) / 0.47)) -
    0.03 * sq(clamp((x - 1.73) / 0.4)) -
    (0.061 - 0.025 * sq(clamp((-1.67 - x) / 0.35))) * sq(1 - f) +
    0.018 * sin(PI * f)
  )
}
const low = (x, y) => [x, y, width(x, y)]
const ridge = (x) => low(x, crease(x))
const belt = (x) => 0.969 + 0.096 * (x + 0.83) + 0.076 * pow(clamp((x - 0.55) / 0.56), 3)
const sill = (x) => [x, belt(x), 0.895 - 0.036 * (x + 0.83) - 0.037 * sq(clamp((x - 0.55) / 0.56))]
const rail = (x) =>
  curve(
    [
      [-0.83, 0.969],
      [-0.46, 1.258],
      [-0.18, 1.381],
      [0.11, 1.411],
      [0.48, 1.39],
      [0.88, 1.31],
      [1.11, 1.23124],
    ],
    x,
  )
const pane = (x, t) => [
  x,
  lerp(belt(x), rail(x), t),
  sill(x)[2] - (rail(x) - belt(x)) * (0.395 * t + 0.103 * t * t),
]
const roofEdge = (x) => [
  x,
  curve(
    [
      [-1, 0.964],
      [-0.56, 1.28],
      [-0.25, 1.42],
      [0.08, 1.477],
      [0.5, 1.45],
      [0.88, 1.38],
      [1.3, 1.26],
      [2.13, 0.978],
    ],
    x,
  ),
  curve(
    [
      [-1, 0.813],
      [-0.56, 0.724],
      [-0.16, 0.655],
      [0.34, 0.644],
      [0.88, 0.656],
      [1.5, 0.72],
      [2.13, width(2.13, 0.978)],
    ],
    x,
  ),
]
// The leading edge sweeps from a broad center to the tangent of each fender.
// Keep the last station shared by the hood, the light bar and the bumper.
const nose = (t) => [
  -2.247 + 0.072 * sq(t) + 0.155 * t ** 10,
  0.638 + 0.01 * sq(t) + 0.068 * t ** 6,
  width(-2.02, 0.716) * t,
]
const hoodEnd = (t) => [-1.107 + 0.107 * sq(t), 0.995 - 0.031 * sq(t), 0.813 * t]
function hood(u, t) {
  const p = mix(nose(t), hoodEnd(t), u)
  const shoulder = bump(t - (0.741 + 0.077 * u), 0.123)
  // Camber tapers into the cowl. Roll the first few millimeters down to
  // meet the top of the smoked lens with a rounded leading edge.
  p[1] += u * (1 - u) * (0.248 + 0.12 * shoulder + 0.187 * sq(t)) * (0.87 + 0.23 * u)
  p[1] += 0.009 * (1 - (1 - u) ** 79) * (1 - u)
  return p
}
function front(g) {
  surface(g, gold, 52, 52, (u, t) => hood(u * u, t))
  line(g, seal, 0.0022, (u) => hood(u, 0.767 + 0.171 * u), 72)
  const corner = (u) => mix(hoodEnd(1), sill(-0.83), u)
  surface(g, gold, 48, 16, (u, v) => {
    const p = mix(hood(u, 1), ridge(lerp(-2.02, -0.83, u)), v)
    const a = v < 0.5 ? corner(v * 2) : mix(sill(-0.83), ridge(-0.83), 2 * v - 1)
    const b = mix(hoodEnd(1), ridge(-0.83), v)
    p[1] += 0.005 * sin(v * PI) * sin(u * PI)
    p[2] += 0.003 * sin(v * PI) * sin(u * PI)
    return p.map((c, i) => c + u ** 3 * (a[i] - b[i]))
  })
  // The grille cuts into the painted fascia and widens near the lower lip.
  const bottom = (t) =>
    0.329 - 0.003 * sq(t) - 0.029 * clamp((t - 0.793) / 0.078) + (base(-2.02) - 0.297) * t ** 8
  function face(t, v) {
    const [x, y, z] = nose(t)
    const Y = lerp(bottom(t), y, v)
    const roll = 0.039 * sq(1 - v) - 0.019 * sin(v * PI) - 0.008 * sin(PI * v) * v
    return [x + roll * (1 - t ** 4), Y, z + (width(-2.02, Y) - width(-2.02, y)) * t ** 5]
  }
  // Match the fender tangent where the curved fascia meets the side panel.
  const across = 96,
    down = 20
  const bumperSkin = surface(g, gold, across, down, face)
  const normals = bumperSkin.geometry.attributes.normal
  for (let v = 0; v <= down; v++) {
    const [x, y] = face(1, v / down)
    const dx = (width(x + 0.001, y) - width(x, y)) / 0.001
    const dy = (width(x, y + 0.001) - width(x, y)) / 0.001
    const seam = new T.Vector3(-dx, -dy, 1).normalize()
    for (let i = 0; i < 6; i++) {
      const index = v * (across + 1) + across - i
      const n = new T.Vector3().fromBufferAttribute(normals, index)
      if (n.dot(seam) < 0) n.negate()
      n.lerp(seam, (1 - i / 6) ** 2).normalize()
      normals.setXYZ(index, n.x, n.y, n.z)
    }
  }
  // One continuous diffuser, above eight individual reflector cells.
  function headlight(u, v, offset = 0) {
    if (u <= 1) {
      const depth = (0.03 + 0.039 * u ** 5) * (1 - v) + 0.002
      const [, y] = nose(u)
      const p = face(u, 1 - depth / (y - bottom(u)))
      const angle = Math.atan((0.144 * u + 1.55 * u ** 9) / 0.838)
      p[0] -= cos(angle) * offset
      p[2] += sin(angle) * offset
      return p
    }
    const t = (u - 1) * 5
    const x = -2.02 + 0.114 * t + 0.041 * v * t * t
    const y = crease(x) - (0.069 + 0.014 * t - 0.024 * t * t) * (1 - v) - 0.002
    return [x - offset * 0.44 * (1 - t), y, width(x, y) + offset * (0.9 + 0.1 * t)]
  }
  const strip = (material, y0, y1, depth) => {
    surface(g, material, 120, material === gloss ? 3 : 1, (u, v) =>
      headlight(u * 1.2, lerp(y0, y1, v), depth),
    )
  }
  strip(gloss, 0, 1, 0.003)
  strip(chrome, 0.048, 0.107, 0.004)
  strip(blue, 0.54, 0.82, 0.005)
  strip(white, 0.601, 0.779, 0.0055)
  line(g, seal, 0.002, (u) => headlight(1.2 * u, 0.965, 0.004), 108)
  for (let j = 0; j < 8; j++) {
    const a = [0.916, 0.938, 0.958, 0.976, 0.994, 1.04, 1.1, 1.156][j]
    const lens = mesh(g, new T.SphereGeometry(0.0075, 12, 8), chrome, ...headlight(a, 0.285, 0.004))
    lens.scale.y = 0.72
  }
  // A deep intake with fins behind the painted skin. The splitter projects
  // beyond it, with a radiused leading edge and a swept return underneath.
  function lowerSide(y) {
    const t = (base(-2.02) - y) / (base(-2.02) - 0.182)
    return width(-2.02, base(-2.02)) - 0.045 * t + 0.018 * sin(PI * t)
  }
  const splitter = (u, v) => {
    const [x, , z] = nose(u)
    const y = 0.227 - 0.069 * v + (0.016 + 0.008 * v) * u ** 4
    return [
      x + (0.005 - 0.024 * sin(PI * v) + 0.044 * v * v) * (1 - u ** 4),
      y,
      z + u ** 4 * (lowerSide(y) - nose(1)[2]),
    ]
  }
  surface(g, dark, 80, 10, splitter)
  const valance = (u, v) => {
    const top = face(u, 0)
    const foot = splitter(u, 0)
    const p = mix(top, foot, v)
    p[0] += 0.03 * sin(v * PI) * (1 - u ** 3)
    p[2] += (lowerSide(p[1]) - lerp(lowerSide(top[1]), lowerSide(foot[1]), v)) * u ** 4
    return p
  }
  surface(g, dark, across, 10, valance)
  surface(g, seal, 80, 1, (u, v) => {
    const p = splitter(u, 1)
    p[1] += v * 0.033
    p[0] += v * 0.21 * (1 - u ** 6)
    return p
  })
  line(g, gloss, 0.004, (u) => splitter(u, 0.61), 80)
  const intake = (u, v, offset = 0) => {
    const p = valance(u * (0.797 + 0.071 * v), v * 0.92)
    p[0] -= offset + 0.002
    return p
  }
  surface(g, black, 60, 9, intake)
  for (let k = 0; k < 4; k++) {
    line(g, dark, 0.0045, (u) => intake(u, 0.136 + k * 0.218, 0.007), 64)
  }
  for (let i = 0; i <= 5; i++) {
    line(g, dark, 0.0032, (v) => intake(i * 0.151 * (1 - 0.077 * v), v, 0.01), 16)
  }
  line(g, gloss, 0.003, (u) => intake(u, 0.03, 0.004), 58)
}

// A partially lowered window follows the curved guide. Sample only the
// exposed sheet above the beltline so no glass pokes through the door skin.
function movingGlass(door) {
  const n = 64,
    rows = 12
  const columns = Array.from({ length: n + 1 }, (_, i) => {
    const x = lerp(-0.83, 0.57, i / n)
    return { x, y: belt(x), z: sill(x)[2], height: rail(x) - belt(x) }
  })
  const panel = surface(door, glass, n, rows, (u, v) => pane(lerp(-0.83, 0.57, u), v))
  const edge = surface(group(door), finish(0x40535c, 0.38, 0.22), n, 2, () => [0, 0, 0])
  edge.visible = false
  line(door, gloss, 0.012, (u) => sill(lerp(-0.83, 0.57, u)))
  let previous = 0
  return (fraction) => {
    if (previous === fraction) return
    previous = fraction
    const sheet = panel.geometry.attributes.position,
      rim = edge.geometry.attributes.position
    for (let i = 0; i <= n; i++) {
      const { x, y, z, height } = columns[i]
      const exposed = max(0, height - 0.206 * fraction)
      const offset = (h) => h * (0.395 + (0.103 * h) / max(height, 1e-6))
      for (let j = 0; j <= rows; j++) {
        const h = (exposed * j) / rows
        sheet.setXYZ(j * (n + 1) + i, x, y + h, z - offset(h))
      }
      const lip = min(0.003, exposed / 2)
      rim.setXYZ(i, x, y + exposed - lip, z - offset(exposed) + lip)
      rim.setXYZ(n + 1 + i, x, y + exposed + lip, z - offset(exposed))
      rim.setXYZ(2 * (n + 1) + i, x, y + exposed - lip, z - offset(exposed) - lip)
    }
    edge.visible = fraction > 0
    for (const { geometry } of [panel, edge]) {
      geometry.attributes.position.needsUpdate = true
      geometry.computeVertexNormals()
      geometry.computeBoundingSphere()
    }
  }
}

// Each rigid door includes the window, seal, outer skin and inner trim.
const cameraHelpers = { surface, mesh, gold, gloss, seal, dark, line, box }
function side(g, d, sign) {
  for (const [x, r, a] of wheels) {
    wheel(g, x, r, a, { T, mesh, group, finish, line, surface, gold, black, width, base, lerp })
    surface(g, gold, 96, 18, (u, v) => {
      const X = x - a * cos(u * PI),
        Y = r + a * sin(u * PI)
      return low(X, lerp(max(base(X), Y), crease(X), v))
    })
  }
  const A = (t) => -1.018 + 0.188 * t ** 1.7,
    B = (t) => 0.301 + 0.269 * t
  const panel = (u, t) => {
    const x = lerp(A(t), B(t), u)
    return low(x, lerp(base(x), crease(x), t))
  }
  // Share all 18 arch-edge vertices with the adjoining bodywork, then
  // use two rows to reach the lower sill. This seals the vertical seams.
  for (const [l, h, wheelY, archAtRight] of [
    [() => -2.02, () => -1.929, wheels[0][1], true],
    [() => -1.051, A, wheels[0][1], false],
    [B, () => 0.914, wheels[1][1], true],
    [() => 1.846, () => 2.13, wheels[1][1], false],
  ]) {
    surface(g, gold, 12, 20, (u, t) => {
      const x = lerp(l(t), h(t), u)
      const start = max(base(x), wheelY)
      const y = t < 0.1 ? lerp(base(x), start, t * 10) : lerp(start, crease(x), (t - 0.1) / 0.9)
      return low(x, lerp(lerp(base(x), crease(x), t), y, archAtRight ? u : 1 - u))
    })
    surface(g, dark, 10, 6, (u, v) => {
      const x = lerp(l(0), h(0), u)
      return [
        x,
        lerp(base(x), 0.182 + 0.08 * max(0, x - 1), v),
        width(x, base(x)) - 0.045 * v + 0.018 * sin(v * PI),
      ]
    })
  }
  surface(g, dark, 32, 6, (u, v) => {
    const x = lerp(A(0), B(0), u)
    return [x, lerp(base(x), 0.182, v), width(x, base(x)) - 0.045 * v + 0.018 * sin(v * PI)]
  })
  line(g, gloss, 0.009, (u) => panel(u, 0))
  surface(d, gold, 36, 20, panel)
  const top = (x, v) => {
    const p = mix(ridge(x), sill(x), v)
    p[2] += 0.006 * sin(v * PI)
    return p
  }
  surface(d, gold, 48, 8, (u, v) => top(lerp(-0.83, 0.57, u), v))
  surface(g, gold, 28, 8, (u, v) => top(lerp(0.57, 1.11, u), v))
  const shell = (u, t) => (t < 0.8 ? panel(u, t / 0.8) : top(lerp(-0.83, 0.57, u), (t - 0.8) * 5))
  const inner = (u, t) => {
    const p = shell(u, t)
    p[2] -= 0.105 + 0.039 * sin(t * PI)
    return p
  }
  surface(d, charcoal, 28, 25, inner)
  for (const edge of [0, 1]) {
    for (const [a, b] of [
      [(t) => shell(edge, t), (t) => inner(edge, t)],
      [(u) => shell(u, edge), (u) => inner(u, edge)],
    ]) {
      surface(d, dark, 40, 3, (u, v) => mix(a(u), b(u), v))
      line(d, seal, 0.0025, a, 40)
    }
    surface(g, dark, 40, 1, (t, u) => mix(shell(edge, t), inner(edge, t), u))
    line(g, seal, 0.012, (t) => inner(edge, t), 40)
  }

  const release = doorTrim(d, g, inner, shell, pane, {
    group,
    box,
    mesh,
    line,
    surface,
    finish,
    lit,
    seal,
    dark,
    chrome,
    gloss,
    mix,
    lerp,
    vec,
  })
  letteringOn(surface, d, (u, v) => {
    const x = -0.499 + (u - 0.5) * 0.773 * sign
    const y = base(x) + 0.205 + (v - 0.5) * 0.29
    return [x, y, width(x, y) + 0.0018]
  })
  const quarter = (u, v) => pane(lerp(0.57, 1.11, u), v)
  surface(g, gloss, 36, 12, quarter)
  line(g, gloss, 0.012, (u) => quarter(u, 0))
  line(g, seal, 0.008, (u) => quarter(u, 1))
  line(g, seal, 0.007, (v) => quarter(1, v))
  line(g, seal, 0.014, (u) => pane(lerp(-0.83, 0.57, u), 1))
  line(g, gloss, 0.014, (v) => pane(0.573, v))
  sideCameras(g, width, pane, cameraHelpers)
  line(g, orange, 0.004, (u) => low(-1.935, 0.32 + u * 0.169))
  return { ...release, setGlass: movingGlass(d) }
}
const roof = (x, t) => {
  const p = roofEdge(x)
  const k = clamp((2.13 - x) / 1.1)
  return [
    x - 0.056 * (1 - t * t) * clamp((0.88 - x) / 1.04) + 0.062 * (1 - t * t) * (1 - k),
    p[1] + (0.031 + 0.012 * (1 - k)) * (1 - t * t),
    p[2] * t,
  ]
}

const tail = (t, v) => {
  const p = roof(2.13, t)
  const q = low(2.13, base(2.13))
  const y = lerp(p[1], q[1], v)
  return [p[0] + (0.011 * sin(v * PI) - 0.046 * bump(v - 0.188, 0.049)) * (1 - t ** 6), y, t * width(2.13, y)]
}
function canopy(g, hatch) {
  const windshield = (u, t) => {
    const x = lerp(-1, -0.16, u)
    const edge = roofEdge(x)
    return [x - lerp(0.107, 0.056, u) * (1 - t * t), edge[1] + 0.031 * (1 - t * t), edge[2] * t]
  }
  surface(g, glass, 40, 24, windshield)
  windshieldCamera(g, windshield, cameraHelpers)
  // A pair of low-profile blades park along the curved base of the glass.
  const wiper = (v, offset) => {
    const p = windshield(0.046 + 0.019 * v * v, 0.035 + 0.85 * v)
    p[0] -= offset * 0.55
    p[1] += offset
    return p
  }
  line(g, seal, 0.0065, (t) => wiper(t, 0.008))
  line(g, dark, 0.005, (t) => wiper(0.43 + 0.53 * t, 0.016 - 0.012 * t), 14)
  box(g, dark, wiper(0.42, 0.013), [0.026, 0.019, 0.047], 0.005)
  const trim = (u, v) => {
    let p = windshield(u, v)
    p[0] -= 0.003
    p[1] += 0.003
    return p
  }
  surface(g, gloss, 4, 44, (u, v) => trim(u * 0.06, v))
  surface(g, gloss, 4, 44, (u, v) => trim(1 - u * 0.049, v))
  surface(g, gloss, 48, 4, (u, v) => trim(u, 1 - v * 0.045))
  for (const [start, end, parent] of [
    [-0.16, 0.88, g],
    [0.88, 2.13, hatch],
  ]) {
    surface(parent, gold, 44, 22, (u, v) => roof(lerp(start, end, u), v))
    surface(parent, parent === g ? headliner : dark, 32, 14, (u, v) => {
      const p = roof(lerp(start, end, u), v)
      p[1] -= 0.046
      p[2] *= 0.982
      return p
    })
  }
  line(hatch, seal, 0.003, (t) => roof(0.88, t))
  const pillar = (u, v) => {
    let p = mix(roofEdge(lerp(-1, 1.11, u)), pane(lerp(-0.83, 1.11, u), 1), v)
    p[1] += 0.012 * sin(PI * v)
    p[2] += 0.014 * sin(PI * v)
    return p
  }
  surface(g, gold, 80, 10, pillar)
  // Weather stripping and a fabric headliner span both sides of the roof rail.
  const lining = (u, v) => {
    const p = pillar(u, v)
    p[1] -= 0.012 + 0.028 * (1 - v)
    p[2] -= 0.016 + 0.01 * (1 - v)
    return p
  }
  surface(g, headliner, 80, 8, lining)
  for (const edge of [0, 1]) {
    surface(g, seal, 80, 2, (u, v) => mix(lining(u, edge), pillar(u, edge), v))
  }
  surface(g, charcoal, 36, 3, (u, v) => {
    const p = lining(0.687 + 0.272 * u, 1)
    const end = [0.576 + 0.214 * u, 0.827, 0.707]
    return mix(end, p, v)
  })
  // Round the A-pillar feet onto the instrument panel. A continuous
  // rear liner keeps the cabin sealed even at steep over-the-shoulder angles.
  surface(g, charcoal, 28, 8, (u, v) => {
    const p = mix(lining(0, u), [-0.913 + 0.084 * u, 0.893, 0.71 + 0.059 * u], v)
    p[2] -= 0.008 * sin(PI * v)
    return p
  })
  surface(g, charcoal, 20, 6, (u, v) => {
    const p = lining(0.074 * u, 0)
    return mix(p, [-0.98 + 0.081 * u, 0.934, 0.666 + 0.081 * (1 - (1 - u) ** 3)], v)
  })
  surface(g, charcoal, 24, 6, (u, v) => mix([0.798, 1.365, 0.64 * u], [0.794, 1.275, 0.664 * u], v))
  surface(g, charcoal, 28, 6, (u, v) =>
    mix([0.794, 0.775 + 0.557 * u, 0.58], [0.593, 0.775 + 0.535 * u, 0.722 - 0.061 * u ** 3], v),
  )
  surface(g, dark, 40, 4, (u, v) => mix(hoodEnd(u), [-0.956, 0.932, 0.784 * u], v))
  // Close the shoulder under the rear quarter glass with a continuous
  // transverse profile that eases out into the trailing edge of the hatch.
  surface(g, gold, 58, 24, (u, v) => {
    const x = lerp(1.11, 2.13, u)
    const high = roofEdge(x),
      bottom = ridge(x)
    let p = mix(high, bottom, v)
    const end = v < 1 / 3 ? pillar(1, v * 3) : mix(sill(1.11), ridge(1.11), (v - 1 / 3) * 1.5)
    if (v >= 1 / 3) end[2] += 0.006 * sin(PI * (v - 1 / 3) * 1.5)
    const flat = mix(roofEdge(1.11), ridge(1.11), v)
    p = p.map((c, i) => c + (end[i] - flat[i]) * (1 - u) ** 3)
    p[2] += 0.033 * sin(PI * v) * (1 - u) * Math.sin(Math.PI * u)
    return p
  })
  line(hatch, seal, 0.003, (u) => roofEdge(lerp(0.88, 2.13, u)))
  surface(hatch, dark, 48, 3, (u, v) => {
    const p = roofEdge(lerp(0.88, 2.13, u))
    p[1] -= 0.046 * v
    p[2] *= 1 - 0.018 * v
    return p
  })
  // Mark the sloping liftgate once across the center seam.
  if (hatch.scale.z > 0)
    letteringOn(surface, hatch, (u, v) => {
      const z = (0.5 - u) * 1.03,
        x = 1.741 + (0.5 - v) * 0.402
      const p = roof(x, Math.abs(z) / roofEdge(x)[2])
      return [p[0] + 0.001, p[1] + 0.002, z]
    })
  surface(hatch, gold, 36, 52, tail)

  // The smoked lens sits inside a dark recess, below a projecting upper lip.
  surface(hatch, seal, 60, 12, (t, v) => {
    const p = tail(t, 0.142 + 0.126 * v)
    p[0] += 0.002
    return p
  })
  for (const [a, b, mat, off] of [
    [0.002, 0.16, gloss, 0.006],
    [0.051, 0.124, dark, 0.008],
    [0.144, 0.164, red, 0.009],
    [0.148, 0.153, lit(0xff795b), 0.01],
  ]) {
    surface(hatch, mat, 64, 6, (u, v) => {
      const t = off > 0.008 ? u * 0.971 : u
      const p = tail(t, lerp(a, b, v))
      p[0] += off
      return p
    })
  }
  const halo = new T.MeshBasicMaterial({
    color: 0xe60501,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false,
  })
  const grad = document.createElement('canvas')
  grad.width = 128
  grad.height = 128
  const ctx = grad.getContext('2d')
  const fade = ctx.createLinearGradient(0, 128, 0, 0)
  fade.addColorStop(0, '#fff9')
  fade.addColorStop(0.48, '#ffffff43')
  fade.addColorStop(0.87, '#ffffff20')
  fade.addColorStop(1, '#fff0')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, 128, 128)
  halo.map = new T.CanvasTexture(grad)
  surface(hatch, halo, 58, 12, (u, v) => {
    const p = tail(u * 0.975, 0.158 + v * 0.111)
    p[0] += 0.008
    return p
  })
  line(hatch, seal, 0.003, (u) => tail(1, u))
  surface(hatch, dark, 52, 16, (u, v) => {
    const p = tail(u, v)
    p[0] -= 0.055
    p[2] *= 0.975
    return p
  })
  surface(hatch, dark, 52, 3, (u, v) => {
    let p = tail(u, 1)
    p[0] -= 0.055 * v
    p[2] *= 1 - 0.025 * v
    return p
  })
  surface(hatch, dark, 30, 3, (u, v) => {
    let p = tail(1, u)
    p[0] -= 0.055 * v
    p[2] *= 1 - 0.025 * v
    return p
  })
  const bumper = (t, v) => {
    const p = tail(t, 1)
    return [p[0] + 0.029 * sin(PI * v) - 0.012 * v, p[1] - 0.208 * v, p[2] - 0.057 * t * v]
  }
  surface(g, dark, 56, 12, bumper)
  surface(g, gloss, 56, 4, (t, v) => {
    const p = bumper(t, v * 0.15)
    p[0] += 0.0016
    return p
  })
  surface(g, seal, 30, 2, (t, v) => {
    let p = bumper(0.38 + t * 0.599, 0.011 + v * 0.093)
    p[0] += 0.003
    return p
  })
  surface(g, lit(0x88221c), 24, 2, (t, v) => {
    const p = bumper(0.744 + t * 0.232, 0.024 + v * 0.071)
    p[0] += 0.004
    return p
  })
  line(g, seal, 0.012, (t) => bumper(t, 1))
  line(g, gloss, 0.005, (t) => bumper(t, 0.927), 54)
  line(g, seal, 0.003, (t) => bumper(0.877, 0.18 + 0.612 * t))
  line(g, lit(0x751914), 0.009, (t) => {
    const p = low(1.875 + t * 0.255, base(1.875 + t * 0.255))
    p[2] += 0.002
    return p
  })
}

export function car(scene) {
  const root = group(scene),
    pivots = {},
    doors = {},
    markers = {}
  const hinge = group(root, 0.88, 1.371, 0)
  const lid = group(hinge, -0.88, -1.371, 0)
  hinge.userData.part = 'trunk'
  pivots.trunk = hinge
  markers.trunk = group(lid, 2.196, 0.786, 0)
  for (const s of [1, -1]) {
    const sideGroup = group(root)
    sideGroup.scale.z = s
    const lidSide = group(lid)
    lidSide.scale.z = s
    const pivot = group(sideGroup, -0.848, 0.852, 0.881)
    const door = group(pivot, 0.848, -0.852, -0.881)
    const id = s === 1 ? 'left' : 'right'
    pivot.userData.part = id
    pivots[id] = pivot
    markers[id] = group(door, 0.036, 0.792, 0.977)
    front(sideGroup)
    doors[id] = side(sideGroup, door, s)
    canopy(sideGroup, lidSide)

    box(sideGroup, dark, [-0.074, 0.272, 0.775], [1.92, 0.127, 0.223], 0.032)
    line(sideGroup, chrome, 0.007, (u) => [-0.864 + u * 1.24, 0.342, 0.829])
    box(sideGroup, dark, [-1.057, 0.592, 0.342], [0.373, 0.593, 0.797], 0.056)
    box(sideGroup, charcoal, [0.697, 0.717, 0.671], [0.29, 0.684, 0.189], 0.073).rotation.z = -0.26
    box(sideGroup, dark, [0.891, 0.858, 0.574], [0.101, 0.935, 0.24], 0.043)
    line(sideGroup, seal, 0.014, (u) => {
      const p = roofEdge(lerp(-0.99, 0.82, u))
      p[1] -= 0.022
      return p
    })
    line(sideGroup, gloss, 0.008, (u) => mix(hoodEnd(1), sill(-0.83), u))
    box(sideGroup, dark, [-0.895, 0.845, 0.805], [0.097, 0.084, 0.116], 0.022)
  }
  box(root, charcoal, [0, 0.236, 0], [4.082, 0.156, 1.329], 0.072)
  box(root, seal, [-1.595, 0.458, 0], [0.89, 0.425, 1.31], 0.097)
  box(root, charcoal, [1.514, 0.357, 0], [1.245, 0.178, 1.368], 0.046)
  box(root, charcoal, [0.845, 0.849, 0], [0.09, 1.019, 1.305], 0.041)
  centerCameras(root, lid, cameraHelpers)
  plate(root, { box, mesh, gloss, dark, chrome })
  cargoBay(root, lid, {
    group,
    box,
    mesh,
    surface,
    line,
    finish,
    lit,
    black,
    seal,
    gloss,
    dark,
    chrome,
    roofEdge,
    tail,
  })
  // Electric lift supports are anchored to the wheel housings and lid.
  function actuator(frame, lower, length, radius) {
    const strut = mesh(group(frame), new T.CylinderGeometry(radius, radius, 1, 14), seal)
    const rod = mesh(group(frame), new T.CylinderGeometry(radius / 2, radius / 2, 1, 14), chrome)
    const up = new T.Vector3(0, 1, 0)
    function span(obj, a, b) {
      obj.position.lerpVectors(a, b, 0.5)
      obj.scale.y = a.distanceTo(b)
      obj.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize())
    }
    return (upper) => {
      const mid = lower.clone().lerp(upper, length / lower.distanceTo(upper))
      span(strut, lower, mid)
      span(rod, mid, upper)
    }
  }
  const supports = [1, -1].map((s) => {
    const extend = actuator(root, new T.Vector3(1.317, 1.187, s * 0.599), 0.324, 0.018)
    const joint = new T.Vector3(1.753, 1.048, s * 0.599).sub(hinge.position)
    return () => extend(joint.clone().applyQuaternion(hinge.quaternion).add(hinge.position))
  })
  // Short linkages remain attached to both ends while the dihedral panels travel.
  const links = ['left', 'right'].map((id) => {
    const pivot = pivots[id],
      frame = pivot.parent
    const socket = new T.Vector3(-0.906, 0.844, 0.833)
    const link = mesh(group(frame), new T.CylinderGeometry(0.024, 0.023, 1, 12), dark)
    // Powered door stay, with its cylinder low in the forward jamb.
    const foot = new T.Vector3(-0.962, 0.425, 0.864)
    const tip = new T.Vector3(0.011, -0.105, -0.032)
    const extend = actuator(frame, foot, 0.255, 0.016)
    box(frame, dark, foot.toArray(), [0.061, 0.069, 0.061], 0.014)
    mesh(frame, new T.SphereGeometry(0.024, 12, 8), gloss, ...foot.toArray())
    mesh(pivot, new T.SphereGeometry(0.021, 12, 8), seal, ...tip.toArray())
    const axle = new T.Vector3(0, 1, 0)
    mesh(frame, new T.SphereGeometry(0.039, 14, 10), gloss, ...socket.toArray())
    return () => {
      extend(tip.clone().applyQuaternion(pivot.quaternion).add(pivot.position))
      const point = new T.Vector3(0.049, 0.029, -0.053).applyQuaternion(pivot.quaternion).add(pivot.position)
      link.position.lerpVectors(socket, point, 0.5)
      link.scale.y = socket.distanceTo(point)
      link.quaternion.setFromUnitVectors(axle, point.sub(socket).normalize())
    }
  })
  const terminal = starlink(lid, { group, mesh, surface, finish, dark, seal, gloss, roof, roofEdge })
  const screen = cabin(root, {
    T,
    group,
    mesh,
    box,
    line,
    surface,
    finish,
    lit,
    dark,
    charcoal,
    gloss,
    seal,
    black,
    lerp,
  })
  batch(root)
  for (const id of ['left', 'right']) {
    const door = doors[id]
    door.switch = root.getObjectByName(id === 'left' ? 'windowLeft' : 'windowRight')
    // Keep the close button within reach when the lever rises out of view.
    door.anchor = door.lever.getWorldPosition(new T.Vector3())
  }
  for (const adjust of [...supports, ...links]) adjust()
  return {
    root,
    markers,
    doors,
    screen,
    terminal,
    glass,
    pose(values) {
      for (const id of ['left', 'right']) {
        const t = values[id],
          p = pivots[id]
        p.rotation.set(-0.35 * t, -0.889 * t, 1.188 * t, 'YZX')
        p.position.set(-0.848 - 0.068 * t, 0.852 + 0.06 * t, 0.881 + 0.165 * t + 0.091 * sin(t * PI))
      }
      hinge.rotation.z = 1.007 * values.trunk
      for (const adjust of supports) adjust()
      for (const adjust of links) adjust()
    },
  }
}
