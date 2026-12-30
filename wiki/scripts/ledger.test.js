import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'

const source = readFileSync(new URL('../cex/资金对账实操.md', import.meta.url), 'utf8')
const cases = source.split(/^## /m).filter(s => /^\d\d /.test(s))
const expected = [
  '资金可用 150，合约可用 350',
  '用户可用 50，外部收款 98，服务费收入 2，网络费账户 0.97 X，链上费用 0.03 X',
  '卖家可用 40，买家可用 80',
  '买家可用 304.705，卖家货款 295，手续费 0.295，卖家库存 2 X，买家持币 3 X',
  '利息收入 4，资金池本金 396',
  '合约可用 149.09，盈亏对手 40，逐仓占用 60，手续费 0.51，资金费对手 0.4',
  '买方可用 46.7，卖方可用 33，手续费 0.3',
  '跟随可用 262，交易对手 120，手续费 10，带单可用 8',
  '计息本金 600，收益资金池 8.4，用户可用 401.6',
  '可发预算 5，乙可用 10',
  '用户可用 150，风控冻结 150',
  '交易用户 80，手续费池 84，代理可用 36'
]

// 算例最多使用三位小数，超出精度直接报错。
function units(value) {
  assert.match(value, /^\d+(\.\d{1,3})?$/)
  const [whole, fraction = ''] = value.split('.')
  return BigInt(whole + fraction.padEnd(3, '0'))
}

function balances(line) {
  const result = new Map()
  for (const entry of line.split('，')) {
    const [, account, amount, asset = 'USDT'] = entry.match(/^(\S+) ([\d.]+)(?: (X))?$/)
    const key = asset + '/' + account
    assert(!result.has(key))
    result.set(key, units(amount))
  }
  return result
}

function readEvents(section) {
  const events = new Map()
  for (const line of section.split('\n').filter(s => s.startsWith('| ')).slice(1)) {
    const [id, asset, from, to, amount] = line.slice(2, -2).split(' | ')
    assert(['USDT', 'X'].includes(asset) && from !== to && units(amount) > 0n, line)
    if (!events.has(id)) events.set(id, [])
    events.get(id).push([asset + '/' + from, asset + '/' + to, units(amount)])
  }
  assert(events.size > 0)
  return events
}

function replay(opening) {
  let money = new Map(opening)
  const posted = new Map()
  function post(id, rows) {
    if (posted.has(id)) {
      assert.deepEqual(rows, posted.get(id), '同号分录冲突')
      return
    }
    const next = new Map(money)
    for (const [from, to, amount] of rows) {
      const available = next.get(from) ?? 0n
      assert(available >= amount, id + ' 余额不足 ' + from)
      next.set(from, available - amount)
      next.set(to, (next.get(to) ?? 0n) + amount)
    }
    money = next
    posted.set(id, rows)
  }
  return {post, snapshot: () => new Map([...money].filter(([, value]) => value !== 0n))}
}

test('逐笔流水覆盖全部场景', () => assert.equal(cases.length, expected.length))
for (const [index, section] of cases.entries()) {
  test(section.split('\n')[0], () => {
    const ledger = replay(balances(section.match(/^期初：(.+)$/m)[1]))
    const events = readEvents(section)
    const target = balances(expected[index])
    for (const [id, rows] of events) ledger.post(id, rows)
    assert.deepEqual(ledger.snapshot(), target)
    for (const [id, rows] of events) ledger.post(id, rows)
    const [id, [[from, to, amount]]] = events.entries().next().value
    assert.throws(() => ledger.post(id, [[from, to, amount + 1n]]), /同号分录冲突/)
    assert.deepEqual(ledger.snapshot(), target)
  })
}

test('第二行余额不足时整批拒绝，修正后可重试', () => {
  const opening = balances('托管 10')
  const ledger = replay(opening)
  const row = ['USDT/托管', 'USDT/收款', units('8')]
  assert.throws(() => ledger.post('放款', [row, row]), /余额不足/)
  assert.deepEqual(ledger.snapshot(), opening)
  ledger.post('放款', [row])
  assert.deepEqual(ledger.snapshot(), balances('托管 2，收款 8'))
})
