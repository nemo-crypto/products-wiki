// 全部输入均为最小单位。此处限定为常数积池，费用留在池内。
function quotePool(values){
  const [x,y,a,fee,slip]=values.map(value=>{
    if(!/^[0-9]{1,36}$/.test(value))throw Error('请填写 1 至 36 位非负整数。')
    return BigInt(value)
  })
  if(x===0n||y===0n||a===0n)throw Error('两侧储备和输入量必须大于零。')
  const unit=10000n
  if(fee>=unit||slip>=unit)throw Error('手续费与滑点范围为 0 至 9999 基点。')
  const adjusted=a*(unit-fee)
  const out=y*adjusted/(x*unit+adjusted)
  if(!out)throw Error('输出不足一个最小单位，请调整输入量。')
  const bound=out*(unit-slip)
  return {out,minimum:bound/unit,strict:(bound+unit-1n)/unit,product:(x+a)*(y-out)}
}

function mountQuote(heading){
  const box=document.createElement('section')
  box.className='replay swap'
  box.setAttribute('aria-label','常数积兑换试算')
  const defaults=['1000','2000','100','30','50']
  const labels=['输入池储备','输出池储备','支付数量','手续费基点','滑点基点']
  box.innerHTML='<strong>常数积兑换试算</strong><p>数量均为最小单位，100 基点 = 1%。只在本地计算。</p>'+
    '<div class="amounts">'+labels.map((label,i)=>'<label>'+label+'<input inputmode="numeric" maxlength="36" value="'+defaults[i]+'"></label>').join('')+'</div>'+
    '<output aria-live="polite"></output><button type="button">恢复示例</button>'
  const inputs=[...box.querySelectorAll('input')]
  const output=box.querySelector('output')
  function calculate(){
    try{
      const {out,minimum,strict,product}=quotePool(inputs.map(el=>el.value.trim()))
      output.innerHTML='<dl>'+[['预期到账',out],['下取整下限',minimum],['严格下限',strict]].map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>').join('')+'</dl>交易后储备乘积　'+product+
       (minimum===0n?'。下取整为零将失去最低到账保护。':'')
    }catch(error){output.textContent=error.message}
  }
  box.oninput=calculate
  box.querySelector('button').onclick=()=>{
    inputs.forEach((el,i)=>el.value=defaults[i])
    calculate()
  }
  heading.after(box)
  calculate()
}
