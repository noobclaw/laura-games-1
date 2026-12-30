import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,readdirSync,rmSync,mkdirSync,statSync} from 'node:fs'
import {resolve} from 'node:path'
import {dependency,read,json,sdkUrl,schemaUrl,zip,configName,validateConfig} from './playgama_common.mjs'

const esbuild = dependency('esbuild'), acorn = dependency('acorn')
const out = 'dist/playgama'
const report = 'dist/playgama-build-report.json'
const python = (code,...args) => execFileSync(process.env.PYTHON || 'python3',['-c',code,...args])
const adUnit = (...ids) => ({
  disable:false, preloadOnStart:ids[0], placementFallback:ids[0], placements:ids.map(id=>({id}))
})
const config = {
  $schema:schemaUrl, sendAnalyticsEvents:true,
  advertisement:{
    initialInterstitialDelay:30,
    minimumDelayBetweenInterstitial:60,
    interstitial:adUnit('round_transition','act_transition','run_end'),
    rewarded:adUnit('reroll','revive','double_checkin','unlock_skin')
  },
  device:{useBuiltInOrientationPopup:false,supportedOrientations:['landscape','portrait']}
}

function walk(node, visit) {
  if (!node || typeof node !== 'object') return
  if (node.type && visit(node) === false) return
  for (const child of Object.values(node)) walk(child,visit)
}
function edit(source, edits) {
  for (const [start,end,replacement] of edits.sort((a,b)=>b[0]-a[0]))
    source = source.slice(0,start)+replacement+source.slice(end)
  return source
}

// Specialize the shared entry before tree shaking. Keep all language choices and reward UI.
function entry() {
  const source = read('src/main.js')
  const remove = new Set(['rate','share','send','online','room','offline','emotes','join',
    'wait','enter','create','match','erase','invite','solo'])
  const edits = []
  walk(acorn.parse(source,{ecmaVersion:2017,sourceType:'module'}),node=>{
    const text = source.slice(node.start,node.end)
    if ((node.type === 'SwitchCase' && remove.has(node.test?.value)) ||
        (node.type === 'FunctionDeclaration' && ['openRoom','read'].includes(node.id.name)) ||
        (node.type === 'IfStatement' && /^(if\(id==='share'|if\(\/\^(num|emoji)|if\(room\)|if\(\['room','wait'\])/.test(text))) {
      edits.push([node.start,node.end,''])
      return false
    }
    if (node.type === 'MemberExpression' && ['platform.cn','platform.playgama'].includes(text))
      edits.push([node.start,node.end,String(text==='platform.playgama')])
    if (node.type === 'CallExpression' && text==='online()') edits.push([node.start,node.end,'false'])
  })
  return edit(source,edits).replace("id+'.png'","id+'.webp'")
    .replace("['room','wait','emotes'].includes(id)?'online':id","id")
}

// The distribution gate also disallows the literal ".map" token. These dense
// arrays use value/index mappers only, so Array.from(array, mapper) is equivalent.
function lowerArrayMaps(source) {
  const edits = []
  walk(acorn.parse(source,{ecmaVersion:2017}),node=>{
    if (node.type !== 'CallExpression' || node.callee.property?.name !== 'map') return
    assert.equal(node.arguments.length,1)
    assert(node.arguments[0].params.length <= 2)
    edits.push([node.callee.object.start,node.callee.object.start,'Array.from('],
      [node.callee.object.end,node.arguments[0].start,','])
  })
  return edit(source,edits)
}
async function bundle() {
  const result = await esbuild.build({
    stdin:{contents:entry(),resolveDir:resolve('src'),sourcefile:'main.js'},
    bundle:true, format:'iife', write:false, minify:true, sourcemap:false, charset:'utf8',
    target:'es2017', drop:['console','debugger'], legalComments:'none',
    plugins:[{name:'playgama', setup(build) {
      build.onResolve({filter:/platform\/buyout\.js$/},()=>({path:resolve('src/platform/playgama.js')}))
      build.onLoad({filter:/translations\.js$/},({path})=>({
        contents:read(path).replace(/^(privacy|rate|share|online|join|invite|create|match|offline|demo)\|.*\r?\n/gm,'')
      }))
    }}]
  })
  return lowerArrayMaps(result.outputFiles[0].text)
}

const forbidden = /localStorage|sessionStorage|document\s*\.\s*cookie|window\s*\.\s*open|crazygames|taptap|window\.tap|createRewardedVideoAd|getOnlineBattleManager|StoreKit|App Store|Google Play|steampowered|256btc|fonts\.googleapis|xhs|233DS|adUnitId|gtag|googletagmanager|console\s*\.|debugger|\.map|sourceMappingURL|\beval\b|new\s+Function|<\s*(?:input|textarea|a\s+href)\b|\.hostname\b|\.room\(|\.invite\(/i
function audit() {
  const files = []
  for (const name of readdirSync(out,{recursive:true}).sort()) {
    const path = resolve(out,name)
    if (statSync(path).isDirectory()) continue
    assert.match(name,/^(art\/[a-z0-9_-]+\.webp|game\.js|style\.css|index\.html|playgama-bridge-config\.json)$/)
    files.push({name,bytes:statSync(path).size})
    if (name.endsWith('.webp')) continue
    const source = read(path)
    const hit = forbidden.exec(source)
    if (hit) throw Error(name+' forbidden '+source.slice(hit.index-30,hit.index+60))
    for (const url of source.match(/https?:\/\/[^"'\s<>\\)]+/gi)||[])
      assert([sdkUrl,schemaUrl,'http://www.w3.org/2000/svg','https://www.w3.org/2000/svg'].includes(url),url)
  }
  acorn.parse(read(out+'/game.js'),{ecmaVersion:2017})
  validateConfig(JSON.parse(read(out+'/'+configName)))
  assert.equal(read(out+'/index.html').match(/<script[^>]*>/i)[0],'<script src="'+sdkUrl+'">')
  return files
}

for (const path of [report,zip,out]) rmSync(path,{recursive:true,force:true})
mkdirSync(out+'/art',{recursive:true})
let html = read('src/index.html').replace('<head>','<head><script src="'+sdkUrl+'"></script>')
  .replace(/<img hidden id="trophy"[^>]*>/,'')
for (const file of readdirSync('assets').filter(f=>f.endsWith('.svg'))) {
  const svg = read('assets/'+file).replace(/<symbol id="share"[\s\S]*?<\/symbol>/,'')
  html = file==='items.svg' ? html.replace('</body>',svg+'</body>') : html.replace('<!--'+file.slice(0,-4)+'-->',svg)
}
const css = esbuild.transformSync(read('src/style.css').replaceAll('.png','.webp'),
  {loader:'css',minify:true,legalComments:'none',charset:'utf8'}).code
writeFileSync(out+'/game.js',await bundle())
writeFileSync(out+'/style.css',css)
writeFileSync(out+'/index.html',html)
json(out+'/'+configName,config)
python(`
from PIL import Image
from pathlib import Path
import sys
for path in Path('assets/hd').glob('*.png'):
    if path.stem.startswith('icon'): continue
    limit = 640 if path.stem.startswith('boss') else 1280
    with Image.open(path) as im:
        im.thumbnail((limit,limit),Image.Resampling.LANCZOS)
        im.save(Path(sys.argv[1])/'art'/path.with_suffix('.webp').name,quality=88,method=5)
`,out)
const files = audit()
python(`
from pathlib import Path
import sys,zipfile
root = Path(sys.argv[1])
with zipfile.ZipFile(sys.argv[2],'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
    for path in sorted(root.rglob('*')):
        if path.is_file(): z.write(path,path.relative_to(root))
with zipfile.ZipFile(sys.argv[2]) as z:
    assert z.testzip() is None
    assert {'index.html','playgama-bridge-config.json'} <= set(z.namelist())
    for name in z.namelist():
        assert name.isascii() and '..' not in name and not name.startswith('/')
        assert z.read(name) == (root/name).read_bytes()
`,out,zip)
const zipBytes = statSync(zip).size
assert(zipBytes < 10000000)
const sha256 = createHash('sha256').update(readFileSync(zip)).digest('hex')
json(report,{zip,zipBytes,sha256,files,bytes:files.reduce((n,f)=>n+f.bytes,0),
  sdkUrl,schemaUrl,es2017:true,forbiddenHits:0,rootIndex:true,rootConfig:true,zipIntegrity:true})
console.log('PASS',zip,files.length,'files',zipBytes,'bytes',sha256)
