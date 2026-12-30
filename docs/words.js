const blocked = /[<>\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]|https?:|discord\.gg|@/iu
const markers = text => [...text.matchAll(/\{[^{}]+\}/g)].map(match => match[0]).sort().join()
const valid = (value, fallback) => typeof value === 'string' && value.trim().length > 0 && value.length <= 2400 &&
  !blocked.test(value) && markers(value) === markers(fallback)

export function dictionary(data) {
  const values = data && typeof data === 'object' && !Array.isArray(data) ? data : {}
  return (key, fallback, params) => {
    const candidate = Object.hasOwn(values, key) ? values[key] : null
    const source = valid(candidate, fallback) ? candidate : fallback
    return params ? source.replace(/\{([^{}]+)\}/g, (match, slot) => Object.hasOwn(params, slot) ? String(params[slot]) : match) : source
  }
}

export async function loadWords() {
  const signal = new AbortController()
  const timeout = setTimeout(() => signal.abort(), 1800)
  try {
    const response = await fetch('./words.json?v=20261230e', { mode: 'same-origin', credentials: 'same-origin', redirect: 'error', signal: signal.signal })
    if (!response.ok) return dictionary({})
    const content = await response.text()
    return dictionary(content.length > 300000 ? {} : JSON.parse(content))
  } catch {
    return dictionary({})
  } finally {
    clearTimeout(timeout)
  }
}

export function displayWords(word) {
  for (const element of document.querySelectorAll('[data-word]')) {
    const node = [...element.childNodes].find(part => part.nodeType === 3 && part.textContent.trim())
    if (node) node.textContent = word(element.dataset.word, node.textContent)
  }
  for (const attr of ['placeholder', 'aria-label', 'title']) {
    for (const element of document.querySelectorAll('[data-word-' + attr + ']')) {
      const key = element.getAttribute('data-word-' + attr)
      element.setAttribute(attr, word(key, element.getAttribute(attr)))
    }
  }
}

export function entries(word, category, items) {
  const fields = ['name', 'short', 'aliases', 'title', 'first', 'second', 'example', 'text', 'ask', 'source']
  return items.map(item => {
    const result = { ...item }
    for (const field of fields) {
      if (Object.hasOwn(item, field)) result[field] = word(category + '.' + item.id + '.' + field, item[field])
    }
    return result
  })
}
