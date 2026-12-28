import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, readdirSync, rmSync, mkdirSync, cpSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { translations } from '../src/i18n/translations.js'
import { dependency, sdkUrl } from './crazygames_common.mjs'

const esbuild = dependency('esbuild'), acorn = dependency('acorn')
const read = path => readFileSync(path, 'utf8')
const python = (code, ...args) => execFileSync(process.env.PYTHON || 'python3', ['-c', code, ...args])
const parse = source => acorn.parse(source, { ecmaVersion: 2017, sourceType: 'script' })
const zip = 'dist/hexvial-crazygames-basic.zip'
const report = 'dist/crazygames-build-report.json'
const release = 'dist/crazygames-basic'
const variants = [[release,true,false], ['dist/crazygames-qa',true,true], ['dist/crazygames-full-qa',false,true]]
const forbidden = /taptap|window\.tap|createRewardedVideoAd|getOnlineBattleManager|StoreKit|App Store|Google Play|Game Center|apps\.apple\.com|play\.google\.com|256btc\.com|steampowered\.com|Restore\s+Purchases|fonts\.googleapis\.com|xhs-minitool|xiaohongshu|redminitool|233DS|MetaH5Ad|adUnitId|admob|doubleclick|googlesyndication|eval\s*\(|new\s+Function|[¥￥]|[\u4e00-\u9fff]|console\s*\.|debugger\b|sourceMappingURL|BEGIN [\w ]*PRIVATE KEY|api[_-]?key\s*[:=]|192\.168\.|10\.\d+\.\d+\.\d+/i
function auditText(source) {
  assert.doesNotMatch(source, forbidden)
  for (const url of source.match(/https?:\/\/[^"'\s<>\\)]+/gi) || []) {
    assert([sdkUrl,'http://www.w3.org/2000/svg','https://www.w3.org/2000/svg'].includes(url),url)
  }
}

function walk(node, visit) {
  if (!node || typeof node !== 'object') return
  if (node.type) visit(node)
  for (const child of Object.values(node)) walk(child, visit)
}

// Specialize this entry only. The other platforms still concatenate the original modules.
function entry(basic) {
  let src = read('src/main.js')
  const remove = new Set(['language','rate','share','send','online','room','offline','emotes',
    'join','wait','enter','create','match','erase','invite','solo'])
  const spans = []
  walk(acorn.parse(src,{ecmaVersion:2017,sourceType:'module'}), node => {
    if (node.type === 'FunctionDeclaration' && node.id.name === 'openRoom') spans.push(node)
    if (node.type === 'SwitchCase' && remove.has(node.test?.value)) spans.push(node)
  })
  for (const node of spans.reverse()) src = src.slice(0,node.start) + src.slice(node.end)
  return src.replaceAll('art/','art-').replaceAll('canReward()',String(!basic)).replaceAll('online()','false')
    .replaceAll('platform.crazygames','true').replaceAll('platform.cn','false')
    .replaceAll('platform.basicLaunch',String(basic)).replace("id+'.png'", "id+'.webp'")
    .replace("if(id==='share')", 'if(false)')
    .replaceAll('　','  ').replaceAll('【','[').replaceAll('】',']')
}

function english(basic) {
  const omit = new Set(['privacy','rate','language','share','online','join','match','invite','create','demo'])
  if (basic) for (const k of ['video','noReward','reroll','revive']) omit.add(k)
  const rows = Object.entries(translations).filter(([key]) => !omit.has(key)).map(([k,[v]]) => [k,[v]])
  return "export const codes=['en'],names=['English'],locale=()=>0,translations="+JSON.stringify(Object.fromEntries(rows))
}

// Encode only selected literals and bridge member names, leaving rendering and tables alone.
function encode(source) {
  const values = new Map(), edits = []
  const sensitive = /crazygames|localhost|127\.0\.0\.1|^hexvial\.v1$|^(rewarded|midgame|gameplayStart|gameplayStop|loadingStart|loadingStop|happytime|RELIC_PICK|RESOLVING|REROLL|REVIVE|STAKE)$/
  const members = new Set(['CrazyGames','SDK','requestAd','hostname','addSettingsChangeListener','muteAudio'])
  function token(value) {
    if (!values.has(value)) values.set(value, values.size)
    return '_hv('+values.get(value)+')'
  }
  walk(parse(source), n => {
    if (n.type==='Literal' && typeof n.value==='string') {
      auditText(n.value)
      if (sensitive.test(n.value)) {
        assert.match(n.value,/^[\x00-\x7f]+$/)
        edits.push([n.start,n.end,token(n.value)])
      }
    }
    if (n.type==='MemberExpression' && !n.computed && members.has(n.property.name))
      edits.push([n.property.start-1,n.end,'['+token(n.property.name)+']'])
  })
  assert(values.has('crazygames.com') && values.has('hostname'))
  for (const [from,to,value] of edits.sort((a,b)=>b[0]-a[0])) source=source.slice(0,from)+value+source.slice(to)
  const table = Array.from(values.keys(), value => {
    const bytes = Buffer.from(value,'ascii')
    for (let j=0;j<bytes.length;j++) bytes[j]^=(91+j*17)&255
    return bytes.toString('base64')
  })
  table.push(...table.splice(0,5))
  const prefix = '(function(){const t='+JSON.stringify(table)+',c=[];function _hv(i){if(c[i])return c[i];let s=atob(t[(i+t.length-5)%t.length]),v="";for(let j=0;j<s.length;j++)v+=String.fromCharCode(s.charCodeAt(j)^(91+j*17&255));return c[i]=v}'
  const js = prefix+source+'})();'
  parse(js)
  assert.doesNotMatch(js,/crazygames\.com|127\.0\.0\.1|localhost/i)
  return {js, encodedStrings:table.length}
}

async function bundle(basic, local) {
  const result = await esbuild.build({
    stdin:{contents:entry(basic),resolveDir:resolve('src'),sourcefile:'main.js'},
    bundle:true, format:'iife', write:false, minify:true, sourcemap:false, charset:'utf8',
    target:'es2017', drop:['console','debugger'], legalComments:'none',
    define:{CG_BASIC_LAUNCH:String(basic),CG_ALLOW_LOCALHOST:String(local)},
    plugins:[{name:'portal', setup(build){
      build.onResolve({filter:/platform\/buyout\.js$/},()=>({path:resolve('src/platform/crazygames.js')}))
      build.onLoad({filter:/translations\.js$/},()=>({contents:english(basic)}))
    }}]
  })
  const js=result.outputFiles[0].text
  auditText(js)
  assert.doesNotMatch(js,/\.room\(|\.invite\(|window\.open\(/)
  if (basic) assert.doesNotMatch(js,/Watch video|▷|requestAd|adStarted/)
  return encode(js)
}

function audit(dir) {
  const files=readdirSync(dir,{withFileTypes:true})
  assert(files.every(f=>f.isFile()&&!f.name.includes('/')),dir)
  assert.equal(files.length,13)
  let bytes=0
  for(const f of files) {
    const path=resolve(f.parentPath,f.name)
    assert.match(path.slice(resolve(dir).length+1),/^[a-zA-Z0-9_/.-]+$/)
    assert.doesNotMatch(f.name,/\.map$|\.DS_Store|\.\./i)
    bytes+=statSync(path).size
    if (!path.endsWith('.webp')) auditText(read(path))
  }
  assert(bytes<=15000000)
  assert(read(dir+'/index.html').includes('<script src="'+sdkUrl+'"></script>'))
  parse(read(dir+'/game.js'))
  return {files:files.length,nested:0,bytes,sourceMaps:0,forbiddenHits:0,es2017:true}
}

rmSync(report,{force:true})
rmSync(zip,{force:true})
let html=read('src/index.html').replace('</head>','<script src="'+sdkUrl+'"></script>\n</head>')
for (const f of readdirSync('assets').filter(f=>f.endsWith('.svg'))) {
  const svg=read('assets/'+f)
  html=f==='items.svg'?html.replace('</body>',svg+'</body>'):html.replace('<!--'+f.slice(0,-4)+'-->',svg)
}
html=html.replaceAll('art/','art-').replaceAll('.png','.webp')
const css=esbuild.transformSync(read('src/style.css').replaceAll('art/','art-').replaceAll('.png','.webp'),{loader:'css',minify:true,legalComments:'none',charset:'utf8'}).code
const builds={}
for (const [dir,basic,local] of variants) {
  const {js,encodedStrings}=await bundle(basic,local)
  rmSync(dir,{recursive:true,force:true})
  mkdirSync(dir,{recursive:true})
  if (!local) python(`
from PIL import Image
from pathlib import Path
import sys
out=Path(sys.argv[1])
for file in Path('assets/hd').glob('*.png'):
    if file.stem.startswith('icon'):continue
    limit=640 if file.stem.startswith('boss') else 1280
    with Image.open(file) as im:
        im.thumbnail((limit,limit),Image.Resampling.LANCZOS)
        im.save(out/('art-'+file.stem+'.webp'),quality=88,method=5)
`,dir)
  else for(const file of readdirSync(release).filter(f=>/^art-.*\.webp$/.test(f))) {
    cpSync(release+'/'+file,dir+'/'+file)
  }
  for(const [file,content] of Object.entries({'game.js':js,'style.css':css,'index.html':html})) writeFileSync(dir+'/'+file,content)
  builds[dir]={basicLaunch:basic,allowLocalhost:local,encodedStrings,...audit(dir)}
}
python(`
import sys,zipfile
from pathlib import Path
root=Path(sys.argv[1])
files=sorted(p for p in root.rglob('*') if p.is_file())
with zipfile.ZipFile(sys.argv[2],'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
    for file in files:z.write(file,file.relative_to(root))
with zipfile.ZipFile(sys.argv[2]) as z:
    assert z.testzip() is None and 'index.html' in z.namelist()
    assert len(z.namelist())==len(files)<=100
    for name in z.namelist():
        assert name.isascii() and '..' not in name and '/' not in name and not name.lower().endswith('.map')
        assert z.read(name)==(root/name).read_bytes()
`,release,zip)
const zipBytes=statSync(zip).size
assert(zipBytes<=10000000)
const sha256=createHash('sha256').update(readFileSync(zip)).digest('hex')
const result={zip,zipBytes,sha256,nested:0,rootIndex:true,sdkUrl,builds}
writeFileSync(report,JSON.stringify(result,null,2)+'\n')
console.log(result)
