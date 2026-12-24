import * as T from 'three'
import { car } from './tools/showroom/model.js'
import { studio, cabinBackdrop } from './tools/showroom/studio.js'

const $ = (key) => document.getElementById('cab-' + key)
const canvas = $('canvas'),
  stage = $('stage'),
  loading = stage.querySelector('.cab-loading')
const smallMotion = matchMedia('(prefers-reduced-motion: reduce)')
const names = { left: 'left door', right: 'right door', trunk: 'trunk' }
if (matchMedia('(pointer:coarse)').matches) stage.querySelector('.tap').textContent = 'Tap'
function fallback() {
  canvas.hidden = true
  for (const el of stage.querySelectorAll('button,.cab-hint')) el.hidden = true
  stage.style.background = 'center / contain no-repeat url("image/hero-cybercab-960.jpg") #0a0806'
  loading.hidden = false
  loading.style.cssText =
    'top:auto;bottom:1rem;transform:translateX(-50%);background:#090807bf;border-radius:1rem;padding:.5rem;font-size:14px'
  loading.textContent =
    'The interactive showroom needs WebGL 2. Try another browser or turn on hardware acceleration.'
}
try {
  init()
} catch (error) {
  console.error(error)
  fallback()
}
function init() {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.04
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(30, 1, 0.1, 40)
  studio(scene, renderer)
  const model = car(scene)
  const daylight = new T.DirectionalLight(0xffe3c4, 0)
  daylight.position.set(-1.6, 2.4, 1.25)
  const bounce = new T.HemisphereLight(0xeaeffe, 0xffdec6, 0)
  scene.add(daylight, bounce)
  let room
  // Render this exact car into the touchscreen once. Copy the small
  // viewport before the first normal frame, while the WebGL buffer is live.
  const displayCamera = new T.PerspectiveCamera(17.5, 1.8, 0.1, 32)
  displayCamera.position.set(-8, 2.24, 4.7)
  displayCamera.lookAt(0, 0.717, 0)
  renderer.setSize(540, 300, false)
  renderer.render(scene, displayCamera)
  const screen = model.screen.image
  screen.getContext('2d').drawImage(canvas, 259, 69, 532, 296)
  model.screen.needsUpdate = true
  const caster = new T.Raycaster(),
    mouse = new T.Vector2()
  const ids = Object.keys(names)
  const sides = ['left', 'right']
  const actions = new Map()
  const cabinControls = {}
  const pins = {},
    goal = { left: 0, right: 0, trunk: 0 },
    progress = { ...goal },
    pose = { ...goal }
  const home = -0.766
  const homePitch = 0.156
  let yaw = home,
    pitch = homePitch,
    zoom = 1,
    aimYaw = yaw,
    aimPitch = pitch,
    aimZoom = zoom,
    velocity = 0
  let w = 0,
    h = 0,
    frame = 0,
    last = 0,
    drag = false
  const clamp = (x, a, b) => Math.max(a, Math.min(x, b))
  const delta = (x) => Math.atan2(Math.sin(x), Math.cos(x))
  const pointers = new Map()
  const handledPresses = new Map()
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(render)
  }
  function setView(y, p = homePitch, z = 1) {
    velocity = 0
    aimYaw = yaw + delta(y - yaw)
    aimPitch = p
    aimZoom = z
    schedule()
  }
  function update(id, value) {
    goal[id] = value
    const title = (value ? 'Close ' : 'Open ') + names[id]
    $(id).setAttribute('aria-pressed', !!value)
    $(id).title = title
    pins[id].setAttribute('aria-pressed', !!value)
    pins[id].setAttribute('aria-label', title)
    pins[id].title = title
  }
  let inside = false,
    exterior
  const hint = stage.querySelector('.cab-hint>span')
  const controls = $('exterior')
  function changeRoom(next) {
    if (next === inside) return
    inside = next
    if (!room) {
      room = cabinBackdrop()
      scene.add(room)
    }
    room.visible = next
    bounce.intensity = next ? 0.55 : 0
    model.glass.opacity = next ? 0.19 : 0.86
    daylight.intensity = next ? 0.84 : 0
    scene.environmentIntensity = next ? 0.64 : 1
    if (next) {
      exterior = { yaw, pitch, zoom }
      yaw = aimYaw = Math.PI / 2
      pitch = aimPitch = 0.29
      zoom = aimZoom = 1
    } else {
      for (const { lever, rocker } of Object.values(cabinControls)) {
        lever.hidden = rocker.hidden = true
      }
      yaw = aimYaw = exterior.yaw
      pitch = aimPitch = exterior.pitch
      zoom = aimZoom = exterior.zoom
    }
    velocity = 0
    stage.classList.toggle('inside', next)
    controls.hidden = next
    $('interior').hidden = !next
    hint.textContent = next ? 'Drag to look around' : 'Drag to rotate'
    $('status').textContent = next
      ? 'Cabin view. Try the switches below the screen or the levers on the armrests.'
      : 'Exterior view.'
    canvas.focus({ preventScroll: true })
    canvas.style.cursor = 'grab'
    schedule()
  }
  $('inside').onclick = () => changeRoom(true)
  $('outside').onclick = () => changeRoom(false)
  $('dash').onclick = () => setView(Math.PI / 2, 0.29)
  $('seats').onclick = () => setView(-Math.PI / 2, 0.182)
  let detail = null,
    separated = false,
    lift = 0
  const instructions = canvas.getAttribute('aria-label')
  const callouts = $('callouts')
  function showLayers(value) {
    separated = value
    $('assembled').setAttribute('aria-pressed', !value)
    $('exploded').setAttribute('aria-pressed', value)
    $('status').textContent = value
      ? 'Illustrative exploded view. Gold cover, antenna and hatch mount.'
      : 'Starlink panel assembled.'
    setView(1.21, value ? 0.245 : 0.74)
  }
  function inspectPanel(active) {
    if (active === !!detail) return
    if (active) {
      detail = { yaw, pitch, zoom }
      yaw = aimYaw = 1.21
      pitch = aimPitch = 0.58
      zoom = aimZoom = 1
      showLayers(true)
    } else {
      yaw = aimYaw = detail.yaw
      pitch = aimPitch = detail.pitch
      zoom = aimZoom = detail.zoom
      detail = null
      lift = 0
      model.terminal.separate(0)
      $('status').textContent = 'Exterior view.'
    }
    controls.hidden = active
    $('feature').hidden = $('layers').hidden = !active
    stage.classList.toggle('inspecting', active)
    hint.textContent = active ? 'Illustrative layers · Drag to rotate' : 'Drag to rotate'
    canvas.setAttribute(
      'aria-label',
      active
        ? 'Starlink panel. Rotate with the arrow keys or drag. Use plus and minus to zoom. Escape returns to the car.'
        : instructions,
    )
    canvas.focus({ preventScroll: true })
    canvas.style.cursor = 'grab'
    velocity = 0
    schedule()
  }
  $('starlink').onclick = () => inspectPanel(true)
  $('return').onclick = () => inspectPanel(false)
  $('assembled').onclick = () => showLayers(false)
  $('exploded').onclick = () => showLayers(true)
  actions.set('starlink', () => (detail ? showLayers(!separated) : inspectPanel(true)))

  function panelCamera(dt) {
    const amount = Number(separated) - lift
    if (amount) {
      lift += smallMotion.matches ? amount : clamp(amount, -dt / 830, dt / 830)
      schedule()
    }
    const t = lift * lift * (3 - 2 * lift)
    model.terminal.separate(t)
    const portrait = w < h
    const radius = 1.76
    const scale = Math.min(w * (portrait ? 0.99 : 0.84), h * (h < 420 ? 0.64 : 0.706)) * zoom
    const target = model.terminal.focus.clone().add(new T.Vector3(0.082 * t, 0.263 * t, 0))
    // Stay above the sheet metal as the viewer orbits around the roof.
    const elevation = Math.max(pitch, 0.51 * Math.max(0, -Math.sin(yaw)))
    camera.near = 0.03
    camera.fov = (2 * Math.atan(h / (2 * scale * radius)) * 180) / Math.PI
    camera.setViewOffset(w, h, w * (portrait ? 0.12 : 0.062) * t, h * (h < 420 ? 0.043 : -0.014), w, h)
    camera.position
      .set(Math.sin(yaw) * Math.cos(elevation), Math.sin(elevation), Math.cos(yaw) * Math.cos(elevation))
      .multiplyScalar(radius)
      .add(target)
    camera.lookAt(target)
  }
  function labelLayers() {
    callouts.hidden = lift < 0.92 || drag
    if (callouts.hidden) return
    const p = new T.Vector3()
    const right = w - (w > 760 || h < 420 ? 92 : 12)
    const top = h < 420 ? 25 : h * (w < h ? 0.29 : 0.21)
    const bottom = h - (h < 420 ? 50 : 114)
    const labels = Array.from(callouts.children)
    let next = top
    const widths = labels.map((label) => label.offsetWidth)
    model.terminal.anchors.forEach((anchor, i) => {
      anchor.getWorldPosition(p).project(camera)
      const x = ((1 + p.x) * w) / 2,
        y = ((1 - p.y) * h) / 2
      const label = labels[i]
      const end = Math.min(right - widths[i], Math.max(w * (w < h ? 0.674 : 0.62), x + 0.055 * w))
      const offset = clamp(y, next, bottom - (2 - i) * 34)
      next = offset + 34
      const distance = Math.hypot(end - x, offset - y)
      label.style.transform = 'translate(' + end + 'px,' + offset + 'px)'
      label.style.setProperty('--span', distance + 'px')
      label.style.setProperty('--angle', Math.atan2(offset - y, end - x) + 'rad')
    })
  }
  function tilt(angle) {
    if (detail) return clamp(angle, 0.145, 1.08)
    return inside ? clamp(angle, -1.06, 1) : clamp(angle, 0.041, 1.1)
  }
  function toggle(id, focus = false) {
    update(id, 1 - goal[id])
    $('status').textContent = names[id] + (goal[id] ? ' open' : ' closed')
    if (focus && goal[id]) {
      if (id === 'trunk' && Math.sin(yaw) < 0.75)
        setView(1.216, 0.234, w < h ? clamp((0.71 * h) / w, 1, 1.32) : 1.055)
      else if (id !== 'trunk' && Math.cos(yaw) * (id === 'left' ? 1 : -1) < 0.56)
        setView(id === 'left' ? -0.32 : Math.PI + 0.32, 0.2)
      else if (id !== 'trunk' && Math.sin(yaw) < -0.37) setView(id === 'left' ? 0.21 : Math.PI - 0.21, 0.185)
      else aimZoom = 1
    }
    schedule()
  }
  function makeButton(id, className, activate) {
    const pin = document.createElement('button')
    pin.className = className
    pin.hidden = true
    pin.type = 'button'
    stage.appendChild(pin)
    actions.set(id, activate)
    pin.dataset.panel = id
    pin.onclick = (e) => {
      // Touch browsers may send a delayed click after pointerup, or none
      // at all. Ignore only the follow-up to a gesture we already handled.
      const released = handledPresses.get(id)
      handledPresses.delete(id)
      if (e.detail && released !== undefined && e.timeStamp - released < 750) return
      activate()
    }
    return pin
  }
  for (const id of ids) {
    pins[id] = makeButton(id, 'cab-pin', () => toggle(id))
    update(id, 0)
    $(id).onclick = () => toggle(id, true)
  }
  function setWindow(id, lowered) {
    const control = cabinControls[id]
    control.lowered = lowered
    const label = (lowered ? 'Raise ' : 'Lower ') + id + ' window'
    control.rocker.title = label
    control.rocker.setAttribute('aria-label', label)
    control.rocker.setAttribute('aria-pressed', !!lowered)
  }
  for (const id of sides) {
    const lever = makeButton('lever-' + id, 'cab-switch', () => toggle(id))
    const rocker = makeButton('window-' + id, 'cab-switch', () => {
      const control = cabinControls[id]
      setWindow(id, 1 - control.lowered)
      $('status').textContent = id + ' window ' + (control.lowered ? 'lowered' : 'raised')
      // Show the glass moving even when the dashboard fills a phone screen.
      const turn = w < h ? 1.19 : 0.68
      setView(Math.PI / 2 + (id === 'left' ? turn : -turn), w < h ? 0.126 : h < 430 ? 0.32 : 0.23)
    })
    cabinControls[id] = { lever, rocker, position: 0 }
    setWindow(id, 0)
  }
  function reset() {
    inspectPanel(false)
    changeRoom(false)
    for (const id of ids) update(id, 0)
    for (const id of sides) setWindow(id, 0)
    setView(home)
    $('status').textContent = 'View reset. All panels closed.'
  }
  $('reset').onclick = reset
  function magnify(factor) {
    aimZoom = clamp(aimZoom * factor, 0.74, 2.05)
    schedule()
  }
  $('in').onclick = () => magnify(1.2)
  $('out').onclick = () => magnify(1 / 1.2)
  function expanded() {
    const title =
      document.fullscreenElement || stage.classList.contains('expanded') ? 'Exit full screen' : 'Full screen'
    $('expand').title = title
    $('expand').setAttribute('aria-label', title)
    $('expand')
      .querySelector('path')
      .setAttribute(
        'd',
        title[0] === 'E' ? 'M4 9h5V4m11 5h-5V4m0 16v-5h5M9 20v-5H4' : 'M9 4H4v5m11-5h5v5m0 6v5h-5M4 15v5h5',
      )
    schedule()
  }
  $('expand').onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen()
    else if (!stage.classList.contains('expanded') && stage.requestFullscreen) {
      try {
        await stage.requestFullscreen()
      } catch {
        stage.classList.add('expanded')
      }
    } else stage.classList.toggle('expanded')
    expanded()
  }
  document.addEventListener('fullscreenchange', expanded)
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && detail) {
      inspectPanel(false)
      return
    }
    if (e.key === 'Escape' && inside) {
      changeRoom(false)
      return
    }
    if (e.key === 'Escape' && stage.classList.contains('expanded')) {
      stage.classList.remove('expanded')
      expanded()
    }
  })
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
      aimYaw += (e.key === 'ArrowLeft' ? -0.24 : 0.24) * (inside ? -1 : 1)
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown')
      aimPitch = tilt(aimPitch + (e.key === 'ArrowUp' ? 0.12 : -0.12) * (inside ? -1 : 1))
    else if (['+', '=', '-'].includes(e.key)) magnify(e.key === '-' ? 1 / 1.15 : 1.15)
    else if (e.key === 'Home') reset()
    else return
    e.preventDefault()
    velocity = 0
    schedule()
  })
  function hit(x, y) {
    const r = canvas.getBoundingClientRect()
    mouse.set(((x - r.left) / w) * 2 - 1, 1 - ((y - r.top) / h) * 2)
    caster.setFromCamera(mouse, camera)
    if (inside) {
      // A zoomed-in physical switch can extend beyond its HTML tap target.
      for (const id of sides) {
        const door = model.doors[id]
        if (caster.intersectObject(door.switch, true).length) return 'window-' + id
        if (pose[id] === 0 && caster.intersectObject(door.lever, true).length) return 'lever-' + id
      }
      return
    }
    let node = caster.intersectObject(model.root, true)[0]?.object
    while (node) {
      if (node.userData.part)
        return !detail || node.userData.part === 'starlink' ? node.userData.part : undefined
      node = node.parent
    }
  }
  const dist = () => {
    const [a, b] = [...pointers.values()]
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
  }
  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || (e.target !== canvas && !e.target.dataset.panel)) return
    const panel = e.target.dataset.panel
    handledPresses.delete(panel)
    // Keep the press and release on the same element, including on touch.
    // Capturing a button's pointer on the canvas can steal its native click.
    if (e.isTrusted && e.target.setPointerCapture && !e.target.hasPointerCapture(e.pointerId))
      e.target.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      time: e.timeStamp,
      panel,
      threshold: e.pointerType === 'touch' ? 12 : 6,
    })
    drag = pointers.size > 1
    aimYaw = yaw
    aimPitch = pitch
    velocity = 0
    canvas.style.cursor = 'grabbing'
  })
  stage.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId)
    if (!prev) {
      if (e.target === canvas && e.pointerType === 'mouse' && !pointers.size)
        canvas.style.cursor = hit(e.clientX, e.clientY) ? 'pointer' : 'grab'
      return
    }
    const dx = e.clientX - prev.x,
      dy = e.clientY - prev.y
    if (!drag && Math.hypot(dx, dy) < prev.threshold) return
    drag = true
    const before = pointers.size === 2 ? dist() : 0
    Object.assign(prev, { x: e.clientX, y: e.clientY, time: e.timeStamp })
    if (before) {
      magnify(dist() / before)
      velocity = 0
      return
    }
    const angle = (dx * (inside ? 3.25 : -5.45)) / Math.min(w, 1050)
    velocity = clamp(angle / Math.max(12, e.timeStamp - prev.time), -0.005, 0.005)
    yaw = aimYaw += angle
    pitch = aimPitch = tilt(pitch + (dy * (inside ? -1.4 : 2.25)) / h)
    schedule()
  })
  function finish(e) {
    const prev = pointers.get(e.pointerId)
    if (!prev) return
    pointers.delete(e.pointerId)
    const tap =
      !drag && e.type === 'pointerup' && Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < prev.threshold
    // Mouse buttons use their native click. Taps are handled on release
    // even if the browser suppresses click after a swipe.
    const handlePin = prev.panel && (e.pointerType !== 'mouse' || !tap)
    if (handlePin) handledPresses.set(prev.panel, e.timeStamp)
    if (pointers.size) return
    canvas.style.cursor = 'grab'
    if (tap && (handlePin || !prev.panel)) {
      const id = prev.panel || hit(e.clientX, e.clientY)
      if (id) actions.get(id)()
    }
    if (smallMotion.matches || e.timeStamp - prev.time > 60 || e.type !== 'pointerup') velocity = 0
    drag = false
    schedule()
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    stage.addEventListener(type, finish)
  stage.addEventListener(
    'wheel',
    (e) => {
      if (e.target !== canvas && !e.target.dataset.panel) return
      if (!e.ctrlKey && ((e.deltaY > 0 && aimZoom <= 0.74) || (e.deltaY < 0 && aimZoom >= 2.05))) return
      e.preventDefault()
      magnify(Math.exp(-clamp(e.deltaY, -150, 150) * (e.ctrlKey ? 0.008 : 0.0016)))
    },
    { passive: false },
  )
  function animateControls(dt) {
    for (const id of sides) {
      const door = model.doors[id],
        control = cabinControls[id]
      const angle = (progress[id] * Math.PI) / 0.34
      door.hinge.rotation.z = goal[id] && angle < Math.PI ? 0.27 * Math.sin(angle) : 0
      const amount = control.lowered - control.position
      if (!amount) continue
      control.position += smallMotion.matches ? amount : clamp(amount, -dt / 1050, dt / 1050)
      const moved = 1 - Math.abs(control.lowered - control.position)
      const press = Math.sin(Math.PI * Math.min(1, moved * 3.4))
      door.switch.rotation.z = (control.lowered ? -0.2 : 0.17) * press
      door.setGlass(control.position ** 2 * (3 - 2 * control.position))
      schedule()
    }
  }
  function positionControls() {
    if (!inside) return
    const point = new T.Vector3()
    const center = new T.Vector3()
    const project = (pin, visible, rocker = false) => {
      pin.style.opacity = drag ? '0' : ''
      if ([...pointers.values()].some((p) => p.panel === pin.dataset.panel)) return
      point.project(camera)
      let x = ((point.x + 1) * w) / 2
      const y = ((1 - point.y) * h) / 2
      // Expand both small rockers to separate, fingertip-sized targets.
      if (rocker) x = center.x + Math.sign(x - center.x) * Math.max(22, Math.abs(x - center.x))
      pin.hidden = !visible || drag || Math.abs(point.z) > 1 || x < 16 || x > w - 16 || y < 16 || y > h - 16
      if (!pin.hidden) pin.style.transform = 'translate(' + (x - 22) + 'px,' + (y - 22) + 'px)'
    }
    model.doors.left.switch.parent.getWorldPosition(center).project(camera)
    center.x = ((center.x + 1) * w) / 2
    for (const id of sides) {
      const { rocker, lever } = cabinControls[id]
      model.doors[id].switch.getWorldPosition(point)
      project(rocker, Math.sin(yaw) > 0.22, true)
      point.copy(model.doors[id].anchor)
      project(lever, pose[id] === 0 || pose[id] === 1)
      if (lever.hidden || lever.getAttribute('aria-pressed') === String(!!goal[id])) continue
      lever.className = goal[id] ? 'cab-pin' : 'cab-switch'
      lever.title = goal[id] ? 'Close ' + names[id] : 'Lift ' + names[id] + ' lever'
      lever.setAttribute('aria-label', lever.title)
      lever.setAttribute('aria-pressed', !!goal[id])
    }
    if (drag) return
    const verb = stage.querySelector('.tap').textContent
    const switches = sides.some((id) => !cabinControls[id].rocker.hidden)
    const lever = sides.some((id) => !goal[id] && !cabinControls[id].lever.hidden)
    const suggestion = lever && Math.sin(yaw) < 0.9 ? ' the door lever' : switches ? ' a window switch' : ''
    const text = 'Drag to look around' + (suggestion ? ' · ' + verb + suggestion : '')
    if (hint.textContent !== text) hint.textContent = text
  }
  function render(now) {
    frame = 0
    const dt = Math.min(50, now - last)
    last = now
    if (w !== canvas.clientWidth || h !== canvas.clientHeight) {
      w = canvas.clientWidth
      h = canvas.clientHeight
      if (!w || !h) return
      renderer.setPixelRatio(Math.min(2, devicePixelRatio, Math.sqrt(3300000 / w / h)))
      renderer.setSize(w, h, false)
      camera.aspect = w / h
    }
    if (!pointers.size && Math.abs(velocity) > 0.00003) {
      yaw = aimYaw += velocity * dt
      velocity *= Math.exp(-dt / 126)
      schedule()
    }
    function approach(v, end) {
      if (smallMotion.matches || Math.abs(end - v) < 0.0005) return end
      schedule()
      return v + (end - v) * (1 - Math.exp(-dt / 135))
    }
    yaw = approach(yaw, aimYaw)
    pitch = approach(pitch, aimPitch)
    zoom = approach(zoom, aimZoom)
    $('in').disabled = aimZoom >= 2.05
    $('out').disabled = aimZoom <= 0.74
    for (const id of ids) {
      const amount = goal[id] - progress[id]
      if (amount) {
        const step = dt / (id === 'trunk' ? 1160 : 1090)
        progress[id] =
          smallMotion.matches || Math.abs(amount) <= step ? goal[id] : progress[id] + Math.sign(amount) * step
        schedule()
      }
      pose[id] = progress[id] ** 2 * (3 - 2 * progress[id])
    }
    animateControls(dt)
    model.pose(detail ? { ...pose, trunk: 0 } : pose)
    const doors = Math.max(pose.left, pose.right),
      open = Math.max(doors, pose.trunk)
    const mobile = w <= 760 && h > w
    const scale =
      (Math.min(w * (mobile ? 0.193 : 0.155), h * (mobile ? 0.189 : 0.237)) * zoom) /
      (1 + Math.max(0, pitch - 0.2) * 0.96 + open * (mobile ? 0.077 : 0.272))
    const radius = 8.65,
      center = 0.635 + 0.369 * open
    camera.fov = (2 * Math.atan(h / (2 * scale * radius)) * 180) / Math.PI
    const yOffset = mobile ? 0.031 : h < 340 ? -0.052 : -0.017
    const horizontal = 0.021 * Math.sin(yaw * 2) * Math.cos(pitch)
    camera.setViewOffset(w, h, w * horizontal, -h * yOffset, w, h)
    camera.position.set(
      Math.sin(yaw) * Math.cos(pitch) * radius,
      center + Math.sin(pitch) * radius,
      Math.cos(yaw) * Math.cos(pitch) * radius,
    )
    camera.lookAt(0, center, 0)
    if (inside) {
      // Move the viewpoint slightly across the footwell when turning
      // toward the seats so the camera stays clear of the upholstery.
      const front = Math.sin(yaw)
      const look = Math.cos(pitch)
      camera.clearViewOffset()
      camera.near = 0.018
      const field = mobile ? 1.14 - 0.24 * Math.max(0, front) : clamp((1.15 * h) / w, 0.64, 0.93)
      camera.fov = (2 * Math.atan(field / zoom) * 180) / Math.PI
      camera.position.set(-0.186 + 0.427 * front, 1.09, 0)
      camera.lookAt(camera.position.x - front * look, 1.09 - Math.sin(pitch), -Math.cos(yaw) * look)
    } else if (detail) panelCamera(dt)
    else camera.near = 0.1
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
    positionControls()
    if (detail) labelLayers()
    for (const id of ids) {
      const pin = pins[id]
      // Avoid detaching or moving a pressed button during a drag or pinch.
      // Hiding it with display:none would cancel pointer capture.
      pin.style.opacity = drag ? '0' : ''
      if ([...pointers.values()].some((pointer) => pointer.panel === id)) continue
      const p = model.markers[id].getWorldPosition(new T.Vector3()).project(camera)
      const x = ((p.x + 1) * w) / 2,
        y = ((1 - p.y) * h) / 2
      const facing = id === 'trunk' ? Math.sin(yaw) : (id === 'left' ? 1 : -1) * Math.cos(yaw)
      pin.hidden =
        detail ||
        inside ||
        facing < 0.42 ||
        drag ||
        x < 23 ||
        x > w - 23 ||
        y < h * 0.22 ||
        y > h * 0.795 ||
        (pose[id] > 0 && pose[id] < 1)
      pin.style.transform = 'translate(' + (x - 22) + 'px,' + (y - 22) + 'px)'
    }
    loading.hidden = true
  }
  new ResizeObserver(schedule).observe(canvas)
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    fallback()
  })
  canvas.addEventListener('webglcontextrestored', () => location.reload())
  schedule()
}
