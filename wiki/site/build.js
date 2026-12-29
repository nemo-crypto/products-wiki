import fs from 'node:fs'
import {marked} from 'marked'
import sanitize from 'sanitize-html'

const read = p => fs.readFileSync(p,'utf8')
const docs = {}
const paths = ['README.md']
for(const root of ['cex','templates']){
  for(const p of fs.readdirSync(root,{recursive:true}).sort()){
    if(p.endsWith('.md')) paths.push(root+'/'+p)
  }
}
for(const p of paths){
  const source = read(p)
  const title = source.match(/^# (.+)/m)[1]
  const id = source.match(/^\*\*(CEX-[\d-]+)/m)?.[1] || ''
  const content = source.slice(source.indexOf('# '+title))
  const html = sanitize(marked.parse(content),{
    allowedTags:[...sanitize.defaults.allowedTags,'h1','h2'],
    allowedAttributes:{a:['href'],code:['class']},
    allowedSchemes:['https','http']
  })
  const group=p.match(/^cex\/\d[^/]+\/\d+-(.+?)\/\d[^/]+\.md$/)
  if(group){
    const entry='<p><a href="../后端实现.md#'+encodeURIComponent(group[1].toLowerCase())+'">查看本节后端实现</a></p>'
    docs[p]={title,id,html:html.replace('</h1>','</h1>'+entry)}
  }else docs[p]={title,id,html}
}
const icons={}
for(const name of read('site/icons.txt').trim().split(/\s+/)){
  icons[name]=read('node_modules/lucide-static/icons/'+name+'.svg').slice(
    read('node_modules/lucide-static/icons/'+name+'.svg').indexOf('<svg'))
}
fs.mkdirSync('dist',{recursive:true})
for(const name of ['index.html','app.js','style.css','art.svg']){
  fs.copyFileSync('site/'+name,'dist/'+name)
}
fs.writeFileSync('dist/data.js','const docs='+JSON.stringify(docs)+', icons='+JSON.stringify(icons))
fs.copyFileSync('node_modules/mermaid/dist/mermaid.min.js','dist/mermaid.js')
fs.writeFileSync('dist/.nojekyll','')
fs.writeFileSync('dist/licenses.txt',['lucide-static','mermaid'].map(n=>read('node_modules/'+n+'/LICENSE')).join('\n'))
console.log(paths.length,'documents')
