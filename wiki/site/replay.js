// 本例报价币为整数，基础币按千分之一记账。序号仅在同一订单内连续。
function orderReplay(mode) {
  const first = {seq:11, qty:1, price:98}
  const second = {seq:12, qty:mode==='filled'?3:2, price:99}
  const terminal = {seq:13, cancelled:mode==='filled'?0:1}
  const events = [first, {request:true}, ...(mode==='gap'?[terminal,second]:[second,terminal]), second, terminal]
  let available=500, frozen=0, spent=0, qty=0, released=0, next=11
  const steps=[], pending=new Map()
  function record(title, note) {
    steps.push({title,note,available,frozen,spent,qty,released,net:qty*999/1000})
  }
  available-=400
  frozen+=400
  record('10 · 限价买入 4 个','初始可用 500，限价 100，预占 400。按成交量扣 0.1% 基础币手续费。')
  for(const e of events){
    if(e.request){
      record('发出撤单请求','尚未收到撮合确认，剩余 3 个仍可成交，保留冻结 300。')
      continue
    }
    if(e.seq<next){
      record(e.seq+' · 重复回报','该序号已完成记账。忽略重投，不重复扣款、收币或解冻。')
      continue
    }
    pending.set(e.seq,e)
    if(e.seq>next){
      record(e.seq+' · 终态先到','暂存终态，补查序号 '+next+'。此时不可按本地余量退款。')
      continue
    }
    while(pending.has(next)){
      const item=pending.get(next)
      pending.delete(next++)
      if(item.qty){
        const cost=item.qty*item.price, refund=item.qty*100-cost
        spent+=cost
        qty+=item.qty
        frozen-=cost+refund
        available+=refund
        released+=refund
        record(item.seq+' · 成交 '+item.qty+' × '+item.price,'实付 '+cost+'，退回价差 '+refund+'。累计手续费 '+(qty/1000).toFixed(3)+' 个基础币。'+(pending.size?'下一步处理已暂存的终态。':''))
      }else{
        if(item.cancelled!==4-qty) throw Error('撤余数量不符')
        available+=frozen
        released+=frozen
        frozen=0
        record(item.seq+(item.cancelled?' · 部分成交后撤销':' · 已全成，撤单未生效'),
          item.cancelled?'撤余 1 个，释放 100。加上两次价差，累计释放 104。':'仅退回两次成交价差，无剩余冻结可退。')
      }
    }
  }
  return steps
}

function mountReplay(heading){
  const box=document.createElement('section')
  box.className='replay'
  box.setAttribute('aria-label','现货买单回放')
  box.innerHTML=`<select aria-label="回报场景">
    <option value="gap">终态先到，补齐成交</option><option value="normal">正常顺序撤单</option>
    <option value="filled">撤单前全部成交</option></select>
    <div aria-live="polite" aria-atomic="true"></div>
    <div class="actions"><button>重置</button><button>上一步</button><button>下一步</button></div>`
  const [reset,prev,next]=box.querySelectorAll('button')
  const select=box.querySelector('select')
  let index=0,steps
  function draw(){
    const s=steps[index]
    const fields=[['可用',s.available],['冻结',s.frozen],['累计实付',s.spent],['累计释放',s.released],['成交数量',s.qty],['净收数量',s.net.toFixed(3)]]
    box.querySelector('div').innerHTML=`<strong>${index+1} / ${steps.length}　${s.title}</strong>
      <p>${s.note}</p><dl>${fields.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')}</dl>
      可用 ${s.available} + 冻结 ${s.frozen} + 实付 ${s.spent} = ${s.available+s.frozen+s.spent} 报价币`
    reset.disabled=prev.disabled=index===0
    next.disabled=index===steps.length-1
  }
  select.onchange=reset.onclick=()=>{steps=orderReplay(select.value);index=0;draw()}
  prev.onclick=()=>{index--;draw()}
  next.onclick=()=>{index++;draw()}
  heading.after(box)
  select.onchange()
}
