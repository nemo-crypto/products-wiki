const $=s=>document.querySelector(s)
const nav=$('nav'),view=$('#view'),search=$('#lookup'),chart=$('#chart')
const icon=n=>icons[n].replace('<svg','<svg aria-hidden="true"')
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const keys=Object.keys(docs)
const modules=keys.filter(k=>/^cex\/\d[^/]+\/README.md$/.test(k))
const symbols='user-round shield-check scan-face wallet coins banknote chart-candlestick chart-no-axes-combined scale trending-up chart-pie copy-plus landmark gift building-2 shield-alert blocks headphones settings monitor-smartphone network globe code-xml'.split(' ')
const link=k=>'#'+encodeURIComponent(k)
const folder=k=>k.slice(0,k.lastIndexOf('/')+1)
const row=(k,label,sym)=>'<a href="'+link(k)+'">'+(sym?icon(sym):'')+esc(label??docs[k].title)+'</a>'
const spotBackend='cex/08-现货与订单执行/后端实现.md'
const shortcuts=[[spotBackend+'#逐笔回放--撤单途中又成交一笔','撤单回放','calculator'],['cex/跨步骤业务联调.md','业务联调','git-fork'],['cex/后端实现.md','后端实现','workflow'],['cex/业务树.md','业务全景','list-tree'],['cex/场景导航.md','场景导航','route'],['cex/产品对照/README.md','产品对照','layers'],['cex/计算口径与复算.md','计算口径','calculator']]
const groups=m=>keys.filter(k=>k.startsWith(folder(m))&&k!==m&&k.endsWith('/README.md'))
function branch(k,children,symbol){
  return '<details><summary>'+(symbol?icon(symbol):'')+esc(docs[k].title)+icon('chevron-right')+'</summary><div>'+row(k,'概览')+children+'</div></details>'
}
nav.innerHTML=row('','知识库首页','house')+'<h4>快捷访问</h4>'+shortcuts.map(a=>row(...a)).join('')+
 '<h4>业务模块 <span>'+modules.length+'</span></h4>'+modules.map((m,i)=>branch(m,row(folder(m)+'后端实现.md','后端实现','workflow')+groups(m).map(g=>branch(g,keys.filter(k=>k!==g&&folder(k)===folder(g)).map(k=>row(k)).join(''))).join(''),symbols[i])).join('')+
 '<h4>更多资料</h4>'+keys.filter(k=>!/^cex\/\d/.test(k)&&!shortcuts.some(a=>a[0]===k)).map(k=>row(k,undefined,'file-text')).join('')
function home(){
 const topics=keys.filter(k=>docs[k].id && !k.endsWith('/README.md'))
 return '<div class="hero"><small><i></i> CEX &nbsp; / &nbsp; PRODUCT WIKI</small><h1>交易所产品知识库</h1><p>从产品需求到后端实现，查阅业务规则、处理流程与验收场景。</p><div class="stats">'+
 [[modules.length,'业务模块'],[modules.flatMap(groups).length,'子模块'],[topics.length,'业务主题']].map(([n,t])=>'<b>'+n+'<span>'+t+'</span></b>').join('')+'</div></div>'+
 '<div class="heading"><h2>业务模块</h2>'+row('cex/README.md','查看总览','arrow-up-right')+'</div><div class="cards">'+modules.map((m,i)=>{
 const children=groups(m)
 return '<a href="'+link(m)+'"><div class="symbol">'+icon(symbols[i])+'</div>'+icon('arrow-up-right')+'<h3>'+esc(docs[m].title)+'</h3><p>'+children.slice(0,3).map(g=>esc(docs[g].title)).join(' · ')+'</p><footer>'+children.length+' 个子模块　/　'+topics.filter(k=>k.startsWith(folder(m))).length+' 篇文档</footer></a>'
 }).join('')+'</div>'
}
let engine,serial=0
const canvas=$('#chart section')
let scale=1
function zoom(value,reset=false){
 const svg=canvas.querySelector('svg')
 if(!svg)return
 const width=svg.viewBox.baseVal.width
 const next=Math.max(0.05,Math.min(5,value))
 const x=(canvas.scrollLeft+canvas.clientWidth/2)/scale
 const y=(canvas.scrollTop+canvas.clientHeight/2)/scale
 svg.style.width=width*next+'px'
 $('#percent').textContent=Math.round(next*100)+'%'
 canvas.scrollTop=reset?0:y*next-canvas.clientHeight/2
 canvas.scrollLeft=reset?(canvas.scrollWidth-canvas.clientWidth)/2:x*next-canvas.clientWidth/2
 scale=next
 $('#less').disabled=scale<=.05
 $('#more').disabled=scale>=5
}
function fit(){
 zoom((canvas.clientWidth-32)/canvas.querySelector('svg').viewBox.baseVal.width,true)
}
$('#fit').onclick=fit
$('#actual').onclick=()=>zoom(1,true)
$('#less').onclick=()=>zoom(scale/1.25)
$('#more').onclick=()=>zoom(scale*1.25)
chart.onclose=()=>canvas.replaceChildren()
function diagramIndex(blocks){
 if(blocks.length<2)return
 const list=document.createElement('div')
 list.className='diagramList'
 for(const [i,el] of Array.from(blocks).entries()){
  let h=el.parentElement.previousElementSibling
  while(h&&!/^H[234]$/.test(h.tagName))h=h.previousElementSibling
  if(!h)continue
  const button=document.createElement('button')
  button.textContent=String(i+1).padStart(2,'0')+'　'+h.textContent.replace('场景详图 · ','')
  button.onclick=()=>{h.tabIndex=-1;h.focus({preventScroll:true});h.scrollIntoView()}
  list.append(button)
 }
 $('article h1').after(list)
}
function drawCharts(){
 const blocks=view.querySelectorAll('.language-mermaid')
 if(!blocks.length)return
 diagramIndex(blocks)
 if(!engine)engine=new Promise(resolve=>{
  const script=document.createElement('script')
  script.src='mermaid.js'
  script.onload=()=>{
   mermaid.initialize({startOnLoad:false,securityLevel:'strict',theme:'base',themeVariables:{primaryColor:'#e8e7ff',primaryTextColor:'#19173c',primaryBorderColor:'#786fee',lineColor:'#63619d'},flowchart:{htmlLabels:false}})
   resolve()
  }
  document.head.append(script)
 })
 const observer=new IntersectionObserver(entries=>entries.forEach(async e=>{
  if(!e.isIntersecting)return
  const el=e.target
  observer.unobserve(el)
  await engine
  if(!el.isConnected)return
  try{
   const {svg}=await mermaid.render('diagram'+serial++,el.textContent)
   if(!el.isConnected)return
   const fig=document.createElement('figure')
   fig.innerHTML='<button aria-label="放大流程图">'+icon('maximize-2')+'</button>'+svg
   fig.onclick=()=>{
    canvas.innerHTML=svg
    chart.showModal()
    zoom(1,true)
   }
   el.parentElement.replaceWith(fig)
  }catch{el.parentElement.classList.add('error')}
 }),{rootMargin:'400px'})
 blocks.forEach(b=>observer.observe(b))
 return observer
}
let observer
function show(){
 observer?.disconnect()
 let [k,anchor]=decodeURIComponent(location.hash.slice(1)).split('#')
 if(!Object.hasOwn(docs,k))k=''
 document.body.classList.remove('drawer')
 const title=k?docs[k].title:'知识库首页'
 document.title=title+' · Product Wiki'
 $('#crumb').innerHTML=(k?'<a href="#">首页</a> / ':'')+esc(title)
 nav.querySelector('[aria-current]')?.removeAttribute('aria-current')
 const active=nav.querySelector('a[href="'+CSS.escape(link(k))+'"]')
 if(active){
  active.setAttribute('aria-current','page')
  for(let d=active.closest('details');d;d=d.parentElement.closest('details'))d.open=true
  if(active.offsetTop<nav.scrollTop||active.offsetTop>nav.scrollTop+nav.clientHeight-50)nav.scrollTop=active.offsetTop-120
 }
 view.innerHTML=k?'<article>'+docs[k].html+'</article>':home()
 for(const a of view.querySelectorAll('article a[href]')){
  const url=new URL(a.getAttribute('href'),'https://wiki.local/'+k)
  if(url.origin!=='https://wiki.local'){a.target='_blank';a.rel='noopener';continue}
  a.href=link(decodeURIComponent(url.pathname.slice(1)+url.hash))
 }
 view.querySelectorAll('table').forEach(t=>{
  const box=document.createElement('div')
  box.className='scroll';t.replaceWith(box);box.append(t)
 })
 if(k===spotBackend){
  const heading=[...view.querySelectorAll('h2')].find(h=>h.textContent.startsWith('逐笔回放'))
  if(heading) mountReplay(heading)
 }
 observer=drawCharts()
 window.scrollTo(0,0)
 if(anchor){
  const slug=t=>t.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu,'').replaceAll(' ','-')
  Array.from(view.querySelectorAll('h2,h3,h4')).find(h=>slug(h.textContent)===slug(anchor))?.scrollIntoView()
 }
}
const input=$('input')
function results(){
 const q=input.value.toLowerCase().trim()
 const matches=keys.filter(k=>(k+' '+docs[k].title+' '+docs[k].id).toLowerCase().includes(q))
 $('#lookup section').innerHTML=matches.slice(0,80).map(k=>row(k,(docs[k].id+'  '+docs[k].title).trim(),'file-text')).join('')||'<p>未找到相关文档</p>'
}
function openSearch(){input.value='';results();search.showModal();input.focus()}
input.oninput=results
input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('#lookup a')?.click()}}
$('#lookup section').onclick=e=>{if(e.target.closest('a'))search.close()}
document.querySelectorAll('dialog').forEach(d=>{
 d.querySelector('button').innerHTML=icon('x')
 d.onclick=e=>{if(e.target===d)d.close()}
})
$('#closeChart').onclick=()=>chart.close()
$('#search').insertAdjacentHTML('afterbegin',icon('search'))
$('#find').innerHTML=icon('search')
$('#search').onclick=$('#find').onclick=openSearch
$('#toggle').innerHTML=icon('panel-left')
const mobile=()=>matchMedia('(max-width: 820px)').matches
$('#toggle').onclick=()=>document.body.classList.toggle(mobile()?'drawer':'collapsed')
$('#shade').onclick=()=>document.body.classList.remove('drawer')
nav.onclick=e=>{if(e.target.closest('a'))document.body.classList.remove('drawer')}
document.onkeydown=e=>{
 if(e.key==='Escape')document.body.classList.remove('drawer')
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openSearch()}
}
function theme(light){
 document.body.classList.toggle('light',light)
 $('#theme').innerHTML=icon(light?'moon':'sun')
}
theme(localStorage.theme==='light')
$('#theme').onclick=()=>{
 theme(!document.body.classList.contains('light'))
 localStorage.theme=document.body.classList.contains('light')?'light':'dark'
}
$('#share').innerHTML=icon('copy')
$('#share').onclick=async()=>{
 try{await navigator.clipboard.writeText(location.href);$('#toast').textContent='链接已复制'}
 catch{$('#toast').textContent='请复制浏览器地址栏链接'}
 setTimeout(()=>$('#toast').textContent='',2000)
}
window.onhashchange=show
show()
