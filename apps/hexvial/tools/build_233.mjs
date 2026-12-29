import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {createRequire} from 'node:module'
import {homedir} from 'node:os'
import {parseEnv} from 'node:util'
import assert from 'node:assert/strict'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const require=createRequire(import.meta.url)
const sharp=require(require.resolve('sharp',{paths:[process.cwd(),homedir()+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node']}))
const dir='dist/p233-staging',zip='dist/g15-hexvial-233.zip'
const read=p=>fs.readFileSync(p,'utf8').replaceAll('\r\n','\n')
const path='../../.233-agent/publish.env'
const env={...(fs.existsSync(path)?parseEnv(read(path)):{}),...process.env}
const config={}
for(const [field,id] of Object.entries({gameId:'ID',appKey:'APP_KEY',cpId:'CP_ID',gamePackageName:'PKG',leaderboardId:'RANK_ID'})){
  config[field]=(env['GAME_233_'+id]||'').trim()
}
function strip(text,start,end){
  const from=text.indexOf(start),to=text.indexOf(end,from+start.length)
  assert(from>=0 && to>from,'Source changed near '+start)
  return text.slice(0,from)+text.slice(to)
}
// Remove other channels at compile time. Missing source boundaries fail the build.
function solo(source){
  let js=source.replace(/^ *\/\/ Trial UI\n.*?^ *\/\/ End trial UI\n/gms,'')
    .replace(/^\/\/ QA snapshot\n.*?^\/\/ End QA snapshot\n/ms,'')
    .replace(/^const native=.*/m,'const native=null')
    .replace(/^const online=.*/m,'const online=()=>false')
    .replace(/^  if\(platform\.cn\) modes.push.*\n/m,'')
    .replace(/^  if\(\/(?:\^num|\^emoji|\^lang).*\n/gm,'')
  for(const [start,end] of [
    ["  main.className='title'","\n}\nfunction hp"],
    ["  return button('language'","    meter('music')"],
    ["+button('rate',","+'</div>'+\n    (run?"],
    ["    case 'language':","    case 'tutorial':"],
    ["    case 'day':","    case 'relics':"],
    ["    case 'skin':","\n  }\n  overlay.innerHTML"],
    ["  if(id==='share')","\n}\nlet liftClock"],
    ["function openRoom(","function click(k)"],
    ["  if(/^skin","  if(/^item"],
    ["    case 'collect':","    case 'music':"],
    ["    case 'rate':","    case 'close':"]
  ]) js=strip(js,start,end)
  return js.replace("    meter('music')","  return meter('music')")
    .replace("'MAX'+plus","'上限'+plus")
    .replace("  try {choices.push(platform.read(key))} catch(_){}","")
}
const chinese={endless:'无尽连胜',relics:'圣物图鉴',select:'选择圣物',replayTut:'新手练习',share:'分享战绩',skin:'酒馆桌布'}
for(const row of read('src/i18n/translations.js').split('\n')){
  const [id,,value]=row.split('|')
  if(value && !/^(iap_|online|create|join|match|offline|privacy|rate|language)/.test(id)) chinese[id]??=value
}
const translations=Object.fromEntries(Object.entries(chinese).map(([k,v])=>[k,[null,v]]))
let js="(function(){\n'use strict'\nconst STEAM_DEMO=false,IOS_FREE_TRIAL=false,codes=['','zh-Hans']\nconst translations="+JSON.stringify(translations)+'\n'
for(const file of ['core/game','core/ai','core/profile','core/entitlement','audio/sound','ui/effects','ui/shareCard','platform/p233-sdk','platform/p233-ui','main']){
  let part=read('src/'+file+'.js').replace(/^import .*?$|^export /gm,'')
  if(file==='ui/shareCard') part=part.split('async function distribute')[0]
    .replace("'HexVial',810,145","'魔药酒馆对决',810,134").replace('A L C H E M I S T   D U E L','暗 夜 酒 馆 战 绩')
    .replace("t('best')+' · '+streak","'酒馆战绩'")
  if(file==='main') part=solo(part).replace("id+'.png'","id+'.webp'")
  js+=part+'\n'
}
js+='})()\n'
new Function(js)
let html=read('src/p233-index.html').replace(/<!--(\w+)-->/g,(_,file)=>read('assets/'+file+'.svg'))
const css=read('src/style.css').replace(/\/\* Trial UI \*\/.*?\/\* End trial UI \*\//gs,'').replaceAll('.png','.webp')
// Android WebView 80 lacks the inset shorthand. Expand the existing declarations.
function edges(text){
  return text.replace(/([;{])inset:([^;}]+)/g,(_,sep,values)=>{
    const [top,right=top,bottom=top,left=right]=values.split(' ')
    return sep+'top:'+top+';right:'+right+';bottom:'+bottom+';left:'+left
  })
}
const output={'index.html':edges(html),'game.js':js,'style.css':edges(css),'config.js':'window.game233='+JSON.stringify(config)+';\n'}
for(const [name,source] of Object.entries(output)){
  assert(!/TapTap|StoreKit|App Store|[$¥赌]|<(input|textarea)|prompt\s*\(|mock|__hexvialStore|render_game_to_text|window\.open|iap_/i.test(source),'Forbidden content in '+name)
}
fs.mkdirSync('dist',{recursive:true})
const stage=fs.mkdtempSync('dist/p233-build-')
fs.mkdirSync(stage+'/art')
for(const [file,source] of Object.entries(output)) fs.writeFileSync(stage+'/'+file,source)
for(const name of fs.readdirSync('assets/hd').sort()){
  if(!name.endsWith('.png') || name.startsWith('icon')) continue
  const size=name.startsWith('boss')?640:1280
  await sharp('assets/hd/'+name).resize(size,size,{fit:'inside',withoutEnlargement:true})
    .webp({quality:86}).toFile(stage+'/art/'+name.replace('.png','.webp'))
}
execFileSync('python3',['-c',`
from pathlib import Path
import sys,zipfile
root,zipname=Path(sys.argv[1]),sys.argv[2]
with zipfile.ZipFile(zipname,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
 for p in sorted(root.rglob('*')):
  if p.is_file():
   p.chmod(0o644)
   z.write(p,p.relative_to(root))
with zipfile.ZipFile(zipname) as z:
 assert 'index.html' in z.namelist() and z.testzip() is None
 for info in z.infolist():
  assert info.filename.isascii() and info.external_attr>>16 & 0o7777 == 0o644
  assert z.read(info)==(root/info.filename).read_bytes()
 print(len(z.infolist()),'files, all 0644, verified')
`,stage,zip],{stdio:'inherit'})
fs.rmSync(dir,{recursive:true,force:true})
fs.renameSync(stage,dir)
// Only create the local Stage 1 preview settings, never overwrite a bound manifest.
if(!fs.existsSync('../../publish.json')){
  fs.writeFileSync('../../publish.json',JSON.stringify({packageInfo:{isLandscape:false},revenueTypes:[2]},null,2)+'\n',{flag:'wx'})
}
console.log(zip,fs.statSync(zip).size,'bytes',config.appKey?'configured':'unbound')
