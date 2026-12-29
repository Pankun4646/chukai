import { terms } from './terms.js?v=20261229c'
import { games } from './games.js?v=20261229c'
import { bands, specials, extras, money, payment, quote, readYen } from './fees.js?v=20261229c'

const $ = id => document.getElementById(id)
const mobile = matchMedia('(max-width: 760px)')
const names = { terms: '取引条件の書き方', fees: '仲介費を計算', games: 'ゲーム別の確認事項', steps: '依頼の流れ' }
const take = 8
let activePage
let toast
let caller

function el(tag, text, className) {
  const item = document.createElement(tag)
  if (text) item.textContent = text
  if (className) item.className = className
  return item
}

function icon(id) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('aria-hidden', 'true')
  const use = document.createElementNS(ns, 'use')
  use.setAttribute('href', '#' + id)
  svg.append(use)
  return svg
}

function button(label, className, callback) {
  const node = el('button', label, className)
  node.type = 'button'
  node.addEventListener('click', callback)
  return node
}

function resetNotice() {
  clearTimeout(toast)
  $('status').textContent = ''
  if ($('manual').parentElement !== $('main')) $('main').append($('manual'))
  $('manual').hidden = true
  $('manual-text').value = ''
}

async function copy(text, trigger, success) {
  if (!text) return
  resetNotice()
  try {
    await navigator.clipboard.writeText(text)
    $('status').textContent = success
    toast = setTimeout(resetNotice, 2100)
  } catch {
    caller = trigger
    trigger.after($('manual'))
    $('manual').hidden = false
    const area = $('manual-text')
    area.value = text
    area.focus()
    area.select()
    area.setSelectionRange(0, text.length)
    area.scrollIntoView({ block: 'nearest' })
  }
}

$('dismiss').onclick = () => {
  resetNotice()
  caller?.focus()
}

function quoteBlock(text, primary = true, label = '確認文をコピー') {
  const box = el('div', '', 'quote')
  const action = button(label, primary ? 'primary' : 'secondary', e => copy(text, e.currentTarget, '文をコピーしました'))
  action.prepend(icon('copy'))
  box.append(el('p', text), action)
  return box
}

$('request').append(quoteBlock('双方で以下の内容をご確認ください。\n\nゲーム名・機種　〇〇\n必須の条件　〇〇\n取引総額　〇円\n仲介費　〇円（負担者は〇〇）\n買い手の支払額　〇円\n売り手の受取額　〇円\n完了の条件　〇〇\n\n相違があれば、進める前にお知らせください。'))
$('pause').append(quoteBlock('〇〇までは確認できました。△△が事前のお話と異なるため、ここで手続きを止めています。次は〇〇が〇時までに確認して、こちらでご連絡します。', false, '保留の連絡文をコピー'))

function fold(text) {
  return text.normalize('NFKC').toLowerCase()
    .replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96))
    .replace(/[\s:・/_\-！!]/gu, '')
}

function readLocation() {
  const [path, query] = location.hash.slice(1).split('?')
  const [section, id] = path.split('/')
  const params = new URLSearchParams(query)
  const page = Object.hasOwn(names, section) ? section : 'terms'
  const q = page === 'games' ? (params.get('q') || '').slice(0, 45) : ''
  const items = page === 'games' ? games.filter(game => fold(game.name + ' ' + game.aliases).includes(fold(q))) : terms
  const current = mobile.matches && id === 'list' ? undefined : items.find(row => row.id === id) || items[0]
  const all = params.get('all') === '1' || items.indexOf(current) >= take
  return { page, q, items, current, all }
}

function pathFor(page, id, q, all) {
  const params = new URLSearchParams()
  if (page === 'games' && q) params.set('q', q)
  if (all) params.set('all', '1')
  return '#' + page + (id ? '/' + id : '') + (params.size ? '?' + params : '')
}

function answerFor(row, isGame) {
  const detail = el('article', '', 'answer')
  detail.id = 'answer'
  const title = el('h2', row.title)
  title.id = 'answer-title'
  detail.setAttribute('aria-labelledby', title.id)
  detail.append(title)
  if (isGame) {
    detail.append(el('p', row.first), el('p', row.second))
    const source = el('a', row.source, 'source')
    source.href = row.link
    source.target = '_blank'
    source.rel = 'noreferrer noopener'
    source.append(icon('external'))
    detail.append(source)
  } else {
    detail.append(el('p', row.text))
    detail.append(el('h3', '書き方の例'), el('p', row.example))
  }
  detail.append(el('h3', '相手への確認文'), quoteBlock(row.ask))
  if (row.id === 'included' || row.id === 'k' || row.id === 'burden') {
    const next = el('a', '仲介費を計算する', 'next')
    next.href = '#fees'
    next.append(icon('arrow'))
    detail.append(next)
  }
  return detail
}

function lookup(state, focusId, scroll) {
  const { page, current, items, q, all } = state
  const isGame = page === 'games'
  $('heading').textContent = names[page]
  $('search-area').hidden = $('games-note').hidden = !isGame
  if ($('query').value !== q) $('query').value = q
  const root = $('questions')
  const previousScroll = focusId ? root.querySelector('.topics')?.scrollTop : 0
  root.replaceChildren()
  root.hidden = !items.length
  $('empty').hidden = !!items.length
  $('matches').textContent = isGame && q ? items.length + '件' : ''
  if (!items.length) return
  const list = el('div', '', 'topics')
  const visible = all ? items : items.slice(0, take)
  const detail = current ? answerFor(current, isGame) : null
  root.append(list)
  for (const row of visible) {
    const active = row === current
    const trigger = button(row.name, 'topic', () => {
      const id = mobile.matches && active ? 'list' : row.id
      if (active && !mobile.matches) return
      history.pushState(null, '', pathFor(page, id, q, all))
      render(row.id, mobile.matches && id !== 'list')
    })
    trigger.id = 'open-' + row.id
    trigger.append(icon('arrow'))
    if (mobile.matches) trigger.setAttribute('aria-expanded', String(active))
    if (active) {
      trigger.setAttribute('aria-controls', 'answer')
      trigger.setAttribute('aria-current', 'true')
    }
    list.append(trigger)
    if (active && mobile.matches) list.append(detail)
  }
  if (!all && visible.length < items.length) {
    const more = button('もっと見る', 'more', () => {
      history.replaceState(null, '', pathFor(page, current?.id ?? 'list', q, true))
      render(items[take].id)
    })
    more.append(icon('arrow'))
    list.append(more)
  }
  if (detail && !mobile.matches) root.append(detail)
  const focused = focusId ? $('open-' + focusId) : null
  if (!mobile.matches) {
    list.scrollTop = previousScroll || 0
    const row = focused || list.querySelector('[aria-current]')
    const bounds = list.getBoundingClientRect()
    const rect = row?.getBoundingClientRect()
    if (rect && (rect.bottom > bounds.bottom || rect.top < bounds.top)) {
      list.scrollTop += rect.top - bounds.top - (list.clientHeight - rect.height) / 2
    }
  }
  focused?.focus({ preventScroll: true })
  if (scroll && current) $('open-' + current.id)?.scrollIntoView({ block: 'start' })
}

function render(focusId, scroll = false) {
  const state = readLocation()
  const { page, current } = state
  const changed = page !== activePage
  const browse = page === 'terms' || page === 'games'
  activePage = page
  resetNotice()
  document.title = location.hash ? (browse && current ? current.name : names[page]) + '｜ぱんの仲介ガイド' : 'ぱんの仲介ガイド'
  for (const link of document.querySelectorAll('nav a')) {
    if (link.hash === '#' + page) link.setAttribute('aria-current', 'page')
    else link.removeAttribute('aria-current')
  }
  $('lookup').hidden = !browse
  $('steps-panel').hidden = page !== 'steps'
  $('fees-panel').hidden = page !== 'fees'
  if (browse) lookup(state, focusId, scroll)
  $('share').hidden = false
  if (changed) window.scrollTo(0, 0)
}

function search() {
  const value = $('query').value
  history.replaceState(null, '', pathFor('games', '', value, false))
  render()
}

$('query').addEventListener('input', e => { if (!e.isComposing) search() })
$('query').addEventListener('compositionend', search)
$('clear').onclick = () => {
  $('query').value = ''
  search()
  $('query').focus()
}

$('share').onclick = e => {
  const { page, current, q, all } = readLocation()
  const lookupPage = page === 'terms' || page === 'games'
  const hash = pathFor(page, lookupPage ? current?.id ?? 'list' : '', q, lookupPage && all)
  copy(location.origin + location.pathname + hash, e.currentTarget, 'リンクをコピーしました')
}

document.querySelector('.skip').addEventListener('click', event => {
  event.preventDefault()
  $('main').focus()
})

for (const [value, { label }] of Object.entries(specials)) {
  $('kind').add(new Option(label, value))
}

for (const [key, option] of Object.entries(extras)) {
  const line = el('label')
  const control = el('input')
  control.type = 'checkbox'
  control.value = key
  line.append(control, el('span', option.label), el('span', '＋' + money(option.fee)))
  $('options').append(line)
}

for (const row of bands) {
  const tr = el('tr')
  const th = el('th', row.label)
  th.scope = 'row'
  tr.append(th, el('td', row.flat ? money(row.flat) : '総額の' + 100 / row.divisor + '%'))
  $('rates').append(tr)
}

function errorFor(key, message) {
  const field = $(key)
  const error = $(key + '-error')
  field.setAttribute('aria-invalid', String(!!message))
  error.hidden = !message
  error.textContent = message
}

function inputError(raw) {
  if (!raw.trim()) return '金額を入力してください。'
  if (raw.normalize('NFKC').replace(/\D/g, '').length > 9) return '9桁以内の金額を入力してください。'
  return '1円以上の金額を、7,000や7Kのように入力してください。'
}

const amountLabels = {
  included: '仲介費込みの支払額',
  extra: '仲介費を除いた代金',
  half: '折半する前の代金'
}

function updateFees() {
  const kind = $('kind').value
  const regular = kind === 'standard'
  $('normal').hidden = $('split').hidden = !regular
  const total = readYen($('total').value)
  const opts = Array.from($('options').querySelectorAll('input:checked'), input => input.value)
  const result = quote(total, kind, opts)
  const exact = !!result && Number.isInteger(result.fee)
  errorFor('total', regular && !total ? inputError($('total').value) : '')
  for (const [index, row] of [...$('rates').rows].entries()) {
    row.classList.toggle('selected', index === result?.band)
  }
  $('charge').textContent = result ? money(result.fee) : '—'
  $('breakdown').textContent = !result ? '' :
    !regular ? '一律料金' :
    result.added ? '基本 ' + money(result.base) + ' ＋ 追加 ' + money(result.added) :
    bands[result.band].flat ? bands[result.band].label + 'の通常料金' : money(total) + ' × 2.5%'
  $('rounding').hidden = !result || exact
  $('copy-fee').disabled = !exact
  const quoteText = !exact ? '' : [
    regular ? '取引総額　' + money(total) : specials[kind].label,
    ...(regular ? opts.map(key => extras[key].label + '　＋' + money(extras[key].fee)) : []),
    '仲介費　' + money(result.fee)
  ].join('\n')
  $('copy-fee').onclick = event => copy(quoteText, event.currentTarget, '計算結果をコピーしました')
  const share = $('share-mode').value
  $('price-label').textContent = amountLabels[share]
  const price = readYen($('price').value)
  const amounts = regular && exact ? payment(price, result.fee, share) : null
  let error = ''
  if (regular && exact) {
    if (!price && $('price').value) error = inputError($('price').value)
    else if (price && share === 'half' && result.fee % 2) error = '仲介費を折半すると1円余ります。どちらが1円多く負担するかを決めてください。'
    else if (price && !amounts) error = '仲介費の負担分以上の金額を入力してください。'
  }
  errorFor('price', error)
  $('parts').hidden = !amounts
  $('buyer').textContent = amounts ? money(amounts.buyer) : ''
  $('seller').textContent = amounts ? money(amounts.seller) : ''
  $('copy-parts').onclick = amounts ? event => {
    const text = [quoteText, $('share-mode').selectedOptions[0].textContent, '買い手の支払額　' + money(amounts.buyer), '売り手の受取額　' + money(amounts.seller)].join('\n')
    copy(text, event.currentTarget, '内訳をコピーしました')
  } : null
}

$('fees-panel').addEventListener('input', e => {
  if (!e.isComposing) {
    resetNotice()
    updateFees()
  }
})
$('fees-panel').addEventListener('compositionend', updateFees)
for (const key of ['total', 'price']) {
  $(key).addEventListener('blur', () => {
    const amount = readYen($(key).value)
    if (amount) $(key).value = amount.toLocaleString('ja-JP')
    updateFees()
  })
}
function navigate() {
  measureHeader()
  const { page, current, items } = readLocation()
  const direct = current && ['terms', 'games'].includes(page) && current !== items[0]
  render()
  if (mobile.matches && direct) $('open-' + current.id)?.scrollIntoView({ block: 'start' })
}

const header = document.querySelector('header')
function measureHeader() {
  const height = header.offsetHeight
  header.classList.toggle('tall', height > window.innerHeight / 3)
  document.documentElement.style.setProperty('--bar-height', header.classList.contains('tall') ? '0px' : height + 'px')
}
if ('ResizeObserver' in window) new ResizeObserver(measureHeader).observe(header)
header.addEventListener('click', event => {
  const link = event.target.closest('a')
  if (link && link.hash === location.hash) window.scrollTo(0, 0)
})
window.addEventListener('hashchange', navigate)
mobile.addEventListener('change', navigate)
window.addEventListener('pageshow', updateFees)
updateFees()
navigate()
