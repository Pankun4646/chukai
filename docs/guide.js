import { bands, specials, extras, money, readYen, quote, payment } from './fees.js?v=20261230e'
import { games as originalGames } from './games.js?v=20261230e'
import { terms as originalTerms } from './terms.js?v=20261230e'
import { bindDial } from './dial.js?v=20261230e'

import { displayWords, entries, loadWords } from './words.js?v=20261230e'

const word = await loadWords()
displayWords(word)
const games = entries(word, 'games', originalGames)
const terms = entries(word, 'terms', originalTerms)
const still = matchMedia('(prefers-reduced-motion: reduce)')
const ease = 'cubic-bezier(.2,.75,.25,1)'
const $ = id => document.getElementById(id)
const select = selector => document.querySelector(selector)
const all = selector => document.querySelectorAll(selector)
const titles = {
  home: word('title.home', 'ゲーム取引の仲介ガイド'), fees: word('title.fees', '仲介費の計算'), terms: word('title.terms', '取引の言葉'), games: word('title.games', 'ゲーム別の注意点'),
  steps: word('title.steps', '仲介の頼み方'), search: word('title.search', 'ガイドを検索'), about: word('title.about', 'このガイドについて')
}
const catalog = { terms, games }
const topics = [
  ['fees', word('search.fees', '仲介費を計算'), word('aliases.fees', 'いくら 手数料 仲介料 いくらかかる ちゅうかいひ 値段 売値 料金表 割り勘 支払額 受取額 代金 折半')],
  ['fees/fee-total', word('search.fees.fee-total', '取引総額って、売値のこと？'), word('aliases.fees.fee-total', '合計 取引の総額 そうがく 2倍 二倍')],
  ['fees/fee-change', word('search.fees.fee-change', '交換やメールアドレスの変更'), word('aliases.fees.fee-change', 'メアド 長期対応')],
  ['fees/fee-cancel', word('search.fees.fee-cancel', '長引いたときやキャンセルの料金'), word('aliases.fees.fee-cancel', '中止 遅延 迷惑行為')],
  ['steps', word('search.steps', '仲介を頼む手順'), word('aliases.steps', '依頼 お願い 作り方 チケット 始め方 取引の流れ たのみかた ちゅうかいのたのみかた')],
  ['steps/request', word('search.steps.request', 'グループでの確認文'), word('aliases.steps.request', 'テンプレ 確認事項 コピー 3人')],
  ['steps/record', word('search.steps.record', '録画はいつからいつまで？'), word('aliases.steps.record', '画面収録 画面録画 動画 記録 がめんろくが ろくが')],
  ['steps/pause', word('search.steps.pause', '話と違うとき、返事がないとき'), word('aliases.steps.pause', 'トラブル 連絡 返信 詐欺 進まない 返金 中止 取り返し 保留')],
  ['steps/support', word('search.steps.support', '仲介のあとも保証される？'), word('aliases.steps.support', 'お見舞い金 サポート 復旧 取り返し 対象外')],
  ['about', word('search.about', '仲介とは'), word('aliases.about', 'ちゅうかい 仲介者 仕組み 安全')],
  ['fees/table', word('search.fees.table', '料金表'), word('aliases.fees.table', '仲介費 手数料 一覧')],
  ['steps/invite', word('search.steps.invite', '依頼文を作る'), word('aliases.steps.invite', '頼む 時間 例文 チケット 送る')]
]
const take = 8
const small = matchMedia('(max-width: 899px)')
let current
let toast
let copyVersion = 0
let previousButton
let copiedButton
let preview

function el(tag, text, cls) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  if (text != null) node.textContent = text
  return node
}

function icon(id) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  const use = document.createElementNS(ns, 'use')
  use.setAttribute('href', '#' + id)
  svg.setAttribute('aria-hidden', 'true')
  svg.append(use)
  return svg
}

function link(href, name, short = '') {
  const a = el('a', null, 'row')
  a.href = href
  a.append(el('span', name, 'row-name'))
  if (short) a.append(el('span', short, 'hint'))
  a.append(icon('go'))
  return a
}

function dismiss() {
  copyVersion++
  clearTimeout(toast)
  $('status').replaceChildren()
  if (copiedButton) {
    const original = copiedButton.querySelector('.copy-original')
    copiedButton.replaceChildren(...original.childNodes)
    copiedButton.classList.remove('copied')
    copiedButton = null
  }
  if ($('manual').open) $('manual').close()
}

async function copy(text, source) {
  if (!text) return
  dismiss()
  const version = copyVersion
  try {
    await navigator.clipboard.writeText(text)
    if (version !== copyVersion) return
    const label = source.getAttribute('aria-label') || source.textContent.trim()
    const original = el('span', null, 'copy-original')
    original.append(...source.childNodes)
    const done = el('span', null, 'copy-done')
    done.setAttribute('aria-hidden', 'true')
    done.append(icon('tick'), el('span', word('guide.copied', 'コピー済み')))
    source.append(original, done)
    source.classList.add('copied')
    copiedButton = source
    $('status').textContent = word('copy.success', '{操作}しました', { 操作: label })
    toast = setTimeout(dismiss, 1800)
  } catch {
    if (version !== copyVersion) return
    previousButton = source
    $('manual-text').value = text
    $('manual').showModal()
    $('manual-text').focus()
    $('manual-text').select()
  }
}

$('dismiss').onclick = () => $('manual').close()
$('manual').onclose = () => {
  $('manual-text').value = ''
  previousButton?.focus({ preventScroll: true })
}
function messageText(node) {
  return Array.from(node.childNodes, part => part.nodeName === 'BR' ? '\n' : part.textContent).join('').trim()
}

for (const button of all('[data-copy]')) button.onclick = () => copy(messageText($(button.dataset.copy)), button)
$('share').onclick = () => {
  const url = new URL(location.href)
  url.search = ''
  const id = current.id || (current.q && preview ? preview.id : '')
  url.hash = current.page === 'home' ? '' : pathFor(current.page, id, '', current.expanded)
  copy(url.href, $('share'))
}

$('share-home').onclick = () => {
  const url = new URL(location.href)
  url.search = url.hash = ''
  copy(url.href, $('share-home'))
}

function invite() {
  const clean = value => value.normalize('NFC').replace(/@/g, '＠').trim()
  const subject = clean($('subject').value)
  const when = clean($('when').value).replace(/[。、]+$/, '').replace(/です$/, '')
  $('invite-text').textContent = [
    word('request.subject', '{品物}仲介をお願いできますか？', { 品物: subject ? subject + (/([^も]|^)の$/.test(subject) ? '' : 'の') : '' }),
    when ? word('request.time', '{日時}、2人とも空いています。', { 日時: when + (/(から|以降|以後|[〜～~－—-]|まで|ごろ|頃|なら|いつでも|の間)/.test(when) ? '' : 'から') }) : ''
  ].filter(Boolean).join('\n')
}

for (const field of [$('subject'), $('when')]) {
  field.addEventListener('input', () => {
    dismiss()
    invite()
  })
}
invite()

const menuButton = $('open-menu')
function setMenu(open, restore = false) {
  if ($('menu').hidden === !open) return
  $('menu').hidden = !open
  menuButton.setAttribute('aria-expanded', String(open))
  menuButton.setAttribute('aria-label', open ? word('guide.closeMenu', 'メニューを閉じる') : word('guide.openMenu', 'メニューを開く'))
  menuButton.querySelector('use').setAttribute('href', open ? '#close' : '#bars')
  if (open) {
    $('menu').scrollTop = 0
    animateChange($('menu'), [{ opacity: .3, transform: 'translateY(-9px)' }, { opacity: 1, transform: 'translateY(0)' }], 210)
  }
  if (restore) menuButton.focus({ preventScroll: true })
}
menuButton.onclick = () => setMenu($('menu').hidden)
document.addEventListener('pointerdown', event => {
  document.body.classList.remove('keyboard')
  if (!$('menu').hidden && !$('mast').contains(event.target)) setMenu(false)
})
document.addEventListener('focusin', event => {
  if (!$('menu').hidden && !$('mast').contains(event.target)) setMenu(false)
})

function fillHome() {
  for (const id of ['multiple', 'many', 'k', 'included']) {
    const term = terms.find(row => row.id === id)
    const row = link('#terms/' + id, term.name, term.short)
    $('quick-terms').append(row)
  }
  for (const game of games.slice(0, 4)) $('quick-games').append(link('#games/' + game.id, game.name, game.short))
  const questions = {
    invite: word('faq.invite', 'チケットには何を書けばいい？'),
    request: word('faq.request', 'グループで何を決める？'),
    record: word('faq.record', '録画はいつからいつまで？'),
    pause: word('faq.pause', '話が違うときや返事がないときは？'),
    support: word('faq.support', '仲介が終わったあとも保証される？')
  }
  for (const [id, question] of Object.entries(questions)) $('quick-steps').append(link('#steps/' + id, question))
}

function fold(text) {
  return text.normalize('NFKC').toLowerCase()
    .replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96))
    .replace(/[\s:・/_\-！!「」、,？?]/gu, '')
}

function pathFor(page, id = '', q = '', expanded = false) {
  const params = new URLSearchParams()
  if (q) params.set('q', q)
  if (expanded) params.set('all', '1')
  return '#' + page + (id ? '/' + id : '') + (params.size ? '?' + params : '')
}

function route() {
  const [path, search] = location.hash.slice(1).split('?')
  const [raw, id] = path.split('/')
  const page = Object.hasOwn(titles, raw) ? raw : 'home'
  const params = new URLSearchParams(search)
  const list = catalog[page]
  const lookup = !!list || page === 'search'
  const item = list?.find(entry => entry.id === id)
  const part = topics.some(row => row[0] === path) && id ? id : ''
  return {
    page, lookup, item, id: item?.id || part,
    q: lookup ? (params.get('q') || '').slice(0, 45) : '',
    expanded: lookup && params.get('all') === '1'
  }
}

function buildAnswer(page, item) {
  const article = $('article')
  article.replaceChildren()
  article.scrollTop = 0
  const game = page === 'games'
  const level = small.matches ? 'h2' : 'h3'
  if (!small.matches) article.append(el('h2', item.name, 'item-name'))
  article.append(el(level, item.title, 'lead'), el('p', game ? item.first : item.text))
  if (game) article.append(el('p', item.second))
  else article.append(el(level, word('guide.example', 'たとえば')), el('p', item.example))
  const quote = el('div', null, 'sample')
  const action = el('button', word('guide.copyAsk', '質問をコピー'), 'text-action')
  action.prepend(icon('copy'))
  action.onclick = () => copy(item.ask, action)
  quote.append(el('p', item.ask), action)
  article.append(el(level, word('guide.ask', '相手に聞くなら')), quote)
  if (game) {
    const source = el('a', item.source, 'source')
    source.href = item.link
    source.target = '_blank'
    source.rel = 'noopener noreferrer'
    source.append(icon('external'))
    article.append(source, el('p', word('guide.warning', 'アカウントの売買や譲渡を禁止しているゲームがあります。利用規約も確認してください。'), 'footnote'))
  } else if (['k', 'included', 'burden'].includes(item.id)) {
    article.append(link('#fees', word('guide.cost', '仲介費を計算')))
  } else if (item.id === 'guarantee') {
    article.append(link('#steps/pause', word('guide.onHold', '話と違うときの連絡文')))
  }
  const more = link('#' + page, game ? word('guide.otherGames', 'ほかのゲームを見る') : word('guide.otherTerms', 'ほかの言葉を見る'))
  more.classList.add('other')
  article.append(more)
}

function entryMatches(item, words) {
  const content = fold([item.name, item.aliases, item.title, item.short, item.text, item.first, item.second].filter(Boolean).join(' '))
  return words.every(word => content.includes(word))
}

function rowFor(group, entry) {
  if (group === 'topics') return link('#' + entry[0], entry[1])
  const local = current.page === group
  const a = link(pathFor(group, entry.id, local ? current.q : '', local && current.expanded), entry.name, entry.short || entry.title)
  if (preview === entry) a.setAttribute('aria-current', 'page')
  return a
}

function listFor(entryGroup, entries, heading) {
  const group = el('div', null, 'row-group')
  if (heading) group.append(el('h2', heading))
  for (const item of entries) group.append(rowFor(entryGroup, item))
  $('rows').append(group)
}

function searchWords(q) {
  return q.split(/\s+/u).map(fold).filter(Boolean)
}

function listResults() {
  const { page, q, expanded, item } = current
  const words = searchWords(q)
  const global = page === 'search'
  const rows = $('rows')
  rows.replaceChildren()
  let total = 0
  let more = false
  if (global) {
    const results = topics.filter(row => words.every(word => fold(row.slice(1).join(' ')).includes(word)))
    if (results.length) {
      const subset = !words.length && !expanded ? results.filter(([path]) => ['fees', 'steps', 'steps/pause'].includes(path)) : results
      listFor('topics', subset, word('guide.topics', '料金と手順'))
      total += results.length
      more = subset.length < results.length
    }
  }
  for (const group of global ? ['terms', 'games'] : [page]) {
    const items = catalog[group].filter(entry => entryMatches(entry, words))
    if (!items.length) continue
    const count = global && !words.length ? 3 : take
    const subset = expanded || items.indexOf(item) >= count ? items : items.slice(0, count)
    listFor(group, subset, global ? titles[group] : '')
    if (subset.length < items.length) more = true
    total += items.length
  }
  if (more) {
    const button = el('button', word('guide.more', 'もっと見る'), 'more text-action')
    button.append(icon('next'))
    button.onclick = () => {
      const old = new Set([...rows.querySelectorAll('a')].map(a => a.hash.split('?')[0]))
      current.expanded = true
      replaceRoute()
      listResults()
      const first = [...rows.querySelectorAll('a')].find(a => !old.has(a.hash.split('?')[0]))
      first?.focus({ preventScroll: true })
      first?.scrollIntoView({ block: 'nearest' })
    }
    rows.append(button)
  }
  if (page === 'games' && total && !preview) rows.append(el('p', word('guide.gameRules', 'アカウントの売買や譲渡を禁止しているゲームがあります。各ゲームの利用規約を確認してください。'), 'footnote'))
  $('empty').hidden = total !== 0
  $('clear').hidden = !q
  $('matches').textContent = q ? word('search.matches', '{件数}件見つかりました', { 件数: total }) : ''
}

function replaceRoute() {
  history.replaceState(history.state, '', pathFor(current.page, current.id, current.q, current.expanded))
  lastUrl = location.href
}

function filter() {
  const q = $('query').value
  if (current.q === q) return
  dismiss()
  current = { ...current, q, item: undefined, id: '', expanded: false }
  replaceRoute()
  showList()
}

function showList() {
  const { page, q, item } = current
  const compact = !!item && small.matches
  const words = searchWords(q)
  preview = item || (!small.matches && catalog[page]?.find(entry => entryMatches(entry, words)))
  const title = page === 'games' ? word('guide.gameSearch', 'ゲーム名か略称で検索') : page === 'terms' ? word('guide.termSearch', '取引の言葉を検索') : word('guide.allSearch', '言葉、ゲーム名、料金で検索')
  $('query-label').textContent = title
  $('query').placeholder = title
  if ($('query').value !== q) $('query').value = q
  $('browse').hidden = compact
  $('library').classList.toggle('selected', !!preview)
  $('article').hidden = !preview
  if (preview) buildAnswer(page, preview)
  else $('article').replaceChildren()
  if (!compact) listResults()
  $('title').textContent = compact ? item.name : titles[page]
  document.title = (item ? item.name : titles[page]) + ' - ' + titles.home
}

$('query').addEventListener('input', event => {
  if (!event.isComposing) filter()
})
$('query').addEventListener('compositionend', filter)
$('clear').onclick = $('clear-empty').onclick = () => {
  $('query').value = ''
  filter()
  $('query').focus()
}
$('query').addEventListener('keydown', event => {
  if (event.isComposing) return
  if (event.key === 'Escape' && !$('query').value) goBack()
  if (event.key === 'Enter') {
    const matches = all('#rows a')
    if (matches.length === 1) matches[0].click()
    else $('query').blur()
  }
})

const modeLabels = {
  included: [word('parts.mode.0', '仲介費込みの支払額'), word('parts.mode.1', '仲介費込み（売り手が負担）')],
  extra: [word('parts.mode.2', '仲介費を足す前の代金'), word('parts.mode.3', '仲介費は別（買い手が負担）')],
  half: [word('parts.mode.4', '仲介費を含めない代金'), word('parts.mode.5', '仲介費は折半（半分ずつ負担）')]
}
const setDial = bindDial($('dial'), value => {
  dismiss()
  $('total').value = value.toLocaleString('ja-JP')
  updateFees()
}, bands.slice(0, -1).map(row => row.limit + 1))

function fieldError(id, text) {
  $(id).setAttribute('aria-invalid', String(!!text))
  $(id + '-error').hidden = !text
  $(id + '-error').textContent = text
}

function moneyError(text) {
  if (!text.trim()) return word('error.empty', '金額を入れてください。')
  if (text.normalize('NFKC').replace(/\D/g, '').length > 9) return word('error.long', '9桁以内の金額を入れてください。')
  return word('error.format', '1円以上の金額を「7,000」や「7K」のように入れてください。')
}

function animateChange(node, frames, duration) {
  if (still.matches || !node?.animate) return
  for (const effect of node.getAnimations()) effect.cancel()
  node.animate(frames, { duration, easing: ease })
}

function showFee(fee, band) {
  const charge = $('charge')
  const old = charge.textContent
  charge.textContent = fee
  const tier = $('tier')
  const next = bands[band + 1]
  tier.hidden = band == null || band < 0 || current.page !== 'home'
  if (!tier.hidden) {
    tier.textContent = next
      ? word('tier.next', '{総額}からは{料金}', { 総額: money(bands[band].limit + 1), 料金: next.flat ? money(next.flat) : 100 / next.divisor + '%' })
      : word('tier.ratio', '取引総額の{割合}', { 割合: 100 / bands[band].divisor + '%' })
  }
  if (!old || old === fee || old === '—' || fee === '—' || band === bands.length - 1 && charge.dataset.band === String(band)) {
    charge.dataset.band = band ?? ''
    return
  }
  charge.dataset.band = band
  const rising = Number(fee.replaceAll(',', '')) > Number(old.replaceAll(',', ''))
  animateChange(charge, [
    { transform: 'translateY(' + (rising ? 0.32 : -0.32) + 'em)', opacity: .4 },
    { transform: 'translateY(0)', opacity: 1 }
  ], 230)
}

function updateFees() {
  const home = current.page === 'home'
  $('fee-label').textContent = home ? word('fee.kind.0', '基本の仲介費') : word('fee.kind.1', '仲介費')
  const kind = home ? 'standard' : $('kind').value
  const normal = kind === 'standard'
  const options = home || !normal ? [] : [...all('#options input:checked')].map(option => option.value)
  const total = readYen($('total').value)
  const result = quote(total, kind, options)
  const exact = !!result && Number.isInteger(result.fee)
  const fee = result ? money(result.fee).slice(0, -1) : '—'
  $('meter').classList.toggle('fixed', !normal)
  $('dial').hidden = !normal
  $('extra-panel').hidden = $('split').hidden = !normal
  showFee(fee, result?.band)
  const raw = $('total').value
  const units = raw.replace(/[^\x00-\x7f]/g, '00').length
  const wide = units > 13 || raw.length > 11
  $('width-sample').textContent = wide ? '0' : raw || '0'
  $('width-sample').parentElement.classList.toggle('long-input', wide)
  select('#total-field .unit').hidden = /円\s*$/.test(raw)
  $('price').nextElementSibling.hidden = /円\s*$/.test($('price').value)
  const long = Math.max(fee.length, units)
  $('meter').classList.toggle('compact', long > 5)
  $('meter').classList.toggle('narrow', long > 7)
  $('meter').classList.toggle('stack', long > 9)
  $('total-field').style.setProperty('--digits', Math.max(4.5, Math.min(units, 14)))
  fieldError('total', normal && !total ? moneyError($('total').value) : '')
  setDial(total)
  $('rounding').hidden = !result || exact
  $('extra-price').textContent = result?.added ? '＋' + money(result.added) : ''
  $('breakdown').textContent = !result ? '' : !normal ? word('fee.kind.2', '一律料金') :
    result.added ? word('fee.added', '基本 {基本} ＋ {追加}', { 基本: money(result.base), 追加: money(result.added) }) :
    bands[result.band].flat ? word('fee.range', '{範囲}の料金', { 範囲: bands[result.band].label }) : money(total) + ' × ' + 100 / bands[result.band].divisor + '%'
  for (const [i, tr] of [...$('rates').rows].entries()) tr.classList.toggle('active', result?.band === i)
  $('copy-fee').disabled = !exact
  const quoteText = !exact ? '' : [
    normal ? word('copy.total', '取引総額　{金額}', { 金額: money(total) }) : word('fees.' + kind, specials[kind].label),
    ...options.map(key => word('fees.' + key, extras[key].label) + '　＋' + money(extras[key].fee)),
    word('copy.amount', '仲介費　{金額}', { 金額: money(result.fee) })
  ].join('\n')
  $('copy-fee').onclick = () => copy(quoteText, $('copy-fee'))
  $('same').disabled = !total
  const share = select('[name="share"]:checked').value
  $('price-label').textContent = modeLabels[share][0]
  const price = readYen($('price').value)
  const split = normal && exact ? payment(price, result.fee, share) : null
  let message = ''
  if (normal && exact) {
    if (!price && $('price').value) message = moneyError($('price').value)
    else if (price && share === 'half' && result.fee % 2) message = word('error.odd', '仲介費が2で割り切れません。どちらが1円多く払うか決めてください。')
    else if (price && !split) message = word('error.low', '売り手が払う仲介費よりも代金が少なくなっています。金額か払い方を見直してください。')
  }
  fieldError('price', message)
  $('parts').hidden = !split
  $('buyer').textContent = split ? money(split.buyer) : ''
  $('seller').textContent = split ? money(split.seller) : ''
  $('copy-parts').onclick = split ? () => {
    const lines = [quoteText, modeLabels[share][1], word('copy.buyer', '買い手が払う額　{金額}', { 金額: money(split.buyer) }), word('copy.seller', '売り手が受け取る額　{金額}', { 金額: money(split.seller) })]
    copy(lines.join('\n'), $('copy-parts'))
  } : null
}

function initFees() {
  $('total-field').onclick = event => {
    if (event.target !== $('total')) $('total').focus()
  }
  const labels = { one: word('fee.kind.3', '交換で片方のメールを変更'), both: word('fee.kind.4', '交換で両方のメールを変更'), extended: word('fee.kind.5', 'メール変更で長期対応') }
  for (const id of Object.keys(specials)) $('kind').add(new Option(labels[id], id))
  for (const [id, opt] of Object.entries(extras)) {
    const label = el('label')
    const box = el('input')
    box.type = 'checkbox'
    box.value = id
    label.append(box, el('span', word('fees.' + id, opt.label)), el('span', '＋' + money(opt.fee)))
    $('options').append(label)
  }
  for (const row of bands) {
    const tr = $('rates').insertRow()
    tr.insertCell().textContent = row.label
    tr.insertCell().textContent = row.flat ? money(row.flat) : 100 / row.divisor + '%'
  }
  $('same').onclick = () => {
    const total = readYen($('total').value)
    if (!total) return
    dismiss()
    $('price').value = total.toLocaleString('ja-JP')
    updateFees()
  }
  for (const input of all('#fees-panel input, #kind')) {
    input.addEventListener('input', event => {
      if (!event.isComposing) {
        if (event.inputType === 'insertFromPaste' && input.type === 'text') {
          const amount = readYen(input.value)
          if (amount) input.value = amount.toLocaleString('ja-JP')
        }
        dismiss()
        updateFees()
      }
    })
    input.addEventListener('compositionend', () => {
      dismiss()
      updateFees()
    })
    if (input.type !== 'text') continue
    input.addEventListener('focus', () => input.select())
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.isComposing) input.blur()
    })
    input.addEventListener('blur', () => {
      const amount = readYen(input.value)
      if (amount) input.value = amount.toLocaleString('ja-JP')
      updateFees()
    })
  }
}

if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
function remember() {
  history.replaceState({ ...history.state, y: window.scrollY }, '')
}

for (const detail of all('details[id]')) {
  const section = detail.closest('section[id]')
  detail.addEventListener('toggle', () => {
    if (section.hidden || !topics.some(([path]) => path === current.page + '/' + detail.id)) return
    if (detail.open && detail.matches(':focus-within')) {
      for (const child of [...detail.children].slice(1)) {
        animateChange(child, [{ opacity: .3, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], 190)
      }
    }
    if (detail.open) current.id = detail.id
    else if (current.id === detail.id) current.id = section.querySelector('details[open]:not(#extra-panel)')?.id || ''
    else return
    replaceRoute()
  })
}

function goBack() {
  if (history.state?.parent) history.back()
  else go($('back').hash, true)
}

function go(hash, replace = false) {
  if (hash === location.hash) {
    if (!current.lookup && current.id) $(current.id).scrollIntoView({ block: 'start' })
    else window.scrollTo(0, 0)
    return
  }
  remember()
  const parent = location.hash || '#home'
  if (replace) history.replaceState(null, '', hash)
  else history.pushState({ parent }, '', hash)
  render(false)
}

function placeTitle() {
  const title = $('title')
  const separate = small.matches && current.page !== 'home' &&
    window.innerWidth < 18.5 * parseFloat(getComputedStyle(document.documentElement).fontSize)
  if (separate === (title.parentNode === $('content'))) return
  title.classList.toggle('wrap', separate)
  $('heading').classList.toggle('separate', separate)
  if (separate) $('content').prepend(title)
  else $('share').before(title)
}

function heading() {
  const { page, item, q, expanded } = current
  const compact = small.matches && item
  $('title').textContent = compact ? item.name : titles[page]
  $('heading').hidden = page === 'home'
  $('intro-title').hidden = page !== 'home'
  select('.site-name').hidden = page === 'home'
  $('heading').classList.toggle('subpage', !!compact)
  placeTitle()
  $('back').hidden = page === 'home'
  $('back').href = history.state?.parent || (item ? pathFor(page, 'list', q, expanded) : '#home')
  $('back').querySelector('span').textContent = word('guide.back', '戻る')
  select('.nav-search').hidden = page === 'search'
  $('share').hidden = page === 'search' || page === 'home'
  $('share-home').hidden = page !== 'home'
  $('credit').hidden = page === 'about'
  for (const a of all('nav a, .site-name, .nav-search')) {
    if (a.hash === '#' + page) a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  }
  document.body.dataset.page = page
  document.title = page === 'home' ? titles.home : titles[page] + ' - ' + titles.home
}

let lastUrl = ''
function render(restore) {
  dismiss()
  const previous = current
  const amount = $('total-field')
  const origin = previous?.page === 'home' && !restore && !still.matches ? amount.getBoundingClientRect() : null
  current = route()
  const { page, lookup, id, item } = current
  setMenu(false)
  $('mast').hidden = false
  $('library').hidden = !lookup
  $('front').hidden = page !== 'home'
  for (const id of ['fees', 'steps', 'about']) $(id + '-panel').hidden = page !== id
  heading()
  if (lookup) showList()
  if (page === 'home' || page === 'fees') {
    const dest = $(page === 'home' ? 'quick' : 'calculator')
    if (!dest.contains($('meter'))) dest.append($('meter'))
    updateFees()
  }
  const detail = id && !lookup ? $(id) : null
  if (detail?.tagName === 'DETAILS') detail.open = true
  if (detail?.id === 'invite') invite()
  lastUrl = location.href
  const keepList = !small.matches && page === previous?.page && item && !restore
  if (restore && history.state?.y != null) {
    window.scrollTo(0, history.state.y)
  } else if (detail && id !== 'invite') {
    detail.scrollIntoView({ block: 'start' })
  } else if (!keepList) {
    window.scrollTo(0, 0)
  }
  if (item && !small.matches) {
    const active = select('#rows a[aria-current]')
    if (active) {
      const rect = active.getBoundingClientRect()
      if (rect.bottom > innerHeight || rect.top < 0) active.scrollIntoView({ block: 'nearest' })
      if (keepList) active.focus({ preventScroll: true })
    }
  }
  if (!restore && previous && !id && origin && page === 'fees' && !$('meter').classList.contains('fixed') && origin.top >= 0 && origin.bottom <= innerHeight) {
    const rect = amount.getBoundingClientRect()
    const dx = origin.left - rect.left + (origin.width - rect.width) / 2
    const dy = origin.top - rect.top + (origin.height - rect.height) / 2
    if (Math.abs(dx) < 120 && Math.abs(dy) < 160) {
      animateChange(amount, [
        { transform: 'translate(' + dx + 'px, ' + dy + 'px) scale(' + origin.height / rect.height + ')' },
        { transform: 'none' }
      ], 300)
    }
  }
  if (!restore && previous && !keepList && page !== 'home' && page !== 'fees' && !id) {
    const view = lookup ? $('library') : $(page + '-panel')
    animateChange(view, [{ transform: 'translateY(9px)', opacity: .5 }, { transform: 'none', opacity: 1 }], 220)
  }
  if (!restore && page === 'search') $('query').focus({ preventScroll: true })
  else if (previous && !keepList) (detail?.querySelector('summary') || detail || $(page === 'home' ? 'intro-title' : 'title')).focus({ preventScroll: true })
}

document.addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
  const a = event.target.closest('a[href^="#"]')
  if (!a) return
  event.preventDefault()
  if (!$('menu').hidden) setMenu(false, a.hash === location.hash)
  if (a.id === 'back') return goBack()
  if (a.hash === '#content') {
    $('content').focus()
    return
  }
  if (a.matches('.open-fees a[href="#fees"]')) $('kind').value = 'standard'
  go(a.hash)
})
window.addEventListener('popstate', () => render(true))
window.addEventListener('hashchange', () => {
  if (lastUrl !== location.href) render(true)
})
window.addEventListener('pageshow', () => {
  invite()
  if (['home', 'fees'].includes(current.page)) updateFees()
})
small.addEventListener('change', () => {
  setMenu(false)
  heading()
  if (current.lookup) showList()
})
document.addEventListener('keydown', event => {
  document.body.classList.add('keyboard')
  if (event.isComposing || event.defaultPrevented || $('manual').open || event.target.matches('input, textarea, select')) return
  if (event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey) {
    event.preventDefault()
    if (current.page !== 'search') go('#search')
    else $('query').focus()
  }
  if (event.key === 'Escape' && !$('menu').hidden) return setMenu(false, true)
  if (event.key === 'Escape' && !$('back').hidden) goBack()
})
initFees()
fillHome()
render(true)
window.addEventListener('resize', placeTitle)
