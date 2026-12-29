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

export function bindDial(dial, onChange) {
  const tape = dial.querySelector('#tape')
  const slots = Array.from({ length: 53 }, () => {
    const tick = document.createElement('span')
    tape.append(tick)
    return tick
  })
  let value = 7000
  let drag
  let gap = 9
  let edge = 0
  let previous = ''
  const draw = (raw, step) => {
    const whole = Math.floor(raw / step)
    const key = whole + '/' + step + '/' + gap
    if (previous !== key) {
      slots.forEach((tick, i) => {
        const n = whole + i - 26
        const show = n >= 0 && n * step <= max
        tick.hidden = !show
        if (!show) return
        tick.className = n % 10 === 0 ? 'major' : n % 5 === 0 ? 'mid' : ''
        tick.textContent = n % 10 === 0 ? dialLabel(clamp(n * step)) : ''
        tick.style.left = (i - 26) * gap + 'px'
      })
      previous = key
    }
    const shift = (whole - raw / step) * gap
    tape.style.transform = 'translateX(' + shift + 'px)'
    slots.forEach((tick, i) => {
      if (tick.classList.contains('major')) {
        const offset = Math.abs((i - 26) * gap + shift)
        tick.classList.toggle('partial', offset + gap * 3.2 > edge)
      }
    })
  }
  function update(n) {
    if (n != null) value = n
    dial.setAttribute('aria-valuenow', String(value))
    dial.setAttribute('aria-valuetext', format(value) + '円')
    if (!drag) draw(value, tickStep(value))
  }
  function resize() {
    if (!dial.clientWidth) return
    const em = parseFloat(getComputedStyle(dial).fontSize)
    edge = dial.clientWidth / 2
    gap = Math.max(em * 0.46, dial.clientWidth / 48)
    update(value)
  }
  let frame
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
      change(moves[event.key])
    }
  })
  dial.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary || drag) return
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
  return update
}
