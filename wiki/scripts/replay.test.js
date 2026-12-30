import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const source=readFileSync(new URL('../site/replay.js',import.meta.url),'utf8')
const replay=runInNewContext(source+'\norderReplay')
const amounts=s=>[s.available,s.frozen,s.spent,s.qty,s.net,s.released]
for(const mode of ['normal','gap','filled']){
  test(mode,()=>{
    const steps=replay(mode)
    for(const s of steps){
      assert.equal(s.available+s.frozen+s.spent,500)
      assert.equal(s.available,100+s.released)
      assert.ok(s.frozen>=0)
    }
    assert.deepEqual(amounts(steps[1]),[102,300,98,1,0.999,2])
    assert.deepEqual(amounts(steps[2]),amounts(steps[1]))
    if(mode==='gap') assert.deepEqual(amounts(steps[3]),amounts(steps[2]))
    if(mode!=='filled') assert.deepEqual(amounts(steps.at(-4)),[104,100,296,3,2.997,4])
    const final=mode==='filled'?[105,0,395,4,3.996,5]:[204,0,296,3,2.997,104]
    for(const s of steps.slice(-3)) assert.deepEqual(amounts(s),final)
  })
}
