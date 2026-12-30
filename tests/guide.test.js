import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readYen, quote, payment, money } from '../docs/fees.js'
import { dictionary, entries } from '../docs/words.js'
import { terms } from '../docs/terms.js'
import { games } from '../docs/games.js'
import { tickStep, dialLabel, valueAt } from '../docs/dial.js'

test('画面と全てのデータを同じ版で読み込む', () => {
  const read = name => readFileSync(new URL('../docs/' + name, import.meta.url), 'utf8')
  const source = read('index.html') + '\n' + read('guide.js')
  const files = [...source.matchAll(/([a-z]+\.(?:css|js))\?v=([a-z0-9]+)/g)]
  assert.deepEqual(files.map(match => match[1]).sort(), [
    'dial.js', 'dial.js', 'fees.js', 'fees.js', 'games.js', 'games.js', 'guide.js', 'style.css', 'terms.js', 'terms.js', 'words.js', 'words.js'
  ])
  const preloads = [...read('index.html').matchAll(/rel="modulepreload" href="([a-z]+\.js\?v=[a-z0-9]+)"/g)]
  const imports = [...read('guide.js').matchAll(/from '\.\/([a-z]+\.js\?v=[a-z0-9]+)'/g)]
  assert.deepEqual(preloads.map(match => match[1]).sort(), imports.map(match => match[1]).sort())
  assert.equal(new Set(files.map(match => match[2])).size, 1)
})

for (const [text, amount] of [
  ['1', 1], ['2,000', 2000], ['０．５Ｋ', 500], ['１０，０００円', 10000], [' 7K ', 7000],
  [' 30k ', 30000], ['0.001K', 1], ['2.50K', 2500], ['￥ 800', 800], ['999,999,999', 999999999]
]) {
  test('金額の解釈 ' + text, () => assert.equal(readYen(text), amount))
}

for (const text of ['', '　', '0', '0K', '+500', '-300', '1,5', '12,34,567', '7.25', '2.5555K', '7KK', '７Ｋ込み', '1e3', '12 345', '1,000,000,000']) {
  test('無効な金額 ' + JSON.stringify(text), () => assert.equal(readYen(text), null))
}

for (const [amount, fee] of [
  [1, 200], [1000, 200], [2000, 200], [2001, 300], [7000, 300], [9999, 300],
  [10000, 350], [14000, 350], [19999, 350], [20000, 500], [20001, 500.025], [30000, 750]
]) {
  test('通常料金 ' + amount, () => assert.equal(quote(amount).fee, fee))
}

test('無効な総額で料金を出さない', () => {
  for (const input of [null, NaN, 0, -1, 1.1, Infinity, 1e12]) assert.equal(quote(input), null)
  assert.equal(quote(50, 'invalid'), null)
})
test('長期対応や交換は通常の売買と区別する', () => {
  for (const [kind, price] of [['one', 500], ['both', 700], ['extended', 500]]) {
    assert.equal(quote(null, kind).fee, price)
    assert.equal(quote(30000, kind, ['verify', 'complex']).fee, price)
  }
})
test('同じ追加項目を重複して計上しない', () => {
  assert.equal(quote(7000, 'standard', ['verify', 'verify']).fee, 500)
  assert.equal(quote(30000, 'standard', ['complex']).fee, 950)
  assert.equal(quote(30000, 'standard', ['verify', 'complex']).fee, 1150)
})
test('総額と代金が異なる場合も負担が一致する', () => {
  assert.deepEqual(payment(7000, quote(14000).fee, 'included'), { buyer: 7000, seller: 6650 })
  assert.deepEqual(payment(7000, quote(7000).fee, 'included'), { buyer: 7000, seller: 6700 })
  assert.deepEqual(payment(7000, 300, 'extra'), { buyer: 7300, seller: 7000 })
  assert.deepEqual(payment(7000, 300, 'half'), { buyer: 7150, seller: 6850 })
})
test('端数とマイナスを勝手に処理しない', () => {
  assert.equal(money(quote(20001).fee), '500.025円')
  assert.equal(payment(20001, 500.025, 'extra'), null)
  assert.equal(payment(100, 300, 'included'), null)
  assert.equal(payment(20040, 501, 'half'), null)
  assert.equal(payment(7000, 300, 'other'), null)
})
test('全ての1円単位の境界を通し、買い手と売り手の差額を照合する', () => {
  for (let total = 1; total <= 100000; total++) {
    const expected = total <= 2000 ? 200 : total < 10000 ? 300 : total < 20000 ? 350 : total * 25 / 1000
    const result = quote(total)
    assert.equal(result.fee, expected)
    for (const share of ['extra', 'included', 'half']) {
      const split = payment(total, result.fee, share)
      if (!Number.isInteger(expected) || (share === 'half' && (expected % 2 || total < expected / 2)) || (share === 'included' && total < expected)) {
        assert.equal(split, null)
      } else {
        assert.equal(split.buyer - split.seller, expected)
        assert.ok(split.seller >= 0)
      }
    }
  }
})
test('ゲームと表現の共有先は一意で、記入例と確認文を用意している', () => {
  const entries = [...terms, ...games]
  assert.equal(games.length, 27)
  assert.equal(terms.length, 11)
  assert.equal(new Set(entries.map(item => item.id)).size, entries.length)
  for (const item of entries) {
    assert.match(item.id, /^[a-z0-9-]+$/)
    assert.ok(item.name && item.title && item.ask)
    assert.ok(item.example || (item.first && item.second))
  }
})
test('資料は公開されたHTTPSページに限定する', () => {
  for (const game of games) {
    const url = new URL(game.link)
    assert.equal(url.protocol, 'https:')
    assert.ok(!url.username && !url.password && game.source)
    assert.doesNotMatch(url.hostname, /discord|paypay|localhost|^127\./)
  }
})

test('目盛りを押して料金区分の境目に移動できる', () => {
  assert.equal(valueAt(7000, 10, 100), 8000)
  assert.equal(valueAt(7000, -10, 100), 6000)
  for (const [from, to, expected] of [[1900, 2000, 200], [2000, 2100, 300], [9900, 10000, 350], [19900, 20000, 500]]) {
    const total = valueAt(from, 1, tickStep(from))
    assert.equal(total, to)
    assert.equal(quote(total).fee, expected)
  }
})
test('目盛りは1円から9桁まで。範囲を超えても金額を反転させない', () => {
  assert.equal(valueAt(1, -30, 100), 1)
  assert.equal(valueAt(999999999, 30, tickStep(999999999)), 999999999)
  for (const n of [1, 100, 7000, 20000, 99999, 100000, 999999, 1000000, 999999999]) {
    const step = tickStep(n)
    assert.ok(Number.isInteger(step))
    assert.ok(valueAt(n, 1, step) >= n)
    assert.ok(valueAt(n, -1, step) <= n)
  }
})
test('目盛りは1,000円ごとに金額、大きな金額は万単位で示す', () => {
  assert.equal(tickStep(7000), 100)
  assert.equal(tickStep(120000), 1000)
  assert.equal(dialLabel(6000), '6,000')
  assert.equal(dialLabel(300000), '30万')
  assert.equal(dialLabel(990000000), '99,000万')
})
test('全項目に一覧で読める短い答えがあり、コピー文にURLやメンションを含めない', () => {
  for (const item of [...games, ...terms]) {
    assert.ok(item.short && item.short !== item.name)
    assert.ok(item.aliases)
    assert.doesNotMatch(item.ask, /https?:|@|<\w|\{\{|undefined/)
  }
})
test('タブ・展開先・共有先が変わっても公開済みの項目はなくならない', () => {
  assert.deepEqual(terms.map(t => t.id).sort(), 'burden guarantee included k many max meta multiple now stones unlinked'.split(' '))
  assert.deepEqual(games.map(g => g.id).sort(), 'apex bounty brawl cats coc cod dokkan efootball fgo fortnite genshin identity knives monst pad pjsk pocket prospi pubg puni roblox royale starrail tsum uma valorant zzz'.split(' '))
})
test('入力した金額やメッセージを送信・永続保存しない', () => {
  const read = name => readFileSync(new URL('../docs/' + name, import.meta.url), 'utf8')
  assert.doesNotMatch(read('guide.js')+read('dial.js'), /\b(?:fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|WebSocket)\b/)
  assert.match(read('index.html'), /form-action 'none'/)
  assert.doesNotMatch(read('index.html'), /<form\b|<iframe\b|<img[^>]+https?:|🍞/)
})

test('ライト表示と端末の動きの設定を守り、初期表示にイラストと外部素材を使わない', () => {
  const read = name => readFileSync(new URL('../docs/' + name, import.meta.url))
  const doc = read('index.html').toString()
  const css = read('style.css').toString()
  const version = doc.match(/style\.css\?v=([a-z0-9]+)/)[1]
  assert.doesNotMatch(doc + css, /prefers-color-scheme|trade(?:-dark)?\.webp|<img\b|<picture>|light dark/)
  assert.match(doc, /name="color-scheme" content="light"/)
  assert.match(doc, /id="dial" role="slider"/)
  assert.match(css, /prefers-reduced-motion: no-preference/)
  assert.ok(doc.includes('share.png?v=' + version))
  const image = read('share.png')
  assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [1200, 630])
  assert.doesNotMatch(doc + css, /(?:src|srcset)="https?:|url\(["']?https?:|@import\s/)
  const assets = [...(doc + css).matchAll(/([a-z-]+\.(?:svg|webp|woff2))\?v=([a-z0-9]+)/g)]
  assert.deepEqual([...new Set(assets.map(m => m[1]))].sort(), ['body.woff2', 'figures.woff2', 'mark.svg', 'title.woff2'])
  for (const [, name, revision] of assets) {
    assert.equal(revision, version)
    const bytes = read(name)
    if (name.endsWith('woff2')) assert.equal(bytes.toString('ascii', 0, 4), 'wOF2')
  }
  assert.match(read('OFL.txt').toString(), /SIL OPEN FONT LICENSE/i)
})

test('ホームから案内する手順や料金表には実際の移動先がある', () => {
  const doc = readFileSync(new URL('../docs/index.html', import.meta.url), 'utf8')
  const js = readFileSync(new URL('../docs/guide.js', import.meta.url), 'utf8')
  const ids = [...doc.matchAll(/\sid="([^"]+)"/g)].map(m => m[1])
  assert.equal(ids.length, new Set(ids).size)
  const targets = [...js.matchAll(/\['(?:steps|fees)\/([a-z-]+)',/g)].map(m => m[1])
  assert.ok(targets.includes('invite') && targets.includes('fee-total') && targets.includes('table'))
  for (const target of targets) assert.ok(ids.includes(target), target)
  for (const [, id] of doc.matchAll(/\s(?:data-copy|aria-controls|aria-labelledby|for)="([a-z-]+)"/g)) assert.ok(ids.includes(id), id)
})

test('文面は文字だけを差し替え、項目の識別子と案内先を守る', () => {
  const item = { id: 'x', name: '元の文', url: 'https://example.org/' }
  const edit = dictionary({ 'games.x.name': '新しい文', 'games.x.id': 'y', 'games.x.url': 'https://example.net/' })
  assert.deepEqual(entries(edit, 'games', [item]), [{ ...item, name: '新しい文' }])
  assert.equal(item.name, '元の文')
  const js = readFileSync(new URL('../docs/words.js', import.meta.url), 'utf8')
  assert.doesNotMatch(js, /innerHTML|outerHTML|insertAdjacentHTML|\beval\b/)
  assert.match(js, /fetch\('\.\/words\.json\?v=[a-z0-9]+'/)
})

test('金額の差し込みを消せず、差し込みの順番は変更できる', () => {
  const original = '{amount}円を{role}が負担'
  const params = { amount: 250, role: '買う人' }
  for (const value of [null, {}, 24, '', '合計{amount}円', '{role}{amount}{amount}', '<b>{amount}</b>{role}', '@everyone{amount}{role}', 'https://example.com/{amount}/{role}']) {
    assert.equal(dictionary({ key: value })('key', original, params), '250円を買う人が負担')
  }
  assert.equal(dictionary({ key: '{role}が{amount}円を負担' })('key', original, params), '買う人が250円を負担')
})

test('公開ページの編集項目は編集画面から選べる。計算とリンク先は変更できない', () => {
  const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8')
  const controls = JSON.parse(read('tools/fields.json'))
  const labels = [...read('docs/index.html').matchAll(/data-word(?:-[\w-]+)?="([^"]+)"/g)]
  const dynamic = [...read('docs/guide.js').matchAll(/\bword\('([^']+)'\s*,/g)]
  for (const [, key] of [...labels, ...dynamic]) assert.ok(Object.hasOwn(controls, key), key)
  for (const [key, [group, label, target, original, max]] of Object.entries(controls)) {
    assert.ok(group && label && target && original && original.length <= max, key)
    assert.doesNotMatch(key, /\.(?:id|href|url|link|divisor|flat|limit)$/)
  }
  for (const key of Object.keys(JSON.parse(read('docs/words.json')))) assert.ok(Object.hasOwn(controls, key), key)
  for (const [name, items] of Object.entries({ games, terms })) {
    for (const item of items) {
      for (const field of ['name', 'short', 'aliases', 'title', 'first', 'second', 'example', 'text', 'ask', 'source']) {
        if (!Object.hasOwn(item, field)) continue
        const key = name + '.' + item.id + '.' + field
        assert.equal(controls[key]?.[3], item[field], key)
      }
    }
  }
})
