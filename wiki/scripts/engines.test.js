import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'

// 每个用例从文档中的最小表开始，按不同到达顺序重放更新。
function scenario(module, table, title, initial, run) {
  test(title, () => {
    const url = new URL('../cex/' + module + '/后端实现.md', import.meta.url)
    const source = readFileSync(url, 'utf8')
    const block = [...source.matchAll(/```sql\n([\s\S]*?)\n```/g)]
      .find(([, sql]) => sql.startsWith('CREATE TABLE ' + table + ' '))
    assert.ok(block, table + ' 缺少建表和更新语句')
    const statements = block[1].split(';').map(s => s.trim()).filter(Boolean)
    assert.equal(statements.length, 2)
    const db = new DatabaseSync(':memory:')
    try {
      db.exec(statements[0])
      const placeholders = initial.map(() => '?').join(',')
      db.prepare('INSERT INTO ' + table + ' VALUES (' + placeholders + ')').run(...initial)
      const update = db.prepare(statements[1])
      const read = db.prepare('SELECT * FROM ' + table)
      run(params => update.run(params).changes, () => read.get(), db)
    } finally {
      db.close()
    }
  })
}

scenario('08-现货与订单执行', 'market_cursor', '撮合拒绝缺序、旧代次和重复提交',
  ['X', 9, 700], (apply, read, db) => {
    const cmd = {market: 'X', epoch: 9, next: 701}
    assert.equal(apply({...cmd, next: 702}), 0)
    assert.equal(apply({...cmd, epoch: 8}), 0)
    db.exec('BEGIN')
    assert.equal(apply(cmd), 1)
    db.exec('ROLLBACK')
    assert.equal(read().seq, 700)
    assert.equal(apply(cmd), 1)
    assert.equal(apply(cmd), 0)
    assert.equal(apply({...cmd, next: 702}), 1)
    assert.equal(read().seq, 702)
  })

for (const [first, second] of [[150, 120], [120, 150]]) {
  scenario('04-资产与账务', 'risk_budget', '共享抵押先预留 ' + first + ' 再申请 ' + second,
    ['A', 41, 3, 100, 710, 510], (apply, read) => {
      const req = {scope: 'A', rev: 41, price_rev: 3, now: 99, amount: first}
      for (const change of [{price_rev: 2}, {now: 100}, {amount: 0}, {amount: 201}]) {
        assert.equal(apply({...req, ...change}), 0)
      }
      assert.equal(apply(req), 1)
      assert.equal(apply({...req, amount: 1}), 0)
      assert.equal(apply({...req, rev: 42, amount: second}), 0)
      assert.equal(read().used, 510 + first)
      assert.equal(apply({...req, rev: 42, amount: 200 - first}), 1)
      assert.equal(read().used, 710)
    })
}

scenario('10-合约交易', 'liquidation_case', '强平复检版本失效、重复派单与旧批次重放',
  ['L', 'RECHECKED', 5, 8, 10, 0], (apply, read, db) => {
    const req = {id: 'L', prev: 0, pos_rev: 5, risk_rev: 8, qty: 3}
    for (const change of [{pos_rev: 4}, {risk_rev: 7}, {qty: 11}, {qty: 0}]) {
      assert.equal(apply({...req, ...change}), 0)
    }
    assert.equal(apply(req), 1)
    assert.equal(read().state, 'DISPATCHING')
    assert.equal(apply({...req, prev: 1}), 0)
    db.exec("UPDATE liquidation_case SET state='RECHECKED', closeable=7, pos_rev=6")
    assert.equal(apply({...req, pos_rev: 6}), 0)
    assert.equal(read().batch_no, 1)
  })

scenario('12-策略与跟单', 'copy_progress', '跟单只分配剩余量，停止后拒绝派发但接收迟到成交',
  ['A', 7, 'ACTIVE', 18, 10, 5], (apply, read, db) => {
    const req = {id: 'A', gen: 7, steps: 3}
    for (const change of [{gen: 6}, {steps: 4}, {steps: 0}]) {
      assert.equal(apply({...req, ...change}), 0)
    }
    assert.equal(apply(req), 1)
    assert.equal(read().pending, 8)
    assert.equal(apply(req), 0)
    db.exec("UPDATE copy_progress SET status='STOPPING', generation=8, pending=pending-3")
    assert.equal(apply({...req, gen: 8}), 0)
    db.exec('UPDATE copy_progress SET filled=filled+2, pending=pending-2')
    assert.equal(read().filled, 12)
    assert.equal(read().pending, 3)
  })
