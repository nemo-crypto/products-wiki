const $=s=>document.querySelector(s)
const nav=$('nav'),view=$('#view'),search=$('#lookup'),chart=$('#chart')
const icon=n=>icons[n].replace('<svg','<svg aria-hidden="true"')
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const keys=Object.keys(docs)
const local=location.protocol==='file:'
const byFile=new Map(Object.entries(pages).map(([key,page])=>[page.file,key]))
const link=target=>{
 if(local)return '#'+encodeURIComponent(target)
 const [key,anchor]=target.split('#')
 const file=key?pages[key]?.file:'./'
 return file?file+(anchor?'#'+encodeURIComponent(anchor):''):'#'+encodeURIComponent(target)
}
function readRoute(){
 const file=location.pathname.split('/').at(-1)||'index.html'
 const key=byFile.get(file)||''
 let hash
 try{hash=decodeURIComponent(location.hash.slice(1))}catch{return [key]}
 const [legacy,anchor]=hash.split('#')
 if(hash&&Object.hasOwn(pages,legacy)){
  if(!local)history.replaceState(null,'',link(hash))
  return [legacy,anchor]
 }
 return [key,hash]
}
function syncHead(key){
 const page=pages[key]
 const article=Object.hasOwn(docs,key)
 document.title=page.title
 document.querySelector('link[rel=canonical]').href=page.url
 for(const [field,value] of Object.entries({title:page.title,description:page.description,image:page.image})){
  document.querySelector('meta[property="og:'+field+'"]').content=value
  document.querySelector('meta[name="twitter:'+field+'"]').content=value
 }
 document.querySelector('meta[name=description]').content=page.description
 document.querySelector('meta[property="og:url"]').content=page.url
 document.querySelector('meta[property="og:type"]').content=article?'article':'website'
 const schema=document.querySelector('script[type="application/ld+json"]')
 const data=JSON.parse(schema.textContent)
 Object.assign(data,{'@type':article?'TechArticle':'CollectionPage',name:page.title,headline:page.title,
   description:page.description,url:page.url,image:page.image})
 schema.textContent=JSON.stringify(data).replaceAll('<','\\u003c')
}
const folder=k=>k.slice(0,k.lastIndexOf('/')+1)
const row=(k,label,sym)=>'<a href="'+link(k)+'">'+(sym?icon(sym):'')+esc(label??docs[k].title)+'</a>'
const spotBackend='cex/08-现货与订单执行/后端实现.md'
const groups=m=>keys.filter(k=>k.startsWith(folder(m))&&k!==m&&k.endsWith('/README.md'))
function branch(k,children,symbol){
  return '<details><summary>'+(symbol?icon(symbol):'')+esc(docs[k].title)+icon('chevron-right')+'</summary><div>'+row(k,'概览')+children+'</div></details>'
}
const domains=Object.entries(catalog).map(([id,meta])=>{
 const paths=keys.filter(k=>k.startsWith(id+'/'))
 const modules=paths.filter(k=>/^[^/]+\/\d[^/]+\/README\.md$/.test(k))
 const topics=paths.filter(k=>docs[k].id&&!k.endsWith('/README.md'))
 const shortcuts=(meta.links||[]).map(([path,...args])=>[id+'/'+path,...args])
 return {...meta,id,paths,modules,topics,shortcuts,groupCount:modules.flatMap(groups).length}
})
let current
function switchDomain(domain){
 if(current===domain)return
 current=domain
 const {id,modules,shortcuts,paths,icons=[]}=domain
 const extra=paths.filter(k=>!/^\d/.test(k.slice(id.length+1))&&!shortcuts.some(a=>a[0]===k))
 nav.innerHTML=row('','知识库首页','house')+
  '<h4>业务域</h4><div class="switcher">'+domains.map(d=>row(d.id,d.id.toUpperCase(),d.icon)).join('')+'</div>'+
  '<h4>'+esc(domain.name)+'</h4>'+shortcuts.map(a=>row(...a)).join('')+
  '<h4>业务模块 <span>'+modules.length+'</span></h4>'+modules.map((m,i)=>{
   const backend=folder(m)+'后端实现.md'
   const children=groups(m).map(g=>branch(g,paths.filter(k=>k!==g&&folder(k)===folder(g)).map(k=>row(k)).join(''))).join('')
   return branch(m,(docs[backend]?row(backend,'后端实现','workflow'):'')+children,icons[i]||'layers')
  }).join('')+
  '<h4>更多资料</h4>'+extra.concat(keys.filter(k=>k==='README.md'||k.startsWith('templates/'))).map(k=>row(k,undefined,'file-text')).join('')
 nav.querySelector('.switcher a[href="'+link(id)+'"]').classList.add('chosen')
 nav.scrollTop=0
}
function home(domain){
 const {id,modules,topics,groupCount,icons=[]}=domain
 return '<div class="hero"><small><i></i> PRODUCT WIKI　 /　 '+domains.length+' 个业务域</small><h1>产品业务知识库</h1><p>选择业务域，查阅产品规则、后端流程与验收用例。</p></div>'+
 '<div class="domains">'+domains.map(d=>'<a href="'+link(d.id)+'" '+(d===domain?'aria-current="true"':'')+'><strong>'+icon(d.icon)+d.id.toUpperCase()+'　'+esc(d.name)+'</strong><p>'+esc(d.description)+'</p><span>'+d.modules.length+' 个模块　'+d.groupCount+' 个子模块　'+d.topics.length+' 个主题</span></a>').join('')+'</div>'+
 '<div class="heading"><h2>'+id.toUpperCase()+' · 业务模块</h2>'+row(id+'/README.md','查看总览','arrow-up-right')+'</div><div class="cards">'+modules.map((m,i)=>{
 const children=groups(m)
 return '<a href="'+link(m)+'"><div class="symbol">'+icon(icons[i]||'layers')+'</div>'+icon('arrow-up-right')+'<h3>'+esc(docs[m].title)+'</h3><p>'+children.slice(0,3).map(g=>esc(docs[g].title)).join(' · ')+'</p><footer>'+children.length+' 个子模块　/　'+topics.filter(k=>k.startsWith(folder(m))).length+' 篇文档</footer></a>'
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
 let [k,anchor]=readRoute()
 const landing=domains.find(d=>k===d.id)
 if(!Object.hasOwn(docs,k))k=''
 const domain=landing||domains.find(d=>k.startsWith(d.id+'/'))||domains[0]
 switchDomain(domain)
 document.body.classList.remove('drawer')
 const title=k?docs[k].title:landing?.name||'知识库首页'
 syncHead(landing?.id||k)
 $('#crumb').innerHTML=(k?'<a href="'+link(domain.id)+'">'+domain.id.toUpperCase()+'</a> / ':'')+esc(title)
 nav.querySelector('[aria-current]')?.removeAttribute('aria-current')
 const active=nav.querySelector('a[href="'+CSS.escape(link(landing?.id||k))+'"]')
 if(active){
  active.setAttribute('aria-current','page')
  for(let d=active.closest('details');d;d=d.parentElement.closest('details'))d.open=true
  if(active.offsetTop<nav.scrollTop||active.offsetTop>nav.scrollTop+nav.clientHeight-50)nav.scrollTop=active.offsetTop-120
 }
 view.innerHTML=k?'<article>'+docs[k].html+'</article>':home(domain)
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
 if(k==='dex/计算口径与复算.md'&&view.querySelector('article h2')) mountQuote(view.querySelector('article h2'))
 observer=drawCharts()
 window.scrollTo(0,0)
 if(anchor){
  const slug=t=>t.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu,'').replaceAll(' ','-')
  Array.from(view.querySelectorAll('h2,h3,h4')).find(h=>slug(h.textContent)===slug(anchor))?.scrollIntoView()
 }
}
const input=$('#lookup input')
function results(){
 const q=input.value.toLowerCase().trim()
 const terms=q.split(/\s+/)
 const matches=keys.filter(k=>{
  const text=([k,docs[k].title,docs[k].id,docs[k].code,docs[k].operation].join(' ')).toLowerCase()
  return terms.every(t=>text.includes(t))
 }).sort((a,b)=>Number(b.startsWith(current.id+'/'))-Number(a.startsWith(current.id+'/')))
 $('#lookup section').innerHTML=matches.slice(0,80).map(k=>row(k,((docs[k].id||k.split('/')[0].toUpperCase())+'  '+docs[k].title).trim(),'file-text')).join('')||'<p>未找到相关文档</p>'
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
if(local){
 $('.brand').href='#'
 window.onhashchange=show
}else{
 document.addEventListener('click',event=>{
  const a=event.target.closest('a[href]')
  if(!a||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey||a.target||a.hasAttribute('download'))return
  const url=new URL(a.href)
  const root=new URL('./',location.href)
  if(url.origin!==root.origin||!url.pathname.startsWith(root.pathname))return
  const file=url.pathname.slice(root.pathname.length)||'index.html'
  if(!byFile.has(file))return
  event.preventDefault()
  if(url.href!==location.href)history.pushState(null,'',url)
  show()
 })
 window.onpopstate=show
}
show()
