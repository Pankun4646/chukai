const max = 999999999
const clamp = value => Math.max(1, Math.min(max, value))
const format = number => number.toLocaleString('ja-JP')

export function tickStep(value) {
  if (value < 100000) return 100
  return 1000 * 10 ** Math.max(0, Math.floor(Math.log10(value)) - 5)
}

export function valueAt(start, ticks, step) {
  return clamp(Math.round((start + ticks * step) / step) * step)
}

export function dialLabel(value) {
  if (value >= 100000 && value % 10000 === 0) return format(value / 10000) + '万'
  return format(value)
}

export function bindDial(dial, onChange, limits = []) {
  const tape = dial.querySelector('#tape')
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const slots = []
  let value = 7000
  let drag
  let gap = 9
  let edge = 0
  let previous = ''
  let previousShift
  let frame
  let painted = false
  function draw(raw, step) {
    const whole = Math.floor(raw / step)
    const key = whole + '/' + step + '/' + gap
    const center = (slots.length - 1) / 2
    const shift = Math.round((whole - raw / step) * gap * 100) / 100
    if (previous === key && previousShift === shift) return
    const span = Math.max(10, Math.min(22, center * .54))
    if (previous !== key) {
      slots.forEach((tick, i) => {
        const n = whole + i - center
        const yen = n * step
        tick.hidden = n < 0 || yen > max
        if (tick.hidden) return
        const major = n % 10 === 0
        const type = major ? 'major' : n % 5 === 0 ? 'mid' : ''
        if (tick.dataset.kind !== type) {
          tick.dataset.kind = type
          tick.className = type
          tick.textContent = ''
        }
        tick.classList.toggle('limit', limits.includes(yen) && i !== center)
        if (major) tick.textContent = dialLabel(clamp(yen))
      })
      previous = key
    }
    previousShift = shift
    tape.style.transform = 'translateX(' + shift + 'px)'
    slots.forEach((tick, i) => {
      if (tick.hidden) return
      const pos = i - center
      const offset = Math.abs(pos + shift / gap)
      const major = tick.dataset.kind === 'major'
      const base = major ? .4 : tick.dataset.kind === 'mid' ? .277 : .17
      const amount = Math.exp(-((offset / (span * .6)) ** 2))
      const scale = base + (.93 - base) * amount
      tick.style.setProperty('--rise', scale.toFixed(3))
      if (major) {
        const margin = Math.max(2.75, tick.textContent.length * .58)
        tick.classList.toggle('partial', (offset + margin) * gap > edge)
        tick.classList.toggle('center', offset < .5)
      }
    })
  }
  function update(n) {
    if (n != null) value = n
    dial.setAttribute('aria-valuenow', String(value))
    dial.setAttribute('aria-valuetext', format(value) + '円')
    if (!drag && slots.length) draw(value, tickStep(value))
  }
  function resize() {
    if (!dial.clientWidth) return
    const em = parseFloat(getComputedStyle(dial).fontSize)
    edge = dial.clientWidth / 2
    gap = Math.max(em * .48, Math.min(12, dial.clientWidth / 48), dial.clientWidth / 144)
    const radius = Math.ceil(edge / gap) + 2
    const count = radius * 2 + 1
    while (slots.length > count) slots.pop().remove()
    while (slots.length < count) {
      const tick = document.createElement('span')
      slots.push(tick)
      tape.append(tick)
    }
    slots.forEach((tick, i) => {
      tick.style.left = (i - radius) * gap + 'px'
      tick.style.setProperty('--order', Math.abs(i - radius) / radius)
    })
    previous = ''
    update(value)
    if (!painted) {
      painted = true
      if (!still.matches) {
        dial.classList.add('arrive')
        setTimeout(() => dial.classList.remove('arrive'), 720)
      }
    }
  }
  function engage() {
    dial.classList.remove('arrive', 'snap')
  }
  new ResizeObserver(() => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(resize)
  }).observe(dial)
  function change(next) {
    value = clamp(next)
    onChange(value)
  }
  dial.addEventListener('keydown', event => {
    const step = event.shiftKey ? 1 : tickStep(value)
    const moves = {
      ArrowRight: value + step, ArrowLeft: value - step,
      ArrowUp: value + step, ArrowDown: value - step,
      PageUp: value + step * 10, PageDown: value - step * 10, Home: 1, End: max
    }
    if (Object.hasOwn(moves, event.key)) {
      event.preventDefault()
      engage()
      change(moves[event.key])
    }
  })
  dial.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary || drag) return
    engage()
    drag = { start: value, x: event.clientX, id: event.pointerId, step: tickStep(value), moved: false }
    dial.setPointerCapture(event.pointerId)
  })
  dial.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return
    const dist = drag.x - event.clientX
    if (!drag.moved && Math.abs(dist) < 5) return
    drag.moved = true
    const ticks = dist / gap
    const next = valueAt(drag.start, ticks, drag.step)
    if (next !== value) change(next)
    draw(clamp(drag.start + ticks * drag.step), drag.step)
  })
  dial.addEventListener('pointerup', event => {
    if (drag?.id !== event.pointerId) return
    if (!drag.moved) {
      const box = dial.getBoundingClientRect()
      const offset = event.clientX - box.left - box.width / 2
      if (Math.abs(offset) > gap / 2) change(valueAt(drag.start, offset / gap, drag.step))
    }
    dial.classList.add('snap')
    drag = undefined
    update(value)
  })
  const cancel = event => {
    if (drag?.id !== event.pointerId) return
    const start = drag.start
    drag = undefined
    if (start !== value) change(start)
    update(start)
  }
  dial.addEventListener('pointercancel', cancel)
  dial.addEventListener('lostpointercapture', cancel)
  dial.addEventListener('transitionend', event => {
    if (event.target === tape) dial.classList.remove('snap')
  })
  return update
}
