import fs from 'node:fs'
import assert from 'node:assert/strict'

const files=fs.readdirSync('dist').filter(f=>f.endsWith('.html'))
const sitemap=fs.readFileSync('dist/sitemap.xml','utf8')
const urls=new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]))
const titles=new Set(), descriptions=new Set()
const origin='https://nemo-crypto.github.io/products-wiki/'
assert.equal(files.length,urls.size,'站点地图与页面数不一致')
for(const file of files){
  const html=fs.readFileSync('dist/'+file,'utf8')
  const url=origin+(file==='index.html'?'':file)
  const schema=JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1])
  assert.equal(schema.url,url,file)
  assert(urls.has(url),file)
  assert(html.includes('<link rel="canonical" href="'+url+'">'),file)
  assert(html.includes('<meta property="og:url" content="'+url+'">'),file)
  assert(html.includes('<meta name="twitter:card" content="summary_large_image">'),file)
  assert(html.includes('<meta name="description" content="'),file)
  assert(html.includes('rel="icon"'),file)
  assert(html.includes('<article><h1>'),file)
  assert(!titles.has(schema.name)&&schema.name.trim(),file+' 标题重复或缺失')
  assert(!descriptions.has(schema.description)&&schema.description.trim(),file+' 摘要重复或缺失')
  titles.add(schema.name)
  descriptions.add(schema.description)
  assert(schema.image.startsWith(origin)&&fs.existsSync('dist/'+schema.image.slice(origin.length)),file)
  for(const [,ref] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
    if(/^(?:[a-z]+:|#)/i.test(ref))continue
    assert(fs.existsSync('dist/'+decodeURIComponent(ref.split(/[?#]/)[0])),file+' → '+ref)
  }
}
console.log('通过 SEO 检查，'+files.length+' 个静态页面。')
