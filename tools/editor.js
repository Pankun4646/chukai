'use strict'
const $ = id => document.getElementById(id)
const token = location.hash.slice(1)
history.replaceState(null, '', '/')
const state = { fields: {}, saved: {}, edits: {}, history: [], version: '', busy: false }
let route = 'home'
let previewTimer
let sequence = 0
const message = (text, error = false) => {
  $('status').textContent = text
  $('status').classList.toggle('error', error)
}
function changes() {
  return Object.keys(state.fields).filter(k => state.edits[k] !== state.saved[k])
}
function controls() {
  const dirty = changes().length > 0
  $('publish').disabled = !state.version || state.busy || dirty
  $('save').disabled = !dirty || state.busy
  $('history').disabled = state.busy || !state.version
  for (const input of document.querySelectorAll('#fields textarea')) input.readOnly = state.busy
  for (const button of document.querySelectorAll('#fields button')) button.disabled = state.busy || !Object.hasOwn(state.edits, button.dataset.key)
}
async function api(action, data = {}) {
  const response = await fetch('/api/' + action, {
    method: 'POST', mode: 'same-origin', credentials: 'omit', redirect: 'error', cache: 'no-store',
    headers: { 'X-Editor-Key': token, 'Content-Type':'application/json' },
    body: JSON.stringify({ ...data, version: state.version })
  })
  if (response.status === 403) throw new Error('編集画面を閉じて「文言を編集.cmd」から開き直してください。')
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || '入力内容を確認してください。')
  return result
}
function errorMessage(e) {
  message(e instanceof TypeError ? '接続が切れました。「文言を編集.cmd」から開き直してください。' : e.message, true)
}
async function operation(work) {
  if (state.busy) return
  state.busy = true
  controls()
  clearTimeout(previewTimer)
  sequence++
  try { await work() } catch (error) { errorMessage(error) }
  finally { state.busy = false; controls() }
}
function updatePreview(wait = 0) {
  clearTimeout(previewTimer)
  const current = ++sequence
  previewTimer = setTimeout(async () => {
    try {
      const result = await api('preview', { words: state.edits })
      if (current !== sequence) return
      $('preview').src = '/view/' + result.id + '/#' + route
    } catch (error) {
      if (current === sequence) errorMessage(error)
    }
  }, wait)
}
function element(tag, text) {
  const node = document.createElement(tag)
  if (text !== undefined) node.textContent = text
  return node
}
function render() {
  const list = $('fields')
  list.replaceChildren()
  const term = $('filter').value.trim().normalize('NFKC').toLowerCase()
  const order = ['ui.intro-title.h1', 'ui.front.a', 'ui.front.a.2', 'ui.front.a.3', 'ui.front.a.4', 'ui.front.a.5', 'ui.games-heading.h2', 'ui.front.a.6', 'ui.front.a.7', 'ui.words-heading.h2', 'ui.front.a.8', 'ui.steps-heading.h2']
  const rank = key => order.includes(key) ? order.indexOf(key) : order.length
  const results = Object.entries(state.fields).filter(([key, [group, label, , base]]) =>
    term ? [group, label, base, state.edits[key] || ''].some(t=>t.normalize('NFKC').toLowerCase().includes(term)) : group === $('groups').value)
  if (!term && $('groups').value === 'ホーム') results.sort(([a], [b]) => rank(a) - rank(b))
  if (!results.length) {
    list.append(element('p','該当する文面がありません。'))
    return
  }
  for (const [key, [group, label, target, base, limit]] of results) {
    const box = element('div')
    const line = element('div')
    line.className = 'line'
    const name = element('label', term ? group + '　' + label : label)
    const field = element('textarea')
    field.id = 'text-' + key
    name.htmlFor = field.id
    field.value = state.edits[key] ?? base
    field.rows = Math.min(13, Math.max(field.value.split('\n').length, 1, Math.ceil(field.value.length / 27)))
    field.maxLength = limit
    const marker = element('strong')
    const counter = element('small')
    const reset = element('button', '元の文に戻す')
    reset.dataset.key = key
    function refresh() {
      counter.textContent = field.value.length + ' / ' + limit
      marker.textContent = state.edits[key] !== state.saved[key] ? '編集中' : key in state.edits ? '変更済み' : ''
      reset.disabled = !Object.hasOwn(state.edits, key)
    }
    field.addEventListener('focus', () => {
      if (target !== route) {
        route = target
        updatePreview()
      }
    })
    field.addEventListener('input', () => {
      const val = field.value.trim()
      if (val === base) delete state.edits[key]
      else state.edits[key] = val
      refresh()
      controls()
      const n = changes().length
      message(n ? n + 'か所を編集中です。まだ保存していません。' : '変更はありません。')
      route = target
      updatePreview(430)
    })
    reset.onclick = () => {
      field.value = base
      field.dispatchEvent(new Event('input'))
    }
    refresh()
    line.append(name, marker, counter, reset)
    box.append(line, field)
    const placeholders = base.match(/\{[^{}]+\}/g)
    if (placeholders) box.append(element('p', placeholders.join('、') + ' には実際の値が入ります。'))
    if (state.edits[key] != null) box.append(element('p','元の文　' + base))
    list.append(box)
  }
  route = results[0][1][2]
  controls()
  updatePreview()
}
$('groups').onchange = () => { $('filter').value = ''; render() }
$('filter').oninput = render
$('refresh').onclick = () => updatePreview()
$('save').onclick = () => operation(async () => {
  const result = await api('save', { words: state.edits })
  Object.assign(state, result, { edits: { ...result.saved } })
  render()
  message('PCに保存しました。「公開する」でGitHubに反映できます。')
})
$('history').onclick = () => {
  const wrap = $('revisions')
  wrap.replaceChildren()
  if (!state.history.length) wrap.append(element('p', '保存前の文面はまだありません。'))
  for (const id of state.history) {
    const button = element('button',id.replace(/^(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)(\d\d)-.*$/, '$1年$2月$3日 $4:$5:$6'))
    button.type = 'button'
    button.onclick = () => operation(async () => {
      const result = await api('history', { revision: id })
      state.edits = result.words
      $('archive').close()
      render()
      message('履歴の文面を読み込みました。内容を確認してから保存してください。')
    })
    wrap.append(button)
  }
  $('archive').showModal()
}
$('publish').onclick = () => {
  const changes = $('changes')
  changes.replaceChildren()
  for (const [key, val] of Object.entries(state.saved)) {
    const [group, label] = state.fields[key]
    changes.append(element('strong', group + '　' + label),element('p', val))
  }
  if (!changes.childElementCount) changes.append(element('p','すべて元の文面です。'))
  $('approval').showModal()
}
$('confirm').onclick = () => operation(async () => {
  $('approval').close()
  message('GitHubの公開先を確認しています。')
  await api('publish', {confirm:true})
  message('GitHubに反映しました。公開ページの更新には数分かかることがあります。')
})
window.addEventListener('beforeunload', e => {
  if (changes().length || state.busy) { e.preventDefault(); e.returnValue = true }
})
operation(async () => {
  const result = await api('open')
  Object.assign(state, result, { edits: { ...result.saved } })
  const options = new Set(Object.values(state.fields).map(field => field[0]))
  for (const name of options) $('groups').add(new Option(name, name))
  $('groups').value = 'ホーム'
  document.querySelector('main').hidden = false
  render()
  message('「PCに保存」だけではサイトは変わりません。')
})
