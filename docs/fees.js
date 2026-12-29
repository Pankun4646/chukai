const digits = '(?:[1-9]\\d{0,2}(?:,\\d{3})+|\\d+)'
const yenInput = new RegExp('^(' + digits + ')(?:円)?$')
const kInput = new RegExp('^(' + digits + ')(?:\\.(\\d{1,3}))?[kK](?:円)?$')

export function readYen(raw) {
  const value = raw.normalize('NFKC').trim().replace(/^[¥￥]\s*/, '').replace(/\s+(?=[kK円])/g, '')
  const yen = value.match(yenInput)
  const kilo = value.match(kInput)
  if (!yen && !kilo) return null
  const whole = (yen || kilo)[1].replaceAll(',', '')
  const amount = Number(kilo ? whole + (kilo[2] || '').padEnd(3, '0') : whole)
  return Number.isSafeInteger(amount) && amount > 0 && amount <= 999999999 ? amount : null
}

export const bands = [
  { limit: 2000, label: '2,000円以下', flat: 200 },
  { limit: 9999, label: '2,001〜9,999円', flat: 300 },
  { limit: 19999, label: '10,000〜19,999円', flat: 350 },
  { limit: Infinity, label: '20,000円以上', divisor: 40 }
]

export const specials = {
  one: { label: '交換で片方のメールアドレスを変更', fee: 500 },
  both: { label: '交換で双方のメールアドレスを変更', fee: 700 },
  extended: { label: 'メールアドレス変更に伴う長期対応', fee: 500 }
}

export const extras = {
  verify: { label: '代金の預かりとアカウントの確認', fee: 200 },
  complex: { label: '複雑な仲介', fee: 200 }
}

export const money = value => value.toLocaleString('ja-JP', { maximumFractionDigits: 3 }) + '円'

export function quote(total, kind = 'standard', options = []) {
  if (Object.hasOwn(specials, kind)) {
    const fixed = specials[kind].fee
    return { fee: fixed, base: fixed, added: 0, band: -1 }
  }
  if (kind !== 'standard' || !Number.isSafeInteger(total) || total <= 0 || total > 999999999) return null
  const band = bands.findIndex(row => total <= row.limit)
  const rate = bands[band]
  const added = [...new Set(options)].reduce((n, key) => n + (Object.hasOwn(extras, key) ? extras[key].fee : 0), 0)
  const base = rate.flat ?? total / rate.divisor
  return { fee: base + added, base, added, band }
}

export function payment(amount, fee, share) {
  if (!Number.isSafeInteger(amount) || amount <= 0 || !Number.isSafeInteger(fee) || fee < 0) return null
  if (!['included', 'extra', 'half'].includes(share)) return null
  const buyerShare = share === 'included' ? 0 : share === 'extra' ? fee : fee / 2
  const buyer = amount + buyerShare
  const seller = buyer - fee
  return seller < 0 || !Number.isSafeInteger(buyer) ? null : { buyer, seller }
}
