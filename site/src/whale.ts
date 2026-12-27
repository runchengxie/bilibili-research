const scene = document.querySelector<HTMLElement>('[data-whale]')!
const picture = scene.querySelector('svg')!
const motion = scene.querySelector<HTMLButtonElement>('.motion')!
const note = scene.querySelector<HTMLButtonElement>('.note')!
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
const storageKey = 'bili-research-whale-paused'
let enabled = true
let visible = false
let running = false
let blinkTimer = 0
let noteTimer = 0
let touchTimer = 0
let streak = 0
let previousTap = -Infinity
try { enabled = localStorage.getItem(storageKey) !== 'yes' } catch {}

function nextBlink() {
  blinkTimer = window.setTimeout(() => {
    if (scene.hasAttribute('data-writing')) return nextBlink()
    scene.toggleAttribute('data-blinking', true)
    blinkTimer = window.setTimeout(() => {
      scene.removeAttribute('data-blinking')
      nextBlink()
    }, 160)
  }, 3400 + Math.random() * 4200)
}

function rest() {
  scene.removeAttribute('data-looking')
  scene.removeAttribute('data-attentive')
  scene.style.removeProperty('--look-x')
  scene.style.removeProperty('--look-y')
}

function look(event: PointerEvent) {
  if (!running || event.pointerType === 'touch') return
  // Use the SVG coordinate system even when the illustration is letterboxed.
  const matrix = picture.getScreenCTM()
  if (!matrix || !matrix.a || !matrix.d) return
  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
  const dx = point.x - 692
  const dy = point.y - 494
  const distance = Math.hypot(dx, dy)
  const scale = 8 / Math.max(distance, 300)
  scene.toggleAttribute('data-looking', true)
  scene.style.setProperty('--look-x', dx * scale + 'px')
  scene.style.setProperty('--look-y', dy * scale * 0.48 + 'px')
  scene.toggleAttribute('data-attentive', distance < 320)
}

function wink() {
  if (!running || scene.hasAttribute('data-writing')) return
  scene.toggleAttribute('data-writing', true)
  noteTimer = window.setTimeout(() => scene.removeAttribute('data-writing'), 650)
}

function sync() {
  motion.hidden = reduce.matches
  note.disabled = reduce.matches || !enabled
  motion.setAttribute('aria-pressed', String(enabled))
  const active = enabled && !reduce.matches && visible && !document.hidden
  if (active === running) return
  running = active
  scene.toggleAttribute('data-running', active)
  if (active) {
    window.addEventListener('pointermove', look, {passive: true})
    nextBlink()
  } else {
    window.removeEventListener('pointermove', look)
    clearTimeout(blinkTimer)
    clearTimeout(noteTimer)
    clearTimeout(touchTimer)
    scene.removeAttribute('data-blinking')
    scene.removeAttribute('data-writing')
    streak = 0
    scene.removeAttribute('data-surprise')
    rest()
  }
}

motion.addEventListener('click', () => {
  enabled = !enabled
  try { localStorage.setItem(storageKey, enabled ? 'no' : 'yes') } catch {}
  sync()
})
note.addEventListener('click', () => {
  if (!running) return
  scene.toggleAttribute('data-attentive', true)
  clearTimeout(touchTimer)
  const now = performance.now()
  streak = now - previousTap < 750 ? streak + 1 : 1
  previousTap = now
  if (streak === 3) {
    scene.toggleAttribute('data-surprise', true)
    streak = 0
  }
  touchTimer = window.setTimeout(() => {
    scene.removeAttribute('data-surprise')
    rest()
  }, 1250)
  wink()
})
document.addEventListener('whale:note', wink)
document.documentElement.addEventListener('pointerleave', rest)
window.addEventListener('blur', rest)
document.addEventListener('visibilitychange', sync)
reduce.addEventListener('change', sync)
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting
  sync()
}).observe(scene)
sync()
export {}
