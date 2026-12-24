import * as T from 'three'

// Glass, retaining ring and recessed aperture for the eight external cameras.
// Orient each part in the parent frame to keep the small meshes batchable.
const sensorGlass = new T.MeshStandardMaterial({
  color: 0x102039,
  roughness: 0.085,
  metalness: 0.48,
  envMapIntensity: 0.78,
})
const sensorRim = new T.MeshStandardMaterial({ color: 0x424852, metalness: 0.69, roughness: 0.3 })
export function lens(parent, point, axis, radius, { mesh, gloss, seal }) {
  const n = new T.Vector3(...axis).normalize()
  const rotation = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), n)
  const add = (geometry, material, depth) => {
    const p = new T.Vector3(...point).addScaledVector(n, depth * radius)
    mesh(parent, geometry, material, ...p.toArray()).quaternion.copy(rotation)
  }
  const barrel = new T.CylinderGeometry(radius, radius * 1.07, radius * 0.51, 24)
  add(barrel.rotateX(Math.PI / 2), seal, -0.17)
  add(new T.TorusGeometry(radius * 0.91, radius * 0.063, 6, 24), sensorRim, 0.09)
  add(new T.TorusGeometry(radius * 0.71, radius * 0.13, 6, 24), gloss, 0.1)
  add(new T.SphereGeometry(radius * 0.63, 18, 10).scale(1, 1, 0.37), sensorGlass, 0.08)
}

export function sideCameras(parent, width, pane, helpers) {
  const { surface, gold, gloss, seal, dark, line } = helpers
  // Rounded triangular fairing flows out of the fender into a rear-facing
  // black bezel. The rear edge sweeps forward as it leaves the body.
  const frame = new T.CatmullRomCurve3(
    [
      [0.031, -0.003],
      [0.038, 0.004],
      [0.032, 0.021],
      [0.021, 0.036],
      [0.012, 0.04],
      [-0.012, 0.04],
      [-0.032, 0.035],
      [-0.04, 0.03],
      [-0.043, 0.018],
      [-0.043, 0.002],
      [-0.038, -0.003],
      [0, -0.004],
    ].map(([v, w]) => new T.Vector3(0, v, w)),
    true,
  )
  const point = (u, v, w) => {
    const x = -1.28 + u * (0.151 + v * 0.61 - 0.57 * w)
    const y = 0.805 + u * v
    return [x, y, width(x, y) + w * u ** 1.4 + 0.0035 * Math.sin(u * Math.PI)]
  }
  const pod = (u, t) => {
    const p = frame.getPoint(t)
    return point(u, p.y, p.z)
  }
  surface(parent, gold, 20, 48, pod)
  const center = point(1, 0, 0.019)
  surface(parent, gloss, 48, 5, (t, u) => pod(1, t).map((q, i) => center[i] + u * (q - center[i])))
  line(parent, gold, 0.0022, (t) => pod(1, t), 48)
  lens(parent, center, [0.97, -0.44, 0.48], 0.0157, helpers)

  // The pillar sensor sits flush in the stationary quarter glass near its
  // leading edge. The tiny viewing aperture tapers toward the rear.
  const inset = (u, v) => {
    const p = pane(0.615 + 0.063 * u, 0.776 + (v - 0.5) * (0.181 - 0.076 * u))
    p[2] += 0.0014 + 0.0008 * Math.sin(Math.PI * u)
    return p
  }
  surface(parent, dark, 12, 5, inset)
  line(parent, seal, 0.001, (t) => inset(0, t), 8)
  lens(parent, inset(0.57, 0.5), [-0.22, 0.44, 1], 0.012, helpers)
}

export function windshieldCamera(parent, windshield, helpers) {
  const { surface, gloss, dark } = helpers
  // Frit and two small optical ports in the upper centre of the windscreen.
  // Each mirrored half contributes one camera.
  const patch = (u, v, depth) => {
    const t = u * (0.117 + 0.074 * v)
    const p = windshield(0.779 + 0.19 * v + u ** 4 * (1 - v) * 0.024, t)
    p[1] += depth
    return p
  }
  surface(parent, gloss, 18, 10, (u, v) => patch(u, v, 0.0015))
  surface(parent, dark, 12, 8, (u, v) => patch(u * (0.75 - 0.34 * v), 0.155 + 0.458 * v, 0.0024))
  const p = patch(0.273, 0.43, 0.004)
  lens(parent, p, [-0.47, 0.89, 0.035], 0.012, helpers)
}

export function centerCameras(root, lid, helpers) {
  const { surface, dark, gloss, box } = helpers
  // Flared, tapered housing directly beneath the gold bumper edge.
  surface(root, dark, 32, 8, (u, v) => {
    const a = 2 * Math.PI * u
    const round = (t) => Math.sign(t) * Math.abs(t) ** 0.59
    return [
      -2.206 + 0.022 * round(Math.cos(a)),
      0.284 + 0.046 * v,
      (0.0175 + 0.03 * v ** 1.56) * round(Math.sin(a)),
    ]
  })
  box(root, gloss, [-2.215, 0.327, 0], [0.034, 0.008, 0.094], 0.004)
  box(root, dark, [-2.207, 0.285, 0], [0.041, 0.004, 0.036], 0.002)
  lens(root, [-2.228, 0.307, 0], [-1, -0.13, 0], 0.016, helpers)
  // The flush rear lens travels with the smoked light blade on the liftgate.
  lens(lid, [2.204, 0.978, 0], [1, -0.103, 0], 0.0162, helpers)
}

// Painted lettering follows the curvature of the body panels. The same
// artwork is scaled down for the rear display plate.
function lettering() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 384
  const c = canvas.getContext('2d')
  c.setTransform(1.27, 0, 0, 1.27, -168, -392)
  c.strokeStyle = 'white'
  c.lineCap = 'round'
  c.lineJoin = 'round'
  function ink(points, thickness) {
    c.beginPath()
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
    c.lineWidth = thickness
    c.stroke()
  }
  ink([278, 424, 258, 427, 155, 501, 286, 494], 13)
  ink([261, 426, 288, 437, 329, 488, 365, 431], 14)
  ink([329, 487, 268, 596], 9)
  ink([426, 376, 347, 515, 452, 461, 375, 450], 13)
  ink([494, 421, 450, 497, 544, 476], 13)
  ink([478, 467, 548, 446, 491, 420], 12)
  ink([568, 406, 548, 498], 12)
  ink([564, 409, 666, 421, 553, 454, 660, 545], 12)
  ink([654, 539, 706, 589], 8)
  ink([699, 434, 689, 412, 608, 493, 750, 453], 12)
  ink([710, 496, 755, 405, 795, 546], 10)
  ink([727, 461, 912, 423, 804, 504, 875, 318], 10)
  ink([760, 404, 769, 432], 11)
  const map = new T.CanvasTexture(canvas)
  map.anisotropy = 4
  return map
}
const ink = lettering()
const script = new T.MeshStandardMaterial({
  map: ink,
  color: 0x17181c,
  roughness: 0.38,
  metalness: 0.07,
  side: T.DoubleSide,
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -1,
})
export function letteringOn(surface, g, fn) {
  const decal = surface(g, script, 52, 18, fn)
  decal.renderOrder = 1
}
export function plate(g, { box, mesh, gloss, dark, chrome }) {
  box(g, gloss, [2.212, 0.339, 0], [0.028, 0.171, 0.335], 0.013)
  box(g, dark, [2.227, 0.339, 0], [0.006, 0.159, 0.321], 0.003)
  const face = script.clone()
  face.color.set(0xfad899)
  face.emissive.set(0x392615)
  mesh(g, new T.PlaneGeometry(0.271, 0.101), face, 2.231, 0.339, 0).rotation.y = Math.PI / 2
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      mesh(g, new T.SphereGeometry(0.004, 8, 6), chrome, 2.231, 0.339 + 0.064 * t, 0.103 * s)
    }
}

export function doorTrim(
  d,
  g,
  inner,
  shell,
  pane,
  { group, box, mesh, line, surface, finish, lit, seal, dark, chrome, gloss, mix, lerp, vec },
) {
  const band = finish(0x404041, 0.04, 0.64, { envMapIntensity: 0.46 })
  const alloy = finish(0x72675e, 0.51, 0.39)
  const graphite = finish(0x313235, 0.08, 0.53, { envMapIntensity: 0.5 })
  const pad = finish(0x464648, 0.04, 0.57, { envMapIntensity: 0.48 })
  const amber = lit(0xf0e2c8)
  const insert = finish(0x6d6d6f, 0.2, 0.6, { envMapIntensity: 0.42 })
  const contour = (u, v, depth = 0) => {
    const p = inner(u, v)
    p[2] -= depth
    return p
  }
  // Padded upper rail, aluminum accent and a slender continuous light pipe.
  surface(d, band, 60, 12, (u, v) => contour(u, 0.701 + 0.295 * v, 0.007 + 0.007 * Math.sin(Math.PI * v)))
  line(d, seal, 0.009, (u) => contour(u, 0.703, 0.012))
  line(d, alloy, 0.004, (u) => contour(u, 0.707, 0.021))
  line(d, amber, 0.00095, (u) => contour(0.042 + 0.919 * u, 0.716, 0.023))
  for (const edge of [0, 1]) {
    line(d, seal, 0.006, (t) => mix(inner(edge, t), shell(edge, t), 0.36), 48)
    line(d, seal, 0.005, (u) => mix(inner(u, edge), shell(u, edge), 0.36))
  }
  // The rounded door card wraps down from the top rail into the handhold.
  const surround = (u, v) => {
    const x = lerp(-0.713, 0.341, u)
    const lip = 0.81 + 0.07 * u - 0.133 * (1 - u) ** 7
    const p = contour((x + 0.868) / 1.404, 0.7, 0.014)
    return [
      x + 0.027 * v * (1 - u) ** 4,
      lerp(p[1], lip, v),
      lerp(p[2], 0.742 + 0.028 * u, v) - 0.009 * Math.sin(Math.PI * v) + 0.079 * u ** 12,
    ]
  }
  surface(d, insert, 48, 9, surround)
  const undercut = (u, v) => {
    const p = surround(u, 1)
    p[1] -= 0.022 * Math.sin(0.5 * Math.PI * v)
    p[2] = lerp(p[2], 0.85, v ** 1.6)
    return p
  }
  surface(d, graphite, 48, 10, undercut)
  line(d, graphite, 0.003, (u) => undercut(u, 0.14), 48)
  surface(d, band, 6, 12, (u, v) => mix(surround(0, v), [-0.793, 0.783 - 0.129 * v, 0.832], u))
  // Recess behind the grip. The shelf rises to meet the dashboard at its
  // forward end and gradually widens to support the passenger's elbow.
  const rounded = (x, power) => Math.sign(x) * Math.pow(Math.abs(x), power)
  const shelf = (u, v) => {
    const t = (1 - Math.cos(u * Math.PI)) / 2
    const x = -0.726 + 1.029 * t
    const end = Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 10))
    const edge = 0.606 + 0.059 * t + 0.093 * (1 - t) ** 6
    return [x, edge - 0.016 * Math.sin(v * Math.PI), 0.844 - (0.132 + 0.048 * t) * v * end]
  }
  surface(d, insert, 52, 14, shelf)
  const skirt = (u, v) => {
    const p = shelf(u, 1)
    p[1] -= (0.167 + 0.073 * u) * v
    p[2] = lerp(p[2], 0.837, v ** 1.7 - 0.065 * Math.sin(Math.PI * v))
    return p
  }
  surface(d, insert, 52, 12, skirt)
  line(d, graphite, 0.006, (u) => shelf(u, 1), 60)
  line(d, alloy, 0.002, (u) => skirt(u, 0.061), 60)
  surface(d, dark, 52, 2, (u, v) => mix(skirt(u, 1), shelf(u, 0), v))
  const rail = (u, v) => {
    const a = Math.PI * 2 * v
    const end = Math.max(0, 1 - (2 * u - 1) ** 22) ** 0.38
    const rise = 0.016 * u + 0.008 * u * u
    return [
      -0.491 + 0.811 * u,
      0.672 + rise + 0.043 * rounded(Math.cos(a), 0.42) * end,
      0.72 + 0.033 * u ** 2 + (0.053 + 0.033 * u ** 1.5) * rounded(Math.sin(a), 0.43) * end,
    ]
  }
  surface(d, graphite, 72, 32, rail)
  surface(d, pad, 72, 22, (u, v) => {
    const p = rail(u, 0.777 + v * 0.446)
    p[1] += 0.003 * Math.sin(Math.PI * v)
    p[2] += 0.001 * (2 * v - 1)
    return p
  })
  line(d, seal, 0.0016, (u) => rail(u, 0.777), 72)
  line(d, band, 0.0011, (u) => rail(u, 0.827), 72)
  // The front of each armrest carries a single two-stage lift lever.
  // Its rear lip overhangs the finger recess. The window switches are on the dash.
  const bezel = group(d, -0.421, 0.717, 0.718)
  bezel.rotation.z = 0.027
  const hinge = group(bezel, -0.037, 0, 0)
  const lever = group(hinge, 0.037, 0, 0)
  lever.name = 'doorLever'
  function leverPlate(parent, mat, width, depth, y, radius) {
    const shape = new T.Shape()
    const w = width / 2,
      h = depth / 2,
      r = radius
    shape.moveTo(-w + r, -h)
    shape.lineTo(w - r, -h)
    shape.quadraticCurveTo(w, -h, w, -h + r)
    shape.lineTo(w, h - r)
    shape.quadraticCurveTo(w, h, w - r, h)
    shape.lineTo(-w + r, h)
    shape.quadraticCurveTo(-w, h, -w, h - r)
    shape.lineTo(-w, -h + r)
    shape.quadraticCurveTo(-w, -h, -w + r, -h)
    const geometry = new T.ExtrudeGeometry(shape, {
      depth: 0.004,
      curveSegments: 5,
      bevelSize: 0.0015,
      bevelThickness: 0.0015,
      bevelSegments: 3,
    })
    mesh(parent, geometry, mat, 0, y, 0).rotation.x = -Math.PI / 2
  }
  leverPlate(bezel, seal, 0.085, 0.073, -0.003, 0.016)
  leverPlate(lever, graphite, 0.074, 0.066, 0.0015, 0.014)
  // Raised dots and a small door pictogram moulded into the top face.
  const symbol = lit(0xd9dada)
  const strokes = [
    [
      [-10, -9],
      [-10, 2],
      [-3, 10],
      [6, 10],
      [6, -9],
      [-10, -9],
    ],
    [
      [-3, -8],
      [-3, 9],
    ],
    [
      [0, -4],
      [0, 1],
    ],
  ]
  for (const stroke of strokes) {
    for (let i = 1; i < stroke.length; i++) {
      const [a, b] = stroke[i - 1],
        [x, z] = stroke[i]
      line(lever, symbol, 0.00082, (t) => [-0.005 + lerp(a, x, t) / 1000, 0.007, lerp(b, z, t) / 1000], 2)
    }
  }
  for (const [index, pattern] of [0x15, 0x0f, 0x11, 0x1d].entries()) {
    for (let dot = 0; dot < 6; dot++) {
      if (!(pattern & (1 << dot))) continue
      mesh(
        lever,
        new T.SphereGeometry(0.0011, 8, 5),
        pad,
        0.02 + (dot % 3) * 0.0032,
        0.007,
        (index - 1.5) * 0.0073 + (Math.floor(dot / 3) - 0.5) * 0.0032,
      )
    }
  }
  // Two nested seals follow the rounded corners of the aperture.
  const path = []
  for (let i = 0; i <= 20; i++) path.push(inner(0, 1 - (0.83 * i) / 20))
  for (let i = 0; i < 9; i++) {
    const a = (i * Math.PI) / 18
    path.push(inner(0.096 * (1 - Math.cos(a)), 0.17 * (1 - Math.sin(a))))
  }
  for (let i = 0; i <= 24; i++) path.push(inner(0.096 + (0.788 * i) / 24, 0))
  for (let i = 0; i <= 9; i++) {
    const a = (i * Math.PI) / 18
    path.push(inner(0.884 + 0.116 * Math.sin(a), 0.22 * (1 - Math.cos(a))))
  }
  for (let i = 1; i <= 24; i++) path.push(inner(1, 0.22 + (0.78 * i) / 24))
  const c = new T.CatmullRomCurve3(path.map(vec))
  for (const [z, r, mat] of [
    [0, 0.017, seal],
    [0.037, 0.009, gloss],
    [0.063, 0.006, dark],
  ]) {
    mesh(g, new T.TubeGeometry(c, 96, r, 8, false), mat, 0, 0, z)
  }
  // Painted jamb returns and flush latch.
  const jamb = (t) => c.getPoint(t).toArray()
  surface(g, dark, 96, 1, (u, v) => {
    const p = jamb(u)
    p[2] += 0.074 * v
    return p
  })
  const anchor = inner(1, 0.56)
  const lock = group(g, anchor[0] - 0.009, anchor[1], anchor[2] + 0.046)
  lock.rotation.z = -0.35
  box(lock, seal, [0, 0, 0], [0.015, 0.092, 0.058])
  box(lock, chrome, [-0.012, 0, 0], [0.012, 0.046, 0.022], 0.005)
  const ledge = [-0.324, 0.341, 0.816]
  box(g, dark, ledge, [1.043, 0.024, 0.096], 0.012).rotation.z = 0.019
  box(g, alloy, [-0.324, 0.354, 0.81], [0.86, 0.008, 0.054], 0.004).rotation.z = 0.019
  line(g, amber, 0.0018, (u) => [-0.641 + u * 0.597, 0.351 + u * 0.012, 0.833])
  // Rear release switch recessed in the fixed black quarter trim.
  const outsideButton = group(g)
  outsideButton.userData.part = d.parent.userData.part
  surface(outsideButton, seal, 16, 3, (u, v) => {
    const p = pane(0.591 + 0.103 * u, 0.015 + 0.131 * v)
    p[2] += 0.004
    return p
  })
  line(outsideButton, lit(0xc7c3b8), 0.0035, (u) => {
    const p = pane(0.618 + u * 0.05, 0.077)
    p[2] += 0.008
    return p
  })
  return { lever, hinge }
}
