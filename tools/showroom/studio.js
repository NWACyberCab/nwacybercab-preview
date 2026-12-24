import * as T from 'three'

// Separable light falloffs keep the studio map inexpensive on mobile.
// All intensities in the map are linear. Angles are in radians.
function lightTent(renderer) {
  const w = 768,
    h = 384
  const data = new Float32Array(4 * w * h)
  const { abs, PI, exp } = Math
  const daylight = [1.0, 1.0, 1.18],
    sky = [0.87, 0.95, 1.22],
    warm = [1.03, 1.0, 1.06]
  // A softbox with adjustable edge softness and a falloff along its length.
  function panel(x, y, sx, sy, intensity, color = daylight, p = 4, ramp = 0) {
    const horizontal = new Float32Array(w)
    for (let i = 0; i < w; i++) {
      const a = ((i + 0.5) / w - 0.5) * 2 * PI
      const u = (((a - x + 3 * PI) % (2 * PI)) - PI) / sx
      horizontal[i] = exp(-(abs(u) ** p)) * Math.max(0, 1 + u * ramp)
    }
    for (let j = 0; j < h; j++) {
      const b = ((j + 0.5) / h - 0.5) * PI
      const power = intensity * exp(-(abs((b - y) / sy) ** p))
      if (power < 0.0001) continue
      for (let i = 0, k = j * w * 4; i < w; i++, k += 4) {
        const light = horizontal[i] * power
        data[k] += light * color[0]
        data[k + 1] += light * color[1]
        data[k + 2] += light * color[2]
        data[k + 3] = 1
      }
    }
  }
  panel(0, 0, 10, 10, 0.044)
  panel(0, -0.53, 10, 0.24, 0.145, sky, 2)
  panel(0, 1.36, 10, 0.53, 0.37, daylight, 2)
  panel(-1.1, 0.8, 1.28, 0.29, 0.67, daylight, 2, -0.58)
  panel(1.12, 0.84, 1.42, 0.32, 0.82, daylight, 2, -0.37)
  panel(0.01, 0.69, 0.68, 0.35, 1.58, warm, 4, 0.58)
  panel(2.85, 0.7, 0.55, 0.44, 1.48, daylight, 4, 0.66)
  panel(-2.64, 0.86, 0.43, 0.25, 2.22, daylight, 4, -0.74)
  // Long diffusers and narrow strip lights reflect in the belt line.
  panel(-1.47, 0.33, 1.65, 0.113, 2.05, sky, 4, 0.7)
  panel(1.36, 0.33, 1.42, 0.09, 2.15, sky, 4, 0.35)
  panel(0.65, 0.008, 1.43, 0.09, 1.35, daylight, 4, -0.76)
  panel(-2.24, 0.025, 1.37, 0.098, 1.48, daylight, 4, -0.73)
  panel(0.49, -0.21, 0.82, 0.13, 0.49, warm, 2, -0.5)
  panel(-2.38, -0.24, 0.94, 0.18, 0.42, warm, 2, -0.75)
  panel(1.88, -0.17, 0.94, 0.2, 0.43, warm, 2, 0.68)
  panel(-0.86, -0.12, 0.78, 0.18, 0.45, warm, 2, 0.85)
  panel(-1.72, 0.51, 0.085, 0.38, 3.2, sky)
  panel(1.78, 0.41, 0.095, 0.29, 3.3, sky)
  panel(2.49, 0.76, 0.046, 0.56, 2.6, sky)
  panel(-0.29, 0.57, 0.055, 0.56, 2.6, sky)
  panel(0.36, 1.33, 0.31, 0.265, 3.15, daylight, 4, 0.28)
  panel(2.13, 0.04, 0.051, 0.38, 2.15, warm, 6)
  panel(-0.57, -0.065, 0.037, 0.22, 1.9, daylight, 6)
  panel(1.25, -0.023, 0.061, 0.21, 1.78, sky, 6)
  panel(-1.25, 0.9, 0.21, 0.055, 2.85, daylight, 6)
  panel(-0.61, 0.85, 0.28, 0.039, 4.15, daylight, 6)
  panel(-2.38, 1.12, 0.66, 0.051, 2.42, daylight, 6)
  const hdr = new T.DataTexture(data, w, h, T.RGBAFormat, T.FloatType)
  hdr.mapping = T.EquirectangularReflectionMapping
  hdr.needsUpdate = true
  const pm = new T.PMREMGenerator(renderer)
  const environment = pm.fromEquirectangular(hdr).texture
  pm.dispose()
  hdr.dispose()
  return environment
}
// Soft-focus panorama seen through the glass. The studio remains fixed as
// the passenger turns and the window edge moves across the light panels.
export function cabinBackdrop() {
  const canvas = document.createElement('canvas')
  canvas.width = 1536
  canvas.height = 768
  const c = canvas.getContext('2d')
  const wall = c.createLinearGradient(0, 0, 0, 768)
  for (const [t, color] of [
    [0, '#373638'],
    [0.27, '#625d5b'],
    [0.4, '#a99b8d'],
    [0.51, '#cbbba7'],
    [0.538, '#756a63'],
    [0.554, '#8d8077'],
    [0.69, '#554f4a'],
    [1, '#332e2c'],
  ])
    wall.addColorStop(t, color)
  c.fillStyle = wall
  c.fillRect(0, 0, 1536, 768)
  function panel(x, y, w, h, color, blur) {
    const light = c.createLinearGradient(x, 0, x + w, 0)
    light.addColorStop(0, '#fff6df00')
    light.addColorStop(0.5, color)
    light.addColorStop(1, '#fff6df00')
    c.filter = 'blur(' + blur + 'px)'
    c.fillStyle = light
    c.fillRect(x, y, w, h)
  }
  for (let i = -1; i < 5; i++) {
    const x = i * 384
    panel(x - 167, 268, 273, 146, '#fff6e0b8', 23)
    panel(x - 114, 294, 28, 112, '#fffbeccf', 6)
    panel(x - 80, 294, 23, 112, '#fffbeccf', 6)
    panel(x + 85, 265, 117, 158, '#473d3a91', 17)
    panel(x + 12, 410, 191, 23, '#f7d1a28f', 8)
    panel(x - 145, 419, 112, 147, '#e5d6c644', 17)
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = T.RepeatWrapping
  const room = new T.Mesh(
    new T.SphereGeometry(12, 48, 32),
    new T.MeshBasicMaterial({ map, side: T.BackSide, toneMapped: false, depthWrite: false }),
  )
  room.position.y = 1.09
  room.rotation.y = -0.27
  room.renderOrder = -2
  return room
}

export function studio(scene, renderer) {
  scene.environment = lightTent(renderer)
  const fill = new T.HemisphereLight(0xfff5eb, 0x575364, 0.39)
  scene.add(fill)
  const { PI } = Math

  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1536
  const c = canvas.getContext('2d')
  c.translate(768, 768)
  function haze(x, y, w, h, color, edge) {
    c.save()
    c.translate(x, y)
    c.scale(w, h)
    const grad = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    grad.addColorStop(0, color)
    grad.addColorStop(0.55, edge)
    grad.addColorStop(1, '#0000')
    c.fillStyle = grad
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  // A satin cyclorama extending outside the turntable.
  haze(0, 0, 767, 767, '#97938e91', '#85817c58')
  haze(-274, 0, 510, 670, '#9f948a44', '#92877d18')
  haze(289, -245, 355, 347, '#afa29834', '#aca29e14')
  for (const [size, color, width] of [
    [529, '#eee0c526', 1],
    [512, '#edcc9066', 1.35],
    [507, '#faf2da19', 1],
  ]) {
    c.beginPath()
    c.arc(0, 0, size, 0, 2 * PI)
    c.lineWidth = width
    c.strokeStyle = color
    c.stroke()
  }
  for (let i = 0; i < 120; i++) {
    c.rotate(PI / 60)
    c.fillStyle = i % 10 === 0 ? '#f7d388aa' : '#fff7ea45'
    c.fillRect(516, -0.65, i % 10 === 0 ? 10 : 4, 1.3)
  }
  // Broad ambient occlusion, tighter chassis shadow, then the four contact patches.
  haze(0, 0, 520, 266, '#000f', '#0008')
  haze(-13, 0, 481, 189, '#000d', '#000d')
  for (const x of [-212, 0, 194]) haze(x, 0, 239, 202, '#000f', '#000d')
  for (const x of [-1.49, 1.38])
    for (const s of [-1, 1]) {
      const a = x * 176,
        b = s * 141.6
      haze(a, b, 145, 78, '#000d', '#0006')
      haze(a, b, 87, 53, '#000e', '#000c')
      haze(a, b, 36, 27, '#000f', '#000e')
      haze(a, b, 24, 22, '#000f', '#000f')
      // Dim return from the painted discs on the satin floor.
      haze(a, b + s * 43, 86, 41, '#cb9e620b', '#bb8b4b04')
    }
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy()
  const disc = new T.Mesh(
    new T.PlaneGeometry(8.72, 8.72),
    new T.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true, depthWrite: false }),
  )
  disc.rotation.x = -Math.PI / 2
  disc.renderOrder = -1
  scene.add(disc)
}
