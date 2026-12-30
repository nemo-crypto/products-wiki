import {metadata,writePages} from './seo.js'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {marked} from 'marked'
import sanitize from 'sanitize-html'

const read = p => fs.readFileSync(p,'utf8')
const catalog=JSON.parse(read('domains.json'))
const docs = {}
const paths = ['README.md']
for(const root of [...Object.keys(catalog),'templates']){
  for(const p of fs.readdirSync(root,{recursive:true}).sort()){
    if(p.endsWith('.md')) paths.push(root+'/'+p)
  }
}
for(const p of paths){
  const source = read(p)
  const title = source.match(/^# (.+)/m)[1]
  const id = source.match(/^\*\*([A-Z0-9]+-[\d-]+)/m)?.[1] || ''
  const content = source.slice(source.indexOf('# '+title))
  const html = sanitize(marked.parse(content),{
    allowedTags:[...sanitize.defaults.allowedTags,'h1','h2'],
    allowedAttributes:{a:['href'],code:['class']},
    allowedSchemes:['https','http']
  })
  const code=source.match(/^\| [^|]+ \| `([A-Z_]+)` · /m)?.[1]
  const operation=source.match(/^\*\*参考操作\*\*　`([^`]+)`/m)?.[1]
  docs[p]={title,id,html,code,operation}
}
const icons={}
for(const name of read('site/icons.txt').trim().split(/\s+/)){
  icons[name]=read('node_modules/lucide-static/icons/'+name+'.svg').slice(
    read('node_modules/lucide-static/icons/'+name+'.svg').indexOf('<svg'))
}
for(const [id,d] of Object.entries(catalog)){
  if(!/^[a-z][a-z0-9]*$/.test(id)||!docs[id+'/README.md']||!icons[d.icon])throw Error('无效业务域 '+id)
  for(const [path,,symbol] of d.links||[]){
    if(!docs[id+'/'+path.split('#')[0]]||!icons[symbol])throw Error('无效快捷入口 '+path)
  }
}
fs.mkdirSync('dist',{recursive:true})
for(const name of ['replay.js','swap.js','app.js','style.css','art.svg']){
  fs.copyFileSync('site/'+name,'dist/'+name)
}
const pages=metadata(docs,catalog)
fs.cpSync('site/brand','dist/brand',{recursive:true})
fs.copyFileSync('site/brand/favicon.ico','dist/favicon.ico')
fs.copyFileSync('site/site.webmanifest','dist/site.webmanifest')
fs.writeFileSync('dist/data.js','const pages='+JSON.stringify(pages)+', catalog='+JSON.stringify(catalog)+', docs='+JSON.stringify(docs)+', icons='+JSON.stringify(icons))
fs.copyFileSync('node_modules/mermaid/dist/mermaid.min.js','dist/mermaid.js')
fs.writeFileSync('dist/.nojekyll','')
fs.writeFileSync('dist/licenses.txt',['lucide-static','mermaid'].map(n=>read('node_modules/'+n+'/LICENSE')).join('\n'))
console.log(paths.length,'documents')

// 内容变更时同步更新资源地址，避免旧目录脚本读取新数据。
const html=read('site/index.html').replace(/(src|href)="([a-z]+\.(?:js|css))"/g,(_,attr,file)=>{
  const version=createHash('sha256').update(read('dist/'+file)).digest('hex').slice(0,12)
  return attr+'="'+file+'?v='+version+'"'
})
writePages(html,pages,docs,catalog)
