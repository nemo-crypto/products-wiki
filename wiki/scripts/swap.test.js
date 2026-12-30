import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const source=readFileSync(new URL('../site/swap.js',import.meta.url),'utf8')
const quote=runInNewContext(source+'\nquotePool')
test('兑换文档中的两个取整方向和乘积',()=>{
  const q=quote(['1000','2000','100','30','50'])
  assert.deepEqual([q.out,q.minimum,q.strict,q.product],[181n,180n,181n,2000900n])
})
test('大整数和零滑点保持精度',()=>{
  const x='1000000000000000001'
  const q=quote([x,'2000000000000000002',x,'0','0'])
  assert.equal(q.out,BigInt(x))
  assert.equal(q.strict,q.minimum)
})
test('拒绝无效参数和零输出',()=>{
  for(const value of ['','-1','1.1','1e4','0','1'.repeat(37)])assert.throws(()=>quote(['100','100',value,'0','0']))
  assert.throws(()=>quote(['100','100','1','10000','0']))
  assert.throws(()=>quote(['100','100','2','0','10000']))
  assert.throws(()=>quote(['100','1','1','0','0']))
})
