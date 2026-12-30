import fs from 'node:fs'
import {createHash} from 'node:crypto'
import sanitize from 'sanitize-html'

const base='https://nemo-crypto.github.io/products-wiki/'
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const text=s=>sanitize(s,{allowedTags:[],allowedAttributes:{}}).replaceAll('&amp;','&').replace(/\s+/g,' ').trim()
const slug=s=>text(s).toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu,'').replaceAll(' ','-')
const urlFor=file=>base+(file==='index.html'?'':file)
const asset=id=>base+'brand/card-'+id+'.png'

function filename(key){
  const [root,...parts]=key.split('/')
  if(!parts.length)return 'guide.html'
  const nums=parts.map(p=>p.match(/^([0-9]+)-/)?.[1]).filter(Boolean)
  const last=parts.at(-1)
  if(nums.length===parts.length || (nums.length===parts.length-1&&last==='README.md'))
    return [root,...nums,last==='README.md'?'overview':'topic'].join('-')+'.html'
  if(nums.length===1&&last==='后端实现.md')return root+'-'+nums[0]+'-backend.html'
  return root+'-'+createHash('sha256').update(key).digest('hex').slice(0,12)+'.html'
}

function summary(doc,key,docs){
  if(key.endsWith('/README.md')&&/^\w+\/\d/.test(key)){
    const prefix=key.slice(0,-9)
    const children=Object.entries(docs).filter(([k])=>k.startsWith(prefix)&&/^\d+[^/]+(?:\/README)?\.md$/.test(k.slice(prefix.length)))
    if(children.length)return '涵盖'+children.slice(0,5).map(([,d])=>d.title).join('、')+'等主题，提供业务流程与验收场景。'
  }
  const paragraphs=[...doc.html.matchAll(/<p>([\s\S]*?)<\/p>/g)]
  const line=paragraphs.map(m=>m[1]).filter(s=>!s.includes('<a ')&&!s.includes('<code>')).map(text)
    .find(s=>s.length>=20&&!/^(CEX-|参考服务|执行方|模块示例接口|以下为)/.test(s))
  if(line)return line.length>104?line.slice(0,103)+'…':line
  const sections=[...doc.html.matchAll(/<h2>(.*?)<\/h2>/g)].slice(0,4).map(m=>text(m[1]))
  return '查阅'+doc.title+'的'+(sections.join('、')||'业务流程与验收说明')+'。'
}

export function metadata(docs,catalog){
  const pages={'':{file:'index.html',title:'交易所产品知识库 · CEX 与 DEX | Product Wiki',description:'面向产品、研发和测试人员的交易所业务知识库。查阅中心化与去中心化交易所的产品规则、资金计算、后端实现、业务流程图和验收案例。',image:asset('home')}}
  for(const [key,d] of Object.entries(catalog)){
    pages[key]={file:key+'.html',title:key.toUpperCase()+' '+d.name+'业务目录 | Product Wiki',description:d.name+'业务指南，覆盖'+d.description+'。按模块查阅产品设计、实现逻辑与验收用例。',image:asset(['cex','dex'].includes(key)?key:'home')}
  }
  for(const [key,doc] of Object.entries(docs)){
    const root=key.split('/')[0]
    const domain=catalog[root]?root.toUpperCase():'产品文档'
    const section=key.split('/').slice(1,-1).at(-1)?.replace(/^\d+-/,'')
    const context=section&&!doc.title.includes(section)?section+' · ':''
    pages[key]={file:filename(key),title:doc.title+' · '+context+domain+' | Product Wiki',
      description:domain+' · '+doc.title+'。'+summary(doc,key,docs),image:pages[root]?.image||asset('home')}
  }
  const files=new Set()
  for(const page of Object.values(pages)){
    if(files.has(page.file))throw Error('页面地址冲突 '+page.file)
    files.add(page.file)
    page.url=urlFor(page.file)
  }
  return pages
}

function head(page,article){
  const {title,description,url,image}=page
  const type=article?'TechArticle':'CollectionPage'
  const json={'@context':'https://schema.org','@type':type,name:title,headline:title,description,url,image,inLanguage:'zh-CN',
    isPartOf:{'@type':'WebSite',name:'Product Wiki',url:base}}
  const tags={'og:type':article?'article':'website','og:url':url,'og:site_name':'Product Wiki','og:locale':'zh_CN',
    'og:title':title,'og:description':description,'og:image':image,'og:image:width':'1200','og:image:height':'630',
    'og:image:alt':'Product Wiki 交易所产品知识库','twitter:card':'summary_large_image','twitter:title':title,
    'twitter:description':description,'twitter:image':image,'twitter:image:alt':'Product Wiki 交易所产品知识库',description}
  return ['<title>'+esc(title)+'</title>','<link rel="canonical" href="'+url+'">',
    ...Object.entries(tags).map(([key,value])=>'<meta '+(key.startsWith('og:')?'property':'name')+'="'+key+'" content="'+esc(value)+'">'),
    '<script type="application/ld+json">'+JSON.stringify(json).replaceAll('<','\\u003c')+'</script>'].join('\n')
}

function articleHtml(key,doc,pages){
  const headings=new Map()
  return doc.html.replace(/href="([^"]+)"/g,(attr,target)=>{
    const u=new URL(target,'https://wiki.local/'+key)
    if(u.origin!=='https://wiki.local')return attr
    const dest=pages[decodeURIComponent(u.pathname.slice(1))]
    return dest?'href="'+dest.file+u.hash+'"':attr
  }).replace(/<h([234])>(.*?)<\/h\1>/g,(_,level,label)=>{
    const name=slug(label),n=headings.get(name)||0
    headings.set(name,n+1)
    return '<h'+level+' id="'+name+(n?'-'+n:'')+'">'+label+'</h'+level+'>'
  })
}

export function writePages(template,pages,docs,catalog){
  const row=k=>'<li><a href="'+pages[k].file+'">'+esc(docs[k]?.title||catalog[k].name)+'</a></li>'
  const domains=Object.keys(catalog)
  const menu='<ul>'+domains.map(row).join('')+row('README.md')+'</ul>'
  for(const [key,page] of Object.entries(pages)){
    const article=Object.hasOwn(docs,key)
    const content=article?articleHtml(key,docs[key],pages):
      '<h1>'+esc(key?catalog[key].name:'交易所产品知识库')+'</h1><p>'+esc(page.description)+'</p>'+menu+
      (key?[key]:domains).map(id=>'<h2>'+esc(catalog[id].name)+'</h2><ul>'+Object.keys(docs)
        .filter(p=>p.startsWith(id+'/')&&p.split('/').length<=3&&p.endsWith('/README.md')).map(row).join('')+'</ul>').join('')
    const html=template.replace('<!--metadata-->',()=>head(page,article)).replace('<!--directory-->',()=>menu)
      .replace('<!--article-->',()=>'<article>'+content+'</article>')
    fs.writeFileSync('dist/'+page.file,html)
  }
  const urls=Object.values(pages).map(p=>'<url><loc>'+p.url+'</loc></url>')
  fs.writeFileSync('dist/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.join('\n')+'\n</urlset>')
}
