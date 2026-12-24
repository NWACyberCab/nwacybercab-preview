import * as T from 'three'
import { lens } from './details.js'

// The luggage tub, jambs and sill share one section. Lengths are scene
// metres. The contour is estimated from photos, not a fit specification.
const front = 1.016,
  rear = 2.037,
  floor = 0.535
const { sin, cos, PI, exp, sqrt, max, min } = Math
const blend = (a, b, t) => a + (b - a) * t
const mix = (a, b, t) => a.map((x, i) => blend(x, b[i], t))
const round = (t) => sqrt(max(0, 1 - t * t))
const bump = (x, r) => exp(-((x / r) ** 2))

// Cross-section at a given station, starting at the inside of the mat.
// The shoulder curls down at the tail and blends into the vertical jamb.
function cargoSection(roofEdge, u, v) {
  const x = blend(front, rear, u)
  const radius = 0.095
  const arch = bump(x - 1.37, 0.265)
  const ceiling = roofEdge(x)[1] - 0.066 - 0.073 * (1 - round(max(0, (u - 0.91) / 0.09)))
  const height = (ceiling - floor) * v
  const fillet = radius * (1 - round(max(0, 1 - height / radius)))
  const width = 0.483 + 0.044 * v + 0.008 * sin(v * PI) - 0.052 * arch * (1 - v) ** 1.33
  const shoulder = 0.046 * (1 - round(max(0, 1 - u / 0.09))) + 0.021 * bump(u, 0.17) * v
  return [x, floor + height, width - fillet - shoulder]
}

export function cargoBay(
  root,
  lid,
  { group, box, mesh, surface, line, finish, lit, black, seal, gloss, dark, chrome, roofEdge, tail },
) {
  const mat = finish(0x242426, 0.035, 0.81, { envMapIntensity: 0.2, vertexColors: true })
  const liner = finish(0x29292b, 0.08, 0.63, { envMapIntensity: 0.35 })
  const scuff = finish(0x212124, 0.15, 0.46, { envMapIntensity: 0.35 })
  const lip = finish(0x353537, 0.19, 0.42, { envMapIntensity: 0.42 })
  const underside = finish(0x29292b, 0.03, 0.82, { emissive: 0x151416, envMapIntensity: 0.3 })
  const recessed = finish(0x131315, 0.05, 0.75, { emissive: 0x09090b, envMapIntensity: 0.18 })
  const lamp = lit(0xf5f4e9)
  // Bake the falloff toward the back wall and around the molded returns.
  function shaded(parent, n, m, fn, tint) {
    const patch = surface(parent, mat, n, m, fn)
    const colors = []
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        const k = tint(i / n, j / m)
        colors.push(k, k, k * 1.015)
      }
    patch.geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  }
  const side = (u, v) => cargoSection(roofEdge, u, v)
  const crown = (u) => side(u, 1)
  const end = (v) => side(1, v)
  const atFloor = (u) => side(u, 0)
  const threshold = (t) => [rear, floor, end(0)[2] * t]
  const bumper = (t) => tail(t, 1)
  // Close the volume beneath the mat and in front of the seat backs.
  box(root, seal, [1.455, 0.451, 0], [1.159, 0.147, 1.186], 0.035)
  box(root, dark, [0.936, 0.855, 0], [0.153, 0.912, 1.237], 0.046)
  box(root, liner, [0.978, 0.913, 0], [0.07, 0.754, 0.973], 0.032)
  box(root, seal, [1.009, 0.913, 0], [0.016, 0.699, 0.83], 0.008)
  // Recessed vertical flutes with four slender louvered ventilation slots.
  for (let i = -7; i <= 7; i++) {
    const z = i * 0.054
    const slotted = Math.abs(i) === 2 || Math.abs(i) === 6
    const top = slotted ? 0.97 : 1.247
    box(root, liner, [1.014, (top + 0.564) / 2, z], [0.029, top - 0.564, 0.047], 0.008)
    if (slotted) {
      box(root, black, [1.018, 1.111, z], [0.013, 0.27, 0.046], 0.006)
      for (let j = 0; j < 16; j++)
        box(root, scuff, [1.026, 0.986 + 0.0165 * j, z], [0.009, 0.005, 0.04], 0).rotation.z = -0.22
    }
  }
  box(root, scuff, [1.016, 1.263, 0], [0.025, 0.024, 0.845], 0.008)
  box(root, scuff, [1.016, 0.55, 0], [0.024, 0.032, 0.858], 0.008)
  for (const sign of [1, -1]) {
    const g = group(root),
      h = group(lid)
    g.scale.z = h.scale.z = sign
    // Softened wheel wells and a continuous, longitudinally grooved mat.
    const uv = (v) => v * v
    shaded(
      g,
      52,
      28,
      (u, v) => side(u, uv(v)),
      (u, v) => {
        const depth = 0.39 + 0.6 * u
        return (
          depth * (0.75 - 0.24 * bump(v, 0.32) + 0.15 * bump(v - 0.86, 0.25)) +
          0.66 * bump(u - 0.69, 0.17) * bump(v - 0.59, 0.17)
        )
      },
    )
    const matPoint = (u, v) => {
      const p = atFloor(u)
      p[2] *= v
      return p
    }
    shaded(g, 52, 18, matPoint, (u, v) => (0.24 + 0.46 * u) * (1 - 0.56 * v ** 5) * (1 - 0.6 * bump(u, 0.07)))
    for (let j = 0; j < 7; j++) {
      const z = 0.025 + j * 0.05
      shaded(
        g,
        24,
        6,
        (u, v) => {
          const roundEnd = (1 - round(2 * v - 1)) * 0.008
          const x = blend(front + 0.024 + roundEnd, rear - 0.058 - roundEnd, u)
          return [x, floor + 0.0048 * round(v * 2 - 1), z + 0.018 * (2 * v - 1)]
        },
        (u, v) => (0.3 + 0.47 * u) * (1 - 0.35 * (j / 7) ** 3) * (0.51 + 0.49 * sin(PI * v)),
      )
    }
    line(g, seal, 0.0045, atFloor, 38)
    // Turn the leading corner into the cabin partition, with a radiused cap.
    surface(g, liner, 26, 6, (v, t) => {
      const a = side(0, uv(v)),
        b = [1.022, a[1], min(0.393, a[2] - 0.018)]
      return mix(a, b, t)
    })
    line(g, dark, 0.005, (v) => side(0, uv(v)), 32)
    const header = (t) => [front, crown(0)[1] + 0.014 * (1 - t * t), t * crown(0)[2]]
    surface(g, scuff, 24, 5, (t, v) => mix(header(t), [0.88, 1.342 - 0.017 * t * t, t * 0.63], v))
    surface(g, liner, 14, 1, (t, v) => mix(header(t), [1.01, 1.25, t * 0.448], v))
    line(g, seal, 0.012, header, 24)

    // The inner weatherstrip follows the lower contour, separate from
    // the much wider painted edge. A drain gutter carries the lift strut.
    const outer = (u) => roofEdge(blend(0.88, 2.13, u))
    const ledge = (u, v) => {
      const p = mix(crown(u), outer(u), v)
      p[1] -= (0.026 * sin(PI * v) + 0.048 * sin(PI * v) ** 0.45) * (1 - 0.71 * u ** 5)
      p[0] -= 0.043 * sin(PI * v) * u ** 5
      p[2] -= 0.013 * sin(PI * v)
      return p
    }
    surface(g, scuff, 56, 16, ledge)
    surface(g, scuff, 20, 4, (t, v) => mix(ledge(0, t), [0.886, 1.331, 0.419 + t * 0.214], v))
    line(g, seal, 0.014, crown, 62)
    line(g, dark, 0.006, (u) => ledge(u, 0.115), 52)
    line(g, seal, 0.006, (u) => ledge(u, 0.87), 52)
    const jamb = (v, t) => {
      const a = end(uv(v)),
        b = tail(1, 1 - uv(v))
      const p = mix(a, b, t)
      p[0] -= 0.043 * sin(t * PI)
      // Match the gutter exactly where the side turns into the tail.
      const top = ledge(1, t),
        flat = mix(end(1), tail(1, 0), t)
      p[1] += (top[1] - flat[1]) * v ** 7
      p[2] += (top[2] - flat[2]) * v ** 7
      return p
    }
    surface(g, scuff, 28, 16, jamb)
    line(g, seal, 0.014, (v) => end(uv(v)), 30)
    line(g, dark, 0.006, (v) => jamb(v, 0.115), 26)
    // Wrap the bottom of the jamb onto the bumper and close the step
    // below the threshold, including both rounded corners.
    const sill = (t, v) => {
      const p = mix(threshold(t), bumper(t * 0.45), v)
      p[1] += 0.01 * sin(v * PI)
      return p
    }
    surface(g, scuff, 28, 8, sill)
    surface(g, scuff, 16, 8, (t, v) => {
      const p = mix(jamb(0, t), bumper(0.45 + t * 0.55), v)
      const left = sill(1, v),
        flat = mix(threshold(1), bumper(0.45), v)
      p[1] += (left[1] - flat[1]) * (1 - t)
      return p
    })
    line(g, seal, 0.014, threshold, 14)
    line(g, dark, 0.005, (v) => sill(v, 0.26), 16)
    // Side courtesy lamps sit just proud of the curved trim.
    const [x, y, z] = side(0.685, 0.547)
    box(g, seal, [x, y, z - 0.001], [0.159, 0.044, 0.022], 0.01).rotation.y = -0.022
    box(g, lip, [x, y, z - 0.012], [0.126, 0.018, 0.006], 0.003)
    box(g, lamp, [x, y, z - 0.016], [0.115, 0.011, 0.004], 0.002)
    const stop = jamb(0.458, 0.746)
    box(g, dark, stop, [0.046, 0.078, 0.074], 0.012)
    box(g, seal, [stop[0] + 0.025, stop[1], stop[2]], [0.026, 0.043, 0.042], 0.008)
    for (let j = 0; j < 10; j++) box(g, seal, [2.003, 0.549, 0.108 + j * 0.028], [0.046, 0.003, 0.009], 0.001)
    // Ball joints for the telescoping stays and a short hinge near the roof.
    box(g, seal, [1.317, 1.163, 0.599], [0.089, 0.048, 0.059], 0.014).rotation.z = -0.302
    mesh(g, new T.SphereGeometry(0.022, 12, 8), gloss, 1.317, 1.187, 0.599)
    box(h, dark, [1.753, 1.074, 0.599], [0.085, 0.051, 0.055], 0.014).rotation.z = -0.303
    mesh(h, new T.SphereGeometry(0.021, 12, 8), gloss, 1.753, 1.048, 0.599)
    box(g, dark, [0.914, 1.319, 0.526], [0.082, 0.075, 0.068], 0.012).rotation.z = -0.23
    box(h, seal, [0.944, 1.344, 0.526], [0.138, 0.035, 0.041], 0.011).rotation.z = -0.29
    mesh(g, new T.CylinderGeometry(0.021, 0.021, 0.082, 16), scuff, 0.893, 1.349, 0.526).rotation.x = PI / 2
  }
  box(root, liner, [2.001, 0.541, 0], [0.063, 0.015, 0.768], 0.006)
  box(root, seal, [2.01, 0.549, 0], [0.053, 0.012, 0.135], 0.005)
  line(root, chrome, 0.0045, (t) => [2.01, 0.555 + 0.021 * sin(t * PI), 0.025 * cos(t * PI)], 14)

  // The camera and all of the trim on the underside rotate with the hatch.
  // Use the slope of the liftgate as the local frame for the inner pressing.
  const panel = group(lid, 1.52, 1.183, 0)
  panel.rotation.z = -0.295
  box(panel, underside, [0, -0.023, 0], [1.009, 0.061, 0.987], 0.031)
  box(panel, recessed, [0, -0.054, 0], [0.892, 0.016, 0.876], 0.008)
  box(panel, underside, [0, -0.056, 0], [0.858, 0.02, 0.839], 0.009)
  for (const s of [-1, 1]) {
    box(panel, recessed, [0.267, -0.067, s * 0.316], [0.177, 0.011, 0.104], 0.005)
    box(panel, underside, [0.267, -0.07, s * 0.316], [0.141, 0.01, 0.077], 0.005)
    for (const x of [-0.424, 0.424])
      mesh(panel, new T.CylinderGeometry(0.012, 0.012, 0.007, 16), recessed, x, -0.056, s * 0.461)
  }
  box(panel, recessed, [0.222, -0.074, 0], [0.096, 0.047, 0.148], 0.016)
  lens(panel, [0.22, -0.097, 0], [-0.21, -1, 0], 0.022, { mesh, gloss, seal })
  box(lid, underside, [2.091, 0.69, 0], [0.077, 0.345, 0.956], 0.029)
  box(lid, recessed, [2.052, 0.664, 0], [0.016, 0.154, 0.442], 0.008)
  box(lid, underside, [2.049, 0.661, 0], [0.014, 0.12, 0.413], 0.006)
  box(lid, seal, [2.093, 0.529, 0], [0.109, 0.159, 0.098], 0.018)
  box(lid, gloss, [2.06, 0.499, 0], [0.071, 0.062, 0.061], 0.007)
  box(lid, black, [2.028, 0.509, 0], [0.015, 0.028, 0.019], 0.004)
  // Low-voltage close switch beside the latch. The small car outline is
  // modeled in the button plane so it stays legible at steep viewing angles.
  const button = group(lid, 2.143, 0.463, 0.137)
  box(button, recessed, [0, 0, 0], [0.062, 0.021, 0.111], 0.009)
  box(button, lip, [0, -0.009, 0], [0.047, 0.009, 0.093], 0.004)
  box(button, liner, [0, -0.011, 0], [0.043, 0.009, 0.089], 0.003)
  const glyph = [
    [-20, -3],
    [-21, 0],
    [-17, 3],
    [-12, 4],
    [-5, 8],
    [5, 8],
    [10, 6],
    [19, 14],
    [22, 13],
    [19, 14],
    [10, 6],
    [19, 4],
    [20, -3],
    [16, -3],
    [13, -6],
    [10, -3],
    [-9, -3],
    [-12, -6],
    [-15, -3],
    [-20, -3],
  ]
  line(
    button,
    lamp,
    0.00072,
    (t) => {
      const [z, x] = glyph[Math.round(t * (glyph.length - 1))]
      return [x * 0.001, -0.016, z * 0.001]
    },
    glyph.length - 1,
  )
}
