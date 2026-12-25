"""Build only the offline HexVial target. Source modules are read-only."""
import base64
import hashlib
import io
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile

ROOT=Path(__file__).resolve().parents[1]
RUNTIME=Path.home()/'.cache/codex-runtimes/codex-primary-runtime/dependencies'
# Use the same WebP encoder as the previous release when available.
python=RUNTIME/'python/bin/python3'
if python.exists() and not python.samefile(sys.executable):
    os.execv(python,[str(python),*sys.argv])
from PIL import Image

DIST=ROOT/'dist'
DEST=DIST/'xhs-minitool'
VERSION='1.0.2'
ZIP=DIST/f'hexvial-xhs-{VERSION}.zip'
AUDIT=Path(os.environ.get('XHS_AUDIT',Path.home()/'.local/share/xhs-minitool-skill/minitool-zip-builder/scripts'))


def read(path):
    return (ROOT/path).read_text(encoding='utf8')


def section(source,begin,end):
    at=source.index(begin)
    return source[at:source.index(end,at+len(begin))]


def patch(text,pairs):
    for a,b in pairs:
        if a not in text:
            raise ValueError('Source changed: '+a)
        text=text.replace(a,b)
    return text


def bundle():
    core=patch(read('src/core/game.js'),[
        ("s.mode==='online' || ",''),(" && s.mode!=='online'",''),
        ("  const online=s.mode==='online'",''),("online?4:",''),(" && !online",''),
        ('s.demo || ',''),
        ("s.phase='SHUFFLING'", "if(s.extraItem){give(s.p[0],s.extraItem);delete s.extraItem}\n  s.phase='SHUFFLING'"),
        ("s.phase==='END' && s.mode==='endless' && !s.revived","s.phase==='END' && s.winner===1 && !s.revived"),
        ('s.p[0].hp=2','s.p[0].hp=s.p[0].max\n    s.p[0].locked=false\n    s.gold-=3\n    s.turn=0'),
        ('mode:s.mode,date:s.date','mode:s.mode,origin:s.origin,guided:s.guided,date:s.date')])
    profile=section(read('src/core/profile.js'),'function guidedState','export function reviewDue')
    profile=profile.replace('lastReview:0,','').replace("'lang','day','daily','double'","'day','daily'")
    translations={}
    for line in read('src/i18n/translations.js').splitlines():
        if line.startswith('online|'):break
        if '|' in line:
            k,_,zh,*rest=line.split('|')
            if k not in ('noReward','rate','privacy','language','demo'):translations[k]=zh
    source=read('src/main.js')
    # Reuse the original presentation, gestures, tutorial, effects and turn scheduler.
    blocks=[
        ('const fx=','const emotes='),('function button','function title()'),
        ('function hp','const video='),('function portrait','function result()'),
        ('function render()','function meter'),('let liftClock','function launch'),
        ('function celebrate','function openRoom'),('  if(/^item','    case \'double\''),
        ('document.addEventListener(\'click\'','function volume'),
        ('window.addEventListener(\'resize\'','  else if(online()&&phase')]
    chunks=[section(source,*pair) for pair in blocks]
    controls=chunks.pop(7)
    reused=patch('\n'.join(chunks)+'}\n',[
        ("id+'.png'","id+'.webp'"),
        ("+sigil+(v&&!profile.icons", '''+sigil+'<b class="spacer"></b>'+(v&&!profile.icons'''),
        ("const board=wide && (pact || (run && (finishing || !['RELIC_PICK','END','STAKE'].includes(run.phase))))","const board=wide"),
        ("online()?t('hero'):",""),("online()?t('online'):",""),("online()?'':",""),
        ("(online()?0:profile.skin)","profile.skin"),
        ("  if(!line && online() && !mine && !effect) line=t('hero')+'…'",""),
        ("(online()?button('emotes','✦','pill emotes'):'')+",""),
        ('!online() && ',''),('&&!online()',''),('if(!online()) {','{'),
        ("(online()&&phase==='RIVAL_TURN'?0:times[phase]||0)","(times[phase]||0)"),
        ("  if(online() && a.side===seat && !remote && !room.action(a)) return",""),
        ('dispatch(a,remote=false)','dispatch(a)'),
        ("if(a.type==='REVIVE') profile.gold-=prev.gold","if(a.type==='REVIVE'){profile.life--;profile.gold-=prev.gold;sound('elixir')}"),
        ("if(a.type==='SHUFFLE') sound('glass')","if(a.type==='SHUFFLE'){sound('glass');buzz()}"),
        ("if(e.type==='IMPACT') {","if(e.type==='IMPACT') {\n      buzz()"),
        ("||'glass')","||'item')"),
        ('document.documentElement.lang=codes[lang]',"document.body.classList.toggle('brass',profile.brass && profile.glow)\n  document.body.classList.toggle('night',profile.night)"),
        ("codes[lang].startsWith('zh')?'第 '+n+' 幕':t('act')+' '+n","'第 '+n+' 幕'"),
        ('  else table()',"""  else table()
  keep(!!run && run.phase!=='END' && !sleeping)
  if(selected>=0 && run && !run.tutorial){
    const box=main.querySelector('.notice')
    if(box)box.insertAdjacentHTML('beforeend',ladder())
  }"""),
        ('  run=game','  run=game\n  if(game.fresh)provision(game)'),
        ('audio.unlock();',''),('  audio.unlock()',''),
        ("document.addEventListener('click',e=>{","document.addEventListener('click',e=>{\n  if(!profile)return"),
        ('  requestAnimationFrame(tick)','  frame=requestAnimationFrame(tick)'),
        ('  if(document.hidden)return','  if(document.hidden || sleeping)return'),
        ("  audio.tick(tense && !modal,tense && main.classList.contains('soul-lock'))",''),
        ('    else signalReady()',''),('scheduled WebAudio','the pour animation'),
        (' || busy)',')')])
    controls=patch(controls,[
        ("if(!STEAM_DEMO)launch","launch"),("launch(pendingMode,true)","launch(pendingMode,true,pendingChallenge)"),("&&!online()",""),
        ("case 'home':","case 'home':\n      if(run && run.practice)return leave()")])
    app=read('xhs/app.js').replace('/* DUEL_CONTROLS */',controls)
    parts=[core,read('src/core/ai.js').replace('Re-evaluate','Reconsider'),profile,read('src/ui/effects.js'),
           'const zh='+json.dumps(translations,ensure_ascii=False),reused,
           read('xhs/host.js'),read('xhs/sound.js'),read('xhs/share.js'),read('xhs/club.js'),app]
    return "(function(){\n'use strict'\n"+'\n'.join(re.sub(r'^import .*?$|^export ','',p,flags=re.M) for p in parts)+'\n})()\n'


def assets(dest):
    folder=dest/'art'
    folder.mkdir()
    sizes={'brass':1100,'vials':1100,'hall':1320,'victory':1420,'title':1500,'portrait':1360,'icon-1024':144}
    for path in sorted((ROOT/'assets/hd').glob('*.png')):
        limit=sizes.get(path.stem,420)
        with Image.open(path) as img:
            img.thumbnail((limit,limit),Image.Resampling.LANCZOS)
            img.save(folder/(path.stem+'.webp'),quality=85,method=5)
    # Keep file-origin canvas export readable; use a separate small inline source.
    preview=io.BytesIO()
    with Image.open(ROOT/'assets/hd/victory.png') as img:
        img=img.crop((0,0,img.width,680))
        img.thumbnail((660,660),Image.Resampling.LANCZOS)
        img.save(preview,format='WEBP',quality=84)
    assert len(preview.getvalue())<=102400
    html=patch(read('src/index.html'),[
        ('<head>',f'<head><meta name="version" content="{VERSION}">'),
        ('lang="en"','lang="zh-CN"'),('HexVial · Alchemist Duel','炼金魔药轮盘·心理博弈'),
        ('data:,','./art/icon-1024.webp'),('art/victory.png','data:image/webp;base64,'+base64.b64encode(preview.getvalue()).decode()),
        ('<main></main>','<main><div class="loading">炼金魔药轮盘 · 正在点灯…</div></main>'),
        ('</body>',read('assets/items.svg')+'</body>'),
        ('<script src="game.js">','<audio id="bgm" src="./audio/bgm.mp3" preload="auto" loop playsinline></audio>\n<script src="./game.js">')])
    for p in (ROOT/'assets').glob('*.svg'):
        html=html.replace('<!--'+p.stem+'-->',p.read_text())
    css=re.sub(r'^\.emotes.*$','',read('src/style.css'),flags=re.M).replace('.png','.webp')+read('xhs/style.css')
    for name,txt in [('index.html',html),('style.css',css),('game.js',bundle())]:
        body=re.sub('data:image/webp;base64,[A-Za-z0-9+/=]+','',txt)
        bad=re.search(r'https?://|\b(?:fetch|XMLHttpRequest|XHR|WebSocket|WebAssembly|wasm|EventSource|RTCPeerConnection|eval|localStorage|import|export|online|buyout|room|demo|StoreKit|inAppPurchase)\b|new Function|window\.(?:open|prompt)|navigator\.clipboard|taptap|RewardedVideo|adUnitId|联机|内购|开房|(?<!持续更新零)广告|商店|评分|<iframe|<object|<script(?! src=)|\son\w+=["\']',body,re.I)
        if bad:raise ValueError((name,body[bad.start()-40:bad.end()+40]))
        (dest/name).write_text(txt,encoding='utf8')


def build():
    DIST.mkdir(exist_ok=True)
    node=shutil.which('node') or str(RUNTIME/'node/bin/node')
    acorn=next(Path.home().glob('.cache/cocos-creator-*/editor/CocosCreator.app/Contents/Resources/resources/3d/engine/node_modules/terser/node_modules/acorn/dist/acorn.js'),'acorn')
    logs=[]
    def check(*cmd):
        result=subprocess.run(cmd,stdout=subprocess.PIPE,text=True,check=True).stdout.strip()
        print(result)
        logs.append(result)
        if 'WARN:' in result or 'ERROR:' in result:raise ValueError(result)
    with tempfile.TemporaryDirectory(dir=DIST) as tmp:
        dest=Path(tmp)/DEST.name
        dest.mkdir()
        assets(dest)
        # Keep the approved 1.0.1 audio byte-for-byte, including the loop point.
        audio=dest/'audio'
        audio.mkdir()
        with zipfile.ZipFile(DIST/'hexvial-xhs-1.0.1.zip') as previous:
            for name in ['bgm.mp3','click.wav','glass.wav','item.wav','elixir.wav','hex.wav','win.wav','lose.wav']:
                (audio/name).write_bytes(previous.read('audio/'+name))
        stats=dict(source='1.0.1',files=len(list(audio.iterdir())),bytes=sum(f.stat().st_size for f in audio.iterdir()))
        check(node,'-e',"""let acorn;try{acorn=require('acorn')}catch(e){acorn=require(process.argv[1])}
for(const f of process.argv.slice(2))acorn.parse(require('fs').readFileSync(f,'utf8'),{ecmaVersion:2017,sourceType:'script'})
console.log('Acorn ES2017 classic PASS')""",str(acorn),*dest.rglob('*.js'))
        check(node,AUDIT/'audit_artifact.mjs',dest)
        archive=Path(tmp)/ZIP.name
        with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED) as out:
            for path in sorted(dest.rglob('*')):
                if path.is_file():
                    out.writestr(zipfile.ZipInfo(path.relative_to(dest).as_posix()),path.read_bytes(),zipfile.ZIP_DEFLATED,9)
        with zipfile.ZipFile(archive) as z:
            count=len(z.namelist())
            assert z.testzip() is None and 'index.html' in z.namelist() and count<=40
            assert all(z.read(n)==(dest/n).read_bytes() for n in z.namelist())
        check(node,AUDIT/'audit_artifact.mjs',archive)
        check(sys.executable,AUDIT/'audit_artifact.py',archive)
        assert archive.stat().st_size<=2*1024**2
        if DEST.exists():
            assert not DEST.is_symlink() and (DEST/'audio/bgm.mp3').exists()
            DEST.rename(Path(tmp)/'previous')
        dest.rename(DEST)
        archive.replace(ZIP)
    report=dict(version=VERSION,files=count,bytes=ZIP.stat().st_size,sha256=hashlib.sha256(ZIP.read_bytes()).hexdigest(),audio=stats,checks=logs)
    (DIST/'xhs-audit.json').write_text(json.dumps(report,indent=2))
    print(report)


if __name__=='__main__':
    build()
